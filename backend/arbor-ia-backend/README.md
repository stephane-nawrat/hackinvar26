# ARBOR'IA — Backend

## 1. Présentation

ARBOR'IA est un assistant intelligent de suivi sanitaire des arbres destiné aux agents municipaux.

À partir de plusieurs photographies et des coordonnées GPS d'un arbre, le système permet de :

- Identifier automatiquement l'espèce.
- Détecter les symptômes visibles.
- Analyser les conditions météorologiques.
- Proposer des hypothèses de diagnostic.
- Anticiper une éventuelle dégradation à 7, 15 et 30 jours.
- Déterminer la nécessité d'une intervention.
- Proposer des mesures sanitaires adaptées.
- Définir un plan de surveillance.

L'objectif est de faciliter les inspections de terrain et d'aider les agents à prendre des décisions, sans remplacer l'expertise arboricole.

---

## 2. Stack technique

| Technologie | Utilisation |
|---|---|
| Python | Développement backend |
| FastAPI | API REST et orchestration |
| Pydantic | Validation et structuration des données |
| OpenAI API | Analyse visuelle et diagnostic approfondi |
| Open-Meteo | Données météorologiques |
| Scikit-learn | Machine Learning |
| Random Forest | Prédiction de la dégradation sanitaire |
| Pandas | Manipulation des données |
| NumPy | Calcul numérique |
| Joblib | Sauvegarde et chargement des modèles |
| Pillow | Traitement des images |
| HTTPX | Requêtes HTTP asynchrones |
| Uvicorn | Serveur ASGI |
| Jupyter Notebook | Analyse et entraînement des modèles |
| Matplotlib | Visualisation des données |
| Vue.js 3 | Interface de test |
| Vuetify 3 | Composants graphiques |

---

## 3. Architecture du backend

Le backend repose sur une architecture monolithique modulaire.

Chaque service possède une responsabilité spécifique afin de faciliter la maintenance, les tests et les futures évolutions.

```mermaid
flowchart TD

    A[Frontend - Photos et GPS] --> B[API FastAPI]

    B --> C[Validation et traitement des images]

    C --> D[OpenAI - Analyse visuelle]
    C --> E[Open-Meteo]

    D --> F[Knowledge Service]

    D --> G[Feature Service]
    E --> G

    G --> H[Random Forest]

    H --> H1[Prediction J+7]
    H --> H2[Prediction J+15]
    H --> H3[Prediction J+30]

    D --> I[OpenAI - Diagnostic approfondi]
    E --> I
    F --> I

    H1 --> I
    H2 --> I
    H3 --> I

    I --> J[Rapport sanitaire complet]

    J --> K[Frontend]
```

L'analyse visuelle et la récupération des données météorologiques sont exécutées en parallèle grâce à `asyncio.gather()`.

Les prédictions Machine Learning sont exécutées dans un threadpool afin de ne pas bloquer la boucle asynchrone de FastAPI.

---

## 4. Structure du projet

```text
arbor-ia-backend/
│
├── app/
│   ├── main.py
│   │
│   ├── api/
│   │   ├── analysis.py
│   │   ├── prediction.py
│   │   └── weather.py
│   │
│   ├── core/
│   │   └── config.py
│   │
│   ├── schemas/
│   │   ├── analysis.py
│   │   ├── vision.py
│   │   ├── diagnosis.py
│   │   ├── weather.py
│   │   ├── prediction.py
│   │   └── decision.py
│   │
│   ├── services/
│   │   ├── vision_service.py
│   │   ├── weather_service.py
│   │   ├── knowledge_service.py
│   │   ├── feature_service.py
│   │   ├── prediction_service.py
│   │   └── decision_service.py
│   │
│   └── knowledge/
│       └── diseases.json
│
├── trained_models/
│   ├── prediction_7d.joblib
│   ├── prediction_15d.joblib
│   └── prediction_30d.joblib
│
├── frontend/
│   └── arboria-test-v2.html
│
├── .env
├── .gitignore
├── requirements.txt
└── README.md
```

Les endpoints indépendants de météo et de prédiction peuvent être conservés pour les tests, sans être exposés dans `main.py`.

---

## 5. Services métier

### 5.1. Vision Service

Fichier :

`app/services/vision_service.py`

Ce service utilise OpenAI pour analyser plusieurs photographies d'un même arbre.

Les photographies peuvent représenter :

- La vue générale de l'arbre.
- Le tronc.
- Les feuilles.
- La couronne.
- Les branches.
- Les zones présentant des symptômes.

Le service retourne :

- Le nom commun de l'arbre.
- Son nom scientifique.
- Sa famille botanique.
- Le niveau de confiance de l'identification.
- La qualité des photographies.
- Les symptômes observés.
- Les preuves visuelles.
- Les observations complémentaires.
- Les questions nécessaires pour approfondir l'analyse.

Les principaux symptômes sont :

| Variable | Description | Valeurs |
|---|---|---|
| `leaf_yellowing` | Jaunissement des feuilles | 0 à 3 |
| `leaf_drying` | Dessèchement des feuilles | 0 à 3 |
| `crown_damage` | Dommages de la couronne | 0 à 3 |
| `trunk_damage` | Dommages du tronc | 0 à 3 |
| `pest_signs` | Indices de ravageurs | Booléen |
| `fungal_signs` | Indices de champignons | Booléen |
| `dead_branches` | Présence de branches mortes | Booléen |

Une information non observable est représentée par `null`.

L'analyse visuelle est générique et peut prendre en charge des espèces qui ne sont pas couvertes par le modèle prédictif.

---

### 5.2. Weather Service

Fichier :

`app/services/weather_service.py`

Ce service récupère les informations météorologiques auprès de l'API Open-Meteo à partir des coordonnées GPS de l'arbre.

Données récupérées :

| Variable | Description |
|---|---|
| `temperature_avg_7d` | Température moyenne sur 7 jours |
| `temperature_max_7d` | Température maximale sur 7 jours |
| `rainfall_7d` | Précipitations sur 7 jours |
| `rainfall_30d` | Précipitations sur 30 jours |
| `humidity_avg_7d` | Humidité moyenne sur 7 jours |
| `dry_days_7d` | Nombre de jours secs sur 7 jours |
| `soil_moisture` | Humidité superficielle du sol |
| `forecast_temperature_max_7d` | Température maximale prévue |
| `forecast_rainfall_7d` | Précipitations prévues |

Ces informations permettent de contextualiser les symptômes et d'alimenter les modèles prédictifs.

Les six premières variables sont utilisées par les modèles Random Forest.

---

### 5.3. Knowledge Service

Fichier :

`app/services/knowledge_service.py`

Ce service utilise une base de connaissances stockée dans :

`app/knowledge/diseases.json`

Il compare les symptômes observés aux règles sanitaires disponibles afin de produire un premier diagnostic.

Pour chaque hypothèse, le service peut retourner :

- Le nom de la maladie ou du trouble potentiel.
- La catégorie.
- Le score de correspondance.
- La couverture des symptômes.
- Les symptômes compatibles.
- Les informations manquantes.
- Les recommandations.
- Les sources disponibles.

La base de connaissances constitue un premier niveau d'analyse fondé sur des règles métier.

---

### 5.4. Feature Service

Fichier :

`app/services/feature_service.py`

Ce service assure la transformation des résultats OpenAI et Open-Meteo en variables exploitables par les modèles Machine Learning.

Ses responsabilités sont :

- Normaliser le nom de l'espèce.
- Transformer les valeurs booléennes en valeurs numériques.
- Conserver les informations non observables.
- Construire les 14 variables prédictives.
- Vérifier la compatibilité des données avec les modèles.

---

### 5.5. Prediction Service

Fichier :

`app/services/prediction_service.py`

Ce service charge les trois modèles Random Forest précédemment entraînés.

```text
trained_models/
├── prediction_7d.joblib
├── prediction_15d.joblib
└── prediction_30d.joblib
```

Chaque modèle retourne :

- Un horizon de prédiction.
- Un score de dégradation expérimental.
- Un seuil de décision.
- Une classification indiquant si le seuil est atteint.

Les modèles sont chargés en mémoire et conservés dans un cache afin d'éviter leur rechargement à chaque requête.

Le service vérifie également :

- La compatibilité de la version Scikit-learn.
- La prise en charge de l'espèce.
- La disponibilité des variables nécessaires.

---

### 5.6. Decision Service

Fichier :

`app/services/decision_service.py`

Ce service effectue un deuxième appel à OpenAI après l'exécution des autres services.

Il reçoit :

- L'identification de l'arbre.
- Les symptômes observés.
- Les preuves visuelles.
- Les données météorologiques.
- Les hypothèses de la base de connaissances.
- Les résultats des modèles prédictifs.

Il produit un rapport sanitaire approfondi contenant :

#### État sanitaire

- Arbre apparemment sain.
- Arbre stressé.
- Arbre endommagé.
- État critique.
- État indéterminé.

#### Hypothèses de diagnostic

Jusqu'à trois hypothèses comprenant :

- Le nom de la cause potentielle.
- Le niveau de confiance.
- La gravité potentielle.
- Une description détaillée.
- Les éléments compatibles.
- Les éléments contradictoires.
- Les vérifications nécessaires.

#### Niveau d'urgence

| Niveau | Signification |
|---|---|
| Vert | Surveillance normale |
| Orange | Contrôle rapproché |
| Rouge | Expertise prioritaire |

Le niveau d'urgence tient compte des symptômes et du contexte sanitaire.

Il ne repose pas uniquement sur les prédictions Machine Learning.

#### Explication des prédictions

Pour chaque horizon, OpenAI fournit :

- Une interprétation du score.
- Une explication du seuil de décision.
- Le contexte météorologique associé.
- Une description de l'évolution possible.
- Les points à surveiller.
- Les limites de la prédiction.

OpenAI ne modifie pas les scores calculés par Random Forest.

#### Recommandations sanitaires

Le service détermine si une intervention est :

- Nécessaire.
- Non nécessaire.
- À confirmer.

Les interventions proposées peuvent comprendre :

- Une surveillance.
- Un entretien.
- Une mesure préventive.
- Une expertise spécialisée.

Les produits phytosanitaires, dosages et protocoles d'application nécessitent une validation professionnelle et réglementaire.

Aucune prescription chimique n'est générée automatiquement.

#### Plan de suivi

Le rapport contient également :

- Un délai proposé avant la prochaine inspection.
- Les observations supplémentaires à collecter.
- Les signes d'aggravation à surveiller.

---

## 6. Intelligence artificielle prédictive

### 6.1. Objectif

L'objectif du modèle prédictif est d'estimer une éventuelle dégradation future de l'état sanitaire d'un arbre à partir de ses symptômes actuels et de son environnement météorologique.

Trois modèles indépendants ont été entraînés :

- Prédiction à J+7.
- Prédiction à J+15.
- Prédiction à J+30.

La variable cible correspond à une diminution d'au moins cinq points du score sanitaire simulé à l'horizon considéré.

---

### 6.2. Dataset

Le dataset utilisé pour l'entraînement est entièrement synthétique.

| Indicateur | Valeur |
|---|---:|
| Groupes d'arbres | 6 |
| Arbres par groupe | 50 |
| Nombre total d'arbres | 300 |
| Durée du suivi | 365 jours |
| Nombre d'observations | 109 500 |
| Variables prédictives | 14 |
| Horizons | 3 |

Le dataset simule :

- Les variations météorologiques.
- Les variations saisonnières.
- L'évolution sanitaire des arbres.
- L'apparition de symptômes.
- Le stress hydrique.
- La présence de ravageurs.
- Les interventions et les périodes de récupération.

---

### 6.3. Espèces couvertes

| Arbre | Nom scientifique | Identifiant |
|---|---|---|
| Palmier des Canaries | Phoenix canariensis | `palmier` |
| Pin parasol | Pinus pinea | `pin_parasol` |
| Pin maritime | Pinus pinaster | `pin_maritime` |
| Platane | Platanus spp. | `platane` |
| Olivier | Olea europaea | `olivier` |
| Micocoulier | Celtis australis | `micocoulier` |

Pour les autres espèces, l'analyse visuelle, le diagnostic et les recommandations restent disponibles.

Seule la prédiction Random Forest est indisponible.

---

### 6.4. Analyse exploratoire

Une analyse exploratoire des données a été réalisée avant l'entraînement.

Les analyses comprennent :

- La distribution des variables.
- La recherche de valeurs manquantes.
- La matrice de corrélation de Spearman.
- L'étude de l'influence météorologique.
- L'analyse des variations saisonnières.
- La comparaison des configurations de variables.

Les variables météorologiques présentaient les associations les plus importantes avec la dégradation future dans le dataset synthétique.

| Variable | Corrélation approximative |
|---|---:|
| Humidité moyenne sur 7 jours | -0.36 |
| Température maximale | +0.35 |
| Température moyenne | +0.35 |
| Précipitations sur 30 jours | -0.29 |
| Nombre de jours secs | +0.28 |
| Précipitations sur 7 jours | -0.23 |
| Présence de ravageurs | +0.17 |
| Dessèchement des feuilles | +0.14 |
| Dommages du tronc | +0.13 |

Ces corrélations décrivent les données simulées et ne démontrent pas de relations causales sur des arbres réels.

---

### 6.5. Sélection des variables

Quatre configurations ont été comparées.

| Configuration | Description | Variables |
|---|---|---:|
| A | Vision uniquement | 8 |
| B | Vision et météo | 14 |
| C | Vision, météo et terrain | 16 |
| D | Vision et météo réduite | 11 |

La configuration B a été retenue car elle présente un bon compromis entre performances et disponibilité automatique des données.

Les 14 variables retenues sont :

```python
FEATURES = [
    "species",
    "leaf_yellowing",
    "leaf_drying",
    "crown_damage",
    "trunk_damage",
    "pest_signs",
    "fungal_signs",
    "dead_branches",
    "temperature_avg_7d",
    "temperature_max_7d",
    "rainfall_7d",
    "rainfall_30d",
    "humidity_avg_7d",
    "dry_days_7d"
]
```

---

### 6.6. Prétraitement des données

Le pipeline Scikit-learn applique :

- Une imputation médiane des variables numériques manquantes.
- Un encodage One-Hot des variables catégorielles.
- Une normalisation métier des espèces.
- Une transformation des indicateurs de présence en valeurs numériques.

Le prétraitement est intégré au pipeline sauvegardé avec Joblib.

Cela garantit la cohérence entre l'entraînement et l'utilisation du modèle dans le backend.

---

### 6.7. Séparation des données

Les données ont été séparées selon les identifiants des arbres.

| Ensemble | Proportion | Nombre d'arbres |
|---|---:|---:|
| Entraînement | 60 % | 180 |
| Validation | 20 % | 60 |
| Test | 20 % | 60 |

Cette méthode évite qu'un même arbre soit présent dans plusieurs ensembles.

Cependant, les ensembles partagent les mêmes contextes météorologiques simulés et les mêmes périodes.

L'évaluation reste donc exploratoire.

---

### 6.8. Choix du modèle

Plusieurs algorithmes ont été étudiés :

- Dummy Classifier.
- Logistic Regression.
- Decision Tree.
- Random Forest.

Random Forest a été retenu pour sa capacité à modéliser les relations non linéaires entre les symptômes, les espèces et les conditions météorologiques.

---

### 6.9. Hyperparamètres

Une recherche de 24 configurations a été réalisée afin d'optimiser les hyperparamètres.

Configuration finale :

```python
RandomForestClassifier(
    n_estimators=200,
    max_depth=12,
    min_samples_leaf=30,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1
)
```

| Hyperparamètre | Valeur |
|---|---|
| Nombre d'arbres | 200 |
| Profondeur maximale | 12 |
| Observations minimales par feuille | 30 |
| Équilibrage des classes | balanced |
| Random state | 42 |

L'équilibrage des classes permet d'améliorer la détection des dégradations au seuil de classification par défaut.

---

### 6.10. Optimisation des seuils

Un seuil de décision spécifique a été sélectionné pour chaque horizon.

La sélection est réalisée sur les données de validation en maximisant le F1-score sous une contrainte expérimentale de rappel minimal de 80 %.

L'objectif est de limiter les dégradations non détectées tout en conservant un compromis acceptable avec les fausses alertes.

---

### 6.11. Performances des modèles

Résultats approximatifs obtenus sur les données de test synthétiques :

| Métrique | J+7 | J+15 | J+30 |
|---|---:|---:|---:|
| Precision | 28 % | 47 % | 59 % |
| Recall | 83 % | 82 % | 79 % |
| F1-score | 42 % | 60 % | 68 % |
| ROC-AUC | 0.83 | 0.82 | 0.81 |

Le modèle à J+30 présente le meilleur compromis entre précision et rappel.

Le modèle à J+7 détecte une grande partie des dégradations simulées, mais génère davantage de fausses alertes.

Les performances ne constituent pas une validation scientifique sur des arbres réels.

---

### 6.12. Export des modèles

Les modèles sont sauvegardés avec Joblib.

Chaque fichier contient :

```python
{
    "model": model,
    "features": FEATURES,
    "threshold": threshold,
    "horizon_days": horizon,
    "model_name": "Random Forest",
    "model_version": "1.0.0",
    "data_origin": "synthetic",
    "experimental": True,
    "sklearn_version": sklearn.__version__
}
```

Les trois modèles sont indépendants.

Leurs scores ne sont pas nécessairement croissants entre J+7, J+15 et J+30.

Les scores doivent être interprétés comme des indicateurs expérimentaux et non comme des probabilités sanitaires validées.

---

## 7. API REST

### 7.1. Endpoint principal

```http
POST /api/analysis
```

Content-Type :

```text
multipart/form-data
```

Paramètres :

| Paramètre | Type | Obligatoire |
|---|---|---|
| `files` | Liste de fichiers | Oui |
| `latitude` | Float | Oui |
| `longitude` | Float | Oui |

Contraintes :

- Entre 1 et 12 photographies.
- Maximum 10 Mo par photographie.
- Latitude comprise entre -90 et 90.
- Longitude comprise entre -180 et 180.

Formats acceptés :

- JPEG.
- PNG.
- WEBP.
- MPO, avec extraction de la première image.

---

### 7.2. Exemple de requête

```powershell
curl.exe -X POST "http://localhost:8000/api/analysis" `
  -F "files=@images/arbre_1.jpg" `
  -F "files=@images/arbre_2.jpg" `
  -F "latitude=43.309" `
  -F "longitude=6.638"
```

---

### 7.3. Structure de la réponse

Exemple simplifié :

```json
{
  "location": {},
  "vision": {},
  "diagnosis": {},
  "weather": {},
  "prediction": {},
  "decision": {},
  "warnings": []
}
```

| Champ | Description |
|---|---|
| `location` | Coordonnées GPS |
| `vision` | Identification et symptômes |
| `diagnosis` | Pré-diagnostic métier |
| `weather` | Données météorologiques |
| `prediction` | Résultats des trois modèles |
| `decision` | Rapport sanitaire approfondi |
| `warnings` | Avertissements et erreurs partielles |

---

### 7.4. Endpoints techniques

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/` | Informations sur l'application |
| GET | `/health` | Vérification du fonctionnement |
| GET | `/docs` | Documentation Swagger |
| GET | `/redoc` | Documentation ReDoc |
| POST | `/api/analysis` | Analyse sanitaire complète |

---

## 8. Traitement des images

Avant leur transmission à OpenAI, les images sont traitées avec Pillow.

Le traitement comprend :

1. Vérification du nombre de photographies.
2. Vérification de la taille des fichiers.
3. Vérification du format réel.
4. Vérification de la résolution.
5. Sélection de la première image pour les fichiers MPO.
6. Correction de l'orientation EXIF.
7. Conversion en RGB.
8. Redimensionnement à 2048 pixels maximum par côté.
9. Suppression des métadonnées.
10. Conversion au format JPEG.

Ce traitement permet de limiter la taille des données envoyées à OpenAI et de supprimer les métadonnées inutiles.

---

## 9. Sécurité

Les mesures de sécurité actuelles comprennent :

- Stockage de la clé API OpenAI dans un fichier `.env`.
- Validation des données avec Pydantic.
- Validation du contenu réel des images.
- Limitation de la taille des fichiers.
- Limitation de la résolution à 25 millions de pixels.
- Suppression des métadonnées des images.
- Configuration des origines CORS autorisées.
- Vérification des versions des modèles.
- Chargement exclusif de fichiers Joblib de confiance.
- Validation humaine des décisions sanitaires.

Le fichier `.env` ne doit jamais être publié sur GitHub.

Exemple de `.gitignore` :

```gitignore
.env
.venv/
__pycache__/
*.pyc
.ipynb_checkpoints/
*.db
```

L'authentification, la limitation du nombre de requêtes et la sécurisation du déploiement public restent à mettre en place.

---

## 10. Gestion des erreurs

Le backend est conçu pour conserver les résultats disponibles lorsqu'un service secondaire échoue.

| Situation | Comportement |
|---|---|
| Image invalide | HTTP 400 |
| Image trop volumineuse | HTTP 413 |
| Format non supporté | HTTP 415 |
| Coordonnées invalides | HTTP 422 |
| OpenAI Vision indisponible | HTTP 502 |
| Open-Meteo indisponible | Analyse visuelle conservée |
| Espèce non supportée | Prédiction indisponible |
| Modèle prédictif indisponible | Diagnostic conservé |
| Deuxième appel OpenAI indisponible | Rapport approfondi à null |

Les erreurs partielles sont ajoutées au champ `warnings`.

---

## 11. Installation

### 11.1. Création de l'environnement Python

```powershell
python -m venv .venv
```

Activation :

```powershell
.\.venv\Scripts\Activate.ps1
```

Installation des dépendances :

```powershell
pip install -r requirements.txt
```

La version de Scikit-learn doit correspondre à celle utilisée pendant l'entraînement des modèles.

---

### 11.2. Configuration des variables d'environnement

Créer un fichier `.env` à la racine du projet.

```dotenv
APP_NAME=ARBORIA
APP_ENV=development

OPENAI_API_KEY=your_api_key
OPENAI_MODEL=gpt-4.1-mini

WEATHER_API_URL=https://api.open-meteo.com/v1/forecast

DATABASE_URL=sqlite:///./arboria.db
```

La variable `DATABASE_URL` anticipe la future persistance des données.

---

### 11.3. Démarrage du backend

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Documentation Swagger :

http://localhost:8000/docs

---

### 11.4. Démarrage de l'interface de test

Dans un deuxième terminal :

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory frontend
```

Interface :

http://localhost:5500/arboria-test-v2.html

L'interface utilise Vue.js 3 et Vuetify 3 via CDN.

Elle permet :

- L'importation de plusieurs photographies.
- La prévisualisation des images.
- La saisie des coordonnées GPS.
- L'exécution d'une analyse complète.
- L'affichage des symptômes.
- L'affichage des hypothèses sanitaires.
- La visualisation des prédictions.
- La consultation des recommandations.
- L'affichage du plan de surveillance.
- L'export du rapport JSON.

---

## 12. État d'avancement

### Fonctionnalités développées

- [x] Architecture FastAPI modulaire
- [x] Analyse multi-images
- [x] Identification automatique des espèces
- [x] Extraction des symptômes
- [x] Intégration OpenAI Vision
- [x] Intégration Open-Meteo
- [x] Base de connaissances
- [x] Génération du dataset synthétique
- [x] Analyse exploratoire des données
- [x] Étude des corrélations
- [x] Comparaison des configurations
- [x] Optimisation des hyperparamètres
- [x] Optimisation des seuils
- [x] Entraînement Random Forest J+7
- [x] Entraînement Random Forest J+15
- [x] Entraînement Random Forest J+30
- [x] Export des modèles Joblib
- [x] Intégration des modèles dans FastAPI
- [x] Fusion des services dans une seule API
- [x] Diagnostic approfondi OpenAI
- [x] Interprétation des prédictions
- [x] Recommandations sanitaires
- [x] Plan de surveillance
- [x] Interface HTML Vuetify
- [x] Export JSON

### Évolutions prévues

- [ ] Persistance des analyses avec SQLite
- [ ] Historique sanitaire des arbres
- [ ] Identification unique de chaque arbre
- [ ] Comparaison entre plusieurs inspections
- [ ] Explicabilité des modèles avec SHAP
- [ ] Enrichissement de la base de connaissances
- [ ] Prise en compte de nouvelles espèces
- [ ] Collecte de données réelles
- [ ] Réentraînement avec des données réelles
- [ ] Validation scientifique des prédictions
- [ ] Cartographie des arbres
- [ ] Tableau de bord des priorités
- [ ] Export PDF et CSV
- [ ] Authentification
- [ ] Tests automatisés
- [ ] Déploiement en production

L'état d'avancement reflète les fonctionnalités développées pendant le prototypage.
Le dépôt complet et les tests automatisés n'ont pas fait l'objet d'un audit.

---

## 13. Limites actuelles

Le modèle prédictif repose actuellement sur un dataset synthétique.

Les principales limites sont :

- Absence de validation sur des données sanitaires réelles.
- Nombre limité d'espèces couvertes par Random Forest.
- Dépendance aux services OpenAI et Open-Meteo.
- Qualité variable des photographies.
- Incertitude liée à l'identification visuelle.
- Conditions météorologiques partagées dans la simulation.
- Absence d'historique sanitaire persistant.
- Absence d'explicabilité locale des modèles avec SHAP.

Les résultats doivent être considérés comme une aide à la décision et non comme un diagnostic sanitaire définitif.

Toute intervention spécialisée doit être validée par un professionnel.

---

## 14. Conclusion

ARBOR'IA combine trois approches complémentaires :

1. Intelligence artificielle générative pour l'analyse visuelle et le diagnostic approfondi.
2. Règles métier pour exploiter une base de connaissances sanitaires.
3. Machine Learning pour anticiper une éventuelle dégradation des arbres.

Cette approche permet de proposer un assistant capable d'observer, de comprendre et d'anticiper l'évolution sanitaire d'un arbre, tout en accompagnant les agents municipaux dans leurs décisions.

Le système constitue un prototype évolutif dont l'objectif à long terme est d'exploiter les données réelles collectées sur le terrain afin d'améliorer progressivement la qualité des prédictions.