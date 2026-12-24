const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  transports: ['websocket', 'polling'],
  pingTimeout: 20000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e4
});

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/ping', (req, res) => {
  res.status(200).send('OK');
});

let waitingQueue = [];
const activePairs = new Map();
const lastMessageTime = new Map();
const floodTracker = new Map();
const strikeTracker = new Map();
const ipReports = new Map();

// English & Banglish 18+ / NSFW / Abusive words (যেকোনো নতুন শব্দ এখানে কমা দিয়ে যোগ করতে পারবে)
const EN_BLOCKED_WORDS = [
  'sex', 'sexy', 'sexual', 'sexing', 'sexchat', 'sext', 'sexting',
  'porn', 'porno', 'xxx', 'nude', 'nudes', 'naked', 'horny', 'hentai',
  'boob', 'boobs', 'tits', 'titties', 'nipple', 'nipples',
  'dick', 'cock', 'penis', 'pussy', 'vagina', 'clit', 'anal', 'cum',
  'blowjob', 'handjob', 'bj', 'masturbate', 'fap', 'orgasm', 'milf', 'bdsm',
  'fuck', 'fucker', 'fucking', 'fck', 'shit', 'bitch', 'asshole', 'bastard',
  'slut', 'whore', 'prostitute', 'escort', 'rape',
  'madarchod', 'mc', 'banchod', 'bc', 'bokachoda', 'chuda', 'chudi', 'choda',
  'chod', 'chud', 'khanki', 'magi', 'voda', 'bhoda', 'dudh', 'gand', 'gaand',
  'bara', 'lund', 'randi', 'shala', 'haramjada', 'bal', 'hoga', 'dhon', 'nunu'
];

// Bengali script blocked words
const BN_BLOCKED_WORDS = [
  'সেক্স', 'সেক্সি', 'পর্ন', 'নুড', 'নুডস', 'চোদা', 'চুদ', 'চুদা', 'চুদি',
  'মাদারচোদ', 'ব্যানচোদ', 'বোকাচোদা', 'খানকি', 'মাগী', 'মাগি', 'ভোদা',
  'দুধ', 'ধোন', 'ধন', 'হোগা', 'বাল', 'নুনু', 'বেশ্যা', 'রান্ডি', 'হারামজাদা'
];

const enBlockedRegex = new RegExp(`\\b(${EN_BLOCKED_WORDS.join('|')})\\b`, 'i');

// Block URLs & promotional links
const linkRegex = /(https?:\/\/|www\.|[a-zA-Z0-9-]+\.(com|net|org|xyz|io|me|bd|co|info|link|gg|ly|tk|in|online|site)(\/|\b)|t\.me\/|wa\.me\/)/i;

function normalizeForCheck(text) {
  return text
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/(.)\1{1,}/g, '$1'); // sexxx -> sex, fuuuuck -> fuck
}

function containsBlockedContent(rawText) {
  const lower = rawText.toLowerCase();

  // 1. Direct Bengali word match
  if (BN_BLOCKED_WORDS.some((w) => rawText.includes(w))) return true;

  // 2. Direct English/Banglish match
  if (enBlockedRegex.test(lower)) return true;

  // 3. Bypass check (sexxx, s3x, f*ck)
  const normalized = normalizeForCheck(rawText);
  if (enBlockedRegex.test(normalized)) return true;

  // 4. Spaced/dotted trick check like "s.e.x" or "s e x"
  const compact = normalized.replace(/[^a-z]/g, '');
  const strictCompactWords = ['sex', 'porn', 'nude', 'horny', 'fuck', 'pussy', 'madarchod', 'banchod', 'khanki', 'chuda', 'chudi'];
  if (compact.length <= 12 && strictCompactWords.some((w) => compact === w)) {
    return true;
  }

  return false;
}

function getClientIp(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return socket.handshake.address;
}

let lastBroadcastCount = -1;
setInterval(() => {
  const count = io.engine.clientsCount;
  if (count !== lastBroadcastCount) {
    lastBroadcastCount = count;
    io.emit('online_count', count);
  }
}, 5000);

setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of ipReports.entries()) {
    if (rec.bannedUntil && now > rec.bannedUntil && rec.count === 0) {
      ipReports.delete(ip);
    }
  }
  for (const [id, data] of floodTracker.entries()) {
    if (now - data.windowStart > 60000) floodTracker.delete(id);
  }
}, 30 * 60 * 1000);

function removeFromQueue(socketId) {
  const idx = waitingQueue.findIndex((u) => u.socketId === socketId);
  if (idx !== -1) {
    if (waitingQueue[idx].timer) clearTimeout(waitingQueue[idx].timer);
    waitingQueue.splice(idx, 1);
  }
}

function disconnectPair(socketId, notifyPartner = true) {
  const partnerId = activePairs.get(socketId);
  if (!partnerId) return;

  activePairs.delete(socketId);
  activePairs.delete(partnerId);
  strikeTracker.delete(socketId);
  strikeTracker.delete(partnerId);

  if (notifyPartner) {
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('partner_disconnected');
    }
  }
}

function pairUsers(socketA, socketB, commonTags = []) {
  removeFromQueue(socketA.id);
  removeFromQueue(socketB.id);

  activePairs.set(socketA.id, socketB.id);
  activePairs.set(socketB.id, socketA.id);
  strikeTracker.set(socketA.id, 0);
  strikeTracker.set(socketB.id, 0);

  socketA.emit('matched', { commonTags });
  socketB.emit('matched', { commonTags });
}

function findMatch(socket, tags, allowRandomFallback = false) {
  if (!socket.connected || activePairs.has(socket.id)) return;

  let bestIndex = -1;
  let sharedTags = [];

  for (let i = 0; i < waitingQueue.length; i++) {
    const candidate = waitingQueue[i];
    if (candidate.socketId === socket.id) continue;

    const candidateSocket = io.sockets.sockets.get(candidate.socketId);
    if (!candidateSocket || !candidateSocket.connected) continue;

    if (tags.length > 0 && candidate.tags.length > 0) {
      const common = tags.filter((t) => candidate.tags.includes(t));
      if (common.length > 0) {
        bestIndex = i;
        sharedTags = common;
        break;
      }
    }

    if (tags.length === 0 && candidate.tags.length === 0) {
      bestIndex = i;
      sharedTags = [];
      break;
    }

    if (allowRandomFallback && bestIndex === -1) {
      bestIndex = i;
      sharedTags = [];
    }
  }

  if (bestIndex !== -1) {
    const matchEntry = waitingQueue[bestIndex];
    const partnerSocket = io.sockets.sockets.get(matchEntry.socketId);
    if (partnerSocket) {
      pairUsers(socket, partnerSocket, sharedTags);
      return;
    }
  }

  removeFromQueue(socket.id);
  const entry = { socketId: socket.id, tags, timer: null };

  if (tags.length > 0 && !allowRandomFallback) {
    entry.timer = setTimeout(() => {
      if (waitingQueue.some((u) => u.socketId === socket.id)) {
        findMatch(socket, tags, true);
      }
    }, 5000);
  } else if (tags.length === 0 && !allowRandomFallback) {
    entry.timer = setTimeout(() => {
      if (waitingQueue.some((u) => u.socketId === socket.id)) {
        findMatch(socket, tags, true);
      }
    }, 3000);
  }

  waitingQueue.push(entry);
}

io.on('connection', (socket) => {
  const clientIp = getClientIp(socket);

  socket.emit('online_count', io.engine.clientsCount);

  socket.on('find_stranger', (data = {}) => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('system_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    disconnectPair(socket.id, true);
    removeFromQueue(socket.id);

    const rawTags = Array.isArray(data.tags) ? data.tags : [];
    const cleanTags = [...new Set(
      rawTags
        .map((t) => String(t).trim().toLowerCase().slice(0, 20))
        .filter((t) => t && !containsBlockedContent(t))
    )].slice(0, 5);

    socket.emit('searching');
    findMatch(socket, cleanTags, false);
  });

  socket.on('send_message', (data = {}) => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;

    const now = Date.now();
    const last = lastMessageTime.get(socket.id) || 0;
    if (now - last < 350) return;
    lastMessageTime.set(socket.id, now);

    const flood = floodTracker.get(socket.id) || { count: 0, windowStart: now };
    if (now - flood.windowStart > 10000) {
      flood.count = 1;
      flood.windowStart = now;
    } else {
      flood.count += 1;
    }
    floodTracker.set(socket.id, flood);

    if (flood.count > 12) {
      socket.emit('warning_msg', 'Slow down! Please avoid spamming.');
      return;
    }

    const rawText = String(data.text || '').trim().slice(0, 1000);
    if (!rawText) return;

    if (linkRegex.test(rawText)) {
      socket.emit('warning_msg', 'Links are blocked for safety.');
      return;
    }

    // Strictly block 18+ / abusive messages
    if (containsBlockedContent(rawText)) {
      const strikes = (strikeTracker.get(socket.id) || 0) + 1;
      strikeTracker.set(socket.id, strikes);

      if (strikes >= 3) {
        socket.emit('system_error', 'Chat ended due to repeated 18+ / inappropriate words.');
        disconnectPair(socket.id, true);
      } else {
        socket.emit('warning_msg', `18+ or inappropriate words are not allowed! (Warning ${strikes}/3)`);
      }
      return;
    }

    socket.emit('message_sent', { text: rawText });
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_message', { text: rawText });
    }
  });

  socket.on('typing', (isTyping) => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('partner_typing', Boolean(isTyping));
    }
  });

  socket.on('stop_chat', () => {
    removeFromQueue(socket.id);
    disconnectPair(socket.id, true);
  });

  socket.on('report_partner', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;

    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      const partnerIp = getClientIp(partnerSocket);
      const prev = ipReports.get(partnerIp) || { count: 0, bannedUntil: 0 };
      prev.count += 1;
      if (prev.count >= 3) {
        prev.bannedUntil = Date.now() + 15 * 60 * 1000;
        prev.count = 0;
      }
      ipReports.set(partnerIp, prev);
    }

    disconnectPair(socket.id, true);
  });

  socket.on('disconnect', () => {
    removeFromQueue(socket.id);
    disconnectPair(socket.id, true);
    lastMessageTime.delete(socket.id);
    floodTracker.delete(socket.id);
    strikeTracker.delete(socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Two Strangers server running on port ${PORT}`);
});
