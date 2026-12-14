# Ciné-club — instructions pour l'agent

TP MMI3 « Synchroniser le catalogue avec TMDB et alerter les utilisateurs ».
Sujet : https://github.com/batosai/mmi3/blob/main/step-05/tp-synchro-tmdb.md

Ce fichier évolue au fil du TP : quand l'agent se trompe deux fois de la même façon, on ajoute une règle ici, dans un commit dédié.

## Projet

- **Stack** : AdonisJS 7 (Node ≥ 24, ESM, TypeScript), Lucid + SQLite (`better-sqlite3`, fichier `tmp/db.sqlite3`), Inertia + React 19 (Vite), VineJS, Luxon, Tuyau, client HTTP `ky`.
- **À ajouter pendant le TP** : `@adonisjs/queue` (driver `database`) et `@adonisjs/mail` (transport SMTP).
- **Organisation** :
  - `app/controllers/` contrôleurs HTTP (`movies_controller.ts`, `reviews_controller.ts`…)
  - `app/models/` modèles Lucid, qui étendent les classes générées dans `database/schema.ts`
  - `app/services/` logique métier et appels externes (`tmdb_service.ts`)
  - `app/jobs/` jobs de la file (à créer)
  - `app/mails/` classes d'email (à créer)
  - `app/transformers/` sérialisation vers Inertia ; `app/validators/` VineJS
  - `commands/` commandes ace (`movies:sync`, `movies:upcoming`, `notify:movie-releases`)
  - `start/` routes, kernel, env ; `config/` configuration des paquets
  - `database/migrations/`, `database/seeders/` ; `database/schema.ts` est **généré** par Lucid
  - `inertia/pages/`, `inertia/components/`, `inertia/layouts/` front React
- Imports via les alias `#controllers/*`, `#models/*`, `#services/*`, `#jobs/*`… (voir `imports` dans `package.json`), jamais de chemins relatifs vers `app/`.

## Commandes

```bash
npm run dev                          # serveur HTTP (HMR)
node ace queue:work --all-queues     # worker : écoute default + tmdb + mails (sans l'option : default seulement)
node ace migration:run               # migrations
node ace db:seed                     # seeders (films populaires + prochaines sorties)
npm run typecheck                    # tsc serveur + inertia
npm run lint
npm test                             # node ace test (suites unit, functional, browser)
npx maildev                          # SMTP local :1025, interface http://localhost:1080
node ace movies:sync <id> [--queue] | --all
node ace movies:upcoming [--queue]
node ace notify:movie-releases [--dry-run]
node ace list                        # vérifier commandes et planifications
```

En local il y a trois process : serveur, worker, commandes ace. Vérifier les options exactes de `queue:work` avec `node ace queue:work --help` plutôt que de les inventer.

## Contraintes du TP

- **Planification et tâches de fond uniquement avec `@adonisjs/queue`** (jobs + planification de la queue). Interdits : `cron` système, `node-cron`, tout autre planificateur, `setInterval`, traitement lourd pendant une requête HTTP.
- Files nommées : **`tmdb`** pour tous les jobs TMDB, **`mails`** pour tous les jobs d'email.
- Fuseau horaire : **`Europe/Paris`** pour toutes les planifications et pour le calcul de « aujourd'hui ». Ne pas se fier au `TZ` du process (UTC).
- Planifications définies dans le code, versionnées, non dupliquées au redémarrage :
  - import des prochaines sorties : chaque nuit, **avant 3h** ;
  - synchro complète du catalogue : chaque nuit à **3h** ;
  - alertes de sortie : chaque matin à **8h**.
- **Synchro** : un job par film (le job « complet » met en file un job par film). Erreur réseau / 5xx / rate limit → retry avec délai croissant pour ce film seul ; 404 → pas de retry, warning dans les logs ; film supprimé entre-temps → fin sans erreur ; échec définitif → log.
- Le service de mise à jour n'écrit en base **que si quelque chose a changé** (dirty Lucid) et renvoie les colonnes modifiées (ancienne / nouvelle valeur).
- La conversion « film TMDB → attributs du modèle » existe **à un seul endroit**, partagée par le seeder, la synchro et l'import.
- **Prochaines sorties** : endpoint Upcoming, région FR, plusieurs pages avec limite raisonnable, uniquement date ≥ aujourd'hui, aucun doublon (upsert sur l'id TMDB).
- **Accueil** : rail « Prochainement au cinéma » (6 films, du plus proche au plus lointain, date en toutes lettres « Sortie le 9 décembre 2026 », pas de « Tout voir », masqué si vide). La bannière « À l'affiche » ne montre jamais un film non sorti. Ne pas toucher aux autres rails.
- **Suivi** : utilisateur connecté, film non sorti uniquement (vérifié côté serveur), contrainte d'unicité en base, `ON DELETE CASCADE` côté utilisateur et film. La règle « film non encore sorti » est écrite **à un seul endroit** (modèle), utilisée par contrôleur et affichage.
- **Emails** : jamais envoyés pendant la requête HTTP (mise en file). Alerte jour J : le job planifié met en file un job par email dans `mails` ; une alerte n'est jamais envoyée deux fois ; échec définitif = non marquée envoyée ; les alertes en retard partent au passage suivant.
- Commandes ace : film déjà à jour → message explicite ; id inconnu, film absent de TMDB ou appel sans argument → erreur claire et code de sortie non nul ; synopsis tronqués dans les tableaux ; `--dry-run` n'envoie rien.

## Conventions

- Fichiers en `snake_case` (`tmdb_service.ts`, `sync_movie_job.ts`), classes en `PascalCase`, une classe par fichier ; jobs dans `app/jobs/`, services dans `app/services/`, mails dans `app/mails/`.
- Utiliser les générateurs ace (`node ace make:migration`, `make:model`, `make:command`, `make:job`…) plutôt que d'écrire les fichiers de zéro.
- Commentaires et textes d'interface **en français** ; noms de code (variables, fonctions, colonnes) en anglais.
- Dates : `release_date` est une chaîne `AAAA-MM-JJ` chez TMDB, un `DateTime` Luxon côté modèle.
- Appels TMDB uniquement via `TmdbService` (`language: 'fr-FR'`).
- Messages de commit **Conventional Commits en anglais** : `feat(movies): …`, `fix(queue): …`, `refactor(db): …`, `docs(agents): …`. Petits commits, un par étape logique.
- Formatage Prettier (`@adonisjs/prettier-config`), lint ESLint ; `npm run typecheck` doit passer avant un commit.

## Interdits

- Ne **jamais** lire, afficher ni commiter `.env` (ni clé TMDB, ni secret SMTP). Les nouvelles variables vont dans `.env.example` (valeurs vides) et `start/env.ts`.
- Ne jamais commiter `.claude/settings.local.json`.
- Ne **pas modifier une migration déjà jouée** : créer une nouvelle migration.
- Ne pas modifier `database/schema.ts` à la main ; les tables de la queue doivent en être exclues.
- Pas de `cron`, `node-cron`, `setInterval` ni autre planificateur (voir contraintes).
- Ne pas utiliser de vraie boîte mail pour tester : MailDev.
- Ne pas installer de paquet non demandé par le sujet sans le signaler.

## Pièges connus

- SQLite multi-process : en cas de `database is locked`, activer le mode WAL.
- `npm run typecheck` peut signaler des erreurs préexistantes dans `providers/api_provider.ts` et `app/controllers/reviews_controller.ts`.
