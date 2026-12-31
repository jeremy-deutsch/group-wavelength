import { defineConfig, exports } from 'cf/config'
import * as entrypoint from './src/server' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'dial-pals',
    compatibilityDate: '2026-06-01',
    entrypoint,
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    exports: {
      GameRoom: exports.durableObject({ storage: 'sqlite' }),
    },
  },
})
