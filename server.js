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
  maxHttpBufferSize: 3e6 // 3 MB (ভয়েস ও ছবির জন্য)
});

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'allow' }));

app.get('/ping', (req, res) => {
  res.status(200).send('OK');
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

let waitingQueue = [];
const activePairs = new Map();
const socketToRoom = new Map();
const activeRooms = new Map();
const voiceEnabledRooms = new Set(); // ভয়েস পারমিশন
const photoEnabledRooms = new Set(); // ছবি পারমিশন
const activeGames = new Map(); // Tic-Tac-Toe গেম স্টেট
const privateRooms = new Map(); // সিক্রেট কোড -> { hostId, createdAt }
const socketToGroup = new Map(); // socketId -> { roomKey, nickname }
const lastMessageTime = new Map();
const floodTracker = new Map();
const strikeTracker = new Map();
const ipReports = new Map();
const userMeta = new Map();
const ipGeoCache = new Map();
const moderationLogs = [];
const liveFeed = [];

// পাবলিক গ্রুপ রুমসমূহ
const GROUP_ROOMS = {
  adda: { key: 'adda', nameEn: 'Late Night Adda', nameBn: 'রাতের আড্ডা' },
  cricket: { key: 'cricket', nameEn: 'Cricket Fan Club', nameBn: 'ক্রিকেট আড্ডা' },
  anime: { key: 'anime', nameEn: 'Anime & Manga', nameBn: 'অ্যানিমে জোন' },
  study: { key: 'study', nameEn: 'Study & Career', nameBn: 'পড়াশোনা ও ক্যারিয়ার' }
};

const groupHistory = {
  adda: [],
  cricket: [],
  anime: [],
  study: []
};

// Truth or Dare প্রশ্ন তালিকা (EN + BN)
const TOD_DATA = {
  en: {
    truth: [
      'What is the most embarrassing thing you have ever done?',
      'Have you ever lied to get out of plans with friends?',
      'What is a secret talent nobody knows about you?',
      'Who was your very first crush?',
      'What is the weirdest dream you still remember?',
      'If you could read one person’s mind for a day, who would it be?',
      'What is the last thing you searched on Google?',
      'Have you ever pretended to be sick to skip class or work?',
      'What is one habit you really want to quit?',
      'What is the funniest rumor you have heard about yourself?'
    ],
    dare: [
      'Type your next message with your eyes closed!',
      'Send a voice note humming your favorite song (or type the lyrics)!',
      'Describe your day using only 5 emojis.',
      'Write a 2-line poem about the stranger you are talking to.',
      'Give yourself a funny superhero name and explain your superpower.',
      'Type the next 3 messages without using the letter "e".',
      'Recommend a movie or song that everyone MUST watch/listen to.',
      'Tell a joke—if it is bad, you owe another one!'
    ]
  },
  bn: {
    truth: [
      'জীবনের সবচেয়ে বিব্রতকর ঘটনা কোনটা ছিল?',
      'বন্ধুদের সাথে দেখা না করার জন্য কখনো মিথ্যা অজুহাত দিয়েছো?',
      'তোমার এমন কোনো গোপন ট্যালেন্ট আছে যেটা কেউ জানে না?',
      'তোমার প্রথম ক্রাশ কে ছিল?',
      'সবচেয়ে অদ্ভুত কোন স্বপ্নটা এখনো মনে আছে?',
      'গুগলে শেষ কী সার্চ করেছো সত্যি করে বলো!',
      'ক্লাস বা অফিস ফাঁকি দেওয়ার জন্য কখনো অসুস্থতার ভান করেছো?',
      'তোমার কোন একটা অভ্যাস তুমি একদম বদলে ফেলতে চাও?',
      'রাত ৩টার সময় জেগে থাকলে সাধারণত কী করো?',
      'নিজের ব্যাপারে শোনা সবচেয়ে মজার গুজব কোনটা?'
    ],
    dare: [
      'চোখ বন্ধ করে পরের মেসেজটা টাইপ করে পাঠাও!',
      'শুধু ৫টা ইমোজি দিয়ে আজকের দিনটা বর্ণনা করো।',
      'সামনের স্ট্রেঞ্জারকে নিয়ে ২ লাইনের একটা মজার ছড়া লেখো!',
      'নিজের একটা মজার সুপারহিরো নাম আর সুপারপাওয়ার বলো।',
      'তোমার প্রিয় একটা গানের ২ লাইন লিখে পাঠাও (অথবা ভয়েসে গুনগুন করে শোনাও)!',
      'একটা জোকস বলো—হাসি না পেলে আরেকটা বলতে হবে!',
      'পরের ২টা মেসেজ একদম শুদ্ধ সাধু ভাষায় লেখো!'
    ]
  }
};

let roomCounter = 0;
let totalConnections = 0;
let totalMatches = 0;
let totalMessages = 0;

// English & Banglish 18+ / NSFW / Abusive words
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
    .replace(/(.)\1{1,}/g, '$1');
}

function containsBlockedContent(rawText) {
  const lower = rawText.toLowerCase();
  if (BN_BLOCKED_WORDS.some((w) => rawText.includes(w))) return true;
  if (enBlockedRegex.test(lower)) return true;

  const normalized = normalizeForCheck(rawText);
  if (enBlockedRegex.test(normalized)) return true;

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
  return socket.handshake.address || 'Unknown';
}

function lookupIpGeo(ip) {
  if (!ip || ip === 'Unknown' || ip.startsWith('127.') || ip.startsWith('::1') || ip.startsWith('192.168.')) {
    return;
  }
  if (ipGeoCache.has(ip)) return;

  ipGeoCache.set(ip, 'Locating...');

  const req = http.get(
    `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,countryCode,isp`,
    { timeout: 3500 },
    (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (parsed.status === 'success') {
            const loc = [parsed.city, parsed.countryCode].filter(Boolean).join(', ');
            const label = parsed.isp ? `${loc} · ${parsed.isp}` : loc || 'Unknown Location';
            ipGeoCache.set(ip, label);
          } else {
            ipGeoCache.set(ip, 'Location unavailable');
          }
          if (ipGeoCache.size > 500) {
            const firstKey = ipGeoCache.keys().next().value;
            ipGeoCache.delete(firstKey);
          }
          scheduleAdminPush();
        } catch (_) {
          ipGeoCache.set(ip, 'Location unavailable');
        }
      });
    }
  );

  req.on('error', () => {
    ipGeoCache.set(ip, 'Location unavailable');
  });
  req.on('timeout', () => {
    req.destroy();
    ipGeoCache.set(ip, 'Location unavailable');
  });
}

function parseDevice(ua = '') {
  let os = 'Other';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os/i.test(ua)) os = 'Mac';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/edg/i.test(ua)) browser = 'Edge';
  else if (/opr|opera/i.test(ua)) browser = 'Opera';
  else if (/fbav|fban/i.test(ua)) browser = 'FB App';
  else if (/instagram/i.test(ua)) browser = 'IG App';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';

  return `${os} · ${browser}`;
}

function addModLog(type, ip, device, detail) {
  moderationLogs.unshift({
    id: Date.now() + Math.random().toString(36).slice(2, 6),
    time: Date.now(),
    type,
    ip,
    device,
    detail: String(detail || '').slice(0, 140)
  });
  if (moderationLogs.length > 60) moderationLogs.pop();
  scheduleAdminPush();
}

function isIpBanned(ip) {
  const rec = ipReports.get(ip);
  return Boolean(rec && rec.bannedUntil && Date.now() < rec.bannedUntil);
}

// Group counts helper
function getGroupCounts() {
  const counts = {};
  for (const key of Object.keys(GROUP_ROOMS)) {
    const room = io.of('/').adapter.rooms.get(`group:${key}`);
    counts[key] = room ? room.size : 0;
  }
  return counts;
}

function broadcastGroupCounts() {
  io.of('/').emit('group_counts', getGroupCounts());
}

function removeFromPrivateRooms(socketId) {
  for (const [code, info] of privateRooms.entries()) {
    if (info.hostId === socketId) {
      privateRooms.delete(code);
    }
  }
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return privateRooms.has(code) ? generateRoomCode() : code;
}

function leaveGroupRoom(socket, notify = true) {
  const info = socketToGroup.get(socket.id);
  if (!info) return;

  const { roomKey, nickname } = info;
  socket.leave(`group:${roomKey}`);
  socketToGroup.delete(socket.id);

  const meta = userMeta.get(socket.id);
  if (meta && meta.status === 'group') {
    meta.status = 'idle';
    meta.roomId = null;
  }

  if (notify) {
    io.to(`group:${roomKey}`).emit('group_system', {
      type: 'leave',
      nickname,
      count: getGroupCounts()[roomKey]
    });
  }
  broadcastGroupCounts();
  scheduleAdminPush();
}

// Tic-Tac-Toe Win Checker
const TTT_WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function checkTttWinner(board) {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], winLine: line };
    }
  }
  if (board.every((cell) => cell !== '')) {
    return { winner: 'DRAW', winLine: null };
  }
  return { winner: null, winLine: null };
}

// Broadcast real user count (excluding /admin)
let lastBroadcastCount = -1;
setInterval(() => {
  const count = io.of('/').sockets.size;
  if (count !== lastBroadcastCount) {
    lastBroadcastCount = count;
    io.of('/').emit('online_count', count);
  }
}, 5000);

// Periodic memory cleanup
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
  for (const [code, info] of privateRooms.entries()) {
    if (now - info.createdAt > 20 * 60 * 1000) privateRooms.delete(code);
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

  const roomId = socketToRoom.get(socketId);
  if (roomId) {
    activeRooms.delete(roomId);
    voiceEnabledRooms.delete(roomId);
    photoEnabledRooms.delete(roomId);
    activeGames.delete(roomId);
    socketToRoom.delete(socketId);
    socketToRoom.delete(partnerId);
  }

  activePairs.delete(socketId);
  activePairs.delete(partnerId);
  strikeTracker.delete(socketId);
  strikeTracker.delete(partnerId);

  const metaA = userMeta.get(socketId);
  if (metaA) {
    metaA.status = 'idle';
    metaA.roomId = null;
  }

  const metaB = userMeta.get(partnerId);
  if (metaB) {
    metaB.status = 'idle';
    metaB.roomId = null;
  }

  if (notifyPartner) {
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('partner_disconnected');
    }
  }
  scheduleAdminPush();
}

function pairUsers(socketA, socketB, commonTags = [], isPrivate = false) {
  removeFromQueue(socketA.id);
  removeFromQueue(socketB.id);
  removeFromPrivateRooms(socketA.id);
  removeFromPrivateRooms(socketB.id);

  roomCounter += 1;
  const roomId = isPrivate ? `Private #${roomCounter}` : `Room #${roomCounter}`;

  activePairs.set(socketA.id, socketB.id);
  activePairs.set(socketB.id, socketA.id);
  socketToRoom.set(socketA.id, roomId);
  socketToRoom.set(socketB.id, roomId);
  strikeTracker.set(socketA.id, 0);
  strikeTracker.set(socketB.id, 0);
  totalMatches += 1;

  activeRooms.set(roomId, {
    id: roomId,
    userA: socketA.id,
    userB: socketB.id,
    commonTags,
    startedAt: Date.now(),
    messages: []
  });

  const metaA = userMeta.get(socketA.id);
  if (metaA) {
    metaA.status = 'chatting';
    metaA.roomId = roomId;
  }
  const metaB = userMeta.get(socketB.id);
  if (metaB) {
    metaB.status = 'chatting';
    metaB.roomId = roomId;
  }

  socketA.emit('matched', { commonTags, isPrivate });
  socketB.emit('matched', { commonTags, isPrivate });
  scheduleAdminPush();
}

function findMatch(socket, tags, allowRandomFallback = false) {
  if (!socket.connected || activePairs.has(socket.id)) return;

  let bestIndex = -1;
  let sharedTags = [];

  for (let i = 0; i < waitingQueue.length; i++) {
    const candidate = waitingQueue[i];
    if (candidate.socketId === socket.id) continue;

    const candidateSocket = io.of('/').sockets.get(candidate.socketId);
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
    const partnerSocket = io.of('/').sockets.get(matchEntry.socketId);
    if (partnerSocket) {
      pairUsers(socket, partnerSocket, sharedTags, false);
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

function kickSocketById(socketId, reason = 'Disconnected by moderator.') {
  const target = io.of('/').sockets.get(socketId);
  if (!target) return false;
  removeFromQueue(socketId);
  removeFromPrivateRooms(socketId);
  leaveGroupRoom(target, true);
  disconnectPair(socketId, true);
  target.emit('system_error', reason);
  setTimeout(() => target.disconnect(true), 200);
  return true;
}

function banIpAddress(ip, durationMinutes = 60, reason = 'Restricted by Admin') {
  const bannedUntil = Date.now() + durationMinutes * 60 * 1000;
  ipReports.set(ip, { count: 0, bannedUntil, reason });

  for (const [sid, meta] of userMeta.entries()) {
    if (meta.ip === ip) {
      kickSocketById(sid, `Restricted for ${durationMinutes} min by moderator.`);
    }
  }
  addModLog('BAN', ip, 'Admin Action', `Banned for ${durationMinutes} min (${reason})`);
}

// ==========================================
// MAIN CHAT NAMESPACE
// ==========================================
io.on('connection', (socket) => {
  const clientIp = getClientIp(socket);
  const device = parseDevice(socket.handshake.headers['user-agent']);

  lookupIpGeo(clientIp);

  totalConnections += 1;
  userMeta.set(socket.id, {
    socketId: socket.id,
    ip: clientIp,
    device,
    status: 'idle',
    roomId: null,
    tags: [],
    connectedAt: Date.now()
  });

  socket.emit('online_count', io.of('/').sockets.size);
  socket.emit('group_counts', getGroupCounts());
  scheduleAdminPush();

  // ------------------------------------------
  // 1-ON-1 RANDOM MATCHING
  // ------------------------------------------
  socket.on('find_stranger', (data = {}) => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('system_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    leaveGroupRoom(socket, true);
    removeFromPrivateRooms(socket.id);
    disconnectPair(socket.id, true);
    removeFromQueue(socket.id);

    const rawTags = Array.isArray(data.tags) ? data.tags : [];
    const cleanTags = [...new Set(
      rawTags
        .map((t) => String(t).trim().toLowerCase().slice(0, 20))
        .filter((t) => t && !containsBlockedContent(t))
    )].slice(0, 5);

    const meta = userMeta.get(socket.id);
    if (meta) {
      meta.status = 'searching';
      meta.tags = cleanTags;
    }

    socket.emit('searching');
    findMatch(socket, cleanTags, false);
    scheduleAdminPush();
  });

  // ------------------------------------------
  // PRIVATE ROOM (SECRET CODE)
  // ------------------------------------------
  socket.on('create_private_room', () => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('private_room_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    leaveGroupRoom(socket, true);
    disconnectPair(socket.id, true);
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);

    const code = generateRoomCode();
    privateRooms.set(code, { hostId: socket.id, createdAt: Date.now() });

    const meta = userMeta.get(socket.id);
    if (meta) {
      meta.status = 'searching';
      meta.roomId = `Private Wait (${code})`;
    }

    socket.emit('private_room_created', { code });
    scheduleAdminPush();
  });

  socket.on('join_private_room', (data = {}) => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('private_room_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    const code = String(data.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code || !privateRooms.has(code)) {
      socket.emit('private_room_error', 'Invalid or expired room code!');
      return;
    }

    const roomInfo = privateRooms.get(code);
    if (roomInfo.hostId === socket.id) {
      socket.emit('private_room_error', 'You cannot join your own room!');
      return;
    }

    const hostSocket = io.of('/').sockets.get(roomInfo.hostId);
    if (!hostSocket || !hostSocket.connected) {
      privateRooms.delete(code);
      socket.emit('private_room_error', 'Room host disconnected.');
      return;
    }

    leaveGroupRoom(socket, true);
    disconnectPair(socket.id, true);
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);
    privateRooms.delete(code);

    pairUsers(hostSocket, socket, [`🔐 ${code}`], true);
  });

  // ------------------------------------------
  // PUBLIC GROUP ROOMS
  // ------------------------------------------
  socket.on('join_group', (data = {}) => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('system_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    const roomKey = String(data.roomKey || '').trim().toLowerCase();
    if (!GROUP_ROOMS[roomKey]) return;

    disconnectPair(socket.id, true);
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);
    leaveGroupRoom(socket, true);

    let nickname = String(data.nickname || '').trim().slice(0, 18);
    if (!nickname || containsBlockedContent(nickname) || linkRegex.test(nickname)) {
      nickname = `Guest_${Math.floor(100 + Math.random() * 900)}`;
    }

    socket.join(`group:${roomKey}`);
    socketToGroup.set(socket.id, { roomKey, nickname });

    const meta = userMeta.get(socket.id);
    if (meta) {
      meta.status = 'group';
      meta.roomId = `Group: ${GROUP_ROOMS[roomKey].nameEn}`;
    }

    const count = getGroupCounts()[roomKey];
    socket.emit('group_joined', {
      roomKey,
      nickname,
      count,
      history: groupHistory[roomKey] || []
    });

    socket.to(`group:${roomKey}`).emit('group_system', {
      type: 'join',
      nickname,
      count
    });

    broadcastGroupCounts();
    scheduleAdminPush();
  });

  socket.on('leave_group', () => {
    leaveGroupRoom(socket, true);
  });

  socket.on('send_group_message', (data = {}) => {
    if (isIpBanned(clientIp)) {
      kickSocketById(socket.id, 'Your access is temporarily restricted.');
      return;
    }

    const info = socketToGroup.get(socket.id);
    if (!info) return;

    const now = Date.now();
    const last = lastMessageTime.get(socket.id) || 0;
    if (now - last < 450) return;
    lastMessageTime.set(socket.id, now);

    const flood = floodTracker.get(socket.id) || { count: 0, windowStart: now };
    if (now - flood.windowStart > 10000) {
      flood.count = 1;
      flood.windowStart = now;
    } else {
      flood.count += 1;
    }
    floodTracker.set(socket.id, flood);

    if (flood.count > 10) {
      socket.emit('group_warning', 'Slow down! Please avoid spamming.');
      return;
    }

    const rawText = String(data.text || '').trim().slice(0, 600);
    if (!rawText) return;

    if (linkRegex.test(rawText)) {
      socket.emit('group_warning', 'Links are blocked for safety.');
      addModLog('LINK', clientIp, device, `[Group] Blocked link: "${rawText.slice(0, 60)}"`);
      return;
    }

    if (containsBlockedContent(rawText)) {
      const strikes = (strikeTracker.get(socket.id) || 0) + 1;
      strikeTracker.set(socket.id, strikes);
      addModLog('NSFW', clientIp, device, `[Group] Strike ${strikes}/3 — "${rawText.slice(0, 50)}"`);
      if (strikes >= 3) {
        leaveGroupRoom(socket, true);
        socket.emit('group_kicked', 'Removed from group due to repeated inappropriate words.');
      } else {
        socket.emit('group_warning', `18+ or inappropriate words are not allowed! (Warning ${strikes}/3)`);
      }
      return;
    }

    let replyTo = null;
    if (data.replyTo && typeof data.replyTo.text === 'string') {
      replyTo = {
        nickname: String(data.replyTo.nickname || 'User').slice(0, 18),
        text: String(data.replyTo.text).trim().slice(0, 100)
      };
    }

    totalMessages += 1;

    const payload = {
      id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      nickname: info.nickname,
      text: rawText,
      replyTo,
      time: now
    };

    const hist = groupHistory[info.roomKey];
    if (hist) {
      hist.push(payload);
      if (hist.length > 35) hist.shift();
    }

    liveFeed.unshift({
      time: now,
      roomId: `Group:${info.roomKey}`,
      senderLabel: info.nickname,
      ip: clientIp,
      device,
      text: rawText
    });
    if (liveFeed.length > 80) liveFeed.pop();

    io.to(`group:${info.roomKey}`).emit('group_message', payload);
    scheduleAdminPush();
  });

  // ------------------------------------------
  // 1-ON-1 TEXT MESSAGE (WITH REPLY SUPPORT)
  // ------------------------------------------
  socket.on('send_message', (data = {}) => {
    if (isIpBanned(clientIp)) {
      kickSocketById(socket.id, 'Your access is temporarily restricted.');
      return;
    }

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
      if (flood.count === 13) {
        addModLog('SPAM', clientIp, device, 'Flood/spam rate limit triggered');
      }
      return;
    }

    const rawText = String(data.text || '').trim().slice(0, 1000);
    if (!rawText) return;

    if (linkRegex.test(rawText)) {
      socket.emit('warning_msg', 'Links are blocked for safety.');
      addModLog('LINK', clientIp, device, `Blocked link: "${rawText.slice(0, 60)}"`);
      return;
    }

    if (containsBlockedContent(rawText)) {
      const strikes = (strikeTracker.get(socket.id) || 0) + 1;
      strikeTracker.set(socket.id, strikes);
      addModLog('NSFW', clientIp, device, `Strike ${strikes}/3 — "${rawText.slice(0, 50)}"`);

      if (strikes >= 3) {
        socket.emit('system_error', 'Chat ended due to repeated 18+ / inappropriate words.');
        disconnectPair(socket.id, true);
      } else {
        socket.emit('warning_msg', `18+ or inappropriate words are not allowed! (Warning ${strikes}/3)`);
      }
      return;
    }

    let senderReply = null;
    let partnerReply = null;
    if (data.replyTo && typeof data.replyTo.text === 'string' && data.replyTo.text.trim()) {
      const rText = data.replyTo.text.trim().slice(0, 120);
      const targetOwner = data.replyTo.owner === 'you' ? 'you' : 'stranger';
      senderReply = { owner: targetOwner, text: rText };
      partnerReply = { owner: targetOwner === 'you' ? 'stranger' : 'you', text: rText };
    }

    totalMessages += 1;

    const roomId = socketToRoom.get(socket.id) || 'Room';
    const room = activeRooms.get(roomId);
    const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
    const msgEntry = {
      time: now,
      roomId,
      senderLabel,
      ip: clientIp,
      device,
      text: rawText
    };

    if (room) {
      room.messages.push(msgEntry);
      if (room.messages.length > 40) room.messages.shift();
    }

    liveFeed.unshift(msgEntry);
    if (liveFeed.length > 80) liveFeed.pop();

    socket.emit('message_sent', { text: rawText, replyTo: senderReply });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_message', { text: rawText, replyTo: partnerReply });
    }
    scheduleAdminPush();
  });

  // ------------------------------------------
  // TRUTH OR DARE (DEFAULT + CUSTOM)
  // ------------------------------------------
  socket.on('trigger_tod', (data = {}) => {
    if (isIpBanned(clientIp)) {
      kickSocketById(socket.id, 'Your access is temporarily restricted.');
      return;
    }

    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;

    const now = Date.now();
    const last = lastMessageTime.get(socket.id) || 0;
    if (now - last < 1200) return;
    lastMessageTime.set(socket.id, now);

    const langKey = data.lang === 'bn' ? 'bn' : 'en';
    const mode = data.mode === 'truth' || data.mode === 'dare'
      ? data.mode
      : (Math.random() < 0.5 ? 'truth' : 'dare');

    const customText = typeof data.customText === 'string' ? data.customText.trim().slice(0, 180) : '';
    let prompt = '';
    let isCustom = false;

    if (customText) {
      if (linkRegex.test(customText)) {
        socket.emit('warning_msg', 'Links are blocked for safety.');
        addModLog('LINK', clientIp, device, `[Custom T/D] Blocked link: "${customText.slice(0, 60)}"`);
        return;
      }

      if (containsBlockedContent(customText)) {
        const strikes = (strikeTracker.get(socket.id) || 0) + 1;
        strikeTracker.set(socket.id, strikes);
        addModLog('NSFW', clientIp, device, `[Custom T/D] Strike ${strikes}/3 — "${customText.slice(0, 50)}"`);
        if (strikes >= 3) {
          socket.emit('system_error', 'Chat ended due to repeated 18+ / inappropriate words.');
          disconnectPair(socket.id, true);
        } else {
          socket.emit('warning_msg', `18+ or inappropriate words are not allowed! (Warning ${strikes}/3)`);
        }
        return;
      }

      prompt = customText;
      isCustom = true;

      const roomId = socketToRoom.get(socket.id) || 'Room';
      const room = activeRooms.get(roomId);
      const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
      const msgEntry = {
        time: now,
        roomId,
        senderLabel,
        ip: clientIp,
        device,
        text: `[Custom ${mode.toUpperCase()}] ${prompt}`
      };
      if (room) {
        room.messages.push(msgEntry);
        if (room.messages.length > 40) room.messages.shift();
      }
      liveFeed.unshift(msgEntry);
      if (liveFeed.length > 80) liveFeed.pop();
      scheduleAdminPush();
    } else {
      const pool = TOD_DATA[langKey][mode];
      prompt = pool[Math.floor(Math.random() * pool.length)];
    }

    socket.emit('tod_prompt', { mode, prompt, by: 'you', isCustom });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('tod_prompt', { mode, prompt, by: 'stranger', isCustom });
    }
  });

  // ------------------------------------------
  // MINI-GAME: TIC-TAC-TOE (❌⭕)
  // ------------------------------------------
  socket.on('ttt_invite', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('ttt_invite_received');
    }
  });

  socket.on('ttt_accept', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    const game = {
      board: Array(9).fill(''),
      xPlayer: partnerId,
      oPlayer: socket.id,
      turn: partnerId
    };
    activeGames.set(roomId, game);

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('ttt_start', { board: game.board, yourSymbol: 'X', yourTurn: true });
    }
    socket.emit('ttt_start', { board: game.board, yourSymbol: 'O', yourTurn: false });
  });

  socket.on('ttt_decline', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('ttt_declined');
    }
  });

  socket.on('ttt_move', (data = {}) => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    const game = activeGames.get(roomId);
    if (!game || game.turn !== socket.id) return;

    const idx = Number(data.index);
    if (!Number.isInteger(idx) || idx < 0 || idx > 8 || game.board[idx] !== '') return;

    const symbol = game.xPlayer === socket.id ? 'X' : 'O';
    game.board[idx] = symbol;

    const { winner, winLine } = checkTttWinner(game.board);
    game.turn = winner ? null : partnerId;

    const partnerSocket = io.of('/').sockets.get(partnerId);
    socket.emit('ttt_update', {
      board: game.board,
      yourTurn: false,
      winner,
      winLine
    });
    if (partnerSocket) {
      partnerSocket.emit('ttt_update', {
        board: game.board,
        yourTurn: !winner,
        winner,
        winLine
      });
    }
  });

  socket.on('ttt_rematch', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    const game = {
      board: Array(9).fill(''),
      xPlayer: socket.id,
      oPlayer: partnerId,
      turn: socket.id
    };
    activeGames.set(roomId, game);

    socket.emit('ttt_start', { board: game.board, yourSymbol: 'X', yourTurn: true });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('ttt_start', { board: game.board, yourSymbol: 'O', yourTurn: false });
    }
  });

  socket.on('ttt_close', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (roomId) activeGames.delete(roomId);
    if (partnerId) {
      const partnerSocket = io.of('/').sockets.get(partnerId);
      if (partnerSocket) partnerSocket.emit('ttt_closed');
    }
  });

  // ------------------------------------------
  // VOICE MESSAGE EVENTS (PERMISSION GATED)
  // ------------------------------------------
  socket.on('voice_request', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    if (voiceEnabledRooms.has(roomId)) {
      socket.emit('voice_accepted');
      return;
    }

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('voice_request_received');
    }
  });

  socket.on('voice_accept', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    voiceEnabledRooms.add(roomId);
    socket.emit('voice_accepted');

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('voice_accepted');
    }
  });

  socket.on('voice_decline', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('voice_declined');
    }
  });

  socket.on('send_voice', (data = {}) => {
    if (isIpBanned(clientIp)) {
      kickSocketById(socket.id, 'Your access is temporarily restricted.');
      return;
    }

    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    if (!voiceEnabledRooms.has(roomId)) {
      socket.emit('warning_msg', 'ভয়েস পাঠাতে আগে পারমিশন নিতে হবে!');
      return;
    }

    const now = Date.now();
    const last = lastMessageTime.get(socket.id) || 0;
    if (now - last < 1200) return;
    lastMessageTime.set(socket.id, now);

    const audio = typeof data.audio === 'string' ? data.audio : '';
    if (!audio.startsWith('data:audio/') || audio.length > 1.5e6) {
      socket.emit('warning_msg', 'ভয়েস মেসেজটি অনেক বড়! একটু ছোট করে পাঠাও।');
      return;
    }

    const duration = typeof data.duration === 'number' ? Math.min(Math.max(Math.round(data.duration), 1), 60) : 0;

    totalMessages += 1;

    const room = activeRooms.get(roomId);
    const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
    const msgEntry = {
      time: now,
      roomId,
      senderLabel,
      ip: clientIp,
      device,
      text: `🎤 [Voice Message${duration ? ` ${duration}s` : ''}]`
    };

    if (room) {
      room.messages.push(msgEntry);
      if (room.messages.length > 40) room.messages.shift();
    }

    liveFeed.unshift(msgEntry);
    if (liveFeed.length > 80) liveFeed.pop();

    socket.emit('voice_sent', { audio, duration });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_voice', { audio, duration });
    }
    scheduleAdminPush();
  });

  // ------------------------------------------
  // PHOTO SHARING EVENTS (PERMISSION GATED)
  // ------------------------------------------
  socket.on('photo_request', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    if (photoEnabledRooms.has(roomId)) {
      socket.emit('photo_accepted');
      return;
    }

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('photo_request_received');
    }
  });

  socket.on('photo_accept', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    photoEnabledRooms.add(roomId);
    socket.emit('photo_accepted');

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('photo_accepted');
    }
  });

  socket.on('photo_decline', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('photo_declined');
    }
  });

  socket.on('send_photo', (data = {}) => {
    if (isIpBanned(clientIp)) {
      kickSocketById(socket.id, 'Your access is temporarily restricted.');
      return;
    }

    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    if (!photoEnabledRooms.has(roomId)) {
      socket.emit('warning_msg', 'ছবি পাঠাতে আগে পারমিশন নিতে হবে!');
      return;
    }

    const now = Date.now();
    const last = lastMessageTime.get(socket.id) || 0;
    if (now - last < 1500) return;
    lastMessageTime.set(socket.id, now);

    const image = typeof data.image === 'string' ? data.image : '';
    if (!image.startsWith('data:image/') || image.length > 2.2e6) {
      socket.emit('warning_msg', 'ছবিটি অনেক বড়! একটু ছোট ছবি পাঠাও।');
      return;
    }

    const viewOnce = Boolean(data.viewOnce);

    totalMessages += 1;

    const room = activeRooms.get(roomId);
    const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
    const msgEntry = {
      time: now,
      roomId,
      senderLabel,
      ip: clientIp,
      device,
      text: `📷 [Photo${viewOnce ? ' · View Once' : ''}]`
    };

    if (room) {
      room.messages.push(msgEntry);
      if (room.messages.length > 40) room.messages.shift();
    }

    liveFeed.unshift(msgEntry);
    if (liveFeed.length > 80) liveFeed.pop();

    socket.emit('photo_sent', { image, viewOnce });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_photo', { image, viewOnce });
    }
    scheduleAdminPush();
  });

  socket.on('typing', (isTyping) => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('partner_typing', Boolean(isTyping));
    }
  });

  socket.on('messages_seen', () => {
    const partnerId = activePairs.get(socket.id);
    if (partnerId) {
      io.to(partnerId).emit('partner_seen');
    }
  });

  socket.on('user_presence', (isAway) => {
    const partnerId = activePairs.get(socket.id);
    if (partnerId) {
      io.to(partnerId).emit('partner_presence', Boolean(isAway));
    }
  });

  socket.on('react_message', ({ owner, seq, emoji }) => {
    const partnerId = activePairs.get(socket.id);
    if (partnerId && (owner === 'you' || owner === 'stranger') && typeof seq === 'number' && typeof emoji === 'string') {
      io.to(partnerId).emit('partner_reaction', { owner, seq, emoji: emoji.slice(0, 8) });
    }
  });

  socket.on('stop_chat', () => {
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);
    disconnectPair(socket.id, true);
    const meta = userMeta.get(socket.id);
    if (meta) {
      meta.status = 'idle';
      meta.roomId = null;
    }
    scheduleAdminPush();
  });

  socket.on('report_partner', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      const partnerIp = getClientIp(partnerSocket);
      const partnerMeta = userMeta.get(partnerId);
      const prev = ipReports.get(partnerIp) || { count: 0, bannedUntil: 0 };
      prev.count += 1;

      addModLog(
        'REPORT',
        partnerIp,
        partnerMeta ? partnerMeta.device : 'Unknown',
        `Reported by stranger (Total reports: ${prev.count})`
      );

      if (prev.count >= 3) {
        prev.bannedUntil = Date.now() + 15 * 60 * 1000;
        prev.count = 0;
        prev.reason = 'Auto-ban (3 user reports)';
        addModLog('BAN', partnerIp, 'Auto-Mod', 'Auto-banned 15 min after 3 reports');
      }
      ipReports.set(partnerIp, prev);
    }

    disconnectPair(socket.id, true);
  });

  socket.on('disconnect', () => {
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);
    leaveGroupRoom(socket, true);
    disconnectPair(socket.id, true);
    lastMessageTime.delete(socket.id);
    floodTracker.delete(socket.id);
    strikeTracker.delete(socket.id);
    userMeta.delete(socket.id);
    scheduleAdminPush();
  });
});

// ==========================================
// SECRET ADMIN NAMESPACE (/admin)
// ==========================================
const adminNs = io.of('/admin');

adminNs.use((socket, next) => {
  const adminPass = process.env.ADMIN_PASSWORD;
  if (!adminPass) {
    return next(new Error('ADMIN_PASSWORD is not set on Render yet.'));
  }
  const provided = socket.handshake.auth && socket.handshake.auth.password;
  if (provided && provided === adminPass) {
    return next();
  }
  return next(new Error('Wrong password!'));
});

function buildAdminSnapshot() {
  const now = Date.now();
  const users = [];
  const tagCounts = {};

  for (const meta of userMeta.values()) {
    users.push({
      socketId: meta.socketId,
      ip: meta.ip,
      location: ipGeoCache.get(meta.ip) || 'Unknown',
      device: meta.device,
      status: meta.status,
      roomId: meta.roomId,
      tags: meta.tags,
      strikes: strikeTracker.get(meta.socketId) || 0,
      connectedAt: meta.connectedAt
    });
    meta.tags.forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  }

  const rooms = [];
  for (const room of activeRooms.values()) {
    const mA = userMeta.get(room.userA);
    const mB = userMeta.get(room.userB);
    rooms.push({
      id: room.id,
      startedAt: room.startedAt,
      commonTags: room.commonTags,
      userA: mA ? { ip: mA.ip, device: mA.device, location: ipGeoCache.get(mA.ip) || '' } : null,
      userB: mB ? { ip: mB.ip, device: mB.device, location: ipGeoCache.get(mB.ip) || '' } : null,
      messages: room.messages
    });
  }

  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  const bannedIps = [];
  for (const [ip, rec] of ipReports.entries()) {
    if (rec.bannedUntil && rec.bannedUntil > now) {
      bannedIps.push({
        ip,
        minsLeft: Math.ceil((rec.bannedUntil - now) / 60000),
        reason: rec.reason || 'Restricted'
      });
    }
  }

  return {
    stats: {
      online: io.of('/').sockets.size,
      activePairs: Math.floor(activePairs.size / 2),
      waiting: waitingQueue.length,
      bannedCount: bannedIps.length,
      totalConnections,
      totalMatches,
      totalMessages,
      uptimeMins: Math.floor(process.uptime() / 60)
    },
    topTags,
    users,
    rooms,
    liveFeed,
    bannedIps,
    logs: moderationLogs
  };
}

let pushTimer = null;
function pushAdminState() {
  if (adminNs.sockets.size > 0) {
    adminNs.emit('admin_state', buildAdminSnapshot());
  }
}

function scheduleAdminPush() {
  if (adminNs.sockets.size === 0 || pushTimer) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    pushAdminState();
  }, 350);
}

setInterval(pushAdminState, 3000);

adminNs.on('connection', (socket) => {
  socket.emit('admin_state', buildAdminSnapshot());

  socket.on('kick_user', ({ socketId }) => {
    if (socketId) {
      kickSocketById(socketId, 'You were disconnected by a moderator.');
      pushAdminState();
    }
  });

  socket.on('ban_ip', ({ ip, minutes = 60 }) => {
    if (ip && ip !== 'Unknown') {
      const mins = Math.max(5, Math.min(Number(minutes) || 60, 1440));
      banIpAddress(ip, mins, 'Manual Admin Ban');
      pushAdminState();
    }
  });

  socket.on('unban_ip', ({ ip }) => {
    if (ip && ipReports.has(ip)) {
      ipReports.delete(ip);
      addModLog('BAN', ip, 'Admin Action', 'IP unbanned manually');
      pushAdminState();
    }
  });

  socket.on('clear_logs', () => {
    moderationLogs.length = 0;
    pushAdminState();
  });

  socket.on('clear_feed', () => {
    liveFeed.length = 0;
    pushAdminState();
  });
});

server.listen(PORT, () => {
  console.log(`GolpoGhor server running on port ${PORT}`);
});
