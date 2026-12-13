import { Hono } from 'hono';
import type { AppVariables, Env } from './types';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';

export function createApp() {
  const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

  // Security headers for API and Worker-served responses
  app.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  });

  app.get('/api/health', async (c) => {
    try {
      await c.env.DB.prepare('SELECT 1').first();
      return c.json({ status: 'ok', database: 'connected' });
    } catch {
      return c.json({ status: 'error', database: 'disconnected' }, 500);
    }
  });

  app.route('/api/public', publicRoutes);
  app.route('/api/auth', authRoutes);
  app.route('/api/admin', adminRoutes);

  app.all('/api/*', (c) => {
    return c.json({ error: 'نقطة النهاية المطلوبة غير موجودة' }, 404);
  });

  // Fallback to Cloudflare Workers Static Assets (SPA) when ASSETS binding is present
  app.all('*', async (c) => {
    if (c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.text('Not Found', 404);
  });

  app.onError((err, c) => {
    console.error('Unhandled Worker error:', err);
    return c.json({ error: 'حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً' }, 500);
  });

  return app;
}

const app = createApp();
export default app;
