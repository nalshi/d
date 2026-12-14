import fs from 'node:fs';
import path from 'node:path';
import { getPlatformProxy, type PlatformProxy } from 'wrangler';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/worker/index';
import {
  escapeHtmlAttr,
  injectSocialMetaHtml,
  resolveRouteSocialMeta,
} from '../src/worker/services/seoMeta';
import type { Env } from '../src/worker/types';

function splitSqlStatements(sql: string): string[] {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

describe('WhatsApp & Open Graph Dynamic Social Meta Service', () => {
  let proxy: PlatformProxy<Env>;
  let db: D1Database;

  beforeAll(async () => {
    proxy = await getPlatformProxy<Env>({ persist: false, remoteBindings: false });
    db = proxy.env.DB;

    const migrationsDir = path.resolve(process.cwd(), 'migrations');
    for (const file of ['0001_initial_schema.sql', '0002_seed_initial_content.sql']) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      for (const stmt of splitSqlStatements(sql)) {
        await db.prepare(stmt).run();
      }
    }
  }, 30_000);

  afterAll(async () => {
    if (proxy) await proxy.dispose();
  });

  it('escapes HTML attribute characters safely', () => {
    expect(escapeHtmlAttr(`منصة "العالمية" <script>&'`)).toBe(
      'منصة &quot;العالمية&quot; &lt;script&gt;&amp;&#39;'
    );
  });

  it('resolves homepage Open Graph meta with منصة العالمية and absolute HTTPS og-image URL', async () => {
    const meta = await resolveRouteSocialMeta(db, 'https://global-platform.example.workers.dev/');
    expect(meta.siteName).toBe('منصة العالمية');
    expect(meta.title).toContain('منصة العالمية');
    expect(meta.imageUrl).toBe('https://global-platform.example.workers.dev/og-image.png');

    const baseHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
    const output = injectSocialMetaHtml(baseHtml, meta);

    expect(output).toContain('<meta property="og:site_name" content="منصة العالمية" />');
    expect(output).toContain(
      '<meta property="og:image" content="https://global-platform.example.workers.dev/og-image.png" />'
    );
    expect(output).toContain(
      '<meta property="og:image:secure_url" content="https://global-platform.example.workers.dev/og-image.png" />'
    );
    expect(output).toContain('<meta property="og:image:width" content="1200" />');
    expect(output).toContain('<meta property="og:image:height" content="630" />');
    expect(output).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it('resolves per-field Open Graph metadata when sharing a /register/:id URL', async () => {
    const sampleHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
    const app = createApp();
    const env: Env = {
      DB: db,
      ASSETS: {
        fetch: () =>
          Promise.resolve(
            new Response(sampleHtml, {
              status: 200,
              headers: { 'content-type': 'text/html; charset=utf-8' },
            })
          ),
      } as unknown as Fetcher,
      APP_ENV: 'test',
    };

    const res = await app.fetch(
      new Request('https://global-platform.example.workers.dev/register/1'),
      env
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>التسجيل في مجال تكنولوجيا المعلومات | منصة العالمية</title>');
    expect(html).toContain(
      '<meta property="og:title" content="التسجيل في مجال تكنولوجيا المعلومات | منصة العالمية" />'
    );
    expect(html).toContain(
      '<meta property="og:url" content="https://global-platform.example.workers.dev/register/1" />'
    );
  });
});
