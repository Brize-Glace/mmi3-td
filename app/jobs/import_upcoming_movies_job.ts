import upcomingImport from '#services/upcoming_import_service'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'

export default class ImportUpcomingMoviesJob extends Job<Record<string, never>> {
  static options: JobOptions = {
    queue: 'tmdb',
    maxRetries: 3,
    retry: {
      backoff: exponentialBackoff({ baseDelay: '30s', maxDelay: '10m', multiplier: 2 }),
    },
  }

  async execute() {
    const { created, updated } = await upcomingImport.run()
    logger.info(`Prochaines sorties : ${created} ajoutées, ${updated} mises à jour`)
  }

  async failed(error: Error) {
    logger.error({ err: error }, 'Prochaines sorties : échec définitif de l’import')
  }
}
