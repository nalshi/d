import { describe, expect, it } from 'vitest';
import {
  createVapidJwt,
  encryptWebPushPayload,
  fromBase64Url,
} from '../src/worker/services/webPush';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey(
    'raw',
    asArrayBuffer(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, asArrayBuffer(data)));
}

describe('Web Push RFC 8291 Encryption & RFC 8292 VAPID JWT', () => {
  it('signs a valid ES256 VAPID JWT verifiable by public key', async () => {
    const keyPair = (await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair;

    const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', keyPair.publicKey));
    const publicKey = toBase64Url(rawPub);
    const privateJwk = (await crypto.subtle.exportKey('jwk', keyPair.privateKey)) as JsonWebKey;

    const jwt = await createVapidJwt(
      'https://fcm.googleapis.com/fcm/send/example-token',
      'mailto:admin@globalplatform.org',
      { publicKey, privateJwk }
    );

    const parts = jwt.split('.');
    expect(parts.length).toBe(3);

    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1])));
    expect(claims.aud).toBe('https://fcm.googleapis.com');
    expect(claims.sub).toBe('mailto:admin@globalplatform.org');

    const sigBytes = fromBase64Url(parts[2]);
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      keyPair.publicKey,
      asArrayBuffer(sigBytes),
      asArrayBuffer(new TextEncoder().encode(`${parts[0]}.${parts[1]}`))
    );
    expect(valid).toBe(true);
  });

  it('encrypts payload as valid RFC 8291 aes128gcm that subscriber ECDH key decrypts cleanly', async () => {
    // Generate simulated browser subscriber ECDH keys + 16-byte auth secret
    const uaKeys = (await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    )) as CryptoKeyPair;
    const uaPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', uaKeys.publicKey));
    const authSecret = new Uint8Array(16);
    crypto.getRandomValues(authSecret);

    const payload = {
      title: 'طلب تسجيل جديد — المنصة العالمية',
      body: 'أحمد محمد علي — تكنولوجيا المعلومات (GP-2026-00001)',
      url: '/admin/registrations/1',
      tag: 'gp-reg-1',
    };

    const encrypted = await encryptWebPushPayload(
      payload,
      toBase64Url(uaPubRaw),
      toBase64Url(authSecret)
    );

    // Parse RFC 8188 / RFC 8291 binary header
    const salt = encrypted.slice(0, 16);
    const idLen = encrypted[20];
    expect(idLen).toBe(65);
    const asPublicBytes = encrypted.slice(21, 21 + idLen);
    const ciphertext = encrypted.slice(21 + idLen);

    const asPubKey = await crypto.subtle.importKey(
      'raw',
      asArrayBuffer(asPublicBytes),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );

    const ecdhSecret = new Uint8Array(
      await crypto.subtle.deriveBits({ name: 'ECDH', public: asPubKey }, uaKeys.privateKey, 256)
    );

    const enc = new TextEncoder();
    const ikmInfo = concatBytes(enc.encode('WebPush: info\0'), uaPubRaw, asPublicBytes);
    const prkKey = await hmacSha256(authSecret, ecdhSecret);
    const ikm = await hmacSha256(prkKey, concatBytes(ikmInfo, new Uint8Array([0x01])));

    const prk = await hmacSha256(salt, ikm);
    const cek = (
      await hmacSha256(
        prk,
        concatBytes(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01]))
      )
    ).slice(0, 16);
    const nonce = (
      await hmacSha256(
        prk,
        concatBytes(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01]))
      )
    ).slice(0, 12);

    const aesKey = await crypto.subtle.importKey(
      'raw',
      asArrayBuffer(cek),
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );

    const decryptedWithPad = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: asArrayBuffer(nonce) },
        aesKey,
        asArrayBuffer(ciphertext)
      )
    );

    // Final byte must be RFC 8188 delimiter 0x02
    expect(decryptedWithPad[decryptedWithPad.length - 1]).toBe(0x02);
    const decodedJson = JSON.parse(
      new TextDecoder().decode(decryptedWithPad.slice(0, decryptedWithPad.length - 1))
    );
    expect(decodedJson).toEqual(payload);
  });
});
