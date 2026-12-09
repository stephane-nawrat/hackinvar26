# AGENTS.md — Arbor'IA Sainte-Maxime

Prototype construit pendant le hackathon Hack'in Var 2026 (défi de la ville de Sainte-Maxime, service Espaces verts).

**Mis à jour le 9 décembre 2026 après une décision d'équipe** : le backend Python (`backend/`) remplace le Back IA
initialement prévu (Mistral + moteur de règles TypeScript). Le cadrage et le guide de `documentation/` décrivent le
plan **initial** : ils restent la référence pour le besoin, les règles métier et la démo, mais là où ils diffèrent
de ce fichier sur l'architecture, **ce fichier et le `README.md` décrivent ce qui existe**.

## Le produit en une phrase

Une PWA de terrain : l'agent photographie un arbre (4 prises guidées + GPS), l'outil propose un pré-diagnostic expliqué
(hypothèses, confiance, urgence vert / orange / rouge, actions), l'agent valide ou corrige, et l'arbre apparaît sur une
carte avec son carnet de santé.

## Architecture actuelle

Un dépôt, trois parties qui ne s'importent pas entre elles :

| Partie | Où | Rôle | État |
| --- | --- | --- | --- |
| **Front** | `src/app/page.tsx` (accueil), `src/app/terrain/**` (signalement) | Capture des 4 photos, envoi, écran de résultat, validation | Fait (première version, à tester sur téléphone) |
| **Back IA** | `backend/arbor-ia-backend/` (Python, FastAPI) | Espèce, symptômes, météo, prédiction, hypothèses et urgence proposées | Fait, à lancer en local (clé OpenAI) ; **non testé de bout en bout** avec le Carnet |
| **Back Carnet** | `src/app/api/arbres/**`, `src/lib/carnet/**`, `src/app/carnet/**` (Next.js + Supabase) | Arbres, visites, photos, validation, carte et fiches | Fait |

Parcours d'une visite (détail des appels dans le `README.md`, section « Back Carnet ») :

1. Le Front envoie les 4 photos au **Back Carnet** (`POST /api/arbres/:id/visites`) : photos rangées, visite `a_analyser`.
2. Le Front demande l'analyse (`POST …/visites/:vid/analyse`). **Le serveur Next.js** relit les photos dans le bucket,
   les envoie au **Back IA** (`POST ${IA_URL}/api/analysis`, via `src/lib/ia/backend-python.ts`) et stocke sa réponse
   **telle quelle** : visite `a_valider`. Si l'IA échoue : visite `erreur`, l'agent valide à la main (mode dégradé).
   Le navigateur n'appelle jamais le backend Python (pas d'adresse côté client, pas de blocage HTTPS → HTTP).
3. L'agent valide (`POST …/visites/:vid/validation`) : **seul moment** où l'état de l'arbre change sur la carte.

Variante sans le pont serveur : le Front peut appeler le Back IA lui-même puis envoyer sa réponse au Carnet
(`PATCH …/visites/:vid` avec `{ analyse }`) ; c'est ce que fait `scripts/test-visite.ts --ia`.

## Principe — non négociable

**L'IA propose, l'agent décide.**

- Le Back IA (modèle OpenAI) **propose** des hypothèses, une urgence et des actions. Ce n'est qu'une proposition.
- L'état officiel d'un arbre (`arbres.etat`, la couleur sur la carte) ne change **que** par la route de validation,
  avec la couleur **choisie par l'agent**. Aucun code ne doit recopier automatiquement l'urgence proposée par l'IA dans
  `arbres.etat`.
- Tout ce qui vient de l'IA s'affiche comme tel : « Proposé par l'IA, à confirmer par l'agent ».
- La prédiction à 7 / 15 / 30 jours (Random Forest) est entraînée sur des **données synthétiques** : toujours la
  présenter comme **expérimentale**, jamais comme un fait.
- Une visite validée ne se modifie plus (`409 DEJA_VALIDEE`) : l'historique est traçable.

Le principe initial du cadrage (« l'IA observe, le code conclut » : grille d'indices + moteur de règles sur des fiches
versionnées) n'est pas implémenté. Il reste une piste pour la feuille de route.

## Règles métier imposées par le cahier des charges

- Ne jamais promettre un diagnostic certain.
- Ne jamais nommer un produit phytosanitaire, une dose ou un protocole de traitement : renvoyer vers l'expert.
- Ne jamais proposer d'abattage ou d'intervention irréversible : le rouge = sécuriser le site + alerter.
- Tout cas rouge, ambigu (confiance faible) ou réglementé → escalade visible.
- Consigne à chaque prise de vue : éviter de cadrer des personnes et des plaques d'immatriculation.

Ces règles s'appliquent aussi aux consignes (prompts) du Back IA : toute modification de prompt doit les conserver.

## Stack

- **Front et Back Carnet** : Next.js 16 (App Router) + TypeScript + Tailwind v4 + shadcn/ui (style `nova`, icônes
  Phosphor), en PWA (`src/app/manifest.ts`, `public/sw.js` minimal, à faire)
- Supabase (Postgres + Storage, région Paris) — tables `arbres` et `visites`, bucket privé `photos`
- Leaflet + react-leaflet + OpenStreetMap pour la carte
- `zod` pour valider tout JSON reçu par les routes
- `browser-image-compression` côté client (1600 px, 0,5 Mo max par photo)
- **Back IA** : Python, FastAPI, OpenAI (vision et rapport), Open-Meteo (météo), scikit-learn (Random Forest)
- Déploiement Vercel pour Next.js (région `cdg1`). **Vercel n'héberge pas le backend Python** : pour la démo, tout
  tourne en local sur un même ordinateur.

N'ajoute pas d'autre dépendance sans le demander. `@mistralai/mistralai` est installé mais n'est plus utilisé.

## Sécurité et souveraineté

- Aucune clé dans le navigateur. **Aucune variable `NEXT_PUBLIC_`.**
- Le client Supabase `service_role` (`src/lib/carnet/supabase.ts`, protégé par `import "server-only"`) n'est importé
  que côté serveur : `src/app/api/**`, composants serveur. Les scripts créent leur propre client.
- RLS activée sur toutes les tables, sans policy, et aucun droit pour les rôles `anon` et `authenticated`.
- Bucket `photos` privé (1 Mo max, `image/jpeg`) ; lecture par URL signée de 10 minutes.
- Appels extérieurs : côté Next.js, Supabase (`src/lib/carnet/`) et le Back IA (`src/lib/ia/backend-python.ts`,
  serveur uniquement) ; le Back IA parle à OpenAI et à Open-Meteo.
- Ne jamais commiter `.env.local` ni `backend/arbor-ia-backend/.env`. Les clés se transmettent de la main à la main.
  Tenir `.env.example` à jour (noms seuls, valeurs vides).
- Limite assumée : OpenAI (États-Unis) remplace Mistral (France) prévu au cadrage ; à dire au jury.

Variables Next.js (`.env.local`) : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (clé secrète `sb_secret_…`),
`IA_URL` (adresse du backend Python, par défaut `http://localhost:8000`).
`MISTRAL_API_KEY` et `PLANTNET_API_KEY` ne sont plus utilisées.
Variables Back IA (`backend/arbor-ia-backend/.env`) : `OPENAI_API_KEY`, `OPENAI_MODEL`.

## Arborescence

```text
backend/arbor-ia-backend/             Back IA Python (FastAPI, lancé sur le port 8000)
supabase/schema.sql                   schéma de la base (copié à la main dans Supabase)
src/lib/carnet/supabase.ts            client Supabase serveur
src/lib/carnet/depot.ts               SEUL accès aux tables et au bucket (snake_case en base → camelCase dans l'API)
src/lib/carnet/erreurs.ts             format d'erreur { erreur: { code, message } }
src/app/api/arbres/**                 routes du Back Carnet (7 routes, voir README)
src/app/api/health/route.ts           diagnostic base + stockage
src/app/carnet/                       carte + liste + filtres (tableau de bord)
src/app/carnet/[id]/                  fiche d'identité + carnet de santé
src/app/page.tsx                      accueil : Signaler / Tableau de bord / Carnets
src/app/terrain/                      signalement : localiser, 4 photos, contexte, résultat, validation, chrono
src/app/api/arbres/[id]/visites/[vid]/analyse/  pont serveur vers le Back IA (mode dégradé si échec)
src/lib/ia/backend-python.ts          SEUL appel du backend Python depuis Next.js (serveur uniquement)
src/components/ui/                    shadcn/ui
scripts/seed.ts                       87 arbres fictifs
scripts/test-visite.ts                test du parcours sans IA + nettoyage des données de test
scripts/fixtures/                     photos et analyse d'exemple pour les tests
documentation/                        cadrage et guide initiaux (ne pas modifier sans demande)
```

En base, l'analyse du Back IA est dans la colonne `analyse_ia` (`analyse` est un mot réservé de PostgreSQL) ; dans
l'API, le champ s'appelle `analyse`.

## Avancement (étapes du guide)

| Étape | État |
| --- | --- |
| 0–1. Comptes, init Next.js, shadcn/ui | Fait |
| 2. Supabase, client serveur, `/api/health` | Fait |
| 3. PWA + déploiement Vercel, caméra et GPS sur téléphone | À faire |
| 4. Capture terrain (4 prises, compression, GPS, contexte) | Fait (`/terrain`), à tester sur un vrai téléphone en HTTPS |
| 5–6. Fiches, moteur, pipeline IA | Remplacés par le backend Python |
| 7. Écran de résultat, validation, escalade | Fait (`/terrain` puis fiche `/carnet/[id]`) |
| 8. Base fictive, carte, tableau de bord | Fait (`/carnet`, `/carnet/[id]`) |
| 9. Cas de test, répétition | À faire |

**Arrête-toi à la fin de chaque étape**, dis ce qui a été fait, comment le vérifier, et attends le feu vert.

## Points à vérifier (ne pas supposer)

- Le backend Python doit tourner (`curl http://localhost:8000/`) avant de tester l'analyse ; sans clé OpenAI, tester
  l'enregistrement avec `scripts/test-visite.ts` (analyse simulée). Le test d'intégration réel est
  `PHOTOS=<dossier> npx tsx scripts/test-visite.ts --ia` : à lancer sur la machine qui a la clé, avec de vraies photos.
- Une page en HTTPS (Vercel, téléphone) ne peut pas appeler un serveur en `http://` : le Back IA local n'est joignable
  que depuis une page servie en local.
- Avec `cacheComponents` (Next 16), une route `GET` ou une page qui lit la base doit appeler `await connection()`
  (et les pages, être dans un `Suspense`), sinon la réponse est figée au build.

## Conventions

- Textes de l'interface en **français**, messages d'erreur des routes compris. Noms métier en français (`arbres`,
  `visites`, `etat`) ; le reste en anglais courant.
- Commits en **anglais**, format **Conventional Commits** : `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`,
  suivi d'un verbe à l'impératif, court. Un commit = une modification cohérente ; committer souvent.
- Une branche par chantier (`feat/back-carnet`, `feat/terrain-front`…). Fusion par Pull Request (`gh pr create`).
  Pas de push direct sur `main`.
- Le remote utilise l'alias SSH `github-pro` : ne pas le modifier.
- Toujours demander avant `git commit`, `git push`, la création d'une PR ou toute commande qui touche un service distant.
- Couleurs d'urgence uniquement via les variables CSS `--urgence-vert`, `--urgence-orange`, `--urgence-rouge`.
- Mode dégradé obligatoire : si le Back IA échoue, l'appli continue (visite enregistrée, statut `erreur` lisible,
  validation manuelle possible avec l'espèce saisie par l'agent). Jamais d'écran blanc.

## Commandes utiles

```bash
npm run dev                                                    # Next.js (Front + Back Carnet), port 3000
npx tsx --env-file=.env.local scripts/seed.ts --ecrire         # arbres fictifs (--reset pour remplacer)
npx tsx scripts/demo-visites.ts                                # 3 visites de démo (photos sous licence libre)
npx tsx scripts/test-visite.ts                                 # parcours d'une visite sans IA
PHOTOS=<dossier> npx tsx scripts/test-visite.ts --ia           # même parcours avec le vrai backend Python
npx tsx --env-file=.env.local scripts/test-visite.ts --nettoyer  # données de test (--confirmer pour supprimer)

cd backend/arbor-ia-backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000   # Back IA
```

## Ce qu'il ne faut pas faire

- Pas de Docker, pas d'authentification, pas de CMS, pas d'ORM.
- Pas de cache hors ligne avancé dans le service worker (le hors-ligne est un P1, en file IndexedDB).
- Pas de nouveau modèle entraîné ni de nouveau gros jeu de données dans le dépôt (le dépôt contient déjà environ
  60 Mo de modèles et de CSV dans `backend/`).
- Ne jamais laisser l'urgence proposée par l'IA devenir l'état officiel d'un arbre sans validation de l'agent.
- Ne pas inventer de seuils métier : les valeurs sont des hypothèses marquées comme telles, à faire valider par les
  agents des Espaces verts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
