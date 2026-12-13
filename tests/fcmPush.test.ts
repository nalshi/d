import { describe, expect, it } from 'vitest';
import {
  buildFcmV1Message,
  createGoogleOAuthJwt,
  maskEmail,
  normalizePemPrivateKey,
  parseServiceAccountJson,
} from '../src/worker/services/fcmPush';
import { parseFirebaseWebConfigSnippet } from '../src/client/utils/browserNotifications';

function arrayBufferToPem(buffer: ArrayBuffer, label: string): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary);
  const wrapped = b64.match(/.{1,64}/g)?.join('\n') ?? b64;
  return `-----BEGIN ${label}-----\n${wrapped}\n-----END ${label}-----`;
}

function decodeBase64UrlJson(b64u: string): Record<string, unknown> {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
}

function decodeBase64UrlBytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

describe('Firebase Cloud Messaging (FCM v1) Service', () => {
  it('signs a valid RS256 Google OAuth2 Service Account JWT verifiable by RSA public key', async () => {
    const keyPair = (await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair;

    const pkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
    const escapedPem = arrayBufferToPem(pkcs8, 'PRIVATE KEY').replace(/\n/g, '\\n');

    const nowSec = 1790000000;
    const jwt = await createGoogleOAuthJwt(
      'firebase-adminsdk-test@global-platform.iam.gserviceaccount.com',
      escapedPem,
      nowSec
    );

    const parts = jwt.split('.');
    expect(parts).toHaveLength(3);

    const header = decodeBase64UrlJson(parts[0]);
    const claims = decodeBase64UrlJson(parts[1]);
    expect(header.alg).toBe('RS256');
    expect(claims.iss).toBe('firebase-adminsdk-test@global-platform.iam.gserviceaccount.com');
    expect(claims.scope).toBe('https://www.googleapis.com/auth/firebase.messaging');
    expect(claims.aud).toBe('https://oauth2.googleapis.com/token');
    expect(claims.iat).toBe(nowSec);
    expect(claims.exp).toBe(nowSec + 3600);

    const sigBytes = decodeBase64UrlBytes(parts[2]);
    const valid = await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      keyPair.publicKey,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    expect(valid).toBe(true);
  });

  it('parses Service Account JSON and normalizes escaped PEM newlines', () => {
    const normalized = normalizePemPrivateKey(
      '-----BEGIN PRIVATE KEY-----\\nABC\\nDEF\\n-----END PRIVATE KEY-----'
    );
    expect(normalized).toContain('\nABC\nDEF\n');

    const validSa = parseServiceAccountJson(
      JSON.stringify({
        project_id: 'demo-proj',
        client_email: 'firebase-adminsdk@demo-proj.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\\nXYZ\\n-----END PRIVATE KEY-----',
      })
    );
    expect(validSa).not.toBeNull();
    expect(validSa?.projectId).toBe('demo-proj');
    expect(maskEmail(validSa!.clientEmail)).toBe('fire***@demo-proj.iam.gserviceaccount.com');

    expect(parseServiceAccountJson('invalid json')).toBeNull();
  });

  it('builds FCM v1 message with HTTPS fcm_options link only on HTTPS origins', () => {
    const prodMsg = buildFcmV1Message(
      'token-123',
      {
        title: 'طلب جديد',
        body: 'محمد — الذكاء الاصطناعي',
        url: '/admin/registrations/42',
        tag: 'gp-reg-42',
        registrationId: 42,
      },
      'https://global-platform.workers.dev'
    );
    expect(prodMsg.message.webpush.fcm_options?.link).toBe(
      'https://global-platform.workers.dev/admin/registrations/42'
    );
    expect(prodMsg.message.data.url).toBe('/admin/registrations/42');

    const localMsg = buildFcmV1Message(
      'token-123',
      {
        title: 'طلب جديد',
        body: 'محمد',
        url: '/admin/registrations/42',
      },
      'http://localhost:5173'
    );
    expect('fcm_options' in localMsg.message.webpush).toBe(false);
  });

  it('extracts firebaseConfig properties from JS/JSON snippet text', () => {
    const snippet = `const firebaseConfig = {
      apiKey: "AIzaSyExampleKey123",
      authDomain: "gp-app.firebaseapp.com",
      projectId: "gp-app",
      messagingSenderId: "9988776655",
      appId: "1:9988776655:web:abc123"
    };`;

    const parsed = parseFirebaseWebConfigSnippet(snippet);
    expect(parsed).toEqual({
      apiKey: 'AIzaSyExampleKey123',
      authDomain: 'gp-app.firebaseapp.com',
      projectId: 'gp-app',
      messagingSenderId: '9988776655',
      appId: '1:9988776655:web:abc123',
    });
  });
});
