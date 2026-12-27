const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const path = require('path');
const webpush = require('web-push');

const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || '';
const pushReady = Boolean(VAPID_PUBLIC && VAPID_PRIVATE);
if (pushReady) {
  webpush.setVapidDetails('mailto:admin@golpoghor.com', VAPID_PUBLIC, VAPID_PRIVATE);
}

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  transports: ['websocket', 'polling'],
  pingTimeout: 20000,
  pingInterval: 25000,
  maxHttpBufferSize: 3e6
});

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;

app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'allow' }));

app.get('/ping', (req, res) => res.status(200).send('OK'));
app.get('/vapid-public-key', (req, res) => res.json({ key: VAPID_PUBLIC }));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

// ==========================================
// MONGODB SCHEMAS (USERS, DM, STREAKS, CONFESSIONS)
// ==========================================
let dbReady = false;
const NOTE_TTL_MS = 24 * 60 * 60 * 1000;
const VALID_MOODS = new Set(['bored', 'latenight', 'advice', 'funny']);
const VALID_CONFESSION_TAGS = new Set(['Story', 'Crush', 'Advice', 'Funny', 'Secret']);
const VALID_CONFESSION_REACTS = new Set(['heart', 'laugh', 'hug', 'shock']);

const userSchema = new mongoose.Schema({
  guestId: { type: String, unique: true, required: true },
  recoveryCode: { type: String, unique: true, sparse: true },
  nickname: { type: String, default: 'Guest' },
  avatar: { type: String, default: '' },
  note: { type: String, default: '' },
  noteUpdatedAt: { type: Date, default: null },
  friends: [{ type: String }],
  blocked: [{ type: String }],
  pushSubscriptions: [{ type: mongoose.Schema.Types.Mixed }],
  incomingRequests: [{ fromId: String, fromNick: String, at: { type: Date, default: Date.now } }],
  outgoingRequests: [{ toId: String }],
  lastSeen: { type: Date, default: Date.now }
});

const dmSchema = new mongoose.Schema({
  pairKey: { type: String, index: true },
  fromId: String,
  toId: String,
  type: { type: String, default: 'text' },
  text: String,
  media: { type: String, default: '' },
  duration: { type: Number, default: 0 },
  replyTo: { type: mongoose.Schema.Types.Mixed, default: null },
  reactions: { type: mongoose.Schema.Types.Mixed, default: {} },
  unsent: { type: Boolean, default: false },
  delivered: { type: Boolean, default: false },
  seen: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const streakSchema = new mongoose.Schema({
  pairKey: { type: String, unique: true, required: true },
  count: { type: Number, default: 0 },
  lastStreakDate: { type: String, default: '' },
  todayDate: { type: String, default: '' },
  todaySenders: [{ type: String }]
});

const confessionSchema = new mongoose.Schema({
  tag: { type: String, default: 'Story' },
  text: { type: String, required: true },
  reactions: { type: mongoose.Schema.Types.Mixed, default: {} },
  comments: [{
    id: String,
    text: String,
    createdAt: { type: Date, default: Date.now }
  }],
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.models.User || mongoose.model('User', userSchema);
const DirectMessage = mongoose.models.DirectMessage || mongoose.model('DirectMessage', dmSchema);
const FriendStreak = mongoose.models.FriendStreak || mongoose.model('FriendStreak', streakSchema);
const Confession = mongoose.models.Confession || mongoose.model('Confession', confessionSchema);

const activeSocketsByGuest = new Map();
const socketToGuest = new Map();
const lastConfessionTime = new Map();

function makePairKey(a, b) {
  return [String(a).trim(), String(b).trim()].sort().join('__');
}

function getBdDateStr(offsetDays = 0) {
  const ms = Date.now() + 6 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}

function generateRecoveryCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let p1 = '';
  let p2 = '';
  for (let i = 0; i < 4; i++) {
    p1 += chars[Math.floor(Math.random() * chars.length)];
    p2 += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GG-${p1}-${p2}`;
}

async function createUniqueRecoveryCode() {
  for (let i = 0; i < 8; i++) {
    const code = generateRecoveryCode();
    const exists = await User.exists({ recoveryCode: code });
    if (!exists) return code;
  }
  return `GG-${Date.now().toString(36).toUpperCase().slice(-8)}`;
}

async function updateFriendStreak(fromId, toId) {
  if (!dbReady || !fromId || !toId) return;
  try {
    const pairKey = makePairKey(fromId, toId);
    const today = getBdDateStr(0);
    const yesterday = getBdDateStr(-1);

    let rec = await FriendStreak.findOne({ pairKey });
    if (!rec) {
      rec = new FriendStreak({ pairKey, count: 0, lastStreakDate: '', todayDate: today, todaySenders: [fromId] });
      await rec.save();
      return;
    }

    if (rec.todayDate !== today) {
      rec.todayDate = today;
      rec.todaySenders = [fromId];
    } else if (!rec.todaySenders.includes(fromId)) {
      rec.todaySenders.push(fromId);
    }

    if (rec.todaySenders.includes(fromId) && rec.todaySenders.includes(toId) && rec.lastStreakDate !== today) {
      rec.count = rec.lastStreakDate === yesterday ? (rec.count || 0) + 1 : 1;
      rec.lastStreakDate = today;
    }
    await rec.save();
  } catch (err) {
    console.error('Streak update error:', err.message);
  }
}

function getEffectiveStreak(rec) {
  if (!rec || !rec.count) return { streak: 0, streakPending: false };
  const today = getBdDateStr(0);
  const yesterday = getBdDateStr(-1);
  if (rec.lastStreakDate === today) return { streak: rec.count, streakPending: false };
  if (rec.lastStreakDate === yesterday) return { streak: rec.count, streakPending: true };
  return { streak: 0, streakPending: false };
}

function formatConfessionDoc(doc, viewerGuestId = '') {
  const reactMap = (doc && doc.reactions) || {};
  const counts = { heart: 0, laugh: 0, hug: 0, shock: 0 };
  for (const val of Object.values(reactMap)) {
    if (counts[val] !== undefined) counts[val] += 1;
  }
  return {
    id: String(doc._id),
    tag: doc.tag || 'Story',
    text: doc.text || '',
    counts,
    myReaction: viewerGuestId ? (reactMap[viewerGuestId] || '') : '',
    comments: (doc.comments || []).slice(-30).map((c) => ({
      id: c.id || String(c._id || ''),
      text: c.text || '',
      createdAt: c.createdAt
    })),
    createdAt: doc.createdAt
  };
}

function isGuestOnline(guestId) {
  const set = activeSocketsByGuest.get(guestId);
  return !!(set && set.size > 0);
}

function emitToGuest(guestId, event, payload) {
  const set = activeSocketsByGuest.get(guestId);
  if (!set) return;
  for (const sid of set) io.to(sid).emit(event, payload);
}

async function sendPushToGuest(targetGuestId, title, body) {
  if (!dbReady || !pushReady || !targetGuestId) return;
  try {
    const user = await User.findOne({ guestId: targetGuestId }).lean();
    const subs = (user && user.pushSubscriptions) || [];
    if (!subs.length) return;

    const payload = JSON.stringify({ title, body, url: '/' });
    const deadEndpoints = [];

    await Promise.all(subs.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, payload);
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) deadEndpoints.push(sub.endpoint);
      }
    }));

    if (deadEndpoints.length) {
      await User.updateOne(
        { guestId: targetGuestId },
        { $pull: { pushSubscriptions: { endpoint: { $in: deadEndpoints } } } }
      );
    }
  } catch (err) {
    console.error('Push send error:', err.message);
  }
}

function getActiveNote(userDoc) {
  if (!userDoc || !userDoc.note || !userDoc.noteUpdatedAt) return '';
  if (Date.now() - new Date(userDoc.noteUpdatedAt).getTime() > NOTE_TTL_MS) return '';
  return userDoc.note;
}

function formatDmDoc(doc) {
  const unsent = Boolean(doc.unsent);
  return {
    id: String(doc._id),
    fromId: doc.fromId,
    toId: doc.toId,
    type: doc.type || 'text',
    text: unsent ? 'Message unsent' : (doc.text || ''),
    media: unsent ? '' : (doc.media || ''),
    duration: Number(doc.duration) || 0,
    replyTo: unsent ? null : (doc.replyTo || null),
    reactions: unsent ? {} : (doc.reactions || {}),
    unsent,
    seen: Boolean(doc.seen),
    createdAt: doc.createdAt
  };
}

function isBlockedEitherWay(userA, userB) {
  if (!userA || !userB) return false;
  return Boolean((userA.blocked || []).includes(userB.guestId) || (userB.blocked || []).includes(userA.guestId));
}

async function ensureGuestUser(guestId, nickname, avatar) {
  if (!dbReady || !guestId) return null;
  const cleanId = String(guestId).trim().slice(0, 64);
  if (!cleanId) return null;
  const update = { lastSeen: new Date() };
  if (nickname) {
    const cleanNick = String(nickname).trim().slice(0, 18);
    if (cleanNick && !containsBlockedContent(cleanNick) && !linkRegex.test(cleanNick)) {
      update.nickname = cleanNick;
    }
  }
  if (typeof avatar === 'string') {
    update.avatar = avatar.trim().slice(0, 8);
  }
  let user = await User.findOneAndUpdate(
    { guestId: cleanId },
    {
      $set: update,
      $setOnInsert: {
        guestId: cleanId,
        friends: [],
        blocked: [],
        pushSubscriptions: [],
        incomingRequests: [],
        outgoingRequests: [],
        note: '',
        noteUpdatedAt: null
      }
    },
    { upsert: true, new: true }
  );
  if (user && !user.recoveryCode) {
    const code = await createUniqueRecoveryCode();
    const updated = await User.findOneAndUpdate(
      { guestId: cleanId, $or: [{ recoveryCode: { $exists: false } }, { recoveryCode: null }, { recoveryCode: '' }] },
      { $set: { recoveryCode: code } },
      { new: true }
    );
    user = updated || (await User.findOne({ guestId: cleanId })) || user;
  }
  return user;
}

async function pushFriendsPayload(guestId) {
  if (!dbReady || !guestId) return;
  const set = activeSocketsByGuest.get(guestId);
  if (!set || set.size === 0) return;

  const user = await User.findOne({ guestId }).lean();
  if (!user) return;

  const friendIds = user.friends || [];
  const friendDocs = friendIds.length ? await User.find({ guestId: { $in: friendIds } }).lean() : [];
  const docMap = new Map(friendDocs.map((d) => [d.guestId, d]));

  const pairKeys = friendIds.map((fid) => makePairKey(guestId, fid));
  const streakDocs = pairKeys.length ? await FriendStreak.find({ pairKey: { $in: pairKeys } }).lean() : [];
  const streakMap = new Map(streakDocs.map((s) => [s.pairKey, s]));

  const friendsList = await Promise.all(
    friendIds.map(async (fid) => {
      const fdoc = docMap.get(fid);
      const pk = makePairKey(guestId, fid);
      const unreadCount = await DirectMessage.countDocuments({ fromId: fid, toId: guestId, seen: false });
      const lastMsg = await DirectMessage.findOne({ pairKey: pk }).sort({ createdAt: -1 }).lean();
      const { streak, streakPending } = getEffectiveStreak(streakMap.get(pk));

      return {
        guestId: fid,
        nickname: (fdoc && fdoc.nickname) || 'Friend',
        avatar: (fdoc && fdoc.avatar) || '',
        note: getActiveNote(fdoc),
        online: isGuestOnline(fid),
        lastSeen: fdoc ? fdoc.lastSeen : null,
        unreadCount,
        streak,
        streakPending,
        lastMessage: lastMsg ? (lastMsg.unsent ? 'Message unsent' : lastMsg.text) : '',
        lastMessageAt: lastMsg ? new Date(lastMsg.createdAt).getTime() : 0
      };
    })
  );

  friendsList.sort((a, b) => {
    if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
    if (b.lastMessageAt !== a.lastMessageAt) return b.lastMessageAt - a.lastMessageAt;
    return Number(b.online) - Number(a.online);
  });

  const payload = {
    friends: friendsList,
    incomingRequests: user.incomingRequests || [],
    outgoingRequests: (user.outgoingRequests || []).map((r) => r.toId),
    myNote: getActiveNote(user),
    myAvatar: user.avatar || '',
    blocked: user.blocked || [],
    recoveryCode: user.recoveryCode || ''
  };

  for (const sid of set) io.to(sid).emit('friends_sync', payload);
}

async function broadcastPresenceToFriends(guestId) {
  if (!dbReady || !guestId) return;
  const user = await User.findOne({ guestId }).lean();
  if (!user || !user.friends) return;
  for (const fid of user.friends) await pushFriendsPayload(fid);
}

let waitingQueue = [];
const lastPartners = new Map();
const talkAgainPending = new Set();
let msgCounter = 0;

const activePairs = new Map();
const socketToRoom = new Map();
const activeRooms = new Map();
const voiceEnabledRooms = new Set();
const photoEnabledRooms = new Set();
const activeGames = new Map();
const privateRooms = new Map();
const socketToGroup = new Map();
const lastMessageTime = new Map();
const floodTracker = new Map();
const strikeTracker = new Map();
const ipReports = new Map();
const userMeta = new Map();
const ipGeoCache = new Map();
const ipCountryCache = new Map();
const moderationLogs = [];
const liveFeed = [];

const GROUP_ROOMS = {
  adda: { key: 'adda', nameEn: 'Late Night Adda', nameBn: 'রাতের আড্ডা' },
  cricket: { key: 'cricket', nameEn: 'Cricket Fan Club', nameBn: 'ক্রিকেট আড্ডা' },
  anime: { key: 'anime', nameEn: 'Anime & Manga', nameBn: 'অ্যানিমে জোন' },
  study: { key: 'study', nameEn: 'Study & Career', nameBn: 'পড়াশোনা ও ক্যারিয়ার' }
};
const customGroupRooms = new Map();
const groupHistory = { adda: [], cricket: [], anime: [], study: [] };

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
      'জীবনের সবচেয়ে বিব্রতকর ঘটনা কোনটা ছিল?',
      'বন্ধুদের সাথে দেখা না করার জন্য কখনো মিথ্যা অজুহাত দিয়েছো?',
      'তোমার এমন কোনো গোপন ট্যালেন্ট আছে যেটা কেউ জানে না?',
      'তোমার প্রথম ক্রাশ কে ছিল?',
      'সবচেয়ে অদ্ভুত কোন স্বপ্নটা এখনো মনে আছে?',
      'গুগলে শেষ কী সার্চ করেছো সত্যি করে বলো!',
      'ক্লাস বা অফিস ফাঁকি দেওয়ার জন্য কখনো অসুস্থতার ভান করেছো?',
      'তোমার কোন একটা অভ্যাস তুমি একদম বদলে ফেলতে চাও?',
      'রাত ৩টার সময় জেগে থাকলে সাধারণত কী করো?',
      'নিজের ব্যাপারে শোনা সবচেয়ে মজার গুজব কোনটা?'
    ],
    dare: [
      'চোখ বন্ধ করে পরের মেসেজটা টাইপ করে পাঠাও!',
      'শুধু ৫টা ইমোজি দিয়ে আজকের দিনটা বর্ণনা করো।',
      'সামনের স্ট্রেঞ্জারকে নিয়ে ২ লাইনের একটা মজার ছড়া লেখো!',
      'নিজের একটা মজার সুপারহিরো নাম আর সুপারপাওয়ার বলো।',
      'তোমার প্রিয় একটা গানের ২ লাইন লিখে পাঠাও (অথবা ভয়েসে গুনগুন করে শোনাও)!',
      'একটা জোকস বলো—হাসি না পেলে আরেকটা বলতে হবে!',
      'পরের ২টা মেসেজ একদম শুদ্ধ সাধু ভাষায় লেখো!'
    ]
  }
};

let roomCounter = 0;
let maintenanceMode = false;
const dynamicBannedWords = new Set();
let totalConnections = 0;
let totalMatches = 0;
let totalMessages = 0;

// ==========================================
// SMART 4-LAYER PROFANITY FILTER (EN / BANGLISH / BN)
// ==========================================
const EN_EXACT_WORDS = [
  'sex', 'sexy', 'sext', 'porn', 'xxx', 'nude', 'nudes', 'naked', 'horny',
  'boob', 'boobs', 'tits', 'titties', 'dick', 'cock', 'penis', 'pussy', 'clit',
  'anal', 'cum', 'bj', 'fap', 'milf', 'bdsm', 'rape', 'ass', 'asses',
  'fuck', 'fck', 'fuk', 'fvck', 'phuck', 'shit', 'bitch', 'slut', 'whore', 'cunt', 'wtf', 'stfu',
  'mc', 'bc', 'bal', 'baal', 'bara', 'baara', 'dudh', 'dhon', 'nunu', 'hoga',
  'voda', 'bhoda', 'magi', 'magii', 'gand', 'gaand', 'lund', 'randi', 'rendi',
  'shala', 'sala', 'abal', 'noti', 'notti', 'kutta', 'shuar', 'suor', 'chod', 'chud'
];

const EN_ROOT_SLURS = [
  'fuck', 'fck', 'fvck', 'phuck', 'motherfuck', 'muthafuck',
  'bullshit', 'asshole', 'bitch', 'bastard', 'whore', 'prostitut', 'blowjob', 'handjob', 'masturbat', 'orgasm', 'hentai', 'porno', 'sexchat', 'sexting',
  'madarchod', 'maderchod', 'madarcod', 'modarchod', 'madarchud',
  'banchod', 'bainchod', 'behenchod', 'bahenchod', 'benchod', 'bhanchod',
  'bokachod', 'bokacod', 'bokachud', 'chodna', 'chudna', 'chudai', 'chodai', 'chudir', 'chodir', 'choda', 'chuda', 'chudi', 'chudiye', 'machud', 'machod',
  'khanki', 'khankir', 'magirpola', 'magibaj', 'vodai', 'bhodai', 'hogamara',
  'haramjada', 'haramzada', 'harami', 'chutiya', 'chutia', 'gandu', 'gaandu',
  'laura', 'lawra', 'lauda', 'beshya', 'besha', 'kuttarbaccha', 'kuttarbacha', 'shuorerbaccha', 'suorerbaccha'
];

const BN_EXACT_WORDS = [
  'বাল', 'ধন', 'দুধ', 'নটি', 'নুনু', 'আবাল', 'কুত্তা', 'শুয়োর', 'শুয়োর', 'শালা', 'চোদ', 'চুদ'
];

const BN_ROOT_SLURS = [
  'সেক্স', 'পর্ন', 'নুড', 'চোদা', 'চুদা', 'চুদি', 'চোদনা', 'চুদনা', 'চুদির', 'চোদাই', 'চুদাই',
  'মাদারচোদ', 'মাদারচুদ', 'মাদারচোত', 'বাইনচোদ', 'ব্যানচোদ', 'বেনচোদ', 'বোকাচোদা', 'বোকাচুদা',
  'খানকি', 'খানকী', 'মাগী', 'মাগি', 'ভোদা', 'ভোদাই', 'ধোন', 'হোগা', 'হোগামারা',
  'বেশ্যা', 'রান্ডি', 'রেন্ডি', 'হারামজাদা', 'হারামি', 'গাণ্ডু', 'গান্ডু',
  'চুতিয়া', 'চুতিয়া', 'লাউড়া', 'লাউড়া', 'কুত্তারবাচ্চা', 'শুয়োরেরবাচ্চা', 'শুয়োরেরবাচ্চা', 'মাগীরপোলা', 'খানকিরপোলা'
];

const enExactRegex = new RegExp(`\\b(${EN_EXACT_WORDS.join('|')})\\b`, 'i');
const enRootRegex = new RegExp(`(${EN_ROOT_SLURS.join('|')})`, 'i');
const linkRegex = /(https?:\/\/|www\.|[a-zA-Z0-9-]+\.(com|net|org|xyz|io|me|bd|co|info|link|gg|ly|tk|in|online|site)(\/|\b)|t\.me\/|wa\.me\/)/i;

function normalizeLatin(text) {
  return text
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/ph/g, 'f')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/(.)\1+/g, '$1');
}

function normalizeBangla(text) {
  return text.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '');
}

function containsBlockedContent(rawText) {
  if (!rawText) return false;
  const raw = String(rawText);

  if (dynamicBannedWords.size > 0) {
    const lowerDyn = normalizeBangla(raw).toLowerCase();
    for (const w of dynamicBannedWords) {
      if (lowerDyn.includes(w)) return true;
    }
  }

  const bnClean = normalizeBangla(raw);
  const bnTokens = bnClean.split(/[\s,.;:!?()'"`~<>[\]{}\-_/*+।]+/).filter(Boolean);
  if (bnTokens.some((tok) => BN_EXACT_WORDS.includes(tok))) return true;
  if (BN_ROOT_SLURS.some((w) => bnClean.includes(w))) return true;
  const bnCompact = bnClean.replace(/[\s,.;:!?()'"`~<>[\]{}\-_/*+।]+/g, '');
  if (BN_ROOT_SLURS.some((w) => bnCompact.includes(w))) return true;

  const lower = raw.toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g, '');
  if (enExactRegex.test(lower) || enRootRegex.test(lower)) return true;

  const norm = normalizeLatin(raw);
  if (enExactRegex.test(norm) || enRootRegex.test(norm)) return true;

  const compact = norm.replace(/[^a-z]/g, '');
  if (enRootRegex.test(compact)) return true;

  const collapsedSpaced = lower.replace(/\b([a-z])(?:\s+([a-z])){1,6}\b/g, (m) => m.replace(/\s+/g, ''));
  if (enExactRegex.test(collapsedSpaced) || enRootRegex.test(collapsedSpaced)) return true;

  return false;
}

function getClientIp(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return socket.handshake.address || 'Unknown';
}

function lookupIpGeo(ip) {
  if (!ip || ip === 'Unknown' || ip.startsWith('127.') || ip.startsWith('::1') || ip.startsWith('192.168.')) return;
  if (ipGeoCache.has(ip)) return;
  ipGeoCache.set(ip, 'Locating...');
  const req = http.get(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,country,countryCode,isp`, { timeout: 3500 }, (res) => {
    let body = '';
    res.on('data', (chunk) => { body += chunk; });
    res.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        if (parsed.status === 'success') {
          const loc = [parsed.city, parsed.countryCode].filter(Boolean).join(', ');
          ipGeoCache.set(ip, parsed.isp ? `${loc} · ${parsed.isp}` : loc || 'Unknown Location');
          if (parsed.countryCode) {
            ipCountryCache.set(ip, { code: parsed.countryCode, name: parsed.country || parsed.countryCode });
          }
        } else ipGeoCache.set(ip, 'Location unavailable');
        if (ipGeoCache.size > 500) ipGeoCache.delete(ipGeoCache.keys().next().value);
        if (ipCountryCache.size > 500) ipCountryCache.delete(ipCountryCache.keys().next().value);
        scheduleAdminPush();
      } catch (_) { ipGeoCache.set(ip, 'Location unavailable'); }
    });
  });
  req.on('error', () => ipGeoCache.set(ip, 'Location unavailable'));
  req.on('timeout', () => { req.destroy(); ipGeoCache.set(ip, 'Location unavailable'); });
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
  moderationLogs.unshift({ id: Date.now() + Math.random().toString(36).slice(2, 6), time: Date.now(), type, ip, device, detail: String(detail || '').slice(0, 140) });
  if (moderationLogs.length > 60) moderationLogs.pop();
  scheduleAdminPush();
}

function isIpBanned(ip) {
  const rec = ipReports.get(ip);
  return Boolean(rec && rec.bannedUntil && Date.now() < rec.bannedUntil);
}

function getRoomSize(roomKey) {
  const room = io.of('/').adapter.rooms.get(`group:${roomKey}`);
  return room ? room.size : 0;
}

function getGroupsPayload() {
  const defaults = {};
  for (const key of Object.keys(GROUP_ROOMS)) defaults[key] = getRoomSize(key);
  const custom = [];
  for (const [key, info] of customGroupRooms.entries()) {
    custom.push({ key, name: info.name, count: getRoomSize(key) });
  }
  custom.sort((a, b) => b.count - a.count);
  return { defaults, custom };
}

function broadcastGroupsList() {
  const payload = getGroupsPayload();
  io.of('/').emit('group_counts', payload.defaults);
  io.of('/').emit('groups_list', payload);
}

function removeFromPrivateRooms(socketId) {
  for (const [code, info] of privateRooms.entries()) {
    if (info.hostId === socketId) privateRooms.delete(code);
  }
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return privateRooms.has(code) ? generateRoomCode() : code;
}

function leaveGroupRoom(socket, notify = true) {
  const info = socketToGroup.get(socket.id);
  if (!info) return;
  const { roomKey, nickname } = info;
  socket.leave(`group:${roomKey}`);
  socketToGroup.delete(socket.id);
  const custom = customGroupRooms.get(roomKey);
  if (custom) custom.lastActive = Date.now();
  const meta = userMeta.get(socket.id);
  if (meta && meta.status === 'group') { meta.status = 'idle'; meta.roomId = null; }
  if (notify) {
    io.to(`group:${roomKey}`).emit('group_system', { type: 'leave', nickname, count: getRoomSize(roomKey) });
  }
  broadcastGroupsList();
  scheduleAdminPush();
}

const TTT_WIN_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function checkTttWinner(board) {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return { winner: board[a], winLine: line };
  }
  if (board.every((cell) => cell !== '')) return { winner: 'DRAW', winLine: null };
  return { winner: null, winLine: null };
}

let lastBroadcastCount = -1;
setInterval(() => {
  const count = io.of('/').sockets.size;
  if (count !== lastBroadcastCount) {
    lastBroadcastCount = count;
    io.of('/').emit('online_count', count);
  }
}, 5000);

setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of ipReports.entries()) {
    if (rec.bannedUntil && now > rec.bannedUntil && rec.count === 0) ipReports.delete(ip);
  }
  for (const [id, data] of floodTracker.entries()) {
    if (now - data.windowStart > 60000) floodTracker.delete(id);
  }
  for (const [code, info] of privateRooms.entries()) {
    if (now - info.createdAt > 20 * 60 * 1000) privateRooms.delete(code);
  }
  let customChanged = false;
  for (const [key, info] of customGroupRooms.entries()) {
    if (getRoomSize(key) === 0 && now - info.lastActive > 15 * 60 * 1000) {
      customGroupRooms.delete(key);
      delete groupHistory[key];
      customChanged = true;
    }
  }
  if (customChanged) broadcastGroupsList();
}, 5 * 60 * 1000);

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

  lastPartners.set(socketId, partnerId);
  lastPartners.set(partnerId, socketId);
  talkAgainPending.delete(socketId);
  talkAgainPending.delete(partnerId);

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
  if (metaA) { metaA.status = 'idle'; metaA.roomId = null; }
  const metaB = userMeta.get(partnerId);
  if (metaB) { metaB.status = 'idle'; metaB.roomId = null; }
  if (notifyPartner) {
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('partner_disconnected');
  }
  scheduleAdminPush();
}

function pairUsers(socketA, socketB, commonTags = [], isPrivate = false, matchedMood = '') {
  removeFromQueue(socketA.id);
  removeFromQueue(socketB.id);
  removeFromPrivateRooms(socketA.id);
  removeFromPrivateRooms(socketB.id);

  lastPartners.delete(socketA.id);
  lastPartners.delete(socketB.id);
  talkAgainPending.delete(socketA.id);
  talkAgainPending.delete(socketB.id);

  roomCounter += 1;
  const roomId = isPrivate ? `Private #${roomCounter}` : `Room #${roomCounter}`;

  activePairs.set(socketA.id, socketB.id);
  activePairs.set(socketB.id, socketA.id);
  socketToRoom.set(socketA.id, roomId);
  socketToRoom.set(socketB.id, roomId);
  strikeTracker.set(socketA.id, 0);
  strikeTracker.set(socketB.id, 0);
  totalMatches += 1;

  activeRooms.set(roomId, { id: roomId, userA: socketA.id, userB: socketB.id, commonTags, startedAt: Date.now(), messages: [] });
  const metaA = userMeta.get(socketA.id);
  if (metaA) { metaA.status = 'chatting'; metaA.roomId = roomId; }
  const metaB = userMeta.get(socketB.id);
  if (metaB) { metaB.status = 'chatting'; metaB.roomId = roomId; }

  const guestA = socketToGuest.get(socketA.id) || null;
  const guestB = socketToGuest.get(socketB.id) || null;

  const countryA = metaA ? (ipCountryCache.get(metaA.ip) || null) : null;
  const countryB = metaB ? (ipCountryCache.get(metaB.ip) || null) : null;

  socketA.emit('matched', {
    commonTags,
    matchedMood,
    isPrivate,
    partnerGuestId: guestB,
    partnerCountryCode: countryB ? countryB.code : '',
    partnerCountryName: countryB ? countryB.name : ''
  });
  socketB.emit('matched', {
    commonTags,
    matchedMood,
    isPrivate,
    partnerGuestId: guestA,
    partnerCountryCode: countryA ? countryA.code : '',
    partnerCountryName: countryA ? countryA.name : ''
  });
  scheduleAdminPush();
}

function findMatch(socket, tags, mood = '', region = 'bd', allowRandomFallback = false) {
  if (!socket.connected || activePairs.has(socket.id)) return;

  waitingQueue = waitingQueue.filter((u) => {
    const s = io.of('/').sockets.get(u.socketId);
    return s && s.connected && !activePairs.has(u.socketId);
  });

  let bestIndex = -1;
  let bestScore = -1;
  let sharedTags = [];
  let sharedMood = '';

  for (let i = 0; i < waitingQueue.length; i++) {
    const candidate = waitingQueue[i];
    if (candidate.socketId === socket.id) continue;
    const candidateSocket = io.of('/').sockets.get(candidate.socketId);
    if (!candidateSocket || !candidateSocket.connected) continue;

    const candRegion = candidate.region || 'bd';
    if (region === 'bd' && candRegion !== 'bd') continue;
    if (candRegion === 'bd' && region !== 'bd') continue;

    const common = tags.length && candidate.tags.length ? tags.filter((t) => candidate.tags.includes(t)) : [];
    const sameMood = Boolean(mood && candidate.mood && mood === candidate.mood);

    let score = 0;
    if (common.length > 0 && sameMood) score = 4;
    else if (common.length > 0) score = 3;
    else if (sameMood) score = 2;
    else if (tags.length === 0 && !mood && candidate.tags.length === 0 && !candidate.mood) score = 1;
    else if (allowRandomFallback) score = 0;
    else continue;

    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
      sharedTags = common;
      sharedMood = sameMood ? mood : '';
      if (score === 4) break;
    }
  }

  if (bestIndex !== -1) {
    const matchEntry = waitingQueue[bestIndex];
    const partnerSocket = io.of('/').sockets.get(matchEntry.socketId);
    if (partnerSocket) {
      pairUsers(socket, partnerSocket, sharedTags, false, sharedMood);
      return;
    }
  }

  removeFromQueue(socket.id);
  const entry = { socketId: socket.id, tags, mood, region, timer: null };
  if (!allowRandomFallback) {
    const waitMs = (tags.length > 0 || mood) ? 2000 : 800;
    entry.timer = setTimeout(() => {
      if (waitingQueue.some((u) => u.socketId === socket.id)) findMatch(socket, tags, mood, region, true);
    }, waitMs);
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
    if (meta.ip === ip) kickSocketById(sid, `Restricted for ${durationMinutes} min by moderator.`);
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
  userMeta.set(socket.id, { socketId: socket.id, ip: clientIp, device, status: 'idle', roomId: null, tags: [], connectedAt: Date.now() });

  socket.emit('online_count', io.of('/').sockets.size);
  const gPayload = getGroupsPayload();
  socket.emit('group_counts', gPayload.defaults);
  socket.emit('groups_list', gPayload);
  scheduleAdminPush();

  // ------------------------------------------
  // GUEST IDENTITY, RECOVERY, AVATAR, FRIENDS & DM
  // ------------------------------------------
  socket.on('guest_register', async ({ guestId, nickname, avatar } = {}) => {
    if (!guestId) return;
    const cleanId = String(guestId).trim().slice(0, 64);
    if (!cleanId) return;

    const prevGuestId = socketToGuest.get(socket.id);
    if (prevGuestId && prevGuestId !== cleanId && activeSocketsByGuest.has(prevGuestId)) {
      const oldSet = activeSocketsByGuest.get(prevGuestId);
      oldSet.delete(socket.id);
      if (oldSet.size === 0) activeSocketsByGuest.delete(prevGuestId);
    }

    socketToGuest.set(socket.id, cleanId);
    if (!activeSocketsByGuest.has(cleanId)) activeSocketsByGuest.set(cleanId, new Set());
    activeSocketsByGuest.get(cleanId).add(socket.id);

    const meta = userMeta.get(socket.id);
    if (meta && nickname) meta.nickname = String(nickname).trim().slice(0, 18);

    if (dbReady) {
      await ensureGuestUser(cleanId, nickname, typeof avatar === 'string' && avatar ? avatar : undefined);
      const undelivered = await DirectMessage.find({ toId: cleanId, delivered: false }).sort({ createdAt: 1 }).lean();
      if (undelivered.length > 0) {
        socket.emit('offline_dm_batch', undelivered.map(formatDmDoc));
        await DirectMessage.updateMany({ _id: { $in: undelivered.map((m) => m._id) } }, { $set: { delivered: true } });
      }
      await pushFriendsPayload(cleanId);
      await broadcastPresenceToFriends(cleanId);
    }
  });

  socket.on('guest_set_avatar', async ({ guestId, avatar } = {}) => {
    if (!dbReady || !guestId) return;
    const cleanId = String(guestId).trim().slice(0, 64);
    const cleanAvatar = String(avatar || '').trim().slice(0, 8);
    await ensureGuestUser(cleanId);
    await User.updateOne({ guestId: cleanId }, { $set: { avatar: cleanAvatar } });
    await pushFriendsPayload(cleanId);
    await broadcastPresenceToFriends(cleanId);
  });

  socket.on('recover_account', async ({ code } = {}) => {
    if (!dbReady) return socket.emit('recover_result', { ok: false, message: 'Database unavailable right now.' });
    let raw = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (raw.length === 10 && raw.startsWith('GG')) raw = `${raw.slice(0, 2)}-${raw.slice(2, 6)}-${raw.slice(6, 10)}`;
    else raw = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!raw) return socket.emit('recover_result', { ok: false, message: 'Invalid recovery code!' });
    const found = await User.findOne({ recoveryCode: raw }).lean();
    if (!found) return socket.emit('recover_result', { ok: false, message: 'Recovery code not found!' });
    socket.emit('recover_result', {
      ok: true,
      guestId: found.guestId,
      nickname: found.nickname || 'Guest',
      avatar: found.avatar || '',
      recoveryCode: found.recoveryCode
    });
  });

  socket.on('save_push_sub', async ({ guestId, subscription } = {}) => {
    if (!dbReady || !guestId || !subscription || !subscription.endpoint) return;
    const cleanId = String(guestId).trim().slice(0, 64);
    await ensureGuestUser(cleanId);
    await User.updateOne({ guestId: cleanId }, { $pull: { pushSubscriptions: { endpoint: subscription.endpoint } } });
    await User.updateOne({ guestId: cleanId }, { $push: { pushSubscriptions: subscription } });
  });

  socket.on('guest_set_note', async ({ guestId, note } = {}) => {
    if (!dbReady || !guestId) return;
    const cleanId = String(guestId).trim().slice(0, 64);
    const cleanNote = String(note || '').trim().slice(0, 40);
    if (cleanNote && (linkRegex.test(cleanNote) || containsBlockedContent(cleanNote))) {
      return socket.emit('friend_error', { message: 'Inappropriate words or links are not allowed in note.' });
    }
    await ensureGuestUser(cleanId);
    await User.updateOne({ guestId: cleanId }, { $set: { note: cleanNote, noteUpdatedAt: cleanNote ? new Date() : null } });
    await pushFriendsPayload(cleanId);
    await broadcastPresenceToFriends(cleanId);
  });

  socket.on('friend_request_send', async ({ fromId, fromNick, toId } = {}) => {
    if (!dbReady || !fromId || !toId || fromId === toId) return;
    const cleanFrom = String(fromId).trim().slice(0, 64);
    const cleanTo = String(toId).trim().slice(0, 64);
    const sender = await ensureGuestUser(cleanFrom, fromNick);
    const target = await ensureGuestUser(cleanTo);
    if (!sender || !target) return socket.emit('friend_error', { message: 'Could not process request.' });
    if (isBlockedEitherWay(sender, target)) return socket.emit('friend_error', { message: 'Cannot send request to this user.' });
    if ((sender.friends || []).includes(cleanTo)) return socket.emit('friend_error', { message: 'Already in your Friends list.' });
    if ((sender.outgoingRequests || []).some((r) => r.toId === cleanTo)) return socket.emit('friend_error', { message: 'Friend request already sent.' });

    await User.updateOne({ guestId: cleanFrom }, { $addToSet: { outgoingRequests: { toId: cleanTo } } });
    await User.updateOne({ guestId: cleanTo }, { $addToSet: { incomingRequests: { fromId: cleanFrom, fromNick: sender.nickname } } });
    socket.emit('friend_notice', { message: 'Friend request sent!' });
    await pushFriendsPayload(cleanFrom);
    await pushFriendsPayload(cleanTo);
    sendPushToGuest(cleanTo, 'GolpoGhor', `${sender.nickname || 'Someone'} sent you a friend request!`);
  });

  socket.on('friend_request_respond', async ({ guestId, fromId, accept } = {}) => {
    if (!dbReady || !guestId || !fromId) return;
    const cleanGuest = String(guestId).trim().slice(0, 64);
    const cleanFrom = String(fromId).trim().slice(0, 64);
    const me = await ensureGuestUser(cleanGuest);
    const other = await ensureGuestUser(cleanFrom);
    await User.updateOne({ guestId: cleanGuest }, { $pull: { incomingRequests: { fromId: cleanFrom } } });
    await User.updateOne({ guestId: cleanFrom }, { $pull: { outgoingRequests: { toId: cleanGuest } } });
    if (accept && !isBlockedEitherWay(me, other)) {
      await User.updateOne({ guestId: cleanGuest }, { $addToSet: { friends: cleanFrom } });
      await User.updateOne({ guestId: cleanFrom }, { $addToSet: { friends: cleanGuest } });
    }
    await pushFriendsPayload(cleanGuest);
    await pushFriendsPayload(cleanFrom);
    await broadcastPresenceToFriends(cleanGuest);
  });

  socket.on('block_user', async ({ guestId, targetId } = {}) => {
    if (!dbReady || !guestId || !targetId || guestId === targetId) return;
    const cleanMe = String(guestId).trim().slice(0, 64);
    const cleanTarget = String(targetId).trim().slice(0, 64);
    await ensureGuestUser(cleanMe);
    await ensureGuestUser(cleanTarget);
    await User.updateOne({ guestId: cleanMe }, { $addToSet: { blocked: cleanTarget }, $pull: { friends: cleanTarget, incomingRequests: { fromId: cleanTarget }, outgoingRequests: { toId: cleanTarget } } });
    await User.updateOne({ guestId: cleanTarget }, { $pull: { friends: cleanMe, incomingRequests: { fromId: cleanMe }, outgoingRequests: { toId: cleanMe } } });
    await FriendStreak.deleteOne({ pairKey: makePairKey(cleanMe, cleanTarget) });
    socket.emit('friend_notice', { message: 'User blocked.' });
    await pushFriendsPayload(cleanMe);
    await pushFriendsPayload(cleanTarget);
  });

  socket.on('unblock_user', async ({ guestId, targetId } = {}) => {
    if (!dbReady || !guestId || !targetId) return;
    await User.updateOne({ guestId: String(guestId).trim().slice(0, 64) }, { $pull: { blocked: String(targetId).trim().slice(0, 64) } });
    socket.emit('friend_notice', { message: 'User unblocked.' });
    await pushFriendsPayload(String(guestId).trim().slice(0, 64));
  });

  socket.on('dm_typing', ({ fromId, toId, isTyping } = {}) => {
    if (fromId && toId) emitToGuest(toId, 'dm_partner_typing', { fromId, isTyping: Boolean(isTyping) });
  });

  // FIXED: Fetch LATEST 100 messages (not oldest 100) so new DMs always show up!
  socket.on('dm_history', async ({ guestId, friendId } = {}) => {
    if (!dbReady || !guestId || !friendId) return;
    const cleanGuest = String(guestId).trim();
    const cleanFriend = String(friendId).trim();
    const res = await DirectMessage.updateMany({ fromId: cleanFriend, toId: cleanGuest, seen: false }, { $set: { seen: true, delivered: true } });
    const latestMsgs = await DirectMessage.find({ pairKey: makePairKey(cleanGuest, cleanFriend) })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    latestMsgs.reverse();
    socket.emit('dm_history_result', { friendId: cleanFriend, messages: latestMsgs.map(formatDmDoc) });
    await pushFriendsPayload(cleanGuest);
    if (res.modifiedCount > 0) emitToGuest(cleanFriend, 'dm_seen_update', { byId: cleanGuest });
  });

  socket.on('dm_mark_seen', async ({ guestId: gid, friendId } = {}) => {
    if (!dbReady || !gid || !friendId) return;
    const res = await DirectMessage.updateMany({ fromId: friendId, toId: gid, seen: false }, { $set: { seen: true, delivered: true } });
    await pushFriendsPayload(gid);
    if (res.modifiedCount > 0) emitToGuest(friendId, 'dm_seen_update', { byId: gid });
  });

  socket.on('dm_send', async ({ fromId, toId, type = 'text', text = '', media = '', duration = 0, replyTo = null } = {}) => {
    if (!dbReady || !fromId || !toId) return;
    if (isIpBanned(clientIp)) { kickSocketById(socket.id, 'Your access is temporarily restricted.'); return; }

    const msgType = type === 'photo' || type === 'voice' ? type : 'text';
    let finalText = '', finalMedia = '', finalDuration = 0;

    if (msgType === 'text') {
      const cleanText = String(text || '').trim().slice(0, 1000);
      if (!cleanText) return;
      if (linkRegex.test(cleanText)) return socket.emit('friend_error', { message: 'Links are blocked for safety.' });
      if (containsBlockedContent(cleanText)) return socket.emit('friend_error', { message: '18+ or inappropriate words are not allowed.' });
      finalText = cleanText;
    } else if (msgType === 'photo') {
      if (typeof media !== 'string' || !media.startsWith('data:image/') || media.length > 2.2e6) return socket.emit('friend_error', { message: 'Photo is too large or invalid.' });
      finalText = '📷 Photo'; finalMedia = media;
    } else if (msgType === 'voice') {
      if (typeof media !== 'string' || !media.startsWith('data:audio/') || media.length > 1.5e6) return socket.emit('friend_error', { message: 'Voice message is too large or invalid.' });
      finalText = '🎤 Voice message'; finalMedia = media; finalDuration = Math.min(Math.max(Math.round(Number(duration) || 1), 1), 60);
    }

    const sender = await User.findOne({ guestId: fromId }).lean();
    const target = await User.findOne({ guestId: toId }).lean();
    if (!sender || !target || isBlockedEitherWay(sender, target)) return socket.emit('friend_error', { message: 'Cannot send message to this user.' });
    if (!(sender.friends || []).includes(toId)) return socket.emit('friend_error', { message: 'You can only DM accepted friends.' });

    let cleanReply = null;
    if (replyTo && typeof replyTo.text === 'string' && replyTo.text.trim()) {
      cleanReply = { fromId: String(replyTo.fromId || '').slice(0, 64), text: replyTo.text.trim().slice(0, 100) };
    }

    const online = isGuestOnline(toId);
    const doc = await DirectMessage.create({
      pairKey: makePairKey(fromId, toId), fromId, toId, type: msgType, text: finalText, media: finalMedia,
      duration: finalDuration, replyTo: cleanReply, reactions: {}, unsent: false, delivered: online, seen: false
    });

    await updateFriendStreak(fromId, toId);

    const formatted = formatDmDoc(doc);
    emitToGuest(fromId, 'dm_receive', formatted);
    if (online) emitToGuest(toId, 'dm_receive', formatted);

    await pushFriendsPayload(fromId);
    await pushFriendsPayload(toId);
    sendPushToGuest(toId, sender.nickname || 'New Message', finalText.slice(0, 80));
  });

  socket.on('dm_react', async ({ guestId, friendId, msgId, emoji } = {}) => {
    if (!dbReady || !guestId || !friendId || !msgId || !mongoose.Types.ObjectId.isValid(msgId)) return;
    const msg = await DirectMessage.findById(msgId).lean();
    if (!msg || msg.unsent || msg.pairKey !== makePairKey(guestId, friendId)) return;
    const reactions = Object.assign({}, msg.reactions || {});
    const cleanEmoji = String(emoji || '').trim().slice(0, 8);
    if (!cleanEmoji || reactions[guestId] === cleanEmoji) delete reactions[guestId];
    else reactions[guestId] = cleanEmoji;
    await DirectMessage.updateOne({ _id: msg._id }, { $set: { reactions } });
    emitToGuest(guestId, 'dm_react_update', { msgId: String(msg._id), reactions });
    emitToGuest(friendId, 'dm_react_update', { msgId: String(msg._id), reactions });
  });

  socket.on('dm_unsend', async ({ guestId, friendId, msgId } = {}) => {
    if (!dbReady || !guestId || !friendId || !msgId || !mongoose.Types.ObjectId.isValid(msgId)) return;
    const msg = await DirectMessage.findById(msgId).lean();
    if (!msg || msg.fromId !== guestId || msg.pairKey !== makePairKey(guestId, friendId)) return;
    await DirectMessage.updateOne({ _id: msg._id }, { $set: { unsent: true, text: 'Message unsent', media: '', reactions: {}, replyTo: null } });
    emitToGuest(guestId, 'dm_unsend_update', { msgId: String(msg._id) });
    emitToGuest(friendId, 'dm_unsend_update', { msgId: String(msg._id) });
    await pushFriendsPayload(guestId);
    await pushFriendsPayload(friendId);
  });

  socket.on('unfriend', async ({ guestId, friendId } = {}) => {
    if (!dbReady || !guestId || !friendId) return;
    await User.updateOne({ guestId }, { $pull: { friends: friendId } });
    await User.updateOne({ guestId: friendId }, { $pull: { friends: guestId } });
    await FriendStreak.deleteOne({ pairKey: makePairKey(guestId, friendId) });
    await pushFriendsPayload(guestId);
    await pushFriendsPayload(friendId);
  });

  // ------------------------------------------
  // CONFESSION WALL (GOLPO WALL)
  // ------------------------------------------
  socket.on('confessions_load', async ({ guestId } = {}) => {
    if (!dbReady) return socket.emit('confessions_list', []);
    const list = await Confession.find().sort({ createdAt: -1 }).limit(40).lean();
    const cleanId = String(guestId || '').trim().slice(0, 64);
    socket.emit('confessions_list', list.map((d) => formatConfessionDoc(d, cleanId)));
  });

  socket.on('confession_create', async ({ guestId, text, tag } = {}) => {
    if (!dbReady) return socket.emit('confession_error', 'Database unavailable.');
    if (isIpBanned(clientIp)) return socket.emit('confession_error', 'Your access is temporarily restricted.');

    const now = Date.now();
    const last = lastConfessionTime.get(clientIp) || 0;
    if (now - last < 15000) return socket.emit('confession_error', 'Please wait 15 seconds before posting again.');

    const cleanText = String(text || '').trim().slice(0, 450);
    if (cleanText.length < 4) return socket.emit('confession_error', 'Write at least 4 characters.');
    if (linkRegex.test(cleanText)) return socket.emit('confession_error', 'Links are not allowed on Confession Wall.');
    if (containsBlockedContent(cleanText)) return socket.emit('confession_error', '18+ or inappropriate words are not allowed.');

    const cleanTag = VALID_CONFESSION_TAGS.has(tag) ? tag : 'Story';
    lastConfessionTime.set(clientIp, now);

    const doc = await Confession.create({ tag: cleanTag, text: cleanText, reactions: {}, comments: [] });
    io.of('/').emit('confession_new', formatConfessionDoc(doc.toObject(), ''));
    socket.emit('confession_notice', 'Posted anonymously!');
  });

  socket.on('confession_react', async ({ guestId, confessionId, type } = {}) => {
    if (!dbReady || !guestId || !confessionId || !VALID_CONFESSION_REACTS.has(type)) return;
    if (!mongoose.Types.ObjectId.isValid(confessionId)) return;
    const cleanId = String(guestId).trim().slice(0, 64);
    const doc = await Confession.findById(confessionId).lean();
    if (!doc) return;
    const reactions = Object.assign({}, doc.reactions || {});
    if (reactions[cleanId] === type) delete reactions[cleanId];
    else reactions[cleanId] = type;
    const updated = await Confession.findByIdAndUpdate(confessionId, { $set: { reactions } }, { new: true }).lean();
    if (updated) {
      io.of('/').emit('confession_updated', formatConfessionDoc(updated, ''));
      socket.emit('confession_my_react', { id: String(updated._id), myReaction: reactions[cleanId] || '' });
    }
  });

  socket.on('confession_comment', async ({ confessionId, text } = {}) => {
    if (!dbReady || !confessionId || !mongoose.Types.ObjectId.isValid(confessionId)) return;
    if (isIpBanned(clientIp)) return socket.emit('confession_error', 'Your access is temporarily restricted.');
    const cleanText = String(text || '').trim().slice(0, 220);
    if (!cleanText) return;
    if (linkRegex.test(cleanText)) return socket.emit('confession_error', 'Links are not allowed.');
    if (containsBlockedContent(cleanText)) return socket.emit('confession_error', '18+ or inappropriate words are not allowed.');

    const comment = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: cleanText, createdAt: new Date() };
    const updated = await Confession.findByIdAndUpdate(confessionId, { $push: { comments: comment } }, { new: true }).lean();
    if (updated) io.of('/').emit('confession_updated', formatConfessionDoc(updated, ''));
  });

  // ------------------------------------------
  // 1-ON-1 RANDOM MATCHING (TAGS + MOOD + REGION)
  // ------------------------------------------
  socket.on('find_stranger', (data = {}) => {
    if (maintenanceMode) {
      socket.emit('system_error', '🛠️ Maintenance Mode active. Please try again in a few minutes.');
      return;
    }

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

    const rawMood = String(data.mood || '').trim().toLowerCase();
    const cleanMood = VALID_MOODS.has(rawMood) ? rawMood : '';
    const cleanRegion = data.region === 'worldwide' ? 'worldwide' : 'bd';

    const meta = userMeta.get(socket.id);
    if (meta) {
      meta.status = 'searching';
      meta.tags = cleanTags;
    }

    socket.emit('searching');
    findMatch(socket, cleanTags, cleanMood, cleanRegion, false);
    scheduleAdminPush();
  });

  // ------------------------------------------
  // PRIVATE ROOM (SECRET CODE & DIRECT LINK)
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
  // PUBLIC & CUSTOM GROUP ROOMS
  // ------------------------------------------
  function joinGroupRoomByKey(roomKey, rawNick) {
    const isDefault = Boolean(GROUP_ROOMS[roomKey]);
    const customRoom = customGroupRooms.get(roomKey);
    if (!isDefault && !customRoom) {
      socket.emit('group_error', 'Group room not found or expired.');
      return;
    }

    disconnectPair(socket.id, true);
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);
    leaveGroupRoom(socket, true);

    let nickname = String(rawNick || '').trim().slice(0, 18);
    if (!nickname || containsBlockedContent(nickname) || linkRegex.test(nickname)) {
      nickname = `Guest_${Math.floor(100 + Math.random() * 900)}`;
    }

    socket.join(`group:${roomKey}`);
    socketToGroup.set(socket.id, { roomKey, nickname });

    if (customRoom) customRoom.lastActive = Date.now();
    if (!groupHistory[roomKey]) groupHistory[roomKey] = [];

    const roomLabel = isDefault ? GROUP_ROOMS[roomKey].nameEn : customRoom.name;
    const meta = userMeta.get(socket.id);
    if (meta) {
      meta.status = 'group';
      meta.roomId = `Group: ${roomLabel}`;
    }

    const count = getRoomSize(roomKey);
    socket.emit('group_joined', {
      roomKey,
      roomName: customRoom ? customRoom.name : '',
      nickname,
      count,
      history: groupHistory[roomKey] || []
    });

    socket.to(`group:${roomKey}`).emit('group_system', {
      type: 'join',
      nickname,
      count
    });

    broadcastGroupsList();
    scheduleAdminPush();
  }

  socket.on('join_group', (data = {}) => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('system_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    const roomKey = String(data.roomKey || '').trim().toLowerCase();
    joinGroupRoomByKey(roomKey, data.nickname);
  });

  socket.on('create_custom_group', (data = {}) => {
    const record = ipReports.get(clientIp);
    if (record && record.bannedUntil && Date.now() < record.bannedUntil) {
      const minsLeft = Math.ceil((record.bannedUntil - Date.now()) / 60000);
      socket.emit('group_error', `Temporary restriction active. Try again in ${minsLeft} min.`);
      return;
    }

    const cleanName = String(data.name || '').trim().slice(0, 26);
    if (cleanName.length < 2) {
      return socket.emit('group_error', 'Room name must be at least 2 characters.');
    }
    if (linkRegex.test(cleanName) || containsBlockedContent(cleanName)) {
      return socket.emit('group_error', 'Inappropriate words or links are not allowed.');
    }
    if (customGroupRooms.size >= 20) {
      return socket.emit('group_error', 'Maximum custom rooms active right now. Join an existing one!');
    }

    const roomKey = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    customGroupRooms.set(roomKey, {
      key: roomKey,
      name: cleanName,
      createdAt: Date.now(),
      lastActive: Date.now()
    });
    groupHistory[roomKey] = [];
    joinGroupRoomByKey(roomKey, data.nickname);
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

    const customRoom = customGroupRooms.get(info.roomKey);
    if (customRoom) customRoom.lastActive = now;

    const payload = {
      id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      nickname: info.nickname,
      text: rawText,
      replyTo,
      time: now
    };

    if (!groupHistory[info.roomKey]) groupHistory[info.roomKey] = [];
    groupHistory[info.roomKey].push(payload);
    if (groupHistory[info.roomKey].length > 35) groupHistory[info.roomKey].shift();

    liveFeed.unshift({
      time: now,
      roomId: `Group:${customRoom ? customRoom.name : info.roomKey}`,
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
  // 1-ON-1 TEXT MESSAGE (REPLY + EDIT + RUDE-WORD BLUR/UNSEND/KEEP-WARNING)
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
      if (flood.count === 13) addModLog('SPAM', clientIp, device, 'Flood/spam rate limit triggered');
      return;
    }

    const rawText = String(data.text || '').trim().slice(0, 1000);
    if (!rawText) return;

    if (linkRegex.test(rawText)) {
      socket.emit('warning_msg', 'Links are blocked for safety.');
      addModLog('LINK', clientIp, device, `Blocked link: "${rawText.slice(0, 60)}"`);
      return;
    }

    const isRude = containsBlockedContent(rawText);

    let senderReply = null;
    let partnerReply = null;
    if (data.replyTo && typeof data.replyTo.text === 'string' && data.replyTo.text.trim()) {
      const rText = data.replyTo.text.trim().slice(0, 120);
      const targetOwner = data.replyTo.owner === 'you' ? 'you' : 'stranger';
      senderReply = { owner: targetOwner, text: rText };
      partnerReply = { owner: targetOwner === 'you' ? 'stranger' : 'you', text: rText };
    }

    totalMessages += 1;

    const msgId = `m_${++msgCounter}_${now.toString(36)}`;
    const roomId = socketToRoom.get(socket.id) || 'Room';
    const room = activeRooms.get(roomId);
    const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
    const msgEntry = {
      id: msgId,
      senderSocketId: socket.id,
      time: now,
      roomId,
      senderLabel,
      ip: clientIp,
      device,
      text: isRude ? `[RUDE-BLURRED] ${rawText}` : rawText,
      isRude,
      unsent: false
    };

    if (room) {
      room.messages.push(msgEntry);
      if (room.messages.length > 40) room.messages.shift();
    }

    liveFeed.unshift(msgEntry);
    if (liveFeed.length > 80) liveFeed.pop();

    socket.emit('message_sent', { id: msgId, text: rawText, replyTo: senderReply, isRude });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_message', { id: msgId, text: rawText, replyTo: partnerReply, blurred: isRude });
    }

    if (isRude) {
      addModLog('NSFW', clientIp, device, `Rude prompt shown — "${rawText.slice(0, 50)}"`);
      socket.emit('rude_word_detected', { id: msgId });
    }
    scheduleAdminPush();
  });

  socket.on('unsend_message', ({ id } = {}) => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId || !id) return;

    const room = activeRooms.get(roomId);
    const targetMsg = room && room.messages.find((m) => m.id === id && m.senderSocketId === socket.id);
    if (!targetMsg || targetMsg.unsent) return;

    targetMsg.unsent = true;
    targetMsg.text = '[Unsent]';
    socket.emit('message_unsent', { id, autoUnsent: false });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('message_unsent', { id, autoUnsent: false });
    scheduleAdminPush();
  });

  socket.on('keep_rude_message', ({ id } = {}) => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId || !id) return;

    const room = activeRooms.get(roomId);
    const targetMsg = room && room.messages.find((m) => m.id === id && m.senderSocketId === socket.id);
    if (targetMsg && !targetMsg.unsent) {
      targetMsg.unsent = true;
      targetMsg.text = '[Auto-Unsent Rude Message]';
    }

    const strikes = (strikeTracker.get(socket.id) || 0) + 1;
    strikeTracker.set(socket.id, strikes);
    addModLog('NSFW', clientIp, device, `Clicked "Keep it" — Auto-unsent (Strike ${strikes}/3)`);

    socket.emit('message_unsent', { id, autoUnsent: true });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('message_unsent', { id, autoUnsent: true });

    const ended = strikes >= 3;
    socket.emit('rude_warning_popup', { strikes, maxStrikes: 3, ended });

    if (ended) {
      disconnectPair(socket.id, true);
    }
    scheduleAdminPush();
  });

  socket.on('edit_message', ({ id, text } = {}) => {
    if (isIpBanned(clientIp)) return;
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId || !id) return;

    const cleanText = String(text || '').trim().slice(0, 1000);
    if (!cleanText) return;
    if (linkRegex.test(cleanText)) return socket.emit('warning_msg', 'Links are blocked for safety.');
    if (containsBlockedContent(cleanText)) {
      const strikes = (strikeTracker.get(socket.id) || 0) + 1;
      strikeTracker.set(socket.id, strikes);
      addModLog('NSFW', clientIp, device, `[Edit] Blocked rude edit (Strike ${strikes}/3)`);
      socket.emit('rude_warning_popup', { strikes, maxStrikes: 3, ended: strikes >= 3 });
      if (strikes >= 3) disconnectPair(socket.id, true);
      return;
    }

    const room = activeRooms.get(roomId);
    const targetMsg = room && room.messages.find((m) => m.id === id && m.senderSocketId === socket.id && !m.unsent);
    if (!targetMsg) return;

    targetMsg.text = cleanText;
    socket.emit('message_edited', { id, text: cleanText });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('message_edited', { id, text: cleanText });
    scheduleAdminPush();
  });

  socket.on('talk_again_request', () => {
    if (isIpBanned(clientIp) || activePairs.has(socket.id)) return;
    const prevId = lastPartners.get(socket.id);
    if (!prevId) return socket.emit('talk_again_unavailable');

    const prevSocket = io.of('/').sockets.get(prevId);
    if (!prevSocket || !prevSocket.connected || activePairs.has(prevId) || lastPartners.get(prevId) !== socket.id) {
      return socket.emit('talk_again_unavailable');
    }

    if (talkAgainPending.has(prevId)) {
      pairUsers(socket, prevSocket, [], false, '');
    } else {
      talkAgainPending.add(socket.id);
      socket.emit('talk_again_waiting');
      prevSocket.emit('talk_again_incoming');
    }
  });

  socket.on('talk_again_accept', () => {
    if (isIpBanned(clientIp) || activePairs.has(socket.id)) return;
    const prevId = lastPartners.get(socket.id);
    if (!prevId) return socket.emit('talk_again_unavailable');

    const prevSocket = io.of('/').sockets.get(prevId);
    if (!prevSocket || !prevSocket.connected || activePairs.has(prevId) || lastPartners.get(prevId) !== socket.id) {
      return socket.emit('talk_again_unavailable');
    }
    pairUsers(socket, prevSocket, [], false, '');
  });

  socket.on('talk_again_decline', () => {
    const prevId = lastPartners.get(socket.id);
    if (prevId) {
      talkAgainPending.delete(prevId);
      const prevSocket = io.of('/').sockets.get(prevId);
      if (prevSocket) prevSocket.emit('talk_again_declined');
    }
  });

  socket.on('chat_rating', ({ rating } = {}) => {
    if (rating === 'good' || rating === 'bad') {
      addModLog('RATING', clientIp, device, `Rated chat: ${rating === 'good' ? '👍 Good' : '👎 Bad'}`);
    }
  });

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
        socket.emit('rude_warning_popup', { strikes, maxStrikes: 3, ended: strikes >= 3 });
        if (strikes >= 3) disconnectPair(socket.id, true);
        return;
      }

      prompt = customText;
      isCustom = true;

      const roomId = socketToRoom.get(socket.id) || 'Room';
      const room = activeRooms.get(roomId);
      const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
      const msgEntry = { time: now, roomId, senderLabel, ip: clientIp, device, text: `[Custom ${mode.toUpperCase()}] ${prompt}` };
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
    if (partnerSocket) partnerSocket.emit('tod_prompt', { mode, prompt, by: 'stranger', isCustom });
  });

  socket.on('ttt_invite', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('ttt_invite_received');
  });

  socket.on('ttt_accept', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    const game = { board: Array(9).fill(''), xPlayer: partnerId, oPlayer: socket.id, turn: partnerId };
    activeGames.set(roomId, game);

    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('ttt_start', { board: game.board, yourSymbol: 'X', yourTurn: true });
    socket.emit('ttt_start', { board: game.board, yourSymbol: 'O', yourTurn: false });
  });

  socket.on('ttt_decline', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('ttt_declined');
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
    socket.emit('ttt_update', { board: game.board, yourTurn: false, winner, winLine });
    if (partnerSocket) partnerSocket.emit('ttt_update', { board: game.board, yourTurn: !winner, winner, winLine });
  });

  socket.on('ttt_rematch', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;

    const game = { board: Array(9).fill(''), xPlayer: socket.id, oPlayer: partnerId, turn: socket.id };
    activeGames.set(roomId, game);

    socket.emit('ttt_start', { board: game.board, yourSymbol: 'X', yourTurn: true });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('ttt_start', { board: game.board, yourSymbol: 'O', yourTurn: false });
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

  socket.on('voice_request', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;
    if (voiceEnabledRooms.has(roomId)) return socket.emit('voice_accepted');
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('voice_request_received');
  });

  socket.on('voice_accept', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;
    voiceEnabledRooms.add(roomId);
    socket.emit('voice_accepted');
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('voice_accepted');
  });

  socket.on('voice_decline', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('voice_declined');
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
      socket.emit('warning_msg', 'ভয়েস পাঠাতে আগে পারমিশন নিতে হবে!');
      return;
    }

    const now = Date.now();
    const last = lastMessageTime.get(socket.id) || 0;
    if (now - last < 1200) return;
    lastMessageTime.set(socket.id, now);

    const audio = typeof data.audio === 'string' ? data.audio : '';
    if (!audio.startsWith('data:audio/') || audio.length > 1.5e6) {
      socket.emit('warning_msg', 'ভয়েস মেসেজটি অনেক বড়! একটু ছোট করে পাঠাও।');
      return;
    }

    const duration = typeof data.duration === 'number' ? Math.min(Math.max(Math.round(data.duration), 1), 60) : 0;
    totalMessages += 1;

    const room = activeRooms.get(roomId);
    const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
    const msgEntry = { time: now, roomId, senderLabel, ip: clientIp, device, text: `🎤 [Voice Message${duration ? ` ${duration}s` : ''}]` };

    if (room) {
      room.messages.push(msgEntry);
      if (room.messages.length > 40) room.messages.shift();
    }

    liveFeed.unshift(msgEntry);
    if (liveFeed.length > 80) liveFeed.pop();

    socket.emit('voice_sent', { audio, duration });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('receive_voice', { audio, duration });
    scheduleAdminPush();
  });

  socket.on('photo_request', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;
    if (photoEnabledRooms.has(roomId)) return socket.emit('photo_accepted');
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('photo_request_received');
  });

  socket.on('photo_accept', () => {
    const partnerId = activePairs.get(socket.id);
    const roomId = socketToRoom.get(socket.id);
    if (!partnerId || !roomId) return;
    photoEnabledRooms.add(roomId);
    socket.emit('photo_accepted');
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('photo_accepted');
  });

  socket.on('photo_decline', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('photo_declined');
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
      socket.emit('warning_msg', 'ছবিটি অনেক বড়! একটু ছোট ছবি পাঠাও।');
      return;
    }

    const viewOnce = Boolean(data.viewOnce);
    totalMessages += 1;

    const room = activeRooms.get(roomId);
    const senderLabel = room && room.userA === socket.id ? 'User A' : 'User B';
    const msgEntry = { time: now, roomId, senderLabel, ip: clientIp, device, text: `📷 [Photo${viewOnce ? ' · View Once' : ''}]` };

    if (room) {
      room.messages.push(msgEntry);
      if (room.messages.length > 40) room.messages.shift();
    }

    liveFeed.unshift(msgEntry);
    if (liveFeed.length > 80) liveFeed.pop();

    socket.emit('photo_sent', { image, viewOnce });
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('receive_photo', { image, viewOnce });
    scheduleAdminPush();
  });

  socket.on('typing', (isTyping) => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const partnerSocket = io.of('/').sockets.get(partnerId);
    if (partnerSocket) partnerSocket.emit('partner_typing', Boolean(isTyping));
  });

  socket.on('messages_seen', () => {
    const partnerId = activePairs.get(socket.id);
    if (partnerId) io.to(partnerId).emit('partner_seen');
  });

  socket.on('user_presence', (isAway) => {
    const partnerId = activePairs.get(socket.id);
    if (partnerId) io.to(partnerId).emit('partner_presence', Boolean(isAway));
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
    if (meta) { meta.status = 'idle'; meta.roomId = null; }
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

      addModLog('REPORT', partnerIp, partnerMeta ? partnerMeta.device : 'Unknown', `Reported by stranger (Total reports: ${prev.count})`);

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

  socket.on('disconnect', async () => {
    removeFromQueue(socket.id);
    removeFromPrivateRooms(socket.id);
    leaveGroupRoom(socket, true);
    disconnectPair(socket.id, true);
    lastPartners.delete(socket.id);
    talkAgainPending.delete(socket.id);

    const guestId = socketToGuest.get(socket.id);
    socketToGuest.delete(socket.id);
    if (guestId && activeSocketsByGuest.has(guestId)) {
      const set = activeSocketsByGuest.get(guestId);
      set.delete(socket.id);
      if (set.size === 0) {
        activeSocketsByGuest.delete(guestId);
        if (dbReady) {
          try {
            await User.updateOne({ guestId }, { $set: { lastSeen: new Date() } });
            await broadcastPresenceToFriends(guestId);
          } catch (_) {}
        }
      }
    }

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
  if (!adminPass) return next(new Error('ADMIN_PASSWORD is not set on Render yet.'));
  const provided = socket.handshake.auth && socket.handshake.auth.password;
  if (provided && provided === adminPass) return next();
  return next(new Error('Wrong password!'));
});

async function buildAdminSnapshot() {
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
    meta.tags.forEach((tag) => { tagCounts[tag] = (tagCounts[tag] || 0) + 1; });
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

  const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([tag, count]) => ({ tag, count }));

  const bannedIps = [];
  for (const [ip, rec] of ipReports.entries()) {
    if (rec.bannedUntil && rec.bannedUntil > now) {
      bannedIps.push({ ip, minsLeft: Math.ceil((rec.bannedUntil - now) / 60000), reason: rec.reason || 'Restricted' });
    }
  }

  const customGroups = [];
  for (const [key, info] of customGroupRooms.entries()) {
    customGroups.push({ key, name: info.name, count: getRoomSize(key) });
  }

  let confessions = [];
  if (dbReady) {
    try {
      const docs = await Confession.find().sort({ createdAt: -1 }).limit(25).lean();
      confessions = docs.map((d) => ({
        id: String(d._id),
        tag: d.tag || 'Story',
        text: d.text || '',
        commentsCount: (d.comments || []).length,
        createdAt: d.createdAt
      }));
    } catch (_) {}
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
    maintenanceMode,
    dynamicBannedWords: [...dynamicBannedWords],
    customGroups,
    confessions,
    topTags,
    users,
    rooms,
    liveFeed,
    bannedIps,
    logs: moderationLogs
  };
}

let pushTimer = null;
async function pushAdminState() {
  if (adminNs.sockets.size === 0) return;
  try {
    adminNs.emit('admin_state', await buildAdminSnapshot());
  } catch (err) {
    console.error('Admin snapshot error:', err.message);
  }
}

function scheduleAdminPush() {
  if (adminNs.sockets.size === 0 || pushTimer) return;
  pushTimer = setTimeout(() => { pushTimer = null; pushAdminState(); }, 350);
}

setInterval(pushAdminState, 3000);

adminNs.on('connection', async (socket) => {
  socket.emit('admin_state', await buildAdminSnapshot());

  socket.on('kick_user', ({ socketId }) => {
    if (socketId) { kickSocketById(socketId, 'You were disconnected by a moderator.'); pushAdminState(); }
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

  socket.on('admin_broadcast', ({ message }) => {
    const clean = String(message || '').trim().slice(0, 240);
    if (!clean) return;
    io.of('/').emit('global_announcement', { message: clean, time: Date.now() });
    addModLog('BROADCAST', 'Admin', 'Panel', clean);
    pushAdminState();
  });

  socket.on('toggle_maintenance', ({ enabled }) => {
    maintenanceMode = Boolean(enabled);
    if (maintenanceMode) {
      const waitingIds = waitingQueue.map((u) => u.socketId);
      waitingIds.forEach((sid) => {
        removeFromQueue(sid);
        const s = io.of('/').sockets.get(sid);
        if (s) s.emit('system_error', '🛠️ Maintenance Mode active. Matching paused temporarily.');
      });
    }
    addModLog('ADMIN', 'Admin', 'Panel', `Maintenance Mode: ${maintenanceMode ? 'ON' : 'OFF'}`);
    pushAdminState();
  });

  socket.on('add_banned_word', ({ word }) => {
    const clean = String(word || '').trim().toLowerCase().slice(0, 40);
    if (!clean) return;
    dynamicBannedWords.add(clean);
    addModLog('FILTER', 'Admin', 'Panel', `Added banned word: "${clean}"`);
    pushAdminState();
  });

  socket.on('remove_banned_word', ({ word }) => {
    const clean = String(word || '').trim().toLowerCase();
    if (dynamicBannedWords.delete(clean)) {
      addModLog('FILTER', 'Admin', 'Panel', `Removed banned word: "${clean}"`);
      pushAdminState();
    }
  });

  socket.on('delete_confession', async ({ id }) => {
    if (!dbReady || !id || !mongoose.Types.ObjectId.isValid(id)) return;
    await Confession.findByIdAndDelete(id);
    io.of('/').emit('confession_deleted', { id: String(id) });
    addModLog('ADMIN', 'Admin', 'Panel', `Deleted confession #${String(id).slice(-6)}`);
    pushAdminState();
  });

  socket.on('delete_custom_group', ({ roomKey }) => {
    if (!roomKey || !customGroupRooms.has(roomKey)) return;
    const roomName = customGroupRooms.get(roomKey).name;
    for (const [sid, info] of socketToGroup.entries()) {
      if (info.roomKey === roomKey) {
        const target = io.of('/').sockets.get(sid);
        if (target) {
          leaveGroupRoom(target, false);
          target.emit('group_kicked', `Group "${roomName}" was closed by admin.`);
        }
      }
    }
    customGroupRooms.delete(roomKey);
    delete groupHistory[roomKey];
    addModLog('ADMIN', 'Admin', 'Panel', `Deleted custom group: ${roomName}`);
    broadcastGroupsList();
    pushAdminState();
  });

  socket.on('clear_logs', () => { moderationLogs.length = 0; pushAdminState(); });
  socket.on('clear_feed', () => { liveFeed.length = 0; pushAdminState(); });
});

async function start() {
  if (!MONGO_URI) {
    console.warn('MONGO_URI missing; Friends & Confession persistence disabled.');
  } else {
    try {
      await mongoose.connect(MONGO_URI);
      dbReady = true;
      console.log('MongoDB connected');
    } catch (err) {
      console.error('MongoDB connection failed:', err.message);
    }
  }

  server.listen(PORT, () => {
    console.log(`GolpoGhor server running on port ${PORT}`);
  });
}

start();
