import env from '#start/env'
import { MovieSchema } from '#database/schema'
import { scope } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'

export default class Movie extends MovieSchema {
  static readonly TIMEZONE = 'Europe/Paris'

  //Date du jour à Paris.
  static today(): string {
    return DateTime.now().setZone(Movie.TIMEZONE).toISODate()!
  }

  /**
   * Un film qui sort aujourd'hui est considéré comme sorti.
   */
  static released = scope((query) => {
    query.whereNotNull('releaseDate').where('releaseDate', '<=', Movie.today())
  })

  static upcoming = scope((query) => {
    query.where('releaseDate', '>', Movie.today())
  })

  get posterUrl(): string | null {
    return this.posterPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w500${this.posterPath}` : null
  }

  get backdropUrl(): string | null {
    return this.backdropPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w1280${this.backdropPath}` : null
  }

  get releaseYear(): number | null {
    return this.releaseDate ? this.releaseDate.year : null
  }

  /**
   * Formatée côté serveur : new Date('2026-12-09') dans le navigateur serait lue
   * en UTC et pourrait s'afficher le 8 décembre selon le fuseau du visiteur.
   */
  get releaseDateLabel(): string | null {
    return this.releaseDate ? this.releaseDate.setLocale('fr').toFormat('d LLLL yyyy') : null
  }
}
