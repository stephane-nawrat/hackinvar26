# AGENTS.md — Arbor'IA Sainte-Maxime

Prototype construit pendant le hackathon Hack'in Var 2026 (défi de la ville de Sainte-Maxime, service Espaces verts).
Le cadrage complet et le guide de construction détaillé sont dans `documentation/`. **Lis-les avant de commencer.**

## Le produit en une phrase

Une PWA de terrain : l'agent photographie un arbre (4 prises guidées + GPS), l'outil propose un pré-diagnostic expliqué
(3 hypothèses, indices, confiance, couleur vert / orange / rouge, action), l'agent valide ou corrige, et le signalement
apparaît sur une carte de tableau de bord.

## Principe d'architecture — non négociable

**L'IA observe, le code conclut, l'agent décide.**

1. `observe()` : le modèle de vision remplit une grille d'indices (`oui` / `non` / `incertain` / `non_visible`) pour
   chaque photo. Il ne pose **aucun** diagnostic et ne connaît pas le nom des maladies.
2. `evaluer()` dans `src/lib/engine.ts` : TypeScript pur, **sans IA**. Il calcule scores, top 3, confiance, couleur et
   escalade à partir des fiches JSON versionnées de `src/knowledge/`.
3. `explain()` : le modèle texte rédige 3–4 phrases à partir du résultat **déjà calculé**. Il ne peut rien modifier.
4. Une correction de l'agent relance uniquement `evaluer()`, jamais l'IA.

Ne jamais laisser un LLM décider d'une couleur, d'une escalade ou d'une action.

## Règles métier imposées par le cahier des charges

- Ne jamais promettre un diagnostic certain.
- Ne jamais nommer un produit phytosanitaire ni proposer de traitement chimique : renvoyer vers l'expert.
- Ne jamais proposer d'abattage ou d'intervention irréversible : le rouge = sécuriser le site + alerter.
- Tout cas rouge, ambigu (confiance faible) ou réglementé → escalade visible.
- Consigne à chaque prise de vue : éviter de cadrer des personnes et des plaques d'immatriculation.

## Stack

- Next.js (App Router) + TypeScript + Tailwind + **shadcn/ui**, en PWA (`src/app/manifest.ts`, `public/sw.js` minimal)
- Supabase (Postgres + Storage, région Paris) — tables `arbres`, `signalements`, bucket privé `photos`
- Mistral (vision + texte) via `@mistralai/mistralai`
- Pl@ntNet API pour l'espèce
- Leaflet + react-leaflet + OpenStreetMap pour la carte
- `zod` pour valider tout JSON venant de l'IA
- `browser-image-compression` côté client (1600 px, 0,5 Mo max par photo)
- Déploiement Vercel, fonctions en région `cdg1`

N'ajoute pas d'autre dépendance sans le demander.

## Sécurité et souveraineté

- Aucune clé dans le navigateur. **Aucune variable `NEXT_PUBLIC_`.**
- Le client Supabase `service_role` (`src/lib/supabase.ts`) n'est importé que dans `src/app/api/**`, des composants
  serveur ou `scripts/`. Jamais dans un fichier `"use client"`.
- RLS activée sur toutes les tables, sans policy.
- Bucket `photos` privé ; lecture par URL signée de courte durée.
- Seules trois fonctions appellent l'extérieur : `identifySpecies()`, `observe()`, `explain()` dans `src/lib/ai.ts`.
- Ne jamais commiter `.env.local`. Tenir `.env.example` à jour (noms seuls, valeurs vides).

Variables : `MISTRAL_API_KEY`, `PLANTNET_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.

## Arborescence cible

```text
src/app/terrain/page.tsx              parcours smartphone
src/app/terrain/resultat/[id]/        résultat, correction, escalade
src/app/tableau/page.tsx              carte + liste + filtres
src/app/api/signalements/route.ts     POST : photos + contexte, lance l'analyse via after()
src/app/api/signalements/[id]/route.ts  GET (lecture + URLs signées), PATCH (correction, validation)
src/app/manifest.ts
src/components/ui/                    shadcn/ui
src/components/                       Capture, ResultCard, Map, MapClient…
src/knowledge/*.json + index.ts       fiches versionnées
supabase/schema.sql                   schéma de la base (copié à la main dans Supabase)
src/lib/ai.ts | engine.ts | supabase.ts | types.ts | mock-result.ts
scripts/seed.ts | test-engine.ts | run-cases.ts
public/sw.js, public/icons/, public/samples/
documentation/                        cadrage et guide de construction (ne pas modifier sans demande)
```

## Ordre de construction

Suivre les étapes du guide dans `documentation/`. Chaque étape a un critère « C'est fini quand ».
**Arrête-toi à la fin de chaque étape**, dis ce qui a été fait, comment le vérifier, et attends le feu vert.

0. Comptes et `.env.local` (fait par l'humain)
1. Init Next.js + shadcn/ui + dépendances.
   `create-next-app` refuse un dossier non vide : déplacer temporairement `README.md`, `AGENTS.md`, `CLAUDE.md` et
   `documentation/` (par ex. dans `/tmp/`), lancer l'init, puis les remettre en place. Vérifier qu'ils sont revenus.
2. Supabase : écrire le schéma dans `supabase/schema.sql` (versionné) ; **l'humain** le colle dans le SQL Editor
   et crée le bucket privé `photos`. Puis client serveur `src/lib/supabase.ts` et route `GET /api/health`.
3. PWA + déploiement Vercel ; caméra et GPS testés sur un vrai téléphone en HTTPS.
   L'import du repo et les variables d'environnement Vercel sont faits par **l'humain** dans le navigateur ;
   préparer `vercel.json` (`{ "regions": ["cdg1"] }`).
4. Capture terrain (4 prises, compression, GPS, contexte, envoi `multipart`)
5. Fiches + moteur de règles + `scripts/test-engine.ts`
6. Pipeline IA (`identifySpecies`, `observe`, `explain`, `analyser`)
7. Écran de résultat, correction instantanée, validation, escalade
8. Base fictive (`scripts/seed.ts`) + carte et tableau de bord
9. Cas de test, gel, répétition

Les étapes 4, 5 et 8 peuvent avancer en parallèle sur des branches séparées. L'UI de résultat peut utiliser
`src/lib/mock-result.ts` tant que le pipeline n'est pas prêt.

## Points à vérifier au premier appel réel (ne pas supposer)

- Le nom du modèle Mistral qui accepte les images (`MODELE_VISION` dans `ai.ts`) et la forme exacte des messages
  image dans le SDK TypeScript. Consulter la doc Mistral si l'appel échoue.
- Les valeurs `organs` acceptées par Pl@ntNet et la forme de la réponse.
- `after()` de `next/server` disponible dans la version de Next.js installée ; sinon, attendre l'analyse dans la route.

## Conventions

- Textes de l'interface en **français**. Code, noms de variables métier en français (`arbres`, `signalements`,
  `evaluer`) tels que dans le guide ; le reste en anglais courant.
- Commits en **anglais**, format **Conventional Commits** : `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`,
  suivi d'un verbe à l'impératif, court. Ex. `feat: add rules engine and first knowledge cards`.
  Un commit = une modification cohérente ; committer souvent.
- Une branche par chantier : `feat/capture`, `feat/engine`, `feat/pipeline`, `feat/resultat`, `feat/tableau`.
  Fusion par Pull Request (`gh pr create`). Pas de push direct sur `main` après l'étape 1.
- Le remote utilise l'alias SSH `github-pro` : ne pas le modifier. `git push` et `gh` fonctionnent tels quels.
- Toujours demander avant `git push`, la création d'une PR ou toute commande qui touche un service distant.
- Couleurs d'urgence uniquement via les variables CSS `--urgence-vert`, `--urgence-orange`, `--urgence-rouge`.
- Mode dégradé obligatoire : si une brique IA échoue, l'appli continue (espèce choisie à la main, signalement
  enregistré, statut `erreur` lisible). Jamais d'écran blanc.

## Commandes utiles

```bash
npm run dev
npx tsx scripts/test-engine.ts
npx tsx --env-file=.env.local scripts/seed.ts
npx tsx --env-file=.env.local scripts/run-cases.ts
```

## Ce qu'il ne faut pas faire

- Pas de Docker, pas d'authentification, pas de CMS, pas d'ORM.
- Pas de cache hors ligne avancé dans le service worker (le hors-ligne est un P1, en file IndexedDB).
- Ne pas entraîner de modèle ni télécharger de gros jeux de données.
- Ne pas inventer de seuils métier : les valeurs des fiches sont des hypothèses marquées comme telles, à faire
  valider par les agents des Espaces verts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
