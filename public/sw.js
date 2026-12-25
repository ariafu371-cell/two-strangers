const CACHE_NAME = 'golpoghor-v2';

// নতুন ভার্সন এলেই সাথে সাথে অ্যাক্টিভ হয়ে যাবে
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

// সবসময় আগে সার্ভার থেকে নতুন ফাইল আনবে (Network-First), অফলাইন হলে ক্যাশ দেখাবে
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // শুধু GET রিকোয়েস্ট হ্যান্ডেল করবে; Socket.IO বা বাইরের লিংক ক্যাশ করবে না
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/socket.io/') || url.pathname.startsWith('/admin')) return;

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
