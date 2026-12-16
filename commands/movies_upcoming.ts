import ImportUpcomingMoviesJob from '#jobs/import_upcoming_movies_job'
import upcomingImport from '#services/upcoming_import_service'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class MoviesUpcoming extends BaseCommand {
  static commandName = 'movies:upcoming'
  static description = 'Importe les prochaines sorties en France depuis TMDB'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.boolean({ description: 'Mettre en file au lieu d’importer tout de suite' })
  declare queue: boolean

  async run() {
    if (this.queue) {
      await ImportUpcomingMoviesJob.dispatch({})
      this.logger.success(
        'Import des prochaines sorties mis en file « tmdb », il sera traité par le worker.'
      )
      return
    }

    const { created, updated } = await upcomingImport.run()
    this.logger.success(`Prochaines sorties : ${created} ajoutée(s), ${updated} mise(s) à jour.`)
  }
}
