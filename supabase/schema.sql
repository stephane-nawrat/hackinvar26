-- Arbor'IA Sainte-Maxime — schéma de la base Supabase (Postgres), Back Carnet
-- Référence : ARCHITECTURE.md, section 8.
--
-- À coller tel quel dans Supabase → SQL Editor → New query → Run.
-- Ce fichier est la référence versionnée : toute modification de la base passe d'abord par lui.
--
-- Sécurité : RLS activée sur chaque table, SANS aucune policy.
-- Résultat : seule la clé service_role (utilisée uniquement côté serveur, dans src/lib/carnet/supabase.ts)
-- peut lire ou écrire. Le navigateur ne parle jamais directement à la base.
--
-- Le bucket de stockage « photos » (privé) se crée à la main : Storage → New bucket.
-- Chemin des photos : arbres/{arbreId}/visites/{visiteId}/{organe}.jpg
--
-- Colonnes en snake_case ici ; l'API expose du camelCase. La conversion se fait
-- uniquement dans src/lib/carnet/depot.ts.

-- ---------------------------------------------------------------------------
-- Arbres : la carte d'identité de chaque arbre (un point sur la carte)
-- ---------------------------------------------------------------------------
create table arbres (
  id uuid primary key default gen_random_uuid(),
  numero serial,                          -- sert au code lisible SMX-0042
  nom text not null,                      -- « Palmier du front de mer n°42 », modifiable
  espece text,                            -- null tant qu'aucune visite n'est validée
  nom_commun text,
  lat double precision not null,
  lng double precision not null,
  site text,                              -- « Front de mer »
  photo_principale text,                  -- chemin dans le bucket (l'URL signée est créée à la lecture)
  -- Dernier état VALIDÉ par l'agent ; « inconnu » tant qu'aucune visite n'est validée
  etat text not null default 'inconnu'
    check (etat in ('vert', 'orange', 'rouge', 'inconnu')),
  cree_le timestamptz not null default now(),
  derniere_visite timestamptz,
  -- true pour les arbres générés par scripts/seed.ts, false pour un arbre créé sur le terrain
  fictif boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Visites : le carnet de santé, une ligne par passage d'un agent sur un arbre
-- ---------------------------------------------------------------------------
create table visites (
  id uuid primary key default gen_random_uuid(),
  arbre_id uuid not null references arbres(id) on delete cascade,
  cree_le timestamptz not null default now(),
  -- a_analyser : photos reçues · a_valider : analyse enregistrée · validee : décision de l'agent · erreur : voir colonne erreur
  statut text not null default 'a_analyser'
    check (statut in ('a_analyser', 'a_valider', 'validee', 'erreur')),
  photos jsonb not null default '[]',     -- [{ organe, chemin }] (URL signée ajoutée à la lecture)
  contexte jsonb not null default '{}',   -- { arrosage, travaux }
  -- Analyse complète renvoyée par le Back IA (traçabilité : modèles, versions des fiches).
  -- Nommée analyse_ia car « analyse » est un mot réservé de PostgreSQL ; exposée « analyse » dans l'API.
  analyse_ia jsonb,
  corrections jsonb not null default '[]',-- [{ indice, avant, apres, a }]
  resultat_final jsonb,                   -- evaluer(observations + corrections)
  decision jsonb,                         -- { par, couleurRetenue, actionsRetenues, commentaire, a }
  erreur text                             -- message lisible si une étape a échoué (mode dégradé)
);

-- Carnet d'un arbre : ses visites, la plus récente en premier
create index visites_arbre_id_cree_le_idx on visites (arbre_id, cree_le desc);

-- ---------------------------------------------------------------------------
-- Sécurité
-- ---------------------------------------------------------------------------

-- 1. RLS activée, sans aucune policy : aucune ligne n'est lisible par les clés publiques.
alter table arbres enable row level security;
alter table visites enable row level security;

-- 2. Droits d'accès explicites (le projet a été créé SANS « Grant API access to new tables
--    automatically ») : seule la clé serveur service_role peut utiliser ces tables.
--    Les rôles publics anon et authenticated n'ont aucun droit, même si la RLS était désactivée.
revoke all on table arbres, visites from anon, authenticated;
grant select, insert, update, delete on table arbres, visites to service_role;
-- La colonne numero (serial) utilise un compteur : service_role doit pouvoir l'incrémenter.
grant usage, select on sequence arbres_numero_seq to service_role;
