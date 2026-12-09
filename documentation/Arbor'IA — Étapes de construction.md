# Arbor'IA — Étapes de construction

Dec 9, 2026 · @stphan

## Vue d'ensemble

Les étapes 0 à 3 se font ensemble et vite (environ une heure) : elles donnent une PWA déployée en HTTPS sur laquelle tout le monde construit. Ensuite, quatre chantiers avancent en parallèle et se rejoignent à l'étape 7.

| Étape | Contenu | Rôle | Dépend de |
| --- | --- | --- | --- |
| 0–3 | Comptes, projet, Supabase, PWA déployée | Toute l'équipe | — |
| 4 | Capture terrain | Appli terrain | 3 |
| 5 | Fiches et moteur de règles | Métier + pipeline IA | 1 |
| 6 | Pipeline IA | Pipeline IA | 5 |
| 7 | Résultat, correction, escalade | Appli terrain | 4, 6 |
| 8 | Base fictive et carte | Tableau de bord | 2 |
| 9 | Cas de test, gel, répétition | Toute l'équipe | 7, 8 |

**Point d'intégration** : dès que l'étape 6 renvoie un résultat JSON, l'appli terrain le branche. Jusque-là, elle travaille avec un résultat factice au même format (`src/lib/mock-result.ts`).

### Arborescence cible

```text
src/
  app/
    terrain/page.tsx          # parcours smartphone
    terrain/resultat/[id]/    # résultat, correction, escalade
    tableau/page.tsx          # carte + liste + filtres
    api/signalements/route.ts # reçoit photos + contexte, lance l'analyse
    api/signalements/[id]/route.ts  # lecture, correction
    manifest.ts               # manifeste PWA
  components/ui/              # composants shadcn/ui
  components/                 # Capture, ResultCard, Map…
  knowledge/                  # fiches JSON (PAL-01.json…)
  lib/
    ai.ts                     # identifySpecies(), observe(), explain()
    engine.ts                 # moteur de règles, sans IA
    supabase.ts               # client serveur
    types.ts                  # types partagés
    mock-result.ts            # résultat factice pour l'UI
scripts/
  seed.ts                     # base fictive
  test-engine.ts              # vérifie le moteur sur les cas
public/
  sw.js, icons/               # service worker, icônes PWA
  samples/                    # photos des cas de test
```

## Étape 0 — Comptes, clés, variables

Une seule personne crée les comptes et transmet les clés de la main à la main, jamais dans le repo ni sur un canal public.

- [ ] **Mistral** (console Mistral AI) : offre gratuite Experiment, numéro de téléphone vérifié, créer une clé API.
- [ ] **Pl@ntNet** ([my.plantnet.org](https://my.plantnet.org)) : compte gratuit, récupérer la clé API (500 identifications par jour).
- [ ] **Supabase** : nouveau projet, région Paris (West EU) ; noter l'URL et la clé `service_role`.
- [ ] **GitHub** : repo créé avec le compte `github-pro`, coéquipiers invités (*Settings → Collaborators*).
- [ ] **Vercel** : connexion avec GitHub (import à l'étape 3).

### `.env.local` (jamais commité)

```env
MISTRAL_API_KEY=
PLANTNET_API_KEY=
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=
```

Versionner un `.env.example` avec les mêmes noms et des valeurs vides. Aucune variable `NEXT_PUBLIC_` : le navigateur ne parle qu'à nos routes API.

**C'est fini quand** chaque membre a un `.env.local` rempli.

## Étape 1 — Initialiser le projet

Une personne initialise et pousse sur `main` ; les autres clonent ensuite.

```bash
cd ~/workspace/pro/hackinvar26-arboria
# create-next-app refuse un dossier non vide : on déplace temporairement les fichiers existants
mkdir -p /tmp/arboria-keep
mv README.md AGENTS.md CLAUDE.md documentation /tmp/arboria-keep/
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
mv /tmp/arboria-keep/* .
ls   # vérifier que README.md, AGENTS.md, CLAUDE.md et documentation/ sont revenus
```

### shadcn/ui

```bash
npx shadcn@latest init
npx shadcn@latest add button card badge drawer dialog form input radio-group table sonner
```

### Dépendances

```bash
npm install @mistralai/mistralai @supabase/supabase-js zod browser-image-compression leaflet react-leaflet
npm install -D @types/leaflet tsx
```

| Paquet | Usage |
| --- | --- |
| `@mistralai/mistralai` | Observation (vision) et explication |
| `@supabase/supabase-js` | Base et stockage, côté serveur |
| `zod` | Valider le JSON renvoyé par l'IA et les formulaires |
| `browser-image-compression` | Réduire les photos dans le navigateur |
| `leaflet`, `react-leaflet` | Carte du tableau de bord |
| `tsx` | Lancer les scripts TypeScript (`seed`, `test-engine`) |

### Couleurs d'urgence dans le thème

Dans `src/app/globals.css`, ajouter trois variables réutilisées partout (badges, bandeaux, carte) :

```css
:root {
  --urgence-vert: oklch(0.62 0.15 150);
  --urgence-orange: oklch(0.72 0.16 60);
  --urgence-rouge: oklch(0.58 0.21 27);
}
```

### Premier commit

```bash
git add .
git commit -m "Init Next.js, shadcn/ui et dépendances"
git push
```

**C'est fini quand** `npm run dev` affiche la page d'accueil et que le repo est poussé.

## Étape 2 — Supabase

La base n'est lisible que par le serveur : RLS activée, aucune policy, accès uniquement avec la clé `service_role` dans les routes API.

### Tables (SQL Editor)

```sql
create table arbres (
  id uuid primary key default gen_random_uuid(),
  espece text not null,
  lat double precision not null,
  lng double precision not null,
  site text,
  statut text not null default 'vert',
  fictif boolean not null default true,
  created_at timestamptz default now()
);

create table signalements (
  id uuid primary key default gen_random_uuid(),
  arbre_id uuid references arbres(id),
  created_at timestamptz default now(),
  statut text not null default 'analyse',  -- analyse | pret | valide | erreur
  photos jsonb,
  contexte jsonb,
  espece_proposee jsonb,
  observations jsonb,
  corrections jsonb,
  resultat jsonb,
  explication text,
  fiches_versions jsonb,
  modele text,
  valide_par text,
  erreur text
);

alter table arbres enable row level security;
alter table signalements enable row level security;
```

### Stockage

Storage → New bucket → `photos`, **privé**. Les photos sont rangées sous `signalements/<id>/<organe>.jpg`.

### Client serveur — `src/lib/supabase.ts`

```ts
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
);
```

Ce fichier n'est importé que dans `src/app/api/**` ou des scripts, jamais dans un composant client.

**C'est fini quand** une route de test `GET /api/health` lit la table `arbres` sans erreur.

## Étape 3 — PWA et déploiement

Objectif : une appli installable, en HTTPS, sur laquelle la caméra et le GPS fonctionnent sur un vrai téléphone. On le vérifie maintenant, pas à 17h.

### Manifeste — `src/app/manifest.ts`

```ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Arbor'IA Sainte-Maxime",
    short_name: "Arbor'IA",
    start_url: "/terrain",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1f5130",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
```

Deux icônes PNG dans `public/icons/` (un pictogramme simple suffit).

### Service worker minimal — `public/sw.js`

```js
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
```

Enregistrement dans un composant client monté dans le layout :

```tsx
"use client";
import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
  }, []);
  return null;
}
```

Pas de cache hors ligne pour l'instant : le SW sert à rendre l'appli installable.

### Page de test `/terrain`

Un bouton « Prendre une photo » (`<input type="file" accept="image/*" capture="environment">`) qui affiche l'aperçu, et un bouton « Position » qui affiche latitude et longitude via `navigator.geolocation.getCurrentPosition`.

### Vercel

- Importer le repo, framework Next.js détecté.
- Renseigner les 4 variables d'environnement.
- Région des fonctions à Paris, par un `vercel.json` à la racine :

```json
{ "regions": ["cdg1"] }
```

- Chaque PR obtient une URL de prévisualisation : on y teste la caméra.

**C'est fini quand**, sur iPhone **et** Android, depuis l'URL `https://…vercel.app/terrain` : la photo s'affiche, la position s'affiche, et « Ajouter à l'écran d'accueil » installe l'appli.

## Étape 4 — Capture terrain

Le parcours tient en un écran à étapes : 4 prises guidées, position, 2–3 questions, envoi. Les photos sont compressées dans le téléphone : 4 photos à 0,5 Mo maximum restent sous la limite d'environ 4,5 Mo des fonctions Vercel, donc un simple envoi `multipart` vers notre route suffit.

### Les prises de vue — `src/lib/types.ts`

```ts
export const PRISES = [
  { organe: "ensemble", consigne: "Arbre entier, de pied en cime, à 5–10 m" },
  { organe: "feuilles", consigne: "Feuilles, palmes ou aiguilles, au plus près" },
  { organe: "tronc", consigne: "Tronc ou stipe, base comprise" },
  { organe: "zone", consigne: "Zone qui vous inquiète, au plus près" },
] as const;

export type Organe = (typeof PRISES)[number]["organe"];
```

Sous chaque consigne, rappeler : « Évitez de cadrer des personnes ou des plaques d'immatriculation. »

### Compression

```ts
import imageCompression from "browser-image-compression";

export async function compresser(file: File) {
  return imageCompression(file, {
    maxWidthOrHeight: 1600,
    maxSizeMB: 0.5,
    fileType: "image/jpeg",
    useWebWorker: true,
  });
}
```

### Position

```ts
export function position(): Promise<GeolocationPosition> {
  return new Promise((ok, ko) =>
    navigator.geolocation.getCurrentPosition(ok, ko, {
      enableHighAccuracy: true,
      timeout: 10000,
    })
  );
}
```

### Contexte (questions rapides)

Trois `RadioGroup` shadcn : arrosage récent (oui / non / ne sait pas), travaux à proximité (oui / non), évolution (nouveau / déjà signalé).

### Envoi

```ts
const form = new FormData();
for (const [organe, file] of Object.entries(photos)) form.append(organe, file, `${organe}.jpg`);
form.append("lat", String(pos.coords.latitude));
form.append("lng", String(pos.coords.longitude));
form.append("contexte", JSON.stringify(contexte));

const res = await fetch("/api/signalements", { method: "POST", body: form });
const { id } = await res.json();
router.push(`/terrain/resultat/${id}`);
```

### Route de réception — `src/app/api/signalements/route.ts`

```ts
import { supabase } from "@/lib/supabase";
import { PRISES } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: Request) {
  const form = await req.formData();
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  const contexte = JSON.parse(String(form.get("contexte") ?? "{}"));

  const { data: arbre } = await supabase
    .from("arbres")
    .insert({ espece: "inconnue", lat, lng, fictif: false })
    .select("id").single();

  const { data: sig } = await supabase
    .from("signalements")
    .insert({ arbre_id: arbre!.id, contexte })
    .select("id").single();

  const photos = [];
  for (const { organe } of PRISES) {
    const file = form.get(organe) as File | null;
    if (!file) continue;
    const path = `signalements/${sig!.id}/${organe}.jpg`;
    await supabase.storage.from("photos").upload(path, file, { contentType: "image/jpeg", upsert: true });
    photos.push({ organe, path });
  }
  await supabase.from("signalements").update({ photos }).eq("id", sig!.id);

  // Étape 6 : lancer l'analyse ici
  return Response.json({ id: sig!.id });
}
```

Rattacher le signalement à un arbre existant proche plutôt que d'en créer un nouveau : P1.

**C'est fini quand** un envoi depuis un téléphone crée une ligne dans `signalements` et 4 fichiers dans le bucket, en moins de 10 secondes en 4G.

## Étape 5 — Fiches et moteur de règles

Le moteur est du TypeScript pur, sans IA : il se teste en quelques secondes et c'est lui qui décide de la couleur. On le construit avant le pipeline IA, avec des observations écrites à la main.

### Fiches — `src/knowledge/*.json`

Format décrit dans le doc de cadrage (section Base de connaissances). Deux règles en plus :

- **Ids d'indices partagés** : un même symptôme porte le même id dans toutes les fiches (`dessechement_progressif` dans PAL-01 et PAL-02). Une observation nourrit ainsi toutes les hypothèses concernées.
- **Espèces par genre** : `"especes": ["Phoenix", "Washingtonia"]` ; les fiches générales ont `"especes": ["*"]`.

Ordre de rédaction : PAL-01, PAL-02, PIN-01, PIN-02, puis GEN-01 à GEN-04.

### Chargement — `src/knowledge/index.ts`

```ts
import PAL01 from "./PAL-01.json";
import PAL02 from "./PAL-02.json";
import PIN01 from "./PIN-01.json";
import PIN02 from "./PIN-02.json";
import type { Fiche } from "@/lib/engine";

export const FICHES = [PAL01, PAL02, PIN01, PIN02] as Fiche[];

export function fichesPour(espece: string) {
  return FICHES.filter((f) =>
    f.especes.some((g) => g === "*" || espece.startsWith(g))
  );
}
```

### Moteur — `src/lib/engine.ts`

```ts
export type Valeur = "oui" | "non" | "incertain" | "non_visible";
export type Couleur = "vert" | "orange" | "rouge";

export type Fiche = {
  id: string; version: number; titre: string; especes: string[];
  indices: { id: string; label: string; organe: string; poids: number }[];
  seuils: { orange: number; rouge: number };
  reglemente: boolean;
  actions: Record<Couleur, string>;
};

export type Observations = Record<string, { valeur: Valeur; organe: string }>;

const FACTEUR: Record<Valeur, number> = { oui: 1, incertain: 0.5, non: 0, non_visible: 0 };

export function evaluer(fiches: Fiche[], obs: Observations) {
  const hypotheses = fiches
    .map((f) => {
      let score = 0;
      let visibles = 0;
      const indices = [];
      for (const ind of f.indices) {
        const o = obs[ind.id];
        const v: Valeur = o?.valeur ?? "non_visible";
        if (v !== "non_visible") visibles++;
        score += ind.poids * FACTEUR[v];
        if (v === "oui" || v === "incertain") indices.push({ ...ind, valeur: v, photo: o!.organe });
      }
      const couleur: Couleur =
        score >= f.seuils.rouge ? "rouge" : score >= f.seuils.orange ? "orange" : "vert";
      return {
        fiche: f.id, version: f.version, titre: f.titre, score, couleur,
        couverture: visibles / f.indices.length, indices,
        action: f.actions[couleur], reglemente: f.reglemente,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const [h1, h2] = hypotheses;
  const ecart = h1.score - (h2?.score ?? 0);
  const confiance =
    h1.score === 0 ? "faible"
    : h1.couverture >= 0.75 && ecart >= 2 ? "haute"
    : h1.couverture >= 0.5 && ecart >= 1 ? "moyenne"
    : "faible";

  const escalade =
    h1.couleur === "rouge" ||
    (h1.reglemente && h1.couleur !== "vert") ||
    (confiance === "faible" && h1.couleur !== "vert");

  return { hypotheses, couleur: h1.couleur, confiance, escalade };
}
```

Les seuils de confiance (0,75, 0,5, écarts de 2 et 1) sont des hypothèses de travail, à ajuster avec les cas de test.

### Test — `scripts/test-engine.ts`

Pour chaque cas de test, des observations écrites à la main et la réponse attendue :

```ts
import { evaluer } from "../src/lib/engine";
import { fichesPour } from "../src/knowledge";

const cas = [
  {
    nom: "Palmier charançon net",
    espece: "Phoenix canariensis",
    obs: {
      couronne_asymetrique: { valeur: "oui", organe: "ensemble" },
      perforations: { valeur: "oui", organe: "zone" },
      fibres_machees: { valeur: "incertain", organe: "zone" },
    },
    attendu: { fiche: "PAL-01", couleur: "rouge" },
  },
];

for (const c of cas) {
  const r = evaluer(fichesPour(c.espece), c.obs as any);
  const ok = r.hypotheses[0].fiche === c.attendu.fiche && r.couleur === c.attendu.couleur;
  console.log(ok ? "OK  " : "ECHEC", c.nom, r.hypotheses[0].fiche, r.couleur, r.confiance);
}
```

```bash
npx tsx scripts/test-engine.ts
```

**C'est fini quand** les 4 premières fiches existent et que le script passe sur au moins un cas par fiche.

## Étape 6 — Pipeline IA

Trois fonctions dans `src/lib/ai.ts`, et une fonction `analyser()` qui les enchaîne avec le moteur. La route répond tout de suite avec l'id ; l'analyse tourne après la réponse, et l'écran de résultat interroge le statut.

### 1. Espèce — `identifySpecies()`

```ts
const ORGANES_PLANTNET: Record<string, string> = {
  ensemble: "habit", feuilles: "leaf", tronc: "bark",
};

export async function identifySpecies(photos: { organe: string; blob: Blob }[]) {
  const form = new FormData();
  for (const p of photos) {
    const organ = ORGANES_PLANTNET[p.organe];
    if (!organ) continue;
    form.append("images", p.blob, `${p.organe}.jpg`);
    form.append("organs", organ);
  }
  const url = `https://my-api.plantnet.org/v2/identify/all?api-key=${process.env.PLANTNET_API_KEY}&lang=fr&nb-results=3`;
  const res = await fetch(url, { method: "POST", body: form });
  if (!res.ok) return [];
  const data = await res.json();
  return data.results.map((r: any) => ({
    espece: r.species.scientificNameWithoutAuthor,
    nomCommun: r.species.commonNames?.[0],
    score: r.score,
  }));
}
```

### 2. Observation — `observe()`

Un appel par photo, en parallèle. Le modèle reçoit uniquement la liste des indices à vérifier ; il ne connaît pas le nom des maladies.

```ts
import { Mistral } from "@mistralai/mistralai";
import { z } from "zod";

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY! });
export const MODELE_VISION = "mistral-small-latest"; // à confirmer au premier test

const Reponse = z.object({
  qualite: z.enum(["bonne", "moyenne", "inutilisable"]),
  indices: z.record(z.enum(["oui", "non", "incertain", "non_visible"])),
});

const SYSTEME = `Tu aides un agent des espaces verts à décrire une photo d'arbre.
Tu ne poses aucun diagnostic et ne nommes aucune maladie ni aucun ravageur.
Pour chaque indice de la liste, réponds "oui", "non", "incertain" ou "non_visible".
Réponds "non_visible" si la photo ne montre pas l'organe concerné.
Réponds uniquement en JSON : {"qualite": "...", "indices": {"<id>": "..."}}`;

export async function observerPhoto(
  b64: string,
  indices: { id: string; label: string }[]
) {
  const liste = indices.map((i) => `- ${i.id} : ${i.label}`).join("\n");
  const res = await mistral.chat.complete({
    model: MODELE_VISION,
    temperature: 0,
    responseFormat: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEME },
      {
        role: "user",
        content: [
          { type: "text", text: `Indices à vérifier :\n${liste}` },
          { type: "image_url", imageUrl: `data:image/jpeg;base64,${b64}` },
        ],
      },
    ],
  });
  const brut = res.choices?.[0]?.message?.content;
  return Reponse.parse(JSON.parse(String(brut)));
}
```

**Fusion des photos** : si plusieurs photos parlent du même indice, on garde la valeur la plus forte dans l'ordre `oui` > `incertain` > `non` > `non_visible`, et on mémorise la photo qui l'a fournie. Les ids d'indices inconnus des fiches sont ignorés.

**Quelles questions pour quelle photo** : chaque photo reçoit les indices dont l'organe correspond ; la photo « zone » reçoit tous les indices.

### 3. Explication — `explain()`

```ts
const SYSTEME_EXPLICATION = `Tu rédiges 3 à 4 phrases pour un agent des espaces verts.
Tu expliques un résultat DÉJÀ calculé : tu ne modifies ni les hypothèses, ni la couleur, ni la confiance.
Cite les fiches (ex. "fiche PAL-01 v1") et les photos (ex. "photo zone").
Ne nomme jamais de produit de traitement. Ne recommande jamais d'abattage.`;
```

Entrée : le JSON renvoyé par `evaluer()`. Sortie : texte simple, stocké dans `signalements.explication`.

### 4. Enchaînement — `analyser(id)`

1. Lire le signalement, télécharger les photos du bucket (`supabase.storage.from("photos").download(path)`).
2. `identifySpecies()` → mettre à jour l'espèce de l'arbre (l'agent pourra la corriger).
3. `fichesPour(espece)` + fiches générales.
4. `observe()` sur les 4 photos en parallèle, puis fusion.
5. `evaluer()` → résultat.
6. `explain()` → texte.
7. Enregistrer `observations`, `resultat`, `explication`, `fiches_versions`, `modele`, `statut = "pret"`, et la couleur sur l'arbre.
8. En cas d'erreur : `statut = "erreur"` et le message dans `erreur`.

Dans la route de l'étape 4, lancer l'analyse après la réponse :

```ts
import { after } from "next/server";
// … après l'upload des photos
after(() => analyser(sig!.id));
return Response.json({ id: sig!.id });
```

**C'est fini quand** un signalement envoyé depuis le téléphone passe au statut `pret` en moins de 30 secondes, avec 3 hypothèses et une explication qui cite les fiches.

## Étape 7 — Résultat, correction, escalade

C'est l'écran que le jury regarde. Il doit répondre en un coup d'œil à trois questions : quelle urgence, pourquoi, que faire.

### Lecture — `GET /api/signalements/[id]`

Renvoie le signalement et une URL signée de courte durée par photo :

```ts
const { data } = await supabase.storage.from("photos").createSignedUrl(path, 300);
```

L'écran interroge cette route toutes les 2 secondes tant que `statut === "analyse"`, avec un message d'attente (« Observation des photos… »).

### Composition de l'écran (haut en bas)

1. **Bandeau de couleur** pleine largeur : vert, orange ou rouge, avec l'action principale en une phrase.
2. **Bloc escalade** (si `escalade`) : consigne de sécurisation, service à prévenir, mention « intervention réglementée » si la fiche l'est. Pas de produit, pas d'abattage.
3. **Espèce** proposée avec son score, bouton « Corriger » (liste des 5 espèces du référentiel).
4. **3 hypothèses** en `Card` : titre, fiche et version, `Badge` couleur, `Badge` confiance, indices observés. Chaque indice est cliquable et ouvre la photo concernée dans un `Drawer`.
5. **Explication** générée, avec la mention « rédigé par IA à partir des observations ci-dessus ».
6. **Panneau « Pourquoi ? »** replié : toutes les observations par photo, modèle utilisé, versions des fiches.
7. **Boutons** : « Valider » (nom de l'agent) et « Corriger une observation ».

### Correction — `PATCH /api/signalements/[id]`

L'agent bascule un indice (par exemple `perforations` : oui → non). La route :

1. enregistre la correction dans `corrections` (indice, ancienne valeur, nouvelle valeur, heure) ;
2. fusionne observations IA + corrections, les corrections gagnant toujours ;
3. relance `evaluer()` uniquement, sans rappeler l'IA ;
4. renvoie le nouveau résultat.

Le recalcul est instantané : c'est le moment clé de la démo. Regénérer l'explication après correction : P1.

### Validation

« Valider » enregistre `valide_par` et passe le statut à `valide`. La couleur de l'arbre sur la carte prend la valeur validée.

**C'est fini quand** une correction d'indice change la couleur à l'écran en moins d'une seconde, et que chaque indice affiché ouvre la bonne photo.

## Étape 8 — Base fictive et tableau de bord

Ce chantier ne dépend que de Supabase : il démarre dès l'étape 2 et avance en parallèle du pipeline.

### Base fictive — `scripts/seed.ts`

Une liste de sites avec un point central et les espèces plausibles ; le script répartit les arbres autour de chaque point. Les coordonnées sont **approximatives** : on les ajuste en regardant la carte.

```ts
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const SITES = [
  { site: "Front de mer", lat: 43.3075, lng: 6.6395, n: 30, especes: ["Phoenix canariensis", "Washingtonia robusta"] },
  { site: "Parc", lat: 43.3110, lng: 6.6330, n: 20, especes: ["Pinus pinea", "Platanus x hispanica", "Celtis australis"] },
  { site: "École", lat: 43.3135, lng: 6.6380, n: 12, especes: ["Platanus x hispanica", "Celtis australis", "Olea europaea"] },
  { site: "Parking", lat: 43.3090, lng: 6.6290, n: 15, especes: ["Pinus pinea", "Olea europaea"] },
  { site: "Cimetière", lat: 43.3160, lng: 6.6310, n: 10, especes: ["Pinus pinaster", "Olea europaea"] },
];

const tirer = <T,>(t: T[]) => t[Math.floor(Math.random() * t.length)];
const statut = () => { const r = Math.random(); return r < 0.85 ? "vert" : r < 0.96 ? "orange" : "rouge"; };

const arbres = SITES.flatMap((s) =>
  Array.from({ length: s.n }, () => ({
    espece: tirer(s.especes),
    site: s.site,
    lat: s.lat + (Math.random() - 0.5) * 0.002,
    lng: s.lng + (Math.random() - 0.5) * 0.003,
    statut: statut(),
    fictif: true,
  }))
);

const { error } = await supabase.from("arbres").insert(arbres);
console.log(error ?? `${arbres.length} arbres insérés`);
```

```bash
npx tsx --env-file=.env.local scripts/seed.ts
```

Pour repartir de zéro : `delete from arbres where fictif = true;` dans le SQL Editor.

### Carte — `src/components/Map.tsx`

Leaflet ne fonctionne qu'en navigateur : le composant est chargé sans rendu serveur.

```tsx
// src/components/MapClient.tsx — composant client obligatoire :
// next/dynamic avec ssr: false est refusé dans un composant serveur
"use client";
import dynamic from "next/dynamic";
export const MapClient = dynamic(() => import("@/components/Map"), { ssr: false });

// src/app/tableau/page.tsx (composant serveur) importe ensuite MapClient
```

Dans `Map.tsx` :

- `import "leaflet/dist/leaflet.css";`
- `MapContainer` centré sur Sainte-Maxime, zoom 15, fond `TileLayer` OpenStreetMap avec son attribution.
- Un `CircleMarker` par arbre, couleur = variable `--urgence-*` du statut. Les cercles évitent le bug classique des icônes de marqueur Leaflet sous Next.js.
- `Popup` : espèce, site, statut, lien vers le dernier signalement.

### Tableau de bord — `/tableau`

- La page (composant serveur) lit les arbres avec le client Supabase serveur et les passe à la carte.
- Filtres en haut : Tous / Urgences (rouge) / À programmer (orange). Compteurs par couleur.
- Sous la carte : `Table` shadcn des signalements récents (date, site, espèce, couleur, confiance, validé ou non).
- Bouton « Exporter CSV » : P1.

**C'est fini quand** la carte affiche les \~90 arbres fictifs, que le filtre « Urgences » n'en garde que les rouges, et qu'un signalement fait sur le terrain apparaît après rechargement.

## Étape 9 — Cas de test, gel, répétition

Les cas de test servent deux fois : ils vérifient le pipeline complet et ils forment le livrable « jeu de cas tests locaux ».

### Organisation des cas

```text
public/samples/
  cas-01-palmier-charancon/
    ensemble.jpg  feuilles.jpg  tronc.jpg  zone.jpg
    attendu.json      # { "espece": "Phoenix", "fiche": "PAL-01", "couleur": "rouge" }
    credits.txt       # auteur, licence, lien (photos iNaturalist)
  cas-02-palmier-stress/
  …
```

### Passage des cas — `scripts/run-cases.ts`

Pour chaque dossier : envoyer les photos à `/api/signalements` (avec une position fictive), attendre le statut `pret`, comparer avec `attendu.json`, afficher un tableau OK / ÉCHEC et le score global. Le résultat (erreurs comprises) va dans le pitch.

### Mercredi 17h — gel du code

- [ ] Fusion des dernières PR, déploiement de `main` vérifié sur téléphone.
- [ ] 3 signalements de démo en base : un palmier rouge, un pin orange réglementé, un arbre vert.
- [ ] Cas de test passés, score noté.
- [ ] Plus aucune fonctionnalité ajoutée ; seulement des corrections de bugs bloquants.

### Répétition (17h–18h et jeudi matin)

- [ ] Parcours complet chronométré sur un vrai téléphone : moins de 2 minutes.
- [ ] Correction d'un indice devant le jury : la couleur change.
- [ ] Bascule sur le tableau de bord, filtre « Urgences ».
- [ ] QR code vers l'appli imprimé ou affiché.
- [ ] Vidéo d'écran de secours enregistrée jeudi matin.
- [ ] Partage de connexion 4G testé.

## Conventions Git et dépannage

### Git

- Une branche par chantier : `feat/capture`, `feat/engine`, `feat/pipeline`, `feat/resultat`, `feat/tableau`.
- Fusion par Pull Request ; on teste la caméra sur l'URL de prévisualisation Vercel de la PR.
- Commits courts et fréquents ; `git pull --rebase` avant de pousser.
- Personne ne pousse directement sur `main` après l'étape 1.
- Clone avec l'alias SSH du compte pro : `git clone git@github-pro:stephane-nawrat/hackinvar26-arboria.git`.

### Dépannage

| Symptôme | Cause probable | Parade |
| --- | --- | --- |
| La caméra ou le GPS ne se lancent pas | Page en `http://` ou permission refusée | Tester sur l'URL `https://` de Vercel ; réautoriser dans les réglages du navigateur |
| Erreur 413 à l'envoi | Photos non compressées | Vérifier que `compresser()` est appelé avant l'ajout au `FormData` |
| Signalement bloqué en `analyse` | Erreur dans `analyser()` ou délai dépassé | Lire les logs de la fonction dans Vercel ; vérifier `maxDuration` ; regarder la colonne `erreur` |
| JSON invalide renvoyé par Mistral | Réponse hors format | `responseFormat` JSON + validation `zod` ; en cas d'échec, une relance puis indice marqué `non_visible` |
| Le modèle refuse l'image | Modèle sans vision | Vérifier dans la doc Mistral qu'il accepte les images ; changer `MODELE_VISION` |
| Pl@ntNet renvoie une erreur | Clé absente, quota, format | Vérifier `PLANTNET_API_KEY` ; l'agent choisit l'espèce à la main en secours |
| Carte blanche | CSS Leaflet absent ou rendu serveur | `import "leaflet/dist/leaflet.css"` ; carte chargée via `MapClient` |
| La base ne répond rien | RLS sans clé serveur | Toujours le client `service_role`, uniquement côté serveur |

**Règle de survie** : si une brique IA tombe pendant la démo, l'appli doit continuer à fonctionner en mode dégradé (espèce choisie à la main, signalement enregistré, analyse « en attente »). Un écran blanc est pire qu'un résultat partiel.
