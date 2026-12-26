const CACHE_NAME = 'golpoghor-v3';

// নতুন ভার্সন এলেই সাথে সাথে অ্যাক্টিভ হয়ে যাবে
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

// পুরোনো সব ক্যাশ অটো ডিলিট করে দেবে
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// সবসময় আগে সার্ভার থেকে নতুন ফাইল আনবে (Network-First), অফলাইন হলে ক্যাশ দেখাবে
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // শুধু GET রিকোয়েস্ট হ্যান্ডেল করবে; Socket.IO, admin বা push key ক্যাশ করবে না
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/socket.io/') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/vapid-public-key')
  ) return;

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return networkRes;
      })
      .catch(() => caches.match(req))
  );
});

// ব্যাকগ্রাউন্ড বা ব্রাউজার বন্ধ থাকলে Push Notification দেখাবে
self.addEventListener('push', (event) => {
  let data = { title: 'GolpoGhor', body: 'New message!', url: '/' };
  try {
    if (event.data) data = Object.assign(data, event.data.json());
  } catch (_) {}

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((winClients) => {
      // ইউজার অ্যাপের ভেতর থাকলে অযথা নোটিফিকেশন দেখাবে না
      if (winClients.some((c) => c.focused)) return;
      return self.registration.showNotification(data.title, {
        body: data.body,
        icon: '/192.png',
        badge: '/192.png',
        data: { url: data.url || '/' }
      });
    })
  );
});

// নোটিফিকেশনে ক্লিক করলে অ্যাপ ওপেন বা ফোকাস হবে
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((winClients) => {
      for (const client of winClients) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
