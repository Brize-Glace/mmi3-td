import env from '#start/env'
import { MovieSchema } from '#database/schema'
import { DateTime } from 'luxon'

export default class Movie extends MovieSchema {
  static readonly TIMEZONE = 'Europe/Paris'

  //Date du jour à Paris.
  static today(): string {
    return DateTime.now().setZone(Movie.TIMEZONE).toISODate()!
  }

  get posterUrl(): string | null {
    return this.posterPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w500${this.posterPath}` : null
  }

  get backdropUrl(): string | null {
    return this.backdropPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w1280${this.backdropPath}` : null
  }

  get releaseYear(): number | null {
    return this.releaseDate ? this.releaseDate.year : null
  }
}
