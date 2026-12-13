import { Hono } from 'hono';
import type { AdminRow, AppVariables, Env } from '../types';
import { hashPassword, verifyPassword } from '../auth/crypto';
import { requireAdmin, requireCsrf } from '../auth/middleware';
import { clearAdminSession, createAdminSession, getClientIp, getSessionFromRequest } from '../auth/session';
import { recordActivity } from '../services/activityLog';
import { changePasswordSchema, loginSchema } from '../validation/schemas';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export const authRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

authRoutes.get('/me', async (c) => {
  const result = await getSessionFromRequest(c);
  if (!result) {
    return c.json({ authenticated: false }, 401);
  }
  return c.json({
    authenticated: true,
    admin: result.admin,
    csrfToken: result.session.csrf_token,
  });
});

authRoutes.post('/login', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة الطلب غير صالحة' }, 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى إدخال بيانات الدخول كاملة' },
      400
    );
  }

  const identifierLower = parsed.data.identifier.toLowerCase();
  const ip = getClientIp(c);

  const attemptRow = await c.env.DB.prepare(
    `SELECT id, attempts_count, locked_until
     FROM login_attempts
     WHERE identifier = ? AND ip_address = ?`
  )
    .bind(identifierLower, ip)
    .first<{ id: number; attempts_count: number; locked_until: string | null }>();

  if (attemptRow?.locked_until) {
    const lockedUntilMs = Date.parse(attemptRow.locked_until);
    if (!Number.isNaN(lockedUntilMs) && lockedUntilMs > Date.now()) {
      const remainingMins = Math.max(1, Math.ceil((lockedUntilMs - Date.now()) / 60_000));
      return c.json(
        {
          error: `تم إيقاف محاولات تسجيل الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة. يرجى المحاولة بعد ${remainingMins} دقيقة.`,
          code: 'ACCOUNT_LOCKED',
        },
        429
      );
    }
  }

  const admin = await c.env.DB.prepare(
    `SELECT id, username, email, full_name, password_hash, role, is_active, last_login_at, created_at, updated_at
     FROM admins
     WHERE lower(username) = ? OR lower(email) = ?
     LIMIT 1`
  )
    .bind(identifierLower, identifierLower)
    .first<AdminRow>();

  // Run PBKDF2 even when user doesn't exist to minimize timing leakage
  const validPassword =
    admin && admin.is_active === 1
      ? await verifyPassword(parsed.data.password, admin.password_hash)
      : await verifyPassword(
          parsed.data.password,
          'pbkdf2_sha256$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
        ).then(() => false);

  if (!admin || admin.is_active !== 1 || !validPassword) {
    const nextCount =
      attemptRow && (!attemptRow.locked_until || Date.parse(attemptRow.locked_until) <= Date.now())
        ? attemptRow.attempts_count + 1
        : 1;
    const lockedUntil =
      nextCount >= MAX_LOGIN_ATTEMPTS
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString()
        : null;

    await c.env.DB.prepare(
      `INSERT INTO login_attempts (identifier, ip_address, attempts_count, locked_until, last_attempt_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(identifier, ip_address) DO UPDATE SET
         attempts_count = excluded.attempts_count,
         locked_until = excluded.locked_until,
         last_attempt_at = datetime('now')`
    )
      .bind(identifierLower, ip, nextCount, lockedUntil)
      .run();

    const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - nextCount);
    const errorMsg = lockedUntil
      ? `تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة بعد ${LOCKOUT_MINUTES} دقيقة.`
      : `اسم المستخدم أو كلمة المرور غير صحيحة.${remaining > 0 ? ` (المحاولات المتبقية: ${remaining})` : ''}`;

    return c.json({ error: errorMsg }, lockedUntil ? 429 : 401);
  }

  // Clear attempts on successful login
  await c.env.DB.prepare(
    'DELETE FROM login_attempts WHERE identifier = ? AND ip_address = ?'
  )
    .bind(identifierLower, ip)
    .run();

  await c.env.DB.prepare("UPDATE admins SET last_login_at = datetime('now') WHERE id = ?")
    .bind(admin.id)
    .run();

  const { csrfToken, expiresAt } = await createAdminSession(c, admin);

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'login',
    entityType: 'admin',
    entityId: admin.id,
    description: `تسجيل دخول المدير (${admin.username}) إلى لوحة التحكم`,
    ipAddress: ip,
  });

  return c.json({
    admin: {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      full_name: admin.full_name,
      role: admin.role,
    },
    csrfToken,
    expiresAt,
  });
});

authRoutes.post('/logout', requireAdmin, requireCsrf, async (c) => {
  const admin = c.get('admin')!;
  const session = c.get('session')!;
  await clearAdminSession(c, session.id);

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'logout',
    entityType: 'admin',
    entityId: admin.id,
    description: `تسجيل خروج المدير (${admin.username}) من لوحة التحكم`,
    ipAddress: getClientIp(c),
  });

  return c.json({ success: true });
});

authRoutes.post('/change-password', requireAdmin, requireCsrf, async (c) => {
  const admin = c.get('admin')!;
  const session = c.get('session')!;

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة الطلب غير صالحة' }, 400);
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'بيانات كلمة المرور غير صالحة' },
      400
    );
  }

  const adminRow = await c.env.DB.prepare(
    'SELECT password_hash FROM admins WHERE id = ?'
  )
    .bind(admin.id)
    .first<{ password_hash: string }>();

  if (!adminRow || !(await verifyPassword(parsed.data.currentPassword, adminRow.password_hash))) {
    return c.json({ error: 'كلمة المرور الحالية غير صحيحة' }, 400);
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await c.env.DB.prepare(
    "UPDATE admins SET password_hash = ?, updated_at = datetime('now') WHERE id = ?"
  )
    .bind(newHash, admin.id)
    .run();

  // Revoke other active sessions for this admin
  await c.env.DB.prepare(
    'DELETE FROM admin_sessions WHERE admin_id = ? AND id != ?'
  )
    .bind(admin.id, session.id)
    .run();

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'password_changed',
    entityType: 'admin',
    entityId: admin.id,
    description: `تغيير كلمة مرور المدير (${admin.username})`,
    ipAddress: getClientIp(c),
  });

  return c.json({ success: true });
});
