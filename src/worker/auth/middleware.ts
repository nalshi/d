import type { MiddlewareHandler } from 'hono';
import type { AppVariables, Env } from '../types';
import { timingSafeEqual } from './crypto';
import { getSessionFromRequest } from './session';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const requireAdmin: MiddlewareHandler<{ Bindings: Env; Variables: AppVariables }> = async (
  c,
  next
) => {
  const result = await getSessionFromRequest(c);
  if (!result) {
    return c.json({ error: 'انتهت الجلسة أو لم يتم تسجيل الدخول. يرجى تسجيل الدخول.' }, 401);
  }
  c.set('admin', result.admin);
  c.set('session', result.session);
  await next();
};

export const requireCsrf: MiddlewareHandler<{ Bindings: Env; Variables: AppVariables }> = async (
  c,
  next
) => {
  if (!MUTATING_METHODS.has(c.req.method.toUpperCase())) {
    await next();
    return;
  }

  const origin = c.req.header('Origin');
  if (origin) {
    const requestOrigin = new URL(c.req.url).origin;
    if (origin !== requestOrigin) {
      return c.json({ error: 'طلب غير مصرح به (Origin mismatch)' }, 403);
    }
  }

  const session = c.get('session');
  const headerToken = c.req.header('X-CSRF-Token');
  if (!session || !headerToken || !timingSafeEqual(headerToken, session.csrf_token)) {
    return c.json({ error: 'رمز الحماية CSRF غير صالح أو مفقود' }, 403);
  }

  await next();
};
