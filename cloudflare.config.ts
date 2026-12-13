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
        id: 'abadc50b-81b9-45e1-85a6-e7f3b1ce60b6',
      }),
      ASSETS: bindings.assets(),
      APP_ENV: bindings.text('production'),
    },
  },
});
