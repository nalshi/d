// Native Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID ES256) built on Web Crypto API

export interface PushSubscriptionRecord {
  id: number;
  admin_id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface VapidKeyPairData {
  publicKey: string;
  privateJwk: JsonWebKey;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const totalLen = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    asArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, asArrayBuffer(data));
  return new Uint8Array(sig);
}

/**
 * Generates or retrieves persistent VAPID ECDSA P-256 keys stored in D1 platform_settings.
 * Note: vapid_private_jwk is kept in group 'push_internal' and is never returned by public endpoints.
 */
export async function getOrCreateVapidKeys(db: D1Database): Promise<VapidKeyPairData> {
  const rows = await db
    .prepare(
      `SELECT key, value FROM platform_settings
       WHERE key IN ('vapid_public_key', 'vapid_private_jwk')`
    )
    .all<{ key: string; value: string }>();

  const map = new Map<string, string>();
  for (const r of rows.results) {
    map.set(r.key, r.value);
  }

  const existingPub = map.get('vapid_public_key');
  const existingPriv = map.get('vapid_private_jwk');

  if (existingPub && existingPriv) {
    try {
      return {
        publicKey: existingPub,
        privateJwk: JSON.parse(existingPriv) as JsonWebKey,
      };
    } catch {
      // regenerate if corrupted
    }
  }

  const keyPair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;

  const rawPub = new Uint8Array(
    (await crypto.subtle.exportKey('raw', keyPair.publicKey)) as ArrayBuffer
  );
  const publicKey = toBase64Url(rawPub);
  const privateJwk = (await crypto.subtle.exportKey('jwk', keyPair.privateKey)) as JsonWebKey;

  await db.batch([
    db
      .prepare(
        `INSERT INTO platform_settings (key, value, group_name, updated_at)
         VALUES ('vapid_public_key', ?, 'push_internal', datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .bind(publicKey),
    db
      .prepare(
        `INSERT INTO platform_settings (key, value, group_name, updated_at)
         VALUES ('vapid_private_jwk', ?, 'push_internal', datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .bind(JSON.stringify(privateJwk)),
  ]);

  return { publicKey, privateJwk };
}

export async function createVapidJwt(
  endpointUrl: string,
  subject: string,
  vapid: VapidKeyPairData
): Promise<string> {
  const origin = new URL(endpointUrl).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const enc = new TextEncoder();

  const headerB64 = toBase64Url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = toBase64Url(
    enc.encode(JSON.stringify({ aud: origin, exp, sub: subject }))
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const privateKey = await crypto.subtle.importKey(
    'jwk',
    vapid.privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  // Web Crypto ECDSA returns IEEE P1363 (r || s) 64 bytes, which matches JWT ES256
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      privateKey,
      asArrayBuffer(enc.encode(signingInput))
    )
  );

  return `${signingInput}.${toBase64Url(signature)}`;
}

/**
 * Encrypts a JSON payload according to RFC 8291 (aes128gcm content-encoding).
 */
export async function encryptWebPushPayload(
  payload: WebPushPayload,
  p256dhBase64Url: string,
  authBase64Url: string
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const uaPublicBytes = fromBase64Url(p256dhBase64Url);
  const authSecret = fromBase64Url(authBase64Url);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    asArrayBuffer(uaPublicBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ephemeralKeys = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const asPublicBytes = new Uint8Array(
    (await crypto.subtle.exportKey('raw', ephemeralKeys.publicKey)) as ArrayBuffer
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey } as unknown as SubtleCryptoDeriveKeyAlgorithm,
      ephemeralKeys.privateKey,
      256
    )
  );

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  // RFC 8291 Section 3.3: IKM derivation
  const ikmInfo = concatBytes(
    enc.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes
  );
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const ikm = await hmacSha256(prkKey, concatBytes(ikmInfo, new Uint8Array([0x01])));

  // RFC 8188 Section 2.2: CEK and NONCE derivation
  const prk = await hmacSha256(salt, ikm);
  const cekInfo = concatBytes(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01]));
  const nonceInfo = concatBytes(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01]));

  const cek = (await hmacSha256(prk, cekInfo)).slice(0, 16);
  const nonce = (await hmacSha256(prk, nonceInfo)).slice(0, 12);

  const aesKey = await crypto.subtle.importKey(
    'raw',
    asArrayBuffer(cek),
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  const plaintext = concatBytes(enc.encode(JSON.stringify(payload)), new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: asArrayBuffer(nonce) },
      aesKey,
      asArrayBuffer(plaintext)
    )
  );

  // Header: salt (16) || rs (4 bytes uint32 BE = 4096) || idlen (1 byte = 65) || keyid (65)
  const recordSizeHeader = new Uint8Array(5);
  const view = new DataView(recordSizeHeader.buffer);
  view.setUint32(0, 4096, false);
  recordSizeHeader[4] = asPublicBytes.length;

  return concatBytes(salt, recordSizeHeader, asPublicBytes, ciphertext);
}

export async function sendPushNotificationToSubscription(
  sub: PushSubscriptionRecord,
  payload: WebPushPayload,
  vapid: VapidKeyPairData,
  subject = 'mailto:notifications@globalplatform.org'
): Promise<{ ok: boolean; status: number; expired: boolean }> {
  const jwt = await createVapidJwt(sub.endpoint, subject, vapid);
  const bodyBytes = await encryptWebPushPayload(payload, sub.p256dh, sub.auth);

  const response = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body: asArrayBuffer(bodyBytes),
  });

  return {
    ok: response.ok,
    status: response.status,
    expired: response.status === 404 || response.status === 410,
  };
}

export async function broadcastPushNotificationToAdmins(
  db: D1Database,
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  const { results: subs } = await db
    .prepare(
      `SELECT ps.id, ps.admin_id, ps.endpoint, ps.p256dh, ps.auth
       FROM push_subscriptions ps
       INNER JOIN admins a ON a.id = ps.admin_id
       WHERE a.is_active = 1`
    )
    .all<PushSubscriptionRecord>();

  if (subs.length === 0) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  const vapid = await getOrCreateVapidKeys(db);
  let sent = 0;
  let failed = 0;
  const expiredIds: number[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        const res = await sendPushNotificationToSubscription(sub, payload, vapid);
        if (res.ok) {
          sent++;
        } else {
          failed++;
          if (res.expired) expiredIds.push(sub.id);
        }
      } catch {
        failed++;
      }
    })
  );

  if (expiredIds.length > 0) {
    await db.batch(
      expiredIds.map((id) =>
        db.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(id)
      )
    );
  }

  return { sent, failed, removed: expiredIds.length };
}
