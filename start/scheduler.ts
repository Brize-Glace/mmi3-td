import ImportUpcomingMoviesJob from '#jobs/import_upcoming_movies_job'
import SyncAllMoviesJob from '#jobs/sync_all_movies_job'

await ImportUpcomingMoviesJob.schedule({})
  .id('movies:import-upcoming')
  .cron('30 2 * * *')
  .timezone('Europe/Paris')

await SyncAllMoviesJob.schedule({}).id('movies:sync-all').cron('0 3 * * *').timezone('Europe/Paris')
