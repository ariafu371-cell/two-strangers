const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

let waitingQueue = [];
const activePairs = new Map();
const lastMessageTime = new Map();
const ipReports = new Map();

function getClientIp(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return socket.handshake.address;
}

function broadcastOnlineCount() {
  io.emit('online_count', io.engine.clientsCount);
}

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
  broadcastOnlineCount();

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

    const text = String(data.text || '').trim().slice(0, 1000);
    if (!text) return;

    const partnerSocket = io.sockets.sockets.get(partnerId);
    if (partnerSocket) {
      partnerSocket.emit('receive_message', { text });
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
    setTimeout(broadcastOnlineCount, 100);
  });
});

server.listen(PORT, () => {
  console.log(`Two Strangers server running on port ${PORT}`);
});
