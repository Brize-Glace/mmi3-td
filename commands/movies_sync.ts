import Movie from '#models/movie'
import SyncMovieJob from '#jobs/sync_movie_job'
import SyncAllMoviesJob from '#jobs/sync_all_movies_job'
import movieSync, { type MovieChange } from '#services/movie_sync_service'
import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { HTTPError } from 'ky'
import { DateTime } from 'luxon'

const MAX_CELL_LENGTH = 60

export default class MovieSync extends BaseCommand {
  static commandName = 'movies:sync'
  static description = 'Met à jour un film, ou tout le catalogue depuis TMDB.'

  static options: CommandOptions = {
    startApp: true,
  }

  @args.string({ description: 'Identifiant local du film', required: false })
  declare id?: string

  @flags.boolean({ description: 'Met à jour tout le catalogue' })
  declare all: boolean

  @flags.boolean({ description: 'Mettre en file au lieu de mettre à jour tout de suite' })
  declare queue: boolean

  async run() {
    if (this.all && this.id) {
      return this.#abort('Indiquez un identifiant OU --all, pas les deux')
    }

    if (this.all) {
      return this.queue ? this.#queueAll() : this.#syncAll()
    }

    if (!this.id) {
      return this.#abort(
        'Indiquez un identifiant de film ou --all. Exemple: node ace movie:sync 42'
      )
    }
    const movieId = Number(this.id)
    if (!Number.isInteger(movieId) || movieId < 1) {
      return this.#abort(`« ${this.id} » n'est pas un identifiant valide.`)
    }

    const movie = await Movie.find(movieId)

    if (!movie) {
      return this.#abort(`Aucun film #${movieId} dans le catalogue.`)
    }

    if (this.queue) {
      await SyncMovieJob.dispatch({ movieId })
      this.logger.success(`Film #${movieId} mis en file "tmdb", il sera traité par le worker.`)
      return
    }

    try {
      const changes = await movieSync.sync(movie)

      if (changes.length === 0) {
        this.logger.info(`Film #${movie.id} "${movie.title}": déjà à jour.`)
        return
      }

      this.logger.success(
        `Film #${movie.id} "${movie.title}": ${changes.length} colonnes mis à jour.`
      )
      this.#renderChanges(changes)
    } catch (error) {
      if (error instanceof HTTPError && error.response.status === 404) {
        return this.#abort(`Film #${movie.id} (TMDB ${movie.tmdbId}) introuvable sur TMDB.`)
      }
      throw error
    }
  }

  async #queueAll() {
    await SyncAllMoviesJob.dispatch({})
    this.logger.success('Synchro complète mise en file « tmdb », elle sera traitée par le worker.')
  }

  async #syncAll() {
    const movies = await Movie.all()
    let updated = 0
    let failed = 0

    for (const movie of movies) {
      try {
        const changes = await movieSync.sync(movie)
        if (changes.length > 0) {
          updated++
          const columns = changes.map((change) => change.column).join(', ')
          this.logger.info(`#${movie.id} "${movie.title} : ${columns}`)
        }
      } catch (error) {
        failed++
        this.logger.error(`#${movie.id} "${movie.title}": ${(error as Error).message}`)
      }
    }

    const upToDate = movies.length - updated - failed
    this.logger.success(
      `${movies.length} film traités. ${updated} mis à jour, ${upToDate} déjà à jour, ${failed} en erreur.`
    )

    if (failed > 0) {
      this.exitCode = 1
    }
  }

  #renderChanges(changes: MovieChange[]) {
    const table = this.ui.table().head(['Colonne', 'Avant', 'Après'])

    for (const change of changes) {
      table.row([change.column, formatCell(change.before), formatCell(change.after)])
    }

    table.render()
  }

  #abort(message: string) {
    this.logger.error(message)
    this.exitCode = 1
  }
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '—'
  }

  if (DateTime.isDateTime(value)) {
    return value.toISODate() ?? '—'
  }

  const text = String(value)
  return text.length > MAX_CELL_LENGTH ? `${text.slice(0, MAX_CELL_LENGTH - 1)}...` : text
}
