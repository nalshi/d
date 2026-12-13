import { bindings, defineConfig } from '@cloudflare/config/public';

export default defineConfig({
  worker: {
    name: 'global-platform',
    compatibilityDate: '2025-03-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './src/worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      DB: bindings.d1({
        name: 'global-platform-db',
        id: '00000000-0000-0000-0000-000000000000',
      }),
      ASSETS: bindings.assets(),
      APP_ENV: bindings.text('production'),
    },
  },
});
