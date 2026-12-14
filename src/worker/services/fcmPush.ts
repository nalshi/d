import type { Env } from '../types';

export interface FcmWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  vapidKey: string;
}

export interface FcmServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKeyPem: string;
}

export interface ResolvedFcmConfig {
  webConfig: FcmWebConfig;
  webConfigured: boolean;
  serverConfigured: boolean;
  enabled: boolean;
  source: 'env' | 'database' | 'none';
  maskedClientEmail: string;
  serviceAccount: FcmServiceAccount | null;
}

export interface FcmPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  registrationId?: number;
}

export interface FcmTokenRecord {
  id: number;
  admin_id: number;
  token: string;
  platform: string;
}

const FCM_SETTING_KEYS = [
  'fcm_api_key',
  'fcm_auth_domain',
  'fcm_project_id',
  'fcm_messaging_sender_id',
  'fcm_app_id',
  'fcm_vapid_key',
  'fcm_client_email',
  'fcm_private_key',
] as const;

let cachedToken: {
  cacheKey: string;
  accessToken: string;
  expiresAtMs: number;
} | null = null;

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function normalizePemPrivateKey(pem: string): string {
  return pem.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim();
}

export function pemToPkcs8Bytes(pem: string): Uint8Array {
  const normalized = normalizePemPrivateKey(pem);
  const body = normalized
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');

  if (!body) {
    throw new Error('مفتاح الحساب الخاص غير مكتمل أو فارغ');
  }

  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 3) return trimmed ? '***' : '';
  return `${trimmed.slice(0, 4)}***${trimmed.slice(atIdx)}`;
}

export function parseServiceAccountJson(rawJson: string): FcmServiceAccount | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    const projectId = String(parsed.project_id || '').trim();
    const clientEmail = String(parsed.client_email || '').trim();
    const privateKeyPem = normalizePemPrivateKey(String(parsed.private_key || ''));
    if (!projectId || !clientEmail || !privateKeyPem.includes('BEGIN PRIVATE KEY')) {
      return null;
    }
    return { projectId, clientEmail, privateKeyPem };
  } catch {
    return null;
  }
}

export async function createGoogleOAuthJwt(
  clientEmail: string,
  privateKeyPem: string,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<string> {
  const enc = new TextEncoder();
  const headerB64 = toBase64Url(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const payloadB64 = toBase64Url(
    enc.encode(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    )
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const pkcs8Bytes = pemToPkcs8Bytes(privateKeyPem);
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    asArrayBuffer(pkcs8Bytes),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'RSASSA-PKCS1-v1_5' },
      privateKey,
      asArrayBuffer(enc.encode(signingInput))
    )
  );

  return `${signingInput}.${toBase64Url(signature)}`;
}

export async function getFcmAccessToken(sa: FcmServiceAccount): Promise<string> {
  const cacheKey = `${sa.projectId}:${sa.clientEmail}`;
  if (cachedToken && cachedToken.cacheKey === cacheKey && Date.now() < cachedToken.expiresAtMs) {
    return cachedToken.accessToken;
  }

  const assertion = await createGoogleOAuthJwt(sa.clientEmail, sa.privateKeyPem);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`فشل الحصول على رمز وصول Firebase OAuth2 (${response.status}): ${errText.slice(0, 220)}`);
  }

  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('استجابة Google OAuth2 لم تتضمن access_token');
  }

  const ttlMs = Math.max(60, (data.expires_in ?? 3600) - 120) * 1000;
  cachedToken = {
    cacheKey,
    accessToken: data.access_token,
    expiresAtMs: Date.now() + ttlMs,
  };

  return data.access_token;
}

export async function getFcmConfig(
  db: D1Database,
  env?: Partial<Env>
): Promise<ResolvedFcmConfig> {
  const map = new Map<string, string>();
  try {
    const { results } = await db
      .prepare(
        `SELECT key, value FROM platform_settings
         WHERE key IN (${FCM_SETTING_KEYS.map(() => '?').join(', ')})`
      )
      .bind(...FCM_SETTING_KEYS)
      .all<{ key: string; value: string }>();
    for (const r of results) {
      if (r.value) map.set(r.key, r.value);
    }
  } catch {
    // ignore if settings table unavailable
  }

  const envSa = env?.FIREBASE_SERVICE_ACCOUNT_JSON
    ? parseServiceAccountJson(env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : null;

  const projectId = (
    map.get('fcm_project_id') ||
    envSa?.projectId ||
    env?.FIREBASE_PROJECT_ID ||
    ''
  ).trim();

  const webConfig: FcmWebConfig = {
    apiKey: (map.get('fcm_api_key') || env?.FIREBASE_API_KEY || '').trim(),
    authDomain: (
      map.get('fcm_auth_domain') ||
      env?.FIREBASE_AUTH_DOMAIN ||
      (projectId ? `${projectId}.firebaseapp.com` : '')
    ).trim(),
    projectId,
    messagingSenderId: (
      map.get('fcm_messaging_sender_id') ||
      env?.FIREBASE_MESSAGING_SENDER_ID ||
      ''
    ).trim(),
    appId: (map.get('fcm_app_id') || env?.FIREBASE_APP_ID || '').trim(),
    vapidKey: (map.get('fcm_vapid_key') || env?.FIREBASE_VAPID_KEY || '').trim(),
  };

  const clientEmail = (
    map.get('fcm_client_email') ||
    envSa?.clientEmail ||
    env?.FIREBASE_CLIENT_EMAIL ||
    ''
  ).trim();
  const privateKeyPem = normalizePemPrivateKey(
    map.get('fcm_private_key') ||
      envSa?.privateKeyPem ||
      env?.FIREBASE_PRIVATE_KEY ||
      ''
  );

  const webConfigured = Boolean(
    webConfig.apiKey &&
      webConfig.projectId &&
      webConfig.messagingSenderId &&
      webConfig.appId &&
      webConfig.vapidKey
  );

  const serverConfigured = Boolean(
    webConfig.projectId &&
      clientEmail &&
      privateKeyPem.includes('BEGIN PRIVATE KEY') &&
      privateKeyPem.includes('END PRIVATE KEY')
  );

  const hasEnvSecrets = Boolean(env?.FIREBASE_SERVICE_ACCOUNT_JSON || env?.FIREBASE_PRIVATE_KEY);
  const hasDbValues = map.size > 0;
  const source: ResolvedFcmConfig['source'] = map.has('fcm_private_key')
    ? 'database'
    : hasEnvSecrets
    ? 'env'
    : hasDbValues
    ? 'database'
    : 'none';

  return {
    webConfig,
    webConfigured,
    serverConfigured,
    enabled: webConfigured && serverConfigured,
    source,
    maskedClientEmail: maskEmail(clientEmail),
    serviceAccount: serverConfigured
      ? {
          projectId: webConfig.projectId,
          clientEmail,
          privateKeyPem,
        }
      : null,
  };
}

export async function saveFcmConfigToDb(
  db: D1Database,
  input: {
    apiKey: string;
    authDomain?: string;
    projectId: string;
    messagingSenderId: string;
    appId: string;
    vapidKey: string;
    clientEmail?: string;
    privateKeyPem?: string;
  }
): Promise<void> {
  let prevProject = '';
  let prevVapid = '';
  try {
    const prevRows = await db
      .prepare(
        `SELECT key, value FROM platform_settings WHERE key IN ('fcm_project_id', 'fcm_vapid_key')`
      )
      .all<{ key: string; value: string }>();
    for (const row of prevRows.results) {
      if (row.key === 'fcm_project_id') prevProject = row.value.trim();
      if (row.key === 'fcm_vapid_key') prevVapid = row.value.trim();
    }
  } catch {
    // ignore
  }

  const upserts: Array<{ key: string; value: string; group: string }> = [
    { key: 'fcm_api_key', value: input.apiKey.trim(), group: 'fcm' },
    {
      key: 'fcm_auth_domain',
      value: (input.authDomain?.trim() || `${input.projectId.trim()}.firebaseapp.com`),
      group: 'fcm',
    },
    { key: 'fcm_project_id', value: input.projectId.trim(), group: 'fcm' },
    { key: 'fcm_messaging_sender_id', value: input.messagingSenderId.trim(), group: 'fcm' },
    { key: 'fcm_app_id', value: input.appId.trim(), group: 'fcm' },
    { key: 'fcm_vapid_key', value: input.vapidKey.trim(), group: 'fcm' },
  ];

  if (input.clientEmail && input.clientEmail.trim()) {
    upserts.push({
      key: 'fcm_client_email',
      value: input.clientEmail.trim(),
      group: 'push_internal',
    });
  }

  if (input.privateKeyPem && input.privateKeyPem.trim()) {
    const normalized = normalizePemPrivateKey(input.privateKeyPem);
    // Validate PKCS8 private key eagerly before storing
    const bytes = pemToPkcs8Bytes(normalized);
    await crypto.subtle.importKey(
      'pkcs8',
      asArrayBuffer(bytes),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    );
    upserts.push({
      key: 'fcm_private_key',
      value: normalized,
      group: 'push_internal',
    });
  }

  cachedToken = null;

  const statements = upserts.map((item) =>
    db
      .prepare(
        `INSERT INTO platform_settings (key, value, group_name, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           group_name = excluded.group_name,
           updated_at = datetime('now')`
      )
      .bind(item.key, item.value, item.group)
  );

  // If projectId or vapidKey changed from a previously saved value, existing FCM tokens will fail with THIRD_PARTY_AUTH_ERROR
  if (
    (prevProject && prevProject !== input.projectId.trim()) ||
    (prevVapid && prevVapid !== input.vapidKey.trim())
  ) {
    statements.push(db.prepare('DELETE FROM fcm_tokens'));
  }

  await db.batch(statements);
}

export async function clearFcmConfigInDb(db: D1Database): Promise<void> {
  cachedToken = null;
  await db
    .prepare(
      `DELETE FROM platform_settings WHERE key IN (${FCM_SETTING_KEYS.map(() => '?').join(', ')})`
    )
    .bind(...FCM_SETTING_KEYS)
    .run();
}

export function buildFcmV1Message(
  token: string,
  payload: FcmPushPayload,
  origin?: string
) {
  const targetPath = payload.url || '/admin/notifications';
  const fcmOptions =
    origin && origin.startsWith('https://')
      ? {
          fcm_options: {
            link: new URL(targetPath, origin).href,
          },
        }
      : {};

  return {
    message: {
      token,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: {
        title: payload.title,
        body: payload.body,
        url: targetPath,
        tag: payload.tag || 'gp-notification',
        ...(payload.registrationId ? { registrationId: String(payload.registrationId) } : {}),
      },
      webpush: {
        headers: {
          Urgency: 'high',
          TTL: '86400',
        },
        ...fcmOptions,
      },
      android: {
        priority: 'HIGH',
        notification: {
          channel_id: 'global_platform_registrations',
          sound: 'default',
        },
      },
    },
  };
}

export async function sendFcmMessageToToken(
  token: string,
  payload: FcmPushPayload,
  sa: FcmServiceAccount,
  accessToken: string,
  origin?: string
): Promise<{ ok: boolean; status: number; unregistered: boolean; errorText?: string }> {
  const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
    sa.projectId
  )}/messages:send`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildFcmV1Message(token, payload, origin)),
  });

  if (response.ok) {
    return { ok: true, status: response.status, unregistered: false };
  }

  const rawErr = await response.text();
  const unregistered =
    response.status === 404 ||
    rawErr.includes('UNREGISTERED') ||
    rawErr.includes('THIRD_PARTY_AUTH_ERROR') ||
    rawErr.includes('SENDER_ID_MISMATCH') ||
    rawErr.includes('Requested entity was not found') ||
    (response.status === 400 && rawErr.includes('not a valid FCM registration token'));

  return {
    ok: false,
    status: response.status,
    unregistered,
    errorText: rawErr.slice(0, 240),
  };
}

export async function broadcastFcmToAdmins(
  db: D1Database,
  env: Partial<Env>,
  payload: FcmPushPayload,
  options?: { adminId?: number; origin?: string }
): Promise<{ sent: number; failed: number; removed: number; firstError?: string }> {
  const config = await getFcmConfig(db, env);
  if (!config.serviceAccount) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  let tokens: FcmTokenRecord[] = [];
  try {
    const query = options?.adminId
      ? db
          .prepare(
            `SELECT ft.id, ft.admin_id, ft.token, ft.platform
             FROM fcm_tokens ft
             INNER JOIN admins a ON a.id = ft.admin_id
             WHERE a.is_active = 1 AND ft.admin_id = ?`
          )
          .bind(options.adminId)
      : db.prepare(
          `SELECT ft.id, ft.admin_id, ft.token, ft.platform
           FROM fcm_tokens ft
           INNER JOIN admins a ON a.id = ft.admin_id
           WHERE a.is_active = 1`
        );
    const res = await query.all<FcmTokenRecord>();
    tokens = res.results;
  } catch {
    // fcm_tokens migration not applied yet
    return { sent: 0, failed: 0, removed: 0 };
  }

  if (tokens.length === 0) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  let accessToken: string;
  try {
    accessToken = await getFcmAccessToken(config.serviceAccount);
  } catch (err) {
    return {
      sent: 0,
      failed: tokens.length,
      removed: 0,
      firstError: err instanceof Error ? err.message : 'فشل المصادقة مع Firebase',
    };
  }

  let sent = 0;
  let failed = 0;
  let firstError: string | undefined;
  const expiredIds: number[] = [];

  await Promise.all(
    tokens.map(async (item) => {
      try {
        const res = await sendFcmMessageToToken(
          item.token,
          payload,
          config.serviceAccount!,
          accessToken,
          options?.origin
        );
        if (res.ok) {
          sent++;
        } else {
          failed++;
          if (!firstError && res.errorText) firstError = res.errorText;
          if (res.unregistered) expiredIds.push(item.id);
        }
      } catch (err) {
        failed++;
        if (!firstError && err instanceof Error) firstError = err.message;
      }
    })
  );

  if (expiredIds.length > 0) {
    await db.batch(
      expiredIds.map((id) => db.prepare('DELETE FROM fcm_tokens WHERE id = ?').bind(id))
    );
  }

  return { sent, failed, removed: expiredIds.length, firstError };
}
