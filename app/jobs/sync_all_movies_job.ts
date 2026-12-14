import Movie from '#models/movie'
import SyncMovieJob from '#jobs/sync_movie_job'
import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'

/**
 * Mise à jour complète du catalogue.
 *
 * Ce job n'appelle pas TMDB lui-même : il met en file un SyncMovieJob par film.
 * Chaque film a ainsi ses propres tentatives : une erreur sur un film ne fait
 * pas recommencer tout le catalogue.
 */
export default class SyncAllMoviesJob extends Job<Record<string, never>> {
  static options: JobOptions = {
    queue: 'tmdb',
    maxRetries: 3,
  }

  async execute() {
    const movies = await Movie.query().select('id')

    if (movies.length === 0) {
      logger.info('Synchro complète : catalogue vide, rien à mettre en file')
      return
    }

    /**
     * dispatchMany insère tous les jobs en une seule requête SQL (par paquets de 500).
     * Ils partent dans la file `tmdb`, définie dans SyncMovieJob.options.
     */
    await SyncMovieJob.dispatchMany(movies.map((movie) => ({ movieId: movie.id })))

    logger.info(`Synchro complète : ${movies.length} films mis en file`)
  }

  async failed(error: Error) {
    logger.error({ err: error }, 'Synchro complète : échec définitif de la mise en file')
  }
}
