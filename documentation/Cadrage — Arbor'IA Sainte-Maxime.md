# Cadrage — Arbor'IA Sainte-Maxime

Dec 9, 2026 · @stphan

## Le défi en bref

La ville de Sainte-Maxime (service Espaces verts) veut un assistant de terrain sur smartphone : l'agent photographie un arbre et obtient un pré-diagnostic expliqué, avec un niveau de confiance et une action recommandée. L'outil aide à décider sans se substituer à l'expertise arboricole ni aux obligations réglementaires.

**La phrase clé du cahier des charges** : « Une photo ne doit pas seulement signaler un problème : elle doit déclencher une décision utile. »

**Le triptyque** : observer (une photo terrain simple), comprendre (un pré-diagnostic explicable), agir (des pistes adaptées et traçables).

**Le périmètre** : tous les espaces verts communaux, en priorité les arbres d'alignement, parcs, jardins, écoles, cimetières, parkings, équipements publics et secteurs littoraux. Usage sur smartphone, au plus près des tournées.

### Les trois cas prioritaires

| Cas | Ce qu'il faut reconnaître | Ce qu'il faut décider |
| --- | --- | --- |
| Palmiers : charançon rouge et dépérissements | Couronne asymétrique ou affaissée, palmes centrales anormales, perforations, fibres mâchées, dessèchement progressif | Distinguer ravageur, stress hydrique, carence, blessure de taille ou problème cultural ; classer l'urgence (surveillance, contrôle rapproché, sécurisation du site, expertise, intervention réglementée) |
| Pins : cochenille tortue | Rougissement et dessèchement des pousses, miellat, fumagine, insectes noirs sur les rameaux | Tenir compte de l'état général et du stress hydrique ; recommandation prudente, compatible avec la réglementation et la gestion des rémanents |
| Autres arbres et végétaux | Feuilles (chlorose, nécrose, taches), tronc (cavité, suintement, galerie), port (perte de densité, branche morte, inclinaison), sol (compaction, salinité, travaux) | Rattacher les symptômes à une hypothèse : carence, maladie, champignon, insecte, risque mécanique, contrainte culturale |

**Point de vigilance du cahier des charges** : le résultat est un pré-diagnostic avec un niveau de confiance. Les cas graves, ambigus ou réglementés vont vers un agent expert, un arboriste ou le service compétent.

**Livrable attendu** : un prototype sur smartphone, un tableau de bord cartographique, un jeu de cas de test locaux (palmier, pin, carence/stress), une note d'architecture et une feuille de route à 3–6 mois.

## Ce que l'outil change

**L'IA observe, le code conclut, l'agent décide.** Le modèle de vision ne pose jamais de diagnostic : il décrit ce qu'il voit sur les photos. Ce sont des règles écrites à partir de fiches techniques versionnées qui transforment ces observations en hypothèses, en niveau de confiance et en couleur d'urgence.

### Pourquoi c'est la bonne approche

Un modèle à qui l'on demande directement « ce palmier a-t-il le charançon ? » répond avec assurance, même quand il se trompe. On ne peut pas savoir pourquoi il a dit oui, ni le corriger proprement. Pour une ville, c'est inacceptable : une fausse alerte déclenche une intervention coûteuse, un faux négatif laisse un palmier dangereux sur un parking.

En séparant les deux étapes :

- **Chaque conclusion s'explique** : « hypothèse charançon, car couronne asymétrique (photo 1) et perforations à la base des palmes (photo 3), voir fiche PAL-01 v1 ». Le jury voit exactement pourquoi.
- **La confiance se calcule** à partir du nombre d'indices concordants, de la qualité des photos et des organes manquants, au lieu de demander au modèle s'il est sûr de lui.
- **L'urgence est décidée par des règles relues par un humain**. Un rouge ou une intervention réglementée ne peut jamais venir d'une seule phrase générée.
- **L'agent corrige une observation**, pas un diagnostic : « non, il n'y a pas de perforation ». Le résultat se recalcule, et la correction améliore le jeu de données.
- **Les fiches évoluent sans toucher au code** : un arboriste modifie un seuil, la version change, l'historique garde quelle version a produit quel diagnostic.

### Ce que ça ne fait pas

L'outil ne voit pas l'intérieur d'un stipe ou d'un tronc, et une photo ne remplace pas un examen. Les cas graves, ambigus ou réglementés partent systématiquement vers un expert. On le dit au jury comme une règle de conception, pas comme une limite subie.

**La phrase du pitch** : « L'IA observe, le code conclut, l'agent décide. »

## Architecture

Trois étages séparés : l'IA décrit les photos, le code tire les conclusions à partir des fiches, l'IA rédige l'explication. L'agent peut corriger n'importe quelle observation, et le résultat se recalcule sans rappeler l'IA.

&#91;embedded content: architecture · observer, conclure, expliquer\]

La seule décision qui compte, la couleur et l'escalade, est prise par du code lisible, jamais par une phrase générée.

### Les étapes

1. **Capture** : quatre prises guidées (vue d'ensemble, feuilles ou aiguilles, tronc, zone atteinte), position GPS, deux ou trois questions de contexte.
2. **Espèce** : Pl@ntNet propose, l'agent confirme ou corrige. L'espèce détermine les fiches applicables.
3. **Observer** (`observe()`) : pour chaque photo, le modèle de vision reçoit la liste des indices des fiches applicables et répond en JSON strict : `oui`, `non`, `incertain` ou `non visible`, plus une note de qualité de la photo. Il ne nomme aucune maladie.
4. **Conclure** (`engine.ts`) : le code calcule le score de chaque fiche, garde les 3 meilleures hypothèses, déduit confiance, couleur, action et escalade.
5. **Expliquer** (`explain()`) : le modèle texte reçoit le résultat déjà calculé et rédige 3–4 phrases en citant fiches et photos. Il ne peut rien changer au résultat.
6. **Décider et suivre** : l'agent valide ou corrige, le signalement est rattaché à l'arbre, la carte se met à jour.

### Exemple de sortie d'observation

```json
{
  "photo": "zone",
  "qualite": "bonne",
  "indices": {
    "perforations": "oui",
    "fibres_machees": "incertain",
    "palmes_centrales_anormales": "non visible"
  }
}
```

## Périmètre

Le cahier des charges liste beaucoup de fonctions ; on en tient cinq solidement plutôt que douze à moitié. Le P0 couvre exactement les critères de réussite de la démonstration.

| Priorité | Fonction | Critère de « fini » |
| --- | --- | --- |
| P0 | Capture guidée | 4 prises imposées avec consigne (vue d'ensemble, feuilles ou aiguilles, tronc, zone atteinte), GPS automatique, quelques questions de contexte (arrosage, travaux récents) |
| P0 | Espèce | Proposée par Pl@ntNet, corrigeable par l'agent parmi 5 espèces du référentiel |
| P0 | Analyse | Grille d'indices remplie par l'IA, 3 hypothèses classées avec indices, confiance, couleur et prochaine action, fiches citées |
| P0 | Escalade | Tout cas rouge, ambigu ou réglementé affiche une consigne de sécurisation et un renvoi vers l'expert |
| P0 | Carte | Fiche arbre géolocalisée et datée, carte avec filtre « urgences » |
| P1 | Correction | L'agent infirme ou confirme un indice, le résultat se recalcule, la correction est tracée |
| P1 | Suivi | Historique des signalements d'un même arbre, photos datées |
| P1 | Export | CSV des signalements |
| P1 | Hors ligne | File d'attente locale des signalements, envoi au retour du réseau |
| P2 | Contrôle qualité auto | Détection du flou, de la distance, de l'organe manquant |
| P2 | Floutage | Personnes et plaques floutées avant stockage |
| P2 | SIG | Export au format du schéma national des arbres urbains, API |

Les P2 vont dans la feuille de route à 3–6 mois, pas dans le code.

### Ce que la solution ne doit pas faire (cahier des charges)

- Promettre un diagnostic certain à partir d'une seule image.
- Prescrire automatiquement un produit phytopharmaceutique sans vérifier l'usage autorisé, la période, l'AMM et le cadre réglementaire. *Notre règle : l'outil ne nomme jamais de produit ; il renvoie vers l'expert pour tout traitement.*
- Déclencher un abattage ou une intervention irréversible sans validation humaine. *Notre règle : le rouge propose une sécurisation du site, jamais un abattage.*
- Conserver des données inutiles ou photographier durablement des personnes et des plaques. *Notre règle : consigne de cadrage à la prise de vue, floutage en feuille de route.*

## Base de connaissances

Les fiches sont le cœur de l'outil : ce sont elles qu'on cite, elles qui portent les règles d'urgence, et elles que les experts de la ville peuvent relire. C'est le travail le plus sous-estimé du projet ; il avance en parallèle du code.

### Format d'une fiche

Un fichier JSON par fiche dans `src/knowledge/`, versionné avec le code.

```json
{
  "id": "PAL-01",
  "version": 1,
  "titre": "Charançon rouge du palmier",
  "especes": ["Phoenix canariensis", "Washingtonia"],
  "indices": [
    { "id": "couronne_asymetrique", "label": "Couronne asymétrique ou affaissée", "organe": "ensemble", "poids": 2 },
    { "id": "palmes_centrales_anormales", "label": "Palmes centrales anormales", "organe": "feuilles", "poids": 2 },
    { "id": "perforations", "label": "Perforations à la base des palmes", "organe": "zone", "poids": 3 },
    { "id": "fibres_machees", "label": "Fibres mâchées", "organe": "zone", "poids": 3 }
  ],
  "seuils": { "orange": 3, "rouge": 6 },
  "reglemente": true,
  "actions": {
    "vert": "Surveillance à la prochaine tournée",
    "orange": "Contrôle rapproché sous 15 jours, expertise demandée",
    "rouge": "Sécuriser le site, alerter le service compétent"
  },
  "diagnostic_differentiel": ["PAL-02", "GEN-01"],
  "sources": ["à compléter et faire valider"]
}
```

Les valeurs (poids, seuils, délais) de cet exemple sont des **hypothèses de travail à faire valider** par les agents des Espaces verts.

### Règles de calcul

- **Score d'une hypothèse** = somme des poids des indices observés « oui ». Un indice « incertain » compte pour moitié.
- **Couleur** : selon les seuils de la fiche. Toute fiche `reglemente: true` qui dépasse le seuil orange déclenche l'escalade.
- **Confiance** (haute / moyenne / faible) : dépend de la part des indices de la fiche réellement observables sur les photos fournies, et de l'écart avec la deuxième hypothèse. Deux hypothèses proches = cas ambigu = expert.
- **Organe manquant** : si une photo obligatoire manque ou est jugée inutilisable, la confiance ne peut pas être haute, et l'outil le dit.

### Fiches à rédiger (référentiel de départ)

| Id | Fiche | Espèces | Réglementé |
| --- | --- | --- | --- |
| PAL-01 | Charançon rouge | Palmiers | Statut à confirmer avec la ville |
| PAL-02 | Stress hydrique ou taille sévère du palmier | Palmiers | Non |
| PIN-01 | Cochenille tortue | Pin parasol, pin maritime | Oui : [arrêté du 11 mars 2022](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000045358762) |
| PIN-02 | Stress hydrique du pin | Pins | Non |
| GEN-01 | Carence ou chlorose | Toutes | Non |
| GEN-02 | Blessure, cavité ou champignon du tronc | Toutes | Non |
| GEN-03 | Risque mécanique (branche morte, inclinaison) | Toutes | Non, mais rouge possible |
| GEN-04 | Contrainte culturale (compaction, sel, travaux) | Toutes | Non |

Référentiel d'espèces du prototype, comme demandé : palmier, pin parasol ou maritime, platane, olivier, micocoulier.

**Validation** : on montre les fiches aux porteurs du défi aujourd'hui. Une fiche relue par la ville vaut plus devant le jury que dix fiches générées.

## Données

On n'entraîne aucun modèle : le modèle de vision et Pl@ntNet sont déjà entraînés. Les données servent à remplir la carte, à tester l'outil sur des cas dont on connaît la réponse, et à nourrir les fiches.

### Base d'arbres fictive

- **80 à 100 arbres générés par script**, placés dans Sainte-Maxime : front de mer, parcs, écoles, parkings, cimetière.
- **Format** : inspiré du schéma national des arbres urbains, déjà utilisé par des communes comme [Anglet](https://www.data.gouv.fr/datasets/localisation-des-arbres-a-anglet-recensement-en-cours) ; prépare la connexion SIG demandée.
- **Réalisme** : répartition des espèces calquée sur un inventaire méditerranéen réel, celui de [Nice](https://data.gouv.fr/en/datasets/cartographie-des-arbres-communaux) (Licence Ouverte 2.0).
- **Statuts** : majorité au vert, une dizaine en orange, deux ou trois en rouge, avec historique de visites.
- **Transparence** : on annonce au jury « données fictives au format du schéma national ».

### Cas de test photo

Objectif : **10 à 15 cas**, chacun = 2 à 4 photos + la réponse attendue (espèce, hypothèse principale, couleur).

| Cas | Nombre | But du test |
| --- | --- | --- |
| Palmier avec charançon | 3 | Hypothèse juste, escalade déclenchée |
| Palmier stressé ou taillé | 2 | Ne pas confondre avec le charançon |
| Pin avec cochenille tortue | 3 | Hypothèse juste, mention réglementaire |
| Arbre sain | 2 | Rester au vert, pas d'alerte inutile |
| Cas ambigu | 1 | Confiance faible, renvoi expert |
| Photos de mauvaise qualité | 1 | L'outil dit ce qui manque au lieu d'inventer |

**Sources, par ordre de préférence** :

1. **Photos des porteurs du défi** (Sainte-Maxime) : à demander ce matin.
2. **Nos photos** de palmiers et de pins à Toulon aujourd'hui (surtout des sains et des stressés).
3. **iNaturalist** : observations de *Rhynchophorus ferrugineus*, *Toumeyella parvicornis*, *Phoenix canariensis*, *Pinus pinea*. Uniquement les photos sous licence CC-BY ou CC-BY-NC, avec crédit de l'auteur.

**Pourquoi pas Hugging Face** : les jeux de données trouvés sur le charançon portent sur des palmiers dattiers en palmeraie agricole (par exemple [ce jeu RGB et thermique](https://www.frontiersin.org/journals/agronomy/articles/10.3389/fagro.2025.1604188/full) collecté au Pakistan), éloignés d'un palmier d'alignement sur le littoral varois.

Les cas de test constituent aussi le livrable « jeu de cas tests locaux » : on affiche le taux de bonnes réponses dans le pitch, erreurs comprises.

## Stack et PWA

Une PWA Next.js unique porte l'appli terrain et le tableau de bord ; tout est gratuit, tourne sur des ordinateurs ordinaires et passe par des fournisseurs français ou européens pour l'IA.

| Brique | Technologie | Rôle |
| --- | --- | --- |
| App | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, en PWA | `/terrain` (smartphone), `/tableau` (carte et liste), routes `/api/*` |
| Espèce | [Pl@ntNet API](https://my.plantnet.org) | Identification, offre gratuite de 500 requêtes par jour, hébergée en Europe |
| Observation | Mistral, modèle avec vision | Remplit la grille d'indices pour chaque photo, signale ce qu'il ne voit pas |
| Conclusion | TypeScript pur, `src/lib/engine.ts` | Score, confiance, couleur, escalade à partir des fiches |
| Explication | Mistral, modèle texte | Rédige l'explication en citant fiches et photos |
| Données | Supabase Postgres + Storage, région Paris | Tables `arbres`, `signalements` ; bucket privé `photos` |
| Carte | Leaflet + OpenStreetMap | Carte des arbres, filtre par couleur |
| Hébergement | Vercel, fonctions en région Paris | HTTPS, indispensable pour caméra et GPS |

**Composants d'interface (shadcn/ui)** : on reprend le workflow habituel de l'équipe pour ne pas perdre de temps sur l'UI. Composants utiles : `Card` (résultat, fiche arbre), `Badge` (vert / orange / rouge, confiance), `Drawer` (panneaux sur mobile), `Dialog` (escalade), `Form` + `Input` + `RadioGroup` (contexte terrain), `Table` (tableau de bord), `Sonner` (notifications d'envoi). Les couleurs d'urgence sont définies une fois en variables CSS du thème et réutilisées partout, carte comprise.

### Pourquoi une PWA

- Une seule base de code, pas de store, installable sur l'écran d'accueil.
- Démo par QR code : le jury l'ouvre sur son propre téléphone.
- Le cahier des charges accepte une application « mobile ou web responsive ».

### Les quatre points techniques à réussir

1. **Photo** : `<input type="file" accept="image/*" capture="environment">`, le plus fiable sur iPhone et Android. Une prise par organe, avec une consigne à l'écran.
2. **GPS** : API Geolocation du navigateur au moment de la prise, pas les métadonnées EXIF (souvent supprimées).
3. **Compression** : redimensionner à environ 1600 px en JPEG dans le navigateur avant envoi. Quatre photos brutes en 4G cassent l'objectif des 2 minutes.
4. **Hors ligne (P1)** : seule la capture fonctionne sans réseau. Le signalement va dans une file IndexedDB et part au retour du réseau ; l'analyse attend. Sur iPhone, pas de synchronisation en arrière-plan : l'envoi se fait à la réouverture.

Next.js déclare le manifeste nativement (`app/manifest.ts`) ; un service worker minimal suffit pour l'installation. On ne passe pas de temps sur le cache hors ligne avancé.

### Modèle de données

```sql
create table arbres (
  id uuid primary key default gen_random_uuid(),
  espece text not null,
  lat double precision not null,
  lng double precision not null,
  site text,
  statut text not null default 'vert',
  fictif boolean not null default true
);

create table signalements (
  id uuid primary key default gen_random_uuid(),
  arbre_id uuid references arbres(id),
  created_at timestamptz default now(),
  photos jsonb,          -- chemins dans le bucket privé + organe
  contexte jsonb,        -- arrosage, travaux, météo
  observations jsonb,    -- grille d'indices remplie par l'IA
  corrections jsonb,     -- indices corrigés par l'agent
  resultat jsonb,        -- hypothèses, confiance, couleur, action
  fiches_versions jsonb, -- ex. {"PAL-01": 1}
  modele text,           -- version du modèle utilisé
  valide_par text
);

alter table arbres enable row level security;
alter table signalements enable row level security;
```

Variables d'environnement, côté serveur uniquement : `MISTRAL_API_KEY`, `PLANTNET_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.

## Souveraineté et gouvernance

Le cahier des charges fixe cinq principes de gouvernance ; chacun a une réponse concrète dans le prototype, et une réponse plus complète dans la feuille de route.

| Principe demandé | Dans le prototype | Dans l'architecture cible |
| --- | --- | --- |
| Hébergement maîtrisé et droits d'accès | IA chez Mistral (France) et Pl@ntNet (Europe) ; base en région Paris ; aucune clé dans le navigateur ; RLS activée ; bucket photos privé | Hébergeur français pour l'app et la base ; comptes agents avec rôles (agent, responsable, expert) |
| Traçabilité des versions du modèle | Chaque signalement enregistre le modèle utilisé et la version de chaque fiche citée | Journal complet : observation IA, correction agent, décision |
| Durée de conservation définie | Photos de démo uniquement | Durée par type de donnée, purge automatique des photos sans intérêt de suivi |
| Floutage ou exclusion des personnes | Consigne de cadrage à chaque prise de vue | Floutage automatique des visages et plaques avant stockage |
| Réversibilité et export | Export CSV | Export au format du schéma national des arbres urbains, API ouverte |

**Limite assumée** : Supabase et Vercel sont des sociétés américaines, utilisées ici pour la vitesse de mise en place. Le code métier (fiches, moteur, interface) ne dépend d'aucune des deux et migre tel quel.

**Isolation des fournisseurs** : trois fonctions seulement appellent l'extérieur, `identifySpecies()`, `observe()` et `explain()`. Changer de fournisseur = changer une fonction.

## Planning et répartition

Il reste environ 7 heures de construction mercredi et la matinée de jeudi. Gel du code mercredi à 17h ; après, on ne corrige que ce qui casse la démo.

| Quand | Objectif | Sortie attendue |
| --- | --- | --- |
| Mer. 11h–12h | Comptes et clés (Mistral, Pl@ntNet, Supabase, Vercel), squelette PWA déployé, questions aux porteurs | Caméra et GPS testés sur un vrai téléphone en HTTPS |
| Mer. 11h–13h (en parallèle) | Fiches PAL-01, PIN-01 + 2 fiches différentielles ; collecte des premiers cas de test | 4 fiches JSON, 6 cas photo |
| Mer. 13h–15h | Pipeline : espèce → observation → moteur → explication | Un palmier de test donne 3 hypothèses citées |
| Mer. 13h–15h (en parallèle) | Base fictive générée + carte Leaflet avec filtre | Tableau de bord vivant |
| Mer. 15h–17h | Parcours terrain complet, escalade, fiche arbre, passage des cas de test | Signalement complet en moins de 2 min |
| Mer. 17h | Gel du code | Signalements de démo déjà en base |
| Mer. 17h–18h | Répétition sur téléphone réel, correction si temps | Scénario chronométré |
| Jeu. matin | Note d'architecture, feuille de route 3–6 mois, slides, vidéo de secours | Pitch prêt |

**Répartition suggérée pour 3–4 personnes** :

- **Pipeline IA** : Pl@ntNet, observation Mistral, moteur de règles, explication.
- **Appli terrain** : PWA, capture guidée, GPS, compression, envoi.
- **Tableau de bord** : base fictive, carte, filtres, fiche arbre.
- **Métier et pitch** : fiches, cas de test, échanges avec les porteurs, note d'architecture, feuille de route. C'est un rôle à part entière, pas un reste.

## Démo et critères de réussite

La démo coche les cinq critères du cahier des charges, dans l'ordre où le jury les a écrits.

| Critère du cahier des charges | Ce qu'on montre |
| --- | --- |
| Signalement complet en moins de 2 minutes sur un palmier ou un pin | Chrono affiché à l'écran pendant qu'un membre de l'équipe fait le parcours sur son téléphone |
| Au moins 3 hypothèses classées avec indices, confiance et prochaine action | Écran de résultat : chaque hypothèse avec ses indices cliquables vers la photo concernée |
| Un cas préoccupant déclenche escalade et consigne de sécurisation | Palmier au charançon : bandeau rouge, consigne, renvoi vers le service compétent |
| Fiche géolocalisée, historisée, visible sur une carte ; filtre des urgences | Le signalement apparaît sur la carte du tableau de bord ; le responsable filtre les rouges |
| Le jury comprend pourquoi l'IA a proposé l'hypothèse et quelles sources l'alimentent | Panneau « pourquoi » : indices observés, fiche citée avec sa version, modèle utilisé |

### Scénario

1. Un membre de l'équipe lance le chrono et fait un signalement complet sur un palmier de test (photos affichées à l'écran ou palmier réel à proximité).
2. Résultat rouge : hypothèse charançon, indices, escalade.
3. **Le moment clé** : l'agent infirme un indice (« pas de perforation »), le résultat se recalcule devant le jury. On montre que l'humain décide.
4. Bascule sur le tableau de bord : le nouveau signalement est sur la carte, filtre des urgences.
5. Un pin avec cochenille : mention réglementaire, recommandation prudente, aucun produit nommé.
6. Score sur le jeu de cas de test, erreurs comprises.

### Filet de sécurité

- Signalements de démo déjà en base, ouvrables en un clic.
- Vidéo d'écran du parcours complet, enregistrée jeudi matin.
- Partage de connexion 4G si le Wi-Fi tombe.

## Questions aux porteurs et pistes

### À demander ce matin

- [ ] Avez-vous des photos réelles de palmiers et de pins atteints à Sainte-Maxime ?
- [ ] Quel est le statut réglementaire du charançon rouge chez vous (arrêté local, déclaration obligatoire, prestataire agréé) ?
- [ ] Pour la cochenille tortue, quelle procédure suivez-vous aujourd'hui, et qui prévenir ?
- [ ] Qui peut relire nos fiches cet après-midi, même 15 minutes ?
- [ ] Quels délais d'intervention correspondent à orange et à rouge dans votre organisation ?
- [ ] Avez-vous un inventaire ou un SIG existant, et dans quel format ?

Validation des connaissances
- [ ] Qui peut relire nos fiches cet après-midi, même 15 minutes ?
- [ ] Qui, dans la commune ou à l'extérieur, possède les compétences nécessaires pour valider nos hypothèses phytosanitaires ?
- [ ] Quelles autres maladies ou anomalies des palmiers et des pins devons-nous absolument prendre en compte ?
      
Gestion des alertes et interventions
- [ ] Quels délais d'intervention correspondent à orange et à rouge dans votre organisation ?
- [ ] Qui doit être alerté lorsqu'un diagnostic est classé rouge ?
- [ ] Qui est habilité à confirmer le diagnostic et à décider d'une intervention ?
- [ ] Existe-t-il des interventions qui ne doivent jamais être proposées sans validation humaine ?
      
Cartographie et utilisation sur le terrain
- [ ] Avez-vous un inventaire ou un SIG existant, et dans quel format ?
- [ ] Chaque arbre possède-t-il déjà un identifiant ou une référence permettant de le retrouver ?
- [ ] Les agents disposent-ils de smartphones professionnels pour utiliser l'application sur le terrain ?
- [ ] Certaines zones de la commune présentent-elles des problèmes de réseau mobile ?
      
Priorités du prototype
- [ ] Quelles fonctionnalités sont indispensables pour la première version d'Arbor'IA ?
- [ ] Souhaitez-vous que l'agent puisse corriger les observations de l'IA si elles sont incorrectes ?
- [ ] Que doit afficher l'application lorsqu'elle ne parvient pas à établir un diagnostic suffisamment fiable ?
      
### Pistes pour la feuille de route à 3–6 mois

- **Mois 1–2** : pilote avec 2–3 agents sur les palmiers du front de mer ; fiches relues par un arboriste ; comptes agents.
- **Mois 2–4** : mode hors ligne complet, floutage automatique, connexion à l'inventaire communal et au SIG.
- **Mois 4–6** : suivi dans le temps (comparaison des photos d'un même arbre), statistiques par quartier, extension aux espèces suivantes.
- **En continu** : les corrections des agents enrichissent un jeu de données local, qui pourra un jour servir à évaluer ou ajuster les modèles.

### Pistes de réflexion

- **Mutualisation** : les fiches au format ouvert peuvent être partagées entre communes du littoral, qui affrontent les mêmes ravageurs.
- **Signalement citoyen** : un habitant qui photographie un palmier suspect, filtré et validé par un agent.
- **Lien avec la science** : les observations validées pourraient alimenter les réseaux de surveillance des ravageurs, avec l'accord de la ville.
