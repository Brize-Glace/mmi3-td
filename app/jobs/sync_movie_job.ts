import Movie from '#models/movie'
import movieSync from '#services/movie_sync_service'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import logger from '@adonisjs/core/services/logger'
import { HTTPError } from 'ky'

interface SyncMovieJobPayload {
  movieId: number
}

export default class SyncMovieJob extends Job<SyncMovieJobPayload> {
  static options: JobOptions = {
    queue: 'tmdb',
    maxRetries: 5,
    retry: {
      backoff: exponentialBackoff({ baseDelay: '10s', maxDelay: '10m', multiplier: 2 }),
    },
  }

  async execute() {
    const movie = await Movie.find(this.payload.movieId)

    if (!movie) {
      logger.info(`Film #${this.payload.movieId} introuvable en base, syncro ignorée.`)
      return
    }

    try {
      const changes = await movieSync.sync(movie)

      if (changes.length > 0) {
        const columns = changes.map((change) => change.column).join(', ')
        logger.info(`Film #${this.payload.movieId}, "${movie.title}" mis à jour: ${columns}`)
      }
    } catch (error) {
      if (error instanceof HTTPError && error.response.status === 404) {
        logger.warn(
          `Film #${movie.id} (TMDB ${movie.tmdbId}) introuvable sur TMDB, pas de nouvel essai`
        )
        return
      }

      throw error
    }
  }

  async failed(error: Error) {
    logger.error({ err: error }, `Film #${this.payload.movieId} : echec définitif de la syncro.`)
  }
}
