import { adminApi } from '../services/adminApi';

export type BrowserPushMode = 'fcm' | 'push' | 'browser_only' | 'unsupported' | 'denied';

export interface FcmClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  vapidKey: string;
}

const FCM_TOKEN_STORAGE_KEY = 'gp_fcm_token';
const FCM_TOKEN_PROJECT_KEY = 'gp_fcm_project';
const FCM_TOKEN_VAPID_KEY = 'gp_fcm_vapid';

function arrayBuffersEqual(a: ArrayBuffer | null | undefined, b: ArrayBuffer): boolean {
  if (!a) return false;
  const bytesA = new Uint8Array(a);
  const bytesB = new Uint8Array(b);
  if (bytesA.length !== bytesB.length) return false;
  for (let i = 0; i < bytesA.length; i++) {
    if (bytesA[i] !== bytesB[i]) return false;
  }
  return true;
}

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

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Device';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
    ? 'Chrome'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : /Safari\//i.test(ua)
    ? 'Safari'
    : 'Browser';
  return `${browser} (${os})`;
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function getStoredFcmToken(): { token: string | null; projectId: string | null } {
  try {
    return {
      token: window.localStorage.getItem(FCM_TOKEN_STORAGE_KEY),
      projectId: window.localStorage.getItem(FCM_TOKEN_PROJECT_KEY),
    };
  } catch {
    return { token: null, projectId: null };
  }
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

async function getFirebaseMessagingInstance(config: FcmClientConfig) {
  const [{ initializeApp, getApps }, messagingMod] = await Promise.all([
    import('@firebase/app'),
    import('@firebase/messaging'),
  ]);

  const supported = await messagingMod.isSupported().catch(() => false);
  if (!supported) {
    throw new Error('هذا المتصفح لا يدعم Firebase Cloud Messaging (تأكد من استخدام HTTPS).');
  }

  const appName = `gp-fcm-${config.projectId}`;
  const existingApp = getApps().find((a) => a.name === appName);
  const app =
    existingApp ||
    initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain || `${config.projectId}.firebaseapp.com`,
        projectId: config.projectId,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      },
      appName
    );

  const messaging = messagingMod.getMessaging(app);
  return { messaging, messagingMod };
}

function saveStoredFcmMetadata(token: string, projectId: string, vapidKey: string) {
  try {
    window.localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    window.localStorage.setItem(FCM_TOKEN_PROJECT_KEY, projectId);
    window.localStorage.setItem(FCM_TOKEN_VAPID_KEY, vapidKey);
  } catch {
    // ignore storage errors
  }
}

export async function obtainFcmToken(
  config: FcmClientConfig,
  swReg: ServiceWorkerRegistration,
  forceRenew = false
): Promise<string> {
  const { messaging, messagingMod } = await getFirebaseMessagingInstance(config);
  const expectedKeyBuf = urlBase64ToUint8Array(config.vapidKey);
  const existingSub = await swReg.pushManager.getSubscription().catch(() => null);

  let storedToken: string | null = null;
  let storedProject: string | null = null;
  let storedVapid: string | null = null;
  try {
    storedToken = window.localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
    storedProject = window.localStorage.getItem(FCM_TOKEN_PROJECT_KEY);
    storedVapid = window.localStorage.getItem(FCM_TOKEN_VAPID_KEY);
  } catch {
    // ignore
  }

  const keyMismatched = Boolean(
    existingSub?.options?.applicationServerKey &&
      !arrayBuffersEqual(existingSub.options.applicationServerKey, expectedKeyBuf)
  );
  const metadataMismatched = Boolean(
    existingSub && (storedVapid !== config.vapidKey || storedProject !== config.projectId)
  );

  if (forceRenew || keyMismatched || metadataMismatched) {
    if (existingSub?.endpoint) {
      await adminApi.unsubscribePush(existingSub.endpoint).catch(() => {});
    }
    if (storedToken) {
      await adminApi.unsubscribeFcmToken(storedToken).catch(() => {});
    }
    await messagingMod.deleteToken(messaging).catch(() => {});
    if (existingSub) {
      await existingSub.unsubscribe().catch(() => {});
    }
  }

  let token = await messagingMod.getToken(messaging, {
    vapidKey: config.vapidKey,
    serviceWorkerRegistration: swReg,
  });

  // Safety check: confirm the PushSubscription now matches Firebase's exact vapidKey
  const afterSub = await swReg.pushManager.getSubscription().catch(() => null);
  if (
    afterSub?.options?.applicationServerKey &&
    !arrayBuffersEqual(afterSub.options.applicationServerKey, expectedKeyBuf)
  ) {
    await messagingMod.deleteToken(messaging).catch(() => {});
    await afterSub.unsubscribe().catch(() => {});
    await swReg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expectedKeyBuf,
    });
    token = await messagingMod.getToken(messaging, {
      vapidKey: config.vapidKey,
      serviceWorkerRegistration: swReg,
    });
  }

  if (!token) {
    throw new Error('لم يتمكن Firebase من إصدار رمز إشعارات لهذا الجهاز.');
  }
  return token;
}

export async function enableDeviceAndBrowserNotifications(options?: {
  forceRenew?: boolean;
}): Promise<{
  mode: BrowserPushMode;
  subscribedPush: boolean;
  fcmError?: string;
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

  const reg = await getServiceWorkerRegistration();
  let fcmError: string | undefined;

  if (reg && 'pushManager' in reg) {
    try {
      const status = await adminApi.getPushStatus();

      // 1. Prefer official Firebase Cloud Messaging (FCM v1) when configured
      if (status.fcm?.webConfigured && status.fcm?.serverConfigured) {
        try {
          const fcmToken = await obtainFcmToken(
            status.fcm.config,
            reg,
            Boolean(options?.forceRenew)
          );
          await adminApi.subscribeFcmToken({
            token: fcmToken,
            deviceLabel: detectDeviceLabel(),
            platform: 'web',
          });
          saveStoredFcmMetadata(
            fcmToken,
            status.fcm.config.projectId,
            status.fcm.config.vapidKey
          );

          // Remove legacy VAPID endpoint record from DB only (keep active FCM PushSubscription!)
          const currentSub = await reg.pushManager.getSubscription().catch(() => null);
          if (currentSub?.endpoint) {
            await adminApi.unsubscribePush(currentSub.endpoint).catch(() => {});
          }

          return { mode: 'fcm', subscribedPush: true };
        } catch (err) {
          fcmError = err instanceof Error ? err.message : 'تعذر ربط Firebase FCM';
        }
      }

      // 2. Fallback to built-in Native Web Push (VAPID)
      const nativeKeyBuf = urlBase64ToUint8Array(status.vapidPublicKey);
      let sub = await reg.pushManager.getSubscription();
      if (
        sub &&
        sub.options?.applicationServerKey &&
        !arrayBuffersEqual(sub.options.applicationServerKey, nativeKeyBuf)
      ) {
        await sub.unsubscribe().catch(() => {});
        sub = null;
      }
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: nativeKeyBuf,
        });
      }
      const p256dh = uint8ToBase64Url(sub.getKey('p256dh'));
      const auth = uint8ToBase64Url(sub.getKey('auth'));
      if (sub.endpoint && p256dh && auth) {
        await adminApi.subscribePush({
          endpoint: sub.endpoint,
          keys: { p256dh, auth },
        });
        return { mode: 'push', subscribedPush: true, fcmError };
      }
    } catch {
      // Fall back gracefully to Notification API
    }
  }

  return { mode: 'browser_only', subscribedPush: false, fcmError };
}

export async function syncExistingPushSubscription(): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    const reg = await getServiceWorkerRegistration();
    if (!reg || !('pushManager' in reg)) return false;

    const status = await adminApi.getPushStatus();
    if (status.fcm?.webConfigured && status.fcm?.serverConfigured) {
      const fcmToken = await obtainFcmToken(status.fcm.config, reg, false);
      await adminApi.subscribeFcmToken({
        token: fcmToken,
        deviceLabel: detectDeviceLabel(),
        platform: 'web',
      });
      saveStoredFcmMetadata(
        fcmToken,
        status.fcm.config.projectId,
        status.fcm.config.vapidKey
      );
      const currentSub = await reg.pushManager.getSubscription().catch(() => null);
      if (currentSub?.endpoint) {
        await adminApi.unsubscribePush(currentSub.endpoint).catch(() => {});
      }
      return true;
    }

    const sub = await reg.pushManager.getSubscription();
    if (!sub) return false;
    const nativeKeyBuf = urlBase64ToUint8Array(status.vapidPublicKey);
    if (
      sub.options?.applicationServerKey &&
      !arrayBuffersEqual(sub.options.applicationServerKey, nativeKeyBuf)
    ) {
      return false;
    }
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
  const { token: storedToken } = getStoredFcmToken();
  if (storedToken) {
    await adminApi.unsubscribeFcmToken(storedToken).catch(() => {});
  } else {
    await adminApi.unsubscribeFcmToken().catch(() => {});
  }

  try {
    window.localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(FCM_TOKEN_PROJECT_KEY);
    window.localStorage.removeItem(FCM_TOKEN_VAPID_KEY);
  } catch {
    // ignore
  }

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

export function parseFirebaseWebConfigSnippet(rawText: string): Partial<FcmClientConfig> | null {
  const text = rawText.trim();
  if (!text) return null;

  const extractField = (key: string) => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`, 'i');
    return text.match(regex)?.[1]?.trim() || '';
  };

  const apiKey = extractField('apiKey');
  const authDomain = extractField('authDomain');
  const projectId = extractField('projectId');
  const messagingSenderId = extractField('messagingSenderId');
  const appId = extractField('appId');
  const vapidKey = extractField('vapidKey');

  if (!apiKey && !projectId && !messagingSenderId && !appId) {
    return null;
  }

  return {
    ...(apiKey ? { apiKey } : {}),
    ...(authDomain ? { authDomain } : {}),
    ...(projectId ? { projectId } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
    ...(appId ? { appId } : {}),
    ...(vapidKey ? { vapidKey } : {}),
  };
}
