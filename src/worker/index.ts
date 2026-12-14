import { Hono } from 'hono';
import type { AppVariables, Env } from './types';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';
import { injectSocialMetaHtml, resolveRouteSocialMeta } from './services/seoMeta';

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

  // Fallback to Cloudflare Workers Static Assets (SPA) with dynamic Open Graph / WhatsApp link preview meta tags
  app.all('*', async (c) => {
    if (!c.env.ASSETS) {
      return c.text('Not Found', 404);
    }

    const assetRes = await c.env.ASSETS.fetch(c.req.raw);
    const method = c.req.method.toUpperCase();
    const pathname = new URL(c.req.url).pathname;
    const contentType = assetRes.headers.get('content-type') || '';

    if (
      (method === 'GET' || method === 'HEAD') &&
      assetRes.ok &&
      contentType.includes('text/html') &&
      !/\.[a-z0-9]+$/i.test(pathname)
    ) {
      const rawHtml = await assetRes.text();
      const meta = await resolveRouteSocialMeta(c.env.DB, c.req.url);
      const enhancedHtml = injectSocialMetaHtml(rawHtml, meta);

      const headers = new Headers(assetRes.headers);
      headers.delete('content-length');
      headers.delete('etag');
      headers.set('content-type', 'text/html; charset=UTF-8');

      return new Response(method === 'HEAD' ? null : enhancedHtml, {
        status: assetRes.status,
        headers,
      });
    }

    return assetRes;
  });

  app.onError((err, c) => {
    console.error('Unhandled Worker error:', err);
    return c.json({ error: 'حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً' }, 500);
  });

  return app;
}

const app = createApp();
export default app;
