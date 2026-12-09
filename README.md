# hackinvar26 — Arbor'IA

Prototype du hackathon Hack'in Var 2026, défi de la ville de Sainte-Maxime (service Espaces verts).

Une appli web installable sur smartphone (PWA) : l'agent photographie un arbre (4 prises guidées + GPS), l'outil
propose un pré-diagnostic expliqué (3 hypothèses, confiance, couleur vert / orange / rouge, action), l'agent valide
ou corrige, et le signalement apparaît sur une carte de tableau de bord.

**L'IA observe, le code conclut, l'agent décide.** L'IA décrit les photos ; la couleur et l'escalade sont calculées
par du code à partir de fiches versionnées, jamais par l'IA.

## Prérequis

- Node.js 20.9 ou plus récent (`node -v`)
- Un accès au dépôt GitHub (invitation à demander)
- Les clés d'API, transmises de la main à la main par l'équipe

## Démarrer

```bash
git clone git@github.com:stephane-nawrat/hackinvar26-arboria.git
cd hackinvar26-arboria
npm install
cp .env.example .env.local   # puis remplir les 4 valeurs
npm run dev                  # http://localhost:3000
```

`.env.local` contient les clés : il est ignoré par Git et ne doit **jamais** être commité, ni partagé sur un canal
public.

## Travailler à plusieurs

- **Une branche par chantier** : `feat/capture`, `feat/engine`, `feat/pipeline`, `feat/resultat`, `feat/tableau`.
- **Pas de push direct sur `main`** : on fusionne par Pull Request.
- `git pull --rebase` avant de pousser.
- Commits en **anglais**, au format Conventional Commits, avec un verbe à l'impératif :
  `feat: add rules engine and first knowledge cards`, `fix: …`, `docs: …`, `chore: …`, `refactor: …`.
- Un commit = une modification cohérente ; committer souvent.

## Où trouver quoi

| Fichier | Contenu |
| --- | --- |
| `documentation/` | Cadrage du projet et étapes de construction, avec le critère « C'est fini quand » de chaque étape |
| `AGENTS.md` | Règles du projet (architecture, règles métier, sécurité, conventions) ; lu aussi par les assistants IA |
| `.env.example` | Noms des variables d'environnement attendues |

## Règles à ne pas oublier

- Aucune variable `NEXT_PUBLIC_` : le navigateur ne parle qu'à nos routes `/api`.
- Le client Supabase (clé `service_role`) ne s'importe que côté serveur, jamais dans un fichier `"use client"`.
- Couleurs d'urgence uniquement via les variables CSS `--urgence-vert`, `--urgence-orange`, `--urgence-rouge`.
- L'outil ne promet jamais de diagnostic certain, ne nomme aucun produit de traitement et ne propose jamais
  d'abattage.

## Commandes utiles

```bash
npm run dev        # serveur de développement
npm run build      # build de production (à lancer avant d'ouvrir une PR)
npm run lint       # vérification ESLint
```

## Back Carnet (Supabase)

Le Back Carnet range les arbres, leurs visites et leurs photos. Il ne fait aucun appel à l'IA : il **stocke**
l'analyse renvoyée par le Back IA sans l'interpréter.

### Mise en route

1. Dans `.env.local` : `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` (clé secrète `sb_secret_…`, transmise de la
   main à la main, jamais dans le dépôt).
2. La base est déjà créée. Pour une nouvelle base : coller `supabase/schema.sql` dans le SQL Editor de Supabase,
   puis créer le bucket **privé** `photos` (1 Mo maximum, type `image/jpeg`).
3. Vérifier la connexion : `npm run dev`, puis ouvrir http://localhost:3000/api/health → `"ok": true`.
4. Pour l'analyse IA : `IA_URL` dans `.env.local` (adresse du backend Python ; par défaut `http://localhost:8000`).

### Pages

- `/` : accueil, avec les trois entrées Signaler un arbre / Tableau de bord / Carnets des arbres.
- `/terrain` : signaler un arbre (GPS ou position de démonstration, arbres à moins de 15 m, 4 photos compressées,
  contexte, analyse, décision de l'agent, chronomètre).
- `/carnet` : carte et liste de tous les arbres, filtres Urgences / À programmer / Non évalués.
- `/carnet/<id>` : fiche d'un arbre et son carnet de santé (photos, contexte, analyse IA, décision de l'agent).

### Parcours d'une visite (à suivre par le Front)

| Étape | Appel | Résultat |
| --- | --- | --- |
| 0. Arbre déjà connu ? | `GET /api/arbres/proches?lat=…&lng=…` | Arbres à moins de 15 m |
| 1. Sinon, le créer | `POST /api/arbres` `{ lat, lng, site? }` | `{ arbre }` avec un code `SMX-0042` |
| 2. Envoyer les photos | `POST /api/arbres/<id>/visites` en multipart : `ensemble`, `feuilles`, `tronc`, `zone` (JPEG ≤ 1 Mo) + `contexte` (`{"arrosage":"oui","travaux":"non"}`) | `{ visite }`, statut `a_analyser` |
| 3. Analyser | `POST /api/arbres/<id>/visites/<vid>/analyse` : le **serveur** envoie les photos au backend Python (`IA_URL`) et stocke sa réponse | statut `a_valider`, ou `503 IA_INDISPONIBLE` (visite en `erreur`, validation manuelle) |
| 4. (Variante) Enregistrer une analyse obtenue ailleurs | `PATCH /api/arbres/<id>/visites/<vid>` `{ "analyse": <JSON du backend Python> }` | statut `a_valider` |
| 5. Valider | `POST /api/arbres/<id>/visites/<vid>/validation` `{ par, couleurRetenue, actionsRetenues?, commentaire? }` | L'arbre prend la couleur **choisie par l'agent** |

- Lecture : `GET /api/arbres` (filtre `?etat=rouge`) pour la carte, `GET /api/arbres/<id>` pour la fiche.
- Erreurs : `{ "erreur": { "code", "message" } }`, message en français affichable à l'agent.
- Une visite validée ne peut plus être modifiée (`409 DEJA_VALIDEE`).
- En base, l'analyse est dans la colonne `analyse_ia` (`analyse` est un mot réservé de PostgreSQL) ; dans l'API,
  le champ s'appelle `analyse`.

### Scripts

```bash
# 87 arbres fictifs (essai à blanc sans --ecrire ; --reset remplace uniquement les arbres fictifs)
npx tsx --env-file=.env.local scripts/seed.ts --ecrire

# 3 visites de démonstration avec photos (palmier rouge, pin orange, platane vert) — le serveur doit tourner
# Analyses rédigées à la main et marquées « Démonstration » ; crédits des photos : public/samples/demo/CREDITS.md
npx tsx scripts/demo-visites.ts

# Tester le parcours complet SANS IA (le serveur doit tourner) : arbre, 4 photos, analyse simulée, validation
npx tsx scripts/test-visite.ts

# Effacer les données de test (arbres du site « Test » ou « Test automatique ») : liste d'abord, puis --confirmer
npx tsx --env-file=.env.local scripts/test-visite.ts --nettoyer
```

Le matériel de test (4 photos JPEG, analyse d'exemple au format du backend Python) est dans `scripts/fixtures/`.

### Test réel avec le backend Python (machine qui a la clé OpenAI)

1. Lancer Next.js (`npm run dev`) et le backend Python sur le port 8000 (voir `backend/arbor-ia-backend/README.md`).
2. Préparer 4 vraies photos d'un même arbre dans un dossier, nommées `ensemble.jpg`, `feuilles.jpg`, `tronc.jpg`,
   `zone.jpg`. Le Carnet n'accepte que du JPEG de 1 Mo maximum ; pour convertir et réduire une photo (HEIC compris) :
   `sips -s format jpeg -s formatOptions 70 -Z 1600 PHOTO.HEIC --out ensemble.jpg`
3. Lancer le test :

```bash
PHOTOS=/chemin/vers/le/dossier npx tsx scripts/test-visite.ts --ia
```

Le script envoie les photos au backend Python, enregistre sa **vraie** réponse dans la visite, puis valide avec
l'urgence proposée par l'IA. Il affiche le temps de réponse de l'IA et le lien de la fiche, où l'on voit l'urgence
proposée et la décision de l'agent. Si le backend Python échoue, la visite reste enregistrée en statut `erreur`
(mode dégradé) et le script affiche la raison.
