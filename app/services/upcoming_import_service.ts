import Movie from '#models/movie'
import tmdb, { type TmdbMovie } from '#services/tmdb_service'
import { toMovieAttributes } from '#services/movie_sync_service'

const MAX_PAGES = 5

export interface UpcomingImportResult {
  created: number
  updated: number
}

export class UpcomingImportService {
  /**
   * Importe les prochaines sorties en France (date >= aujourd'hui, heure de Paris).
   * Upsert sur tmdb_id : relancer l'import met à jour les films connus sans doublon.
   */
  async run(): Promise<UpcomingImportResult> {
    const today = Movie.today()
    const movies = new Map<number, TmdbMovie>()

    let totalPages = 1
    for (let page = 1; page <= Math.min(totalPages, MAX_PAGES); page++) {
      const response = await tmdb.upcoming(page)
      totalPages = response.total_pages

      for (const movie of response.results) {
        if (movie.release_date && movie.release_date >= today) {
          movies.set(movie.id, movie)
        }
      }
    }

    if (movies.size === 0) {
      return { created: 0, updated: 0 }
    }

    const known = await Movie.query()
      .whereIn('tmdb_id', [...movies.keys()])
      .select('tmdb_id')

    await Movie.updateOrCreateMany(
      'tmdbId',
      [...movies.values()].map((movie) => toMovieAttributes(movie))
    )

    return { created: movies.size - known.length, updated: known.length }
  }
}

export default new UpcomingImportService()
