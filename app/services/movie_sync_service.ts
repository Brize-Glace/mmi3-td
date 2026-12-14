import type Movie from '#models/movie'
import tmdb, { type TmdbMovie } from '#services/tmdb_service'
import { DateTime } from 'luxon'

export interface MovieChange {
  column: string
  before: unknown
  after: unknown
}

export function toMovieAttributes(movie: TmdbMovie) {
  return {
    tmdbId: movie.id,
    title: movie.title,
    originalTitle: movie.original_title,
    overview: movie.overview || null,
    posterPath: movie.poster_path,
    backdropPath: movie.backdrop_path,
    releaseDate: movie.release_date ? DateTime.fromISO(movie.release_date) : null,
    voteAverage: movie.vote_average,
    voteCount: movie.vote_count,
    popularity: movie.popularity,
    originalLanguage: movie.original_language,
  }
}

export class MovieSyncService {
  async sync(movie: Movie): Promise<MovieChange[]> {
    const details = await tmdb.details(movie.tmdbId)

    movie.merge(toMovieAttributes(details))

    if (!movie.$isDirty) {
      return []
    }

    const changes = Object.entries(movie.$dirty).map(([column, after]) => ({
      column,
      before: movie.$original[column],
      after,
    }))

    await movie.save()

    return changes
  }
}

export default new MovieSyncService()
