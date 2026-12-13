import { adminApi } from '../services/adminApi';

export type BrowserPushMode = 'push' | 'browser_only' | 'unsupported' | 'denied';

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

function uint8ToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    return reg;
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  const reg = await getServiceWorkerRegistration();
  if (!reg || !('pushManager' in reg)) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function enableDeviceAndBrowserNotifications(): Promise<{
  mode: BrowserPushMode;
  subscribedPush: boolean;
}> {
  if (!isNotificationSupported()) {
    return { mode: 'unsupported', subscribedPush: false };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { mode: 'denied', subscribedPush: false };
  }

  // Register Service Worker & attempt full background Web Push subscription
  const reg = await getServiceWorkerRegistration();
  if (reg && 'pushManager' in reg) {
    try {
      const { vapidPublicKey } = await adminApi.getPushStatus();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }
      const p256dh = uint8ToBase64Url(sub.getKey('p256dh'));
      const auth = uint8ToBase64Url(sub.getKey('auth'));
      if (sub.endpoint && p256dh && auth) {
        await adminApi.subscribePush({
          endpoint: sub.endpoint,
          keys: { p256dh, auth },
        });
        return { mode: 'push', subscribedPush: true };
      }
    } catch {
      // Fall back gracefully to foreground/background-tab Notification API
    }
  }

  return { mode: 'browser_only', subscribedPush: false };
}

export async function syncExistingPushSubscription(): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    const sub = await getCurrentPushSubscription();
    if (!sub) return false;
    const p256dh = uint8ToBase64Url(sub.getKey('p256dh'));
    const auth = uint8ToBase64Url(sub.getKey('auth'));
    if (sub.endpoint && p256dh && auth) {
      await adminApi.subscribePush({
        endpoint: sub.endpoint,
        keys: { p256dh, auth },
      });
      return true;
    }
  } catch {
    // ignore sync error
  }
  return false;
}

export async function disableDeviceNotifications(): Promise<void> {
  const sub = await getCurrentPushSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    await adminApi.unsubscribePush(endpoint).catch(() => {});
  } else {
    await adminApi.unsubscribePush().catch(() => {});
  }
}

export async function showDeviceNotification(options: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  onNavigate?: (url: string) => void;
}): Promise<void> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }

  const reg = await getServiceWorkerRegistration();
  if (reg) {
    try {
      await reg.showNotification(options.title, {
        body: options.body,
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        dir: 'rtl',
        lang: 'ar',
        tag: options.tag || 'gp-notification',
        data: { url: options.url || '/admin/notifications' },
      });
      return;
    } catch {
      // fall through to window.Notification
    }
  }

  try {
    const notification = new Notification(options.title, {
      body: options.body,
      icon: '/favicon.svg',
      dir: 'rtl',
      lang: 'ar',
      tag: options.tag || 'gp-notification',
    });
    notification.onclick = () => {
      window.focus();
      if (options.url && options.onNavigate) {
        options.onNavigate(options.url);
      }
      notification.close();
    };
  } catch {
    // ignore
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(587.33, 0, 0.18); // D5
    playTone(880.0, 0.14, 0.25); // A5
    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // ignore autoplay audio restrictions
  }
}
