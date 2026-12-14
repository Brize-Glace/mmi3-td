import SyncAllMoviesJob from '#jobs/sync_all_movies_job'

await SyncAllMoviesJob.schedule({}).id('movies:sync-all').cron('0 3 * * *').timezone('Europe/Paris')
