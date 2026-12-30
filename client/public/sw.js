/* Contestline notification service worker: handles browser reminder display & clicks safely. */

const isSafeUrl = (value) => {
  if (typeof value !== 'string') return false;
  return value.startsWith('/') || /^https?:\/\//i.test(value);
};

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Contestline Reminder', body: event.data.text() };
  }
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Contestline Reminder';
  const targetUrl = isSafeUrl(payload.url) ? payload.url : '/dashboard';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof payload.body === 'string' ? payload.body : 'A tracked coding contest is starting soon.',
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: typeof payload.tag === 'string' ? payload.tag : undefined,
      requireInteraction: Boolean(payload.requireInteraction),
      data: { url: targetUrl, detailUrl: isSafeUrl(payload.detailUrl) ? payload.detailUrl : '/dashboard' },
      actions: [
        { action: 'open', title: 'Open contest' },
        { action: 'dismiss', title: 'Dismiss' },
      ],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const data = event.notification.data || {};
  const targetUrl = event.action === 'open' && isSafeUrl(data.url)
    ? data.url
    : isSafeUrl(data.detailUrl)
      ? data.detailUrl
      : '/dashboard';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (targetUrl.startsWith('/')) {
        for (const client of clients) {
          if ('focus' in client && client.url.startsWith(self.location.origin)) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })
  );
});
