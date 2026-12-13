import fs from 'node:fs';
import path from 'node:path';
import { getPlatformProxy, type PlatformProxy } from 'wrangler';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/worker/auth/crypto';
import app from '../src/worker/index';
import type { Env } from '../src/worker/types';

function splitSqlStatements(sql: string): string[] {
  const noComments = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  return noComments
    .split(';')
    .map((stmt) => stmt.trim())
    .filter(Boolean);
}

describe('Global Platform Full API & D1 Integration Suite', () => {
  let proxy: PlatformProxy<Env>;
  let db: D1Database;
  let env: Env;

  let adminCookie = '';
  let adminCsrf = '';
  let createdRegistrationId = 0;
  let createdRequestNumber = '';
  let customFieldId = 0;

  async function req(
    urlPath: string,
    init: RequestInit & { cookie?: string; csrf?: string } = {}
  ): Promise<Response> {
    const headers = new Headers(init.headers || {});
    if (init.cookie) headers.set('Cookie', init.cookie);
    if (init.csrf) headers.set('X-CSRF-Token', init.csrf);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const request = new Request(`http://localhost${urlPath}`, {
      ...init,
      headers,
    });
    return app.fetch(request, env);
  }

  beforeAll(async () => {
    proxy = await getPlatformProxy<Env>({
      persist: false,
      remoteBindings: false,
    });

    db = proxy.env.DB;
    env = {
      DB: db,
      ASSETS: {
        fetch: () => Promise.resolve(new Response('SPA fallback', { status: 200 })),
      } as unknown as Fetcher,
      SESSION_SECRET: 'integration-test-session-secret-key-2026',
      APP_ENV: 'test',
    };

    const migrationsDir = path.resolve(process.cwd(), 'migrations');
    const migrationFiles = [
      '0001_initial_schema.sql',
      '0002_seed_initial_content.sql',
      '0003_push_subscriptions.sql',
      '0004_fcm_tokens.sql',
    ];
    for (const file of migrationFiles) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      for (const stmt of splitSqlStatements(sql)) {
        await db.prepare(stmt).run();
      }
    }

    // Create test admin account with real PBKDF2-SHA256 password hash
    const passwordHash = await hashPassword('AdminPass2026!');
    await db
      .prepare(
        `INSERT INTO admins (username, email, full_name, password_hash, role, is_active)
         VALUES (?, ?, ?, ?, 'super_admin', 1)`
      )
      .bind('sysadmin', 'admin@globalplatform.org', 'مدير النظام التجريبي', passwordHash)
      .run();
  }, 30_000);

  afterAll(async () => {
    if (proxy) {
      await proxy.dispose();
    }
  });

  it('Scenario 1 & 2: serves bootstrap data, 12 initial training fields, FAQs, and single field details', async () => {
    const res = await req('/api/public/bootstrap');
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      fields: Array<{ id: number; name: string }>;
      faqs: Array<{ id: number; question: string }>;
      registration: { isOpen: boolean };
    };

    expect(data.registration.isOpen).toBe(true);
    expect(data.fields.length).toBe(12);
    expect(data.fields[0].name).toBe('تكنولوجيا المعلومات');
    expect(data.faqs.length).toBeGreaterThanOrEqual(5);

    const fieldRes = await req(`/api/public/fields/${data.fields[0].id}`);
    expect(fieldRes.status).toBe(200);
    const fieldPayload = (await fieldRes.json()) as {
      field: { id: number; name: string };
      fieldActive: boolean;
    };
    expect(fieldPayload.field.name).toBe('تكنولوجيا المعلومات');
    expect(fieldPayload.fieldActive).toBe(true);
  });

  it('Scenario 6: rejects invalid registration payloads (short name, bad phone, bad email)', async () => {
    const res = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 1,
        full_name: 'أحمد علي',
        university: 'جامعة صنعاء',
        gender: 'male',
        major: 'تقنية المعلومات',
        phone: '12345',
        email: 'invalid-email',
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string; fieldErrors: Record<string, string> };
    expect(body.error).toBeTruthy();
    expect(body.fieldErrors).toBeDefined();
  });

  it('Scenario 4 & 8: registers participant with all fields and persists in D1', async () => {
    const res = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 1,
        full_name: 'خالد محمد السعيد',
        university: 'جامعة صنعاء',
        gender: 'male',
        major: 'علوم الحاسوب',
        phone: '771234567',
        email: 'khaled@example.com',
        bio: 'مهتم بتطوير الأنظمة السحابية وإدارة الشبكات.',
      }),
    });

    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      success: boolean;
      registration: { id: number; request_number: string; phone: string; training_field_name: string };
    };
    expect(data.success).toBe(true);
    expect(data.registration.request_number).toMatch(/^GP-\d{4}-\d{5}$/);
    expect(data.registration.phone).toBe('+967771234567');
    expect(data.registration.training_field_name).toBe('تكنولوجيا المعلومات');

    createdRegistrationId = data.registration.id;
    createdRequestNumber = data.registration.request_number;

    // Verify order tracking works
    const trackRes = await req('/api/public/track', {
      method: 'POST',
      body: JSON.stringify({
        request_number: createdRequestNumber,
        phone: '771234567',
      }),
    });
    expect(trackRes.status).toBe(200);
  });

  it('Scenario 5: allows registration when optional email and bio are omitted', async () => {
    const res = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 2,
        full_name: 'سارة عبدالله المنصور',
        university: 'جامعة عدن',
        gender: 'female',
        major: 'هندسة البرمجيات',
        phone: '+967 731 234 567',
        email: '',
        bio: '',
      }),
    });
    expect(res.status).toBe(201);
  });

  it('Scenario 7: blocks duplicate registration by participant phone number', async () => {
    const res = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 3,
        full_name: 'خالد محمد السعيد',
        university: 'جامعة صنعاء',
        gender: 'male',
        major: 'علوم الحاسوب',
        phone: '0771234567',
      }),
    });
    expect(res.status).toBe(409);
    const data = (await res.json()) as { code: string };
    expect(data.code).toBe('DUPLICATE_REGISTRATION');
  });

  it('Scenario 15: blocks unauthorized admin API access and locks brute-force login attempts', async () => {
    const unauthRes = await req('/api/admin/dashboard');
    expect(unauthRes.status).toBe(401);

    // Trigger 5 failed attempts from test IP to test brute-force lockout
    for (let i = 0; i < 5; i++) {
      const badLogin = await req('/api/auth/login', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': '203.0.113.99' },
        body: JSON.stringify({ identifier: 'sysadmin', password: 'WrongPassword1!' }),
      });
      expect([401, 429]).toContain(badLogin.status);
    }

    const lockedLogin = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '203.0.113.99' },
      body: JSON.stringify({ identifier: 'sysadmin', password: 'AdminPass2026!' }),
    });
    expect(lockedLogin.status).toBe(429);

    // Valid login from normal IP
    const loginRes = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '198.51.100.10' },
      body: JSON.stringify({ identifier: 'sysadmin', password: 'AdminPass2026!' }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('Set-Cookie') || '';
    adminCookie = setCookie.split(';')[0];
    const loginBody = (await loginRes.json()) as { csrfToken: string; admin: { username: string } };
    expect(loginBody.admin.username).toBe('sysadmin');
    adminCsrf = loginBody.csrfToken;
    expect(adminCookie).toContain('gp_admin_session=');
    expect(adminCsrf).toBeTruthy();

    // Mutating request without CSRF token must fail with 403
    const noCsrfRes = await req('/api/admin/notifications/read-all', {
      method: 'PATCH',
      cookie: adminCookie,
    });
    expect(noCsrfRes.status).toBe(403);
  });

  it('Scenario 9 & 10: admin receives notifications and views real dashboard stats & registrations', async () => {
    const notifRes = await req('/api/admin/notifications', { cookie: adminCookie });
    expect(notifRes.status).toBe(200);
    const notifBody = (await notifRes.json()) as {
      unreadCount: number;
      notifications: Array<{ id: number; participant_name: string }>;
    };
    expect(notifBody.unreadCount).toBe(2);
    expect(notifBody.notifications[0].participant_name).toBe('سارة عبدالله المنصور');

    const dashRes = await req('/api/admin/dashboard', { cookie: adminCookie });
    expect(dashRes.status).toBe(200);
    const dashBody = (await dashRes.json()) as {
      stats: { totalRegistrations: number; totalFields: number; activeFields: number };
      charts: { registrationsByGender: { male: number; female: number } };
    };
    expect(dashBody.stats.totalRegistrations).toBe(2);
    expect(dashBody.stats.totalFields).toBe(12);
    expect(dashBody.charts.registrationsByGender.male).toBe(1);
    expect(dashBody.charts.registrationsByGender.female).toBe(1);

    const listRes = await req('/api/admin/registrations?search=خالد', { cookie: adminCookie });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { registrations: Array<{ id: number; full_name: string }> };
    expect(listBody.registrations.length).toBe(1);
    expect(listBody.registrations[0].id).toBe(createdRegistrationId);
  });

  it('Scenario 11: admin edits participant details and activity log records it', async () => {
    const updateRes = await req(`/api/admin/registrations/${createdRegistrationId}`, {
      method: 'PUT',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        full_name: 'خالد محمد السعيد اليماني',
        university: 'جامعة صنعاء',
        gender: 'male',
        major: 'نظم المعلومات',
        phone: '+967771234567',
        email: 'khaled@example.com',
        bio: 'تم التحديث',
        training_field_id: 1,
        status: 'approved',
        admin_notes: 'مستوفٍ للشروط',
      }),
    });
    expect(updateRes.status).toBe(200);
    const body = (await updateRes.json()) as {
      registration: { status: string; full_name: string; major: string };
    };
    expect(body.registration.status).toBe('approved');
    expect(body.registration.major).toBe('نظم المعلومات');

    const logsRes = await req('/api/admin/activity-logs?action_type=registration_updated', {
      cookie: adminCookie,
    });
    const logsBody = (await logsRes.json()) as { logs: Array<{ action_type: string }> };
    expect(logsBody.logs.length).toBeGreaterThanOrEqual(1);
  });

  it('Scenario 12: admin adds, edits, toggles, and deletes a training field', async () => {
    const createRes = await req('/api/admin/fields', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        name: 'الحوسبة السحابية',
        short_description: 'إدارة البنية التحتية السحابية والخدمات الموزعة.',
        icon_name: 'Server',
        is_active: true,
        sort_order: 13,
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { field: { id: number; name: string } };
    customFieldId = created.field.id;

    // Edit field
    const editRes = await req(`/api/admin/fields/${customFieldId}`, {
      method: 'PUT',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        name: 'الحوسبة السحابية المتقدمة',
        short_description: 'تصميم وإدارة الأنظمة السحابية الحديثة.',
        icon_name: 'Globe',
        is_active: true,
        sort_order: 13,
      }),
    });
    expect(editRes.status).toBe(200);

    // Toggle off -> should disappear from public /api/public/fields
    const toggleRes = await req(`/api/admin/fields/${customFieldId}/toggle`, {
      method: 'PATCH',
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    expect(toggleRes.status).toBe(200);

    const publicFieldsRes = await req('/api/public/fields');
    const publicFields = (await publicFieldsRes.json()) as { fields: Array<{ id: number }> };
    expect(publicFields.fields.some((f) => f.id === customFieldId)).toBe(false);

    // Attempt to register into deactivated field must fail server-side
    const regClosedField = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: customFieldId,
        full_name: 'طارق سالم صالح',
        university: 'جامعة تعز',
        gender: 'male',
        major: 'تقنية',
        phone: '775554433',
      }),
    });
    expect(regClosedField.status).toBe(403);

    // Delete unused custom field
    const delRes = await req(`/api/admin/fields/${customFieldId}`, {
      method: 'DELETE',
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    expect(delRes.status).toBe(200);
  });

  it('Scenario 13 & 14: closing registration blocks server submissions; reopening allows submissions again', async () => {
    // Close registration
    const closeRes = await req('/api/admin/registration-control', {
      method: 'PATCH',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        registration_open: false,
        registration_closed_message: 'تم إغلاق التسجيل لهذه الدورة التدريبية.',
        duplicate_policy: 'single_registration',
      }),
    });
    expect(closeRes.status).toBe(200);

    // Direct API POST must be rejected server-side with 403
    const blockedRes = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 1,
        full_name: 'ياسر صالح أحمد',
        university: 'جامعة حضرموت',
        gender: 'male',
        major: 'نظم المعلومات',
        phone: '779998877',
      }),
    });
    expect(blockedRes.status).toBe(403);
    const blockedBody = (await blockedRes.json()) as { code: string; error: string };
    expect(blockedBody.code).toBe('REGISTRATION_CLOSED');

    // Landing fields remain browsable when closed
    const fieldsWhileClosed = await req('/api/public/fields');
    expect(fieldsWhileClosed.status).toBe(200);

    // Reopen registration
    const reopenRes = await req('/api/admin/registration-control', {
      method: 'PATCH',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        registration_open: true,
        registration_closed_message: 'التسجيل مغلق حالياً.',
        duplicate_policy: 'single_registration',
      }),
    });
    expect(reopenRes.status).toBe(200);

    // Submission now succeeds
    const reopenedSubmit = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 1,
        full_name: 'ياسر صالح أحمد',
        university: 'جامعة حضرموت',
        gender: 'male',
        major: 'نظم المعلومات',
        phone: '779998877',
      }),
    });
    expect(reopenedSubmit.status).toBe(201);
  });

  it('Notifications, Settings, FAQs, Deletion, and Password Change lifecycle', async () => {
    // 1. Mark all notifications read
    const readAllRes = await req('/api/admin/notifications/read-all', {
      method: 'PATCH',
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    expect(readAllRes.status).toBe(200);
    const readAllBody = (await readAllRes.json()) as { unreadCount: number };
    expect(readAllBody.unreadCount).toBe(0);

    // 2. Update platform settings & verify public bootstrap reflects update
    const settingsRes = await req('/api/admin/settings', {
      method: 'PUT',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        tagline: 'نصنع الفرص، ونبني المستقبل — 2026',
      }),
    });
    expect(settingsRes.status).toBe(200);

    const bootstrapRes = await req('/api/public/bootstrap');
    const bootstrapBody = (await bootstrapRes.json()) as {
      branding: { tagline: string };
    };
    expect(bootstrapBody.branding.tagline).toBe('نصنع الفرص، ونبني المستقبل — 2026');

    // 3. FAQ CRUD
    const faqCreate = await req('/api/admin/faqs', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        question: 'هل التدريب مجاني؟',
        answer: 'نعم، كافة البرامج التدريبية المتاحة مجانية للمقبولين.',
        sort_order: 10,
        is_active: true,
      }),
    });
    expect(faqCreate.status).toBe(201);
    const faqCreated = (await faqCreate.json()) as { faq: { id: number } };

    const faqUpdate = await req(`/api/admin/faqs/${faqCreated.faq.id}`, {
      method: 'PUT',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        question: 'هل البرنامج مجاني بالكامل؟',
        answer: 'نعم، البرنامج مجاني للمقبولين بعد الفرز.',
        sort_order: 10,
        is_active: true,
      }),
    });
    expect(faqUpdate.status).toBe(200);

    const faqDel = await req(`/api/admin/faqs/${faqCreated.faq.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    expect(faqDel.status).toBe(200);

    // 4. Delete registration and verify participant phone can register again
    const delRegRes = await req(`/api/admin/registrations/${createdRegistrationId}`, {
      method: 'DELETE',
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    expect(delRegRes.status).toBe(200);

    const reRegister = await req('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify({
        training_field_id: 1,
        full_name: 'خالد محمد السعيد',
        university: 'جامعة صنعاء',
        gender: 'male',
        major: 'علوم الحاسوب',
        phone: '771234567',
      }),
    });
    expect(reRegister.status).toBe(201);

    // 5. Change password & verify new password works on login
    const changePassRes = await req('/api/auth/change-password', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        currentPassword: 'AdminPass2026!',
        newPassword: 'NewAdminPass2026!',
      }),
    });
    expect(changePassRes.status).toBe(200);

    const newLoginRes = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '198.51.100.11' },
      body: JSON.stringify({
        identifier: 'admin@globalplatform.org',
        password: 'NewAdminPass2026!',
      }),
    });
    expect(newLoginRes.status).toBe(200);
  });

  it('Admin Web Push VAPID key generation, subscription, and unsubscription', async () => {
    const statusRes = await req('/api/admin/push/status', { cookie: adminCookie });
    expect(statusRes.status).toBe(200);
    const statusBody = (await statusRes.json()) as {
      vapidPublicKey: string;
      subscribedDevicesCount: number;
    };
    expect(statusBody.vapidPublicKey.length).toBeGreaterThan(80);
    expect(statusBody.subscribedDevicesCount).toBe(0);

    // Public bootstrap must NEVER expose private VAPID keys
    const bootRes = await req('/api/public/bootstrap');
    const bootText = await bootRes.text();
    expect(bootText).not.toContain('vapid_private_jwk');

    // Subscribe device
    const subRes = await req('/api/admin/push/subscribe', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        endpoint: 'https://fcm.googleapis.com/fcm/send/test-device-endpoint-001',
        keys: {
          p256dh:
            'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
          auth: 'tBHItJI5svbpez7KI4CCXg',
        },
      }),
    });
    expect(subRes.status).toBe(201);

    const statusAfterSub = await req('/api/admin/push/status', { cookie: adminCookie });
    const afterSubBody = (await statusAfterSub.json()) as { subscribedDevicesCount: number };
    expect(afterSubBody.subscribedDevicesCount).toBe(1);

    // Unsubscribe device
    const unsubRes = await req('/api/admin/push/unsubscribe', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        endpoint: 'https://fcm.googleapis.com/fcm/send/test-device-endpoint-001',
      }),
    });
    expect(unsubRes.status).toBe(200);

    const statusAfterUnsub = await req('/api/admin/push/status', { cookie: adminCookie });
    const afterUnsubBody = (await statusAfterUnsub.json()) as { subscribedDevicesCount: number };
    expect(afterUnsubBody.subscribedDevicesCount).toBe(0);
  });

  it('Admin Firebase Cloud Messaging (FCM v1) config persistence, key privacy, and token registration', async () => {
    // Generate real RSA-2048 PKCS#8 private key to test Service Account validation end-to-end
    const rsaKeys = (await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair;

    const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', rsaKeys.privateKey));
    let bin = '';
    for (let i = 0; i < pkcs8.length; i++) bin += String.fromCharCode(pkcs8[i]);
    const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(bin)}\n-----END PRIVATE KEY-----`;

    const serviceAccountJson = JSON.stringify({
      type: 'service_account',
      project_id: 'gp-fcm-test',
      client_email: 'firebase-adminsdk-abc@gp-fcm-test.iam.gserviceaccount.com',
      private_key: pem,
    });

    const saveRes = await req('/api/admin/push/firebase-config', {
      method: 'PUT',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        apiKey: 'AIzaSyDemoPublicWebApiKey12345',
        authDomain: 'gp-fcm-test.firebaseapp.com',
        projectId: 'gp-fcm-test',
        messagingSenderId: '102030405060',
        appId: '1:102030405060:web:abcdef123456',
        vapidKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8',
        serviceAccountJson,
      }),
    });
    expect(saveRes.status).toBe(200);
    const saveBodyText = await saveRes.text();
    expect(saveBodyText).not.toContain('BEGIN PRIVATE KEY');

    const statusRes = await req('/api/admin/push/status', { cookie: adminCookie });
    expect(statusRes.status).toBe(200);
    const statusText = await statusRes.text();
    expect(statusText).not.toContain('BEGIN PRIVATE KEY');
    const statusJson = JSON.parse(statusText) as {
      fcm: { enabled: boolean; serverConfigured: boolean; webConfigured: boolean; config: { projectId: string } };
    };
    expect(statusJson.fcm.enabled).toBe(true);
    expect(statusJson.fcm.webConfigured).toBe(true);
    expect(statusJson.fcm.serverConfigured).toBe(true);
    expect(statusJson.fcm.config.projectId).toBe('gp-fcm-test');

    // Public bootstrap must NEVER expose any FCM credentials
    const bootRes = await req('/api/public/bootstrap');
    const bootText = await bootRes.text();
    expect(bootText).not.toContain('BEGIN PRIVATE KEY');
    expect(bootText).not.toContain('firebase-adminsdk-abc');

    // Subscribe & unsubscribe FCM token
    const tokenRes = await req('/api/admin/push/fcm/subscribe', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: JSON.stringify({
        token: 'fcm-device-token-example-long-enough-1234567890',
        deviceLabel: 'Chrome (Windows)',
        platform: 'web',
      }),
    });
    expect(tokenRes.status).toBe(201);

    const statusAfterToken = await req('/api/admin/push/status', { cookie: adminCookie });
    const tokenStatusJson = (await statusAfterToken.json()) as {
      fcm: { subscribedTokensCount: number };
    };
    expect(tokenStatusJson.fcm.subscribedTokensCount).toBe(1);

    // Clear Firebase config
    const clearRes = await req('/api/admin/push/firebase-config', {
      method: 'DELETE',
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    expect(clearRes.status).toBe(200);

    const afterClear = await req('/api/admin/push/status', { cookie: adminCookie });
    const afterClearJson = (await afterClear.json()) as {
      fcm: { enabled: boolean; subscribedTokensCount: number };
    };
    expect(afterClearJson.fcm.enabled).toBe(false);
    expect(afterClearJson.fcm.subscribedTokensCount).toBe(0);
  });
});
