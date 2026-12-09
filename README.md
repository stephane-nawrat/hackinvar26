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
