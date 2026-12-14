import { bindings, defineConfig } from '@cloudflare/config/public';

export default defineConfig({
  worker: {
    name: 'global-platform',
    compatibilityDate: '2025-03-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './src/worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: [
        '/api/*',
        '/',
        '/fields',
        '/register',
        '/register/*',
        '/track',
        '/privacy',
        '/terms',
        '/admin',
        '/admin/*',
      ],
    },
    env: {
      DB: bindings.d1({
        name: 'global-platform-db',
        id: 'abadc50b-81b9-45e1-85a6-e7f3b1ce60b6',
      }),
      ASSETS: bindings.assets(),
      APP_ENV: bindings.text('production'),
      FIREBASE_API_KEY: bindings.text('AIzaSyCAWHCpTzPwLvxzAIecBOxciQOZ-Ajzi_E'),
      FIREBASE_AUTH_DOMAIN: bindings.text('shiban-a2757.firebaseapp.com'),
      FIREBASE_PROJECT_ID: bindings.text('shiban-a2757'),
      FIREBASE_MESSAGING_SENDER_ID: bindings.text('45283310547'),
      FIREBASE_APP_ID: bindings.text('1:45283310547:web:d2045b400808f5e1d30d26'),
      FIREBASE_VAPID_KEY: bindings.text(
        'BHIlLJHO85uG7dfNUAMt3O5DFhf3HhG96kRCx177hLhmH2mhbDPa0BNMLm9xaUbQPB1w9tgYhqrusC5LfU4p9yg'
      ),
    },
  },
});
