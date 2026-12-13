/* Service Worker for Global Platform Admin Push Notifications (Native Web Push + Firebase FCM v1) */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function extractPushPayload(eventData) {
  const defaults = {
    title: 'المنصة العالمية — إشعار جديد',
    body: 'تم استلام طلب تسجيل جديد في المنصة.',
    url: '/admin/notifications',
    tag: 'gp-notification',
  };

  if (!eventData) {
    return defaults;
  }

  try {
    const parsed = eventData.json();
    const title =
      parsed.notification?.title ||
      parsed.data?.title ||
      parsed.title ||
      defaults.title;
    const body =
      parsed.notification?.body ||
      parsed.data?.body ||
      parsed.body ||
      defaults.body;
    const rawUrl =
      parsed.fcmOptions?.link ||
      parsed.data?.url ||
      parsed.url ||
      defaults.url;
    const tag =
      parsed.notification?.tag ||
      parsed.data?.tag ||
      parsed.tag ||
      defaults.tag;

    return { title, body, url: rawUrl, tag };
  } catch {
    try {
      const text = eventData.text();
      return text ? { ...defaults, body: text } : defaults;
    } catch {
      return defaults;
    }
  }
}

self.addEventListener('push', (event) => {
  const payload = extractPushPayload(event.data);

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        dir: 'rtl',
        lang: 'ar',
        tag: payload.tag,
        renotify: true,
        requireInteraction: true,
        data: { url: payload.url || '/admin/notifications' },
      }),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          for (const client of clientList) {
            if (client.url.includes('/admin')) {
              client.postMessage({ type: 'GP_PUSH_NOTIFICATION', payload });
            }
          }
        })
        .catch(() => {}),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = event.notification.data?.url || '/admin/notifications';
  let targetUrl;
  try {
    targetUrl = new URL(targetPath, self.location.origin).href;
  } catch {
    targetUrl = `${self.location.origin}/admin/notifications`;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          if ('navigate' in client) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
