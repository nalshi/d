import type { Context } from 'hono';
import type { AdminRow, AdminSessionRow, AppVariables, AuthenticatedAdmin, Env } from '../types';
import { generateSecureToken, hmacSign, hmacVerify, sha256Hex, timingSafeEqual } from './crypto';

export const SESSION_COOKIE_NAME = 'gp_admin_session';
const SESSION_TTL_HOURS = 24;

export function getClientIp(c: Context): string {
  const cfIp = c.req.header('CF-Connecting-IP');
  if (cfIp) return cfIp.trim();
  const xff = c.req.header('X-Forwarded-For');
  if (xff) return xff.split(',')[0].trim();
  return '127.0.0.1';
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function getHmacSecret(env: Env): string | null {
  return env.SESSION_SECRET && env.SESSION_SECRET.trim().length >= 16
    ? env.SESSION_SECRET.trim()
    : null;
}

function buildCookieString(value: string, maxAgeSeconds: number, isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export async function createAdminSession(
  c: Context<{ Bindings: Env; Variables: AppVariables }>,
  admin: AdminRow
): Promise<{ csrfToken: string; expiresAt: string }> {
  const sessionId = crypto.randomUUID();
  const rawToken = generateSecureToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const csrfToken = generateSecureToken(24);
  const expiresDate = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);
  const expiresAt = expiresDate.toISOString();

  // Opportunistically clean expired sessions
  await c.env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at <= datetime('now')").run();

  await c.env.DB.prepare(
    `INSERT INTO admin_sessions (id, admin_id, token_hash, csrf_token, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      sessionId,
      admin.id,
      tokenHash,
      csrfToken,
      getClientIp(c),
      c.req.header('User-Agent')?.slice(0, 250) ?? null,
      expiresAt
    )
    .run();

  let cookiePayload = `${sessionId}.${rawToken}`;
  const secret = getHmacSecret(c.env);
  if (secret) {
    const sig = await hmacSign(cookiePayload, secret);
    cookiePayload = `${cookiePayload}.${sig}`;
  }

  const isHttps = new URL(c.req.url).protocol === 'https:';
  c.header('Set-Cookie', buildCookieString(cookiePayload, SESSION_TTL_HOURS * 3600, isHttps));

  return { csrfToken, expiresAt };
}

export async function getSessionFromRequest(
  c: Context<{ Bindings: Env; Variables: AppVariables }>
): Promise<{ admin: AuthenticatedAdmin; session: AdminSessionRow } | null> {
  const cookies = parseCookies(c.req.header('Cookie'));
  const rawCookie = cookies[SESSION_COOKIE_NAME];
  if (!rawCookie) return null;

  const parts = rawCookie.split('.');
  if (parts.length < 2 || parts.length > 3) return null;

  const [sessionId, rawToken, sig] = parts;
  if (!sessionId || !rawToken) return null;

  const secret = getHmacSecret(c.env);
  if (secret) {
    if (!sig) return null;
    const validSig = await hmacVerify(`${sessionId}.${rawToken}`, sig, secret);
    if (!validSig) return null;
  }

  const tokenHash = await sha256Hex(rawToken);

  const row = await c.env.DB.prepare(
    `SELECT
       s.id AS s_id, s.admin_id AS s_admin_id, s.token_hash AS s_token_hash,
       s.csrf_token AS s_csrf_token, s.ip_address AS s_ip_address,
       s.user_agent AS s_user_agent, s.expires_at AS s_expires_at, s.created_at AS s_created_at,
       a.id AS a_id, a.username AS a_username, a.email AS a_email,
       a.full_name AS a_full_name, a.role AS a_role, a.is_active AS a_is_active
     FROM admin_sessions s
     INNER JOIN admins a ON a.id = s.admin_id
     WHERE s.id = ? AND a.is_active = 1`
  )
    .bind(sessionId)
    .first<{
      s_id: string;
      s_admin_id: number;
      s_token_hash: string;
      s_csrf_token: string;
      s_ip_address: string | null;
      s_user_agent: string | null;
      s_expires_at: string;
      s_created_at: string;
      a_id: number;
      a_username: string;
      a_email: string;
      a_full_name: string;
      a_role: AdminRow['role'];
      a_is_active: number;
    }>();

  if (!row) return null;

  if (!timingSafeEqual(tokenHash, row.s_token_hash)) {
    return null;
  }

  if (Date.parse(row.s_expires_at) <= Date.now()) {
    await c.env.DB.prepare('DELETE FROM admin_sessions WHERE id = ?').bind(sessionId).run();
    return null;
  }

  return {
    admin: {
      id: row.a_id,
      username: row.a_username,
      email: row.a_email,
      full_name: row.a_full_name,
      role: row.a_role,
    },
    session: {
      id: row.s_id,
      admin_id: row.s_admin_id,
      token_hash: row.s_token_hash,
      csrf_token: row.s_csrf_token,
      ip_address: row.s_ip_address,
      user_agent: row.s_user_agent,
      expires_at: row.s_expires_at,
      created_at: row.s_created_at,
    },
  };
}

export async function clearAdminSession(
  c: Context<{ Bindings: Env; Variables: AppVariables }>,
  sessionId?: string
): Promise<void> {
  if (sessionId) {
    await c.env.DB.prepare('DELETE FROM admin_sessions WHERE id = ?').bind(sessionId).run();
  }
  const isHttps = new URL(c.req.url).protocol === 'https:';
  c.header('Set-Cookie', buildCookieString('', 0, isHttps));
}
