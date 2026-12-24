const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);

// Optimized Socket.io config for higher concurrency on Free Tier
const io = new Server(server, {
  transports: ['websocket', 'polling'],
  pingTimeout: 20000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e4 // 10KB max payload to block memory flood attacks
});

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Keep-alive endpoint for UptimeRobot / cron-job.org
app.get('/ping', (req, res) => {
  res.status(200).send('OK');
});

// Active state
let waitingQueue = [];
const activePairs = new Map();
const lastMessageTime = new Map();
const floodTracker = new Map();
const ipReports = new Map();

// Basic starter filter (add more words here anytime)
const BAD_WORDS = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'slut', 'whore',
  'madarchod', 'banchod', 'chuda', 'khanki', 'magi', 'shala', 'haramjada', 'bal'
];
const badWordRegex = new RegExp(`\\b(${BAD_WORDS.join('|')})\\b`, 'gi');

// Block URLs & promotional links
const linkRegex = /(https?:\/\/|www\.|[a-zA-Z0-9-]+\.(com|net|org|xyz|io|me|bd|co|info|link|gg|ly|tk|in|online|site)(\/|\b)|t\.me\/|wa\.me\/)/i;

function sanitizeText(text) {
  return text.replace(badWordRegex, (match) => '*'.repeat(match.length));
}

function getClientIp(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return socket.handshake.address;
}

// Broadcast online count every 5 seconds only if changed (saves CPU)
let lastBroadcastCount = -1;
setInterval(() => {
  const count = io.engine.clientsCount;
  if (count !== lastBroadcastCount) {
    lastBroadcastCount = count;
    io.emit('online_count', count);
  }
}, 5000);

// Clean up expired bans & trackers every 30 minutes to prevent RAM buildup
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

  // Immediately send current count to newly joined user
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
        .filter(Boolean)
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

    // Flood check: max 12 messages per 10 seconds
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

    // Block links for user safety
    if (linkRegex.test(rawText)) {
      socket.emit('warning_msg', 'Links are blocked for safety.');
      return;
    }

    const cleanText = sanitizeText(rawText);

    // Send confirmed sanitized text back to sender & partner
    socket.emit('message_sent', { text: cleanText });
    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_message', { text: cleanText });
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
  });
});

server.listen(PORT, () => {
  console.log(`Two Strangers server running on port ${PORT}`);
});
