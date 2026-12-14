import env from '#start/env'
import { defineConfig, drivers } from '@adonisjs/queue'

export default defineConfig({
  default: env.get('QUEUE_DRIVER', 'database'),

  adapters: {
    database: drivers.database(),
    sync: drivers.sync(),
  },

  /**
   * Files nommées du TP : `tmdb` pour les appels à TMDB, `mails` pour les emails.
   * Le worker les écoute toutes avec `node ace queue:work --all-queues`.
   */
  queues: {
    tmdb: {},
    mails: {},
  },

  worker: {
    concurrency: 5,
    idleDelay: '2s',
  },

  locations: ['./app/jobs/**/*.{ts,js}'],
})