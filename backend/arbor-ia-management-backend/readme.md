# ARBOR'IA — Management Backend

## 1. Présentation

ARBOR'IA est une application de suivi sanitaire du patrimoine arboricole destinée aux agents municipaux.

Le backend Management assure la gestion et la conservation des données générées lors des inspections.

Il ne réalise aucun traitement d'intelligence artificielle et ne communique pas directement avec le backend IA.

Ses principales responsabilités sont :

- Enregistrer les fiches des arbres et leurs coordonnées GPS.
- Conserver les rapports sanitaires générés par le backend IA.
- Constituer un historique daté des analyses.
- Stocker les photographies associées aux inspections.
- Suivre les interventions réalisées ou planifiées.
- Fournir les données cartographiques au format GeoJSON.
- Modifier, archiver et restaurer les fiches.

---

## 2. Architecture

```mermaid
flowchart TD
    F[Frontend ARBOR'IA] -->|Photos et GPS| AI[Backend IA - Port 8000]

    AI -->|Rapport sanitaire| F

    F -->|Enregistrement et consultation| M[Management Backend - Port 8001]

    M --> T[Tree Service]
    M --> A[Analysis Service]
    M --> P[Photo Service]
    M --> I[Intervention Service]
    M --> C[Map Service]

    T --> DB[(PostgreSQL)]
    A --> DB
    P --> DB
    P --> U[Stockage local uploads]
    I --> DB
    C --> DB

    DB --> V[Volume Docker persistant]
```

Le frontend transmet les résultats du backend IA au backend Management après consultation par l'agent.

Les deux backends restent indépendants.

---

## 3. Stack technique

| Technologie | Utilisation |
|---|---|
| Python | Développement backend |
| FastAPI | API REST et documentation Swagger |
| Pydantic | Validation et sérialisation des données |
| SQLAlchemy | ORM et transactions |
| PostgreSQL 17 | Base de données relationnelle |
| JSONB | Conservation des rapports IA |
| Psycopg | Connexion PostgreSQL |
| Alembic | Migrations de la base |
| Pillow | Validation et traitement des images |
| Docker Compose | Exécution locale de PostgreSQL |
| GeoJSON | Échange des données cartographiques |
| Uvicorn | Serveur ASGI |

Leaflet et OpenStreetMap sont prévus côté frontend pour afficher la cartographie.

Aucun modèle Machine Learning ni appel OpenAI n'est nécessaire dans ce backend.

---

## 4. Structure du projet

```text
arbor-ia-management-backend/
├── app/
│   ├── main.py
│   │
│   ├── core/
│   │   ├── config.py
│   │   └── database.py
│   │
│   ├── api/
│   │   ├── trees.py
│   │   ├── analyses.py
│   │   ├── photos.py
│   │   ├── interventions.py
│   │   └── map.py
│   │
│   ├── models/
│   │   ├── tree.py
│   │   ├── analysis.py
│   │   ├── photo.py
│   │   └── intervention.py
│   │
│   ├── schemas/
│   │   ├── tree.py
│   │   ├── analysis.py
│   │   ├── photo.py
│   │   ├── intervention.py
│   │   └── map.py
│   │
│   ├── repositories/
│   │   ├── tree_repository.py
│   │   ├── analysis_repository.py
│   │   ├── intervention_repository.py
│   │   └── map_repository.py
│   │
│   └── services/
│       ├── tree_service.py
│       ├── analysis_service.py
│       ├── photo_service.py
│       ├── intervention_service.py
│       └── map_service.py
│
├── migrations/
│   ├── env.py
│   └── versions/
│
├── uploads/
├── alembic.ini
├── docker-compose.yml
├── requirements.txt
├── .env
├── .gitignore
└── README.md
```

### Organisation des couches

| Couche | Responsabilité |
|---|---|
| API | Exposition des endpoints REST |
| Services | Règles métier |
| Repositories | Accès à PostgreSQL |
| Models | Entités SQLAlchemy |
| Schemas | Validation des données |
| Core | Configuration et connexion à la base |

Le Photo Service utilise directement SQLAlchemy pour ses opérations de persistance.

---

## 5. Modèle de données

```mermaid
erDiagram

    TREES ||--o{ ANALYSES : possede
    TREES ||--o{ INTERVENTIONS : recoit
    ANALYSES ||--o{ PHOTOS : contient

    TREES {
        uuid id PK
        string common_name
        string scientific_name
        string family
        float latitude
        float longitude
        boolean is_archived
        datetime created_at
        datetime updated_at
    }

    ANALYSES {
        uuid id PK
        uuid tree_id FK
        datetime analyzed_at
        string health_status
        string urgency
        jsonb analysis_data
        datetime created_at
    }

    PHOTOS {
        uuid id PK
        uuid analysis_id FK
        string original_filename
        string storage_path
        string content_type
        int size_bytes
        int image_index
        datetime created_at
    }

    INTERVENTIONS {
        uuid id PK
        uuid tree_id FK
        datetime intervention_date
        string type
        text description
        string status
        text notes
        datetime created_at
    }
```

### 5.1. Table `trees`

La fiche représente l'identité permanente d'un arbre.

| Champ | Description |
|---|---|
| id | Identifiant UUID unique |
| common_name | Nom commun |
| scientific_name | Nom scientifique |
| family | Famille botanique |
| latitude | Latitude GPS |
| longitude | Longitude GPS |
| is_archived | État d'archivage |
| created_at | Date de création |
| updated_at | Date de modification |

Un arbre conserve le même identifiant tout au long de son cycle de vie dans l'application.

Les coordonnées GPS seules ne garantissent pas l'identification unique d'un arbre.

Le frontend doit permettre de sélectionner une fiche existante avant d'enregistrer une nouvelle inspection.

### 5.2. Table `analyses`

Cette table conserve les résultats sanitaires de chaque inspection.

| Champ | Description |
|---|---|
| id | Identifiant de l'analyse |
| tree_id | Identifiant de l'arbre associé |
| analyzed_at | Date de réalisation de l'analyse |
| health_status | État sanitaire |
| urgency | Niveau d'urgence |
| analysis_data | Rapport IA complet au format JSONB |
| created_at | Date d'enregistrement |

Le type JSONB permet de conserver l'intégralité de la réponse du backend IA :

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

Cette approche évite de reproduire l'ensemble des structures du backend IA dans PostgreSQL.

Les champs `health_status` et `urgency` sont également stockés dans des colonnes distinctes pour faciliter les filtres et les statistiques.

Deux dates sont conservées :

- `analyzed_at` : date réelle de réalisation de l'analyse.
- `created_at` : date d'enregistrement dans PostgreSQL.

Si la date d'analyse n'est pas fournie, le backend utilise la date courante UTC.

Cette distinction permet notamment d'enregistrer ultérieurement des analyses réalisées hors connexion.

### 5.3. Table `photos`

Cette table conserve les métadonnées des photographies.

| Champ | Description |
|---|---|
| id | Identifiant de la photographie |
| analysis_id | Analyse associée |
| original_filename | Nom original du fichier |
| storage_path | Chemin relatif de stockage |
| content_type | Type MIME |
| size_bytes | Taille du fichier |
| image_index | Position de l'image dans l'analyse |
| created_at | Date d'enregistrement |

Les fichiers physiques sont conservés dans le dossier `uploads/`.

L'index de l'image permet de retrouver la photographie associée aux preuves visuelles retournées par le backend IA.

### 5.4. Table `interventions`

Cette table conserve les interventions enregistrées par les agents municipaux.

| Champ | Description |
|---|---|
| id | Identifiant de l'intervention |
| tree_id | Arbre concerné |
| intervention_date | Date de l'intervention |
| type | Type d'intervention |
| description | Description de l'action |
| status | Statut |
| notes | Observations complémentaires |
| created_at | Date d'enregistrement |

Les interventions représentent les actions effectivement enregistrées par les agents, indépendamment des recommandations générées par l'IA.

---

## 6. Services métier

### 6.1. Tree Service

Fichier :

`app/services/tree_service.py`

Ce service est responsable de la gestion des fiches des arbres.

Fonctionnalités :

- Enregistrement d'un nouvel arbre.
- Extraction de l'identité depuis le rapport IA.
- Enregistrement des coordonnées GPS.
- Consultation des fiches.
- Modification des informations.
- Archivage logique.
- Restauration des arbres archivés.
- Récupération de la dernière analyse.
- Comptage des analyses associées.

La création d'une fiche et de sa première analyse est réalisée dans une transaction PostgreSQL unique.

En cas d'échec avant validation de la transaction, les deux écritures sont annulées.

### 6.2. Analysis Service

Fichier :

`app/services/analysis_service.py`

Ce service permet d'ajouter une nouvelle analyse sanitaire à un arbre existant.

Chaque nouvelle analyse est ajoutée à l'historique sans écraser les précédentes.

Les analyses ne modifient pas automatiquement l'identité botanique ou la localisation permanente de l'arbre.

Le dernier état sanitaire est récupéré depuis l'analyse la plus récente.

Le classement des analyses utilise :

1. La date de réalisation.
2. La date d'enregistrement.
3. L'identifiant de l'analyse en cas d'égalité.

Le backend Management conserve les résultats IA sans recalculer les diagnostics, les prédictions ou les recommandations.

### 6.3. Photo Service

Fichier :

`app/services/photo_service.py`

Ce service assure la conservation des preuves photographiques associées aux inspections.

Ses responsabilités sont :

- Vérification de l'existence de l'analyse.
- Validation des fichiers.
- Vérification du format réel des images.
- Correction de l'orientation EXIF.
- Redimensionnement des photographies.
- Conversion en JPEG.
- Suppression des métadonnées.
- Enregistrement des fichiers.
- Enregistrement des métadonnées dans PostgreSQL.
- Consultation des photographies.

#### Contraintes

| Paramètre | Valeur |
|---|---|
| Nombre minimum de photos | 1 |
| Nombre maximum de photos | 12 |
| Taille maximale par fichier | 10 Mio |
| Résolution maximale acceptée | 25 millions de pixels |
| Dimension maximale après traitement | 2048 pixels par côté |
| Format de stockage | JPEG |
| Qualité JPEG | 90 |

Formats acceptés :

- JPEG
- PNG
- WEBP
- MPO

Pour les fichiers MPO, seule la première image est conservée.

#### Organisation du stockage

```text
uploads/
└── {tree_id}/
    └── {analysis_id}/
        ├── 01-{uuid}.jpg
        ├── 02-{uuid}.jpg
        └── 03-{uuid}.jpg
```

Les photographies sont envoyées dans une requête séparée après la création de l'analyse.

En cas d'échec de l'enregistrement des photographies, le rapport sanitaire reste disponible.

Le service tente de supprimer les fichiers déjà écrits en cas d'échec de sa transaction.

Une deuxième soumission de photographies pour la même analyse est refusée.

Le frontend doit respecter l'ordre des images utilisées lors de l'analyse IA.

### 6.4. Intervention Service

Fichier :

`app/services/intervention_service.py`

Ce service permet de gérer les interventions sanitaires réalisées ou planifiées.

Les interventions disposent de quatre statuts :

| Statut | Description |
|---|---|
| planned | Intervention planifiée |
| in_progress | Intervention en cours |
| completed | Intervention terminée |
| cancelled | Intervention annulée |

#### Cycle de vie

```mermaid
stateDiagram-v2

    planned --> in_progress
    planned --> completed
    planned --> cancelled

    in_progress --> completed
    in_progress --> cancelled
```

Une intervention peut également être enregistrée directement comme terminée si elle a déjà été réalisée.

Une intervention terminée ou annulée ne peut pas être rouverte avec les transitions actuelles.

Le service conserve le statut actuel de l'intervention, mais pas encore l'historique détaillé des changements de statut.

Les interventions ne modifient pas automatiquement les diagnostics sanitaires.

### 6.5. Map Service

Fichier :

`app/services/map_service.py`

Ce service fournit les données nécessaires à la cartographie des arbres.

Il récupère :

- L'identifiant de l'arbre.
- Le nom commun.
- Le nom scientifique.
- Les coordonnées GPS.
- Le dernier état sanitaire.
- Le dernier niveau d'urgence.
- La date de la dernière analyse.
- L'identifiant de la dernière analyse.

Le Map Repository utilise la fonction SQL `row_number()` afin de sélectionner uniquement la dernière analyse de chaque arbre.

Les données sont récupérées en une seule requête SQL puis transformées en GeoJSON.

#### Niveaux d'urgence

| Valeur | Couleur | Signification |
|---|---|---|
| green | Vert | Surveillance normale |
| orange | Orange | Contrôle rapproché |
| red | Rouge | Expertise prioritaire |
| null | Gris | Décision indisponible |

Les couleurs des marqueurs sont appliquées par le frontend.

Le service permet de filtrer les arbres selon leur niveau d'urgence, leur nom scientifique ou leur nom commun.

Les arbres archivés ne sont pas affichés sur la cartographie.

GeoJSON utilise l'ordre suivant :

```text
[longitude, latitude]
```

---

## 7. API REST

URL locale :

```text
http://localhost:8001
```

Documentation Swagger :

```text
http://localhost:8001/docs
```

### 7.1. Endpoints techniques

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/` | Informations sur l'application |
| GET | `/health` | Vérification de PostgreSQL |

### 7.2. Gestion des arbres

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/trees` | Créer une fiche et sa première analyse |
| GET | `/api/trees` | Lister les arbres actifs |
| GET | `/api/trees/{tree_id}` | Consulter une fiche |
| PATCH | `/api/trees/{tree_id}` | Modifier une fiche |
| DELETE | `/api/trees/{tree_id}` | Archiver une fiche |
| PATCH | `/api/trees/{tree_id}/restore` | Restaurer une fiche |

### 7.3. Gestion des analyses

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/trees/{tree_id}/analyses` | Ajouter une analyse |
| GET | `/api/trees/{tree_id}/analyses` | Consulter l'historique |
| GET | `/api/analyses/{analysis_id}` | Consulter un rapport complet |

### 7.4. Gestion des photographies

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/analyses/{analysis_id}/photos` | Enregistrer les photos |
| GET | `/api/analyses/{analysis_id}/photos` | Lister les photos |
| GET | `/api/photos/{photo_id}/content` | Consulter le fichier image |

### 7.5. Gestion des interventions

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/trees/{tree_id}/interventions` | Enregistrer une intervention |
| GET | `/api/trees/{tree_id}/interventions` | Lister les interventions |
| GET | `/api/interventions/{intervention_id}` | Consulter une intervention |
| PATCH | `/api/interventions/{intervention_id}` | Modifier une intervention |

### 7.6. Cartographie

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/map/trees` | Récupérer la cartographie GeoJSON |

Exemples de filtres :

```http
GET /api/map/trees?urgency=green
GET /api/map/trees?urgency=orange
GET /api/map/trees?urgency=red
GET /api/map/trees?urgency=unknown
GET /api/map/trees?species=Phoenix
```

### 7.7. Pagination

Les listes d'arbres, d'analyses et d'interventions acceptent les paramètres :

| Paramètre | Description |
|---|---|
| skip | Nombre d'éléments à ignorer |
| limit | Nombre maximum d'éléments à retourner |

Les interventions peuvent également être filtrées par `status`.

---

## 8. Exemples d'utilisation

### 8.1. Enregistrer un nouvel arbre

```http
POST /api/trees
Content-Type: application/json
```

Exemple fictif minimal :

```json
{
    "analyzed_at": "2026-12-09T15:00:00+01:00",
    "analysis_data": {
        "location": {
            "latitude": 43.309,
            "longitude": 6.638
        },
        "vision": {
            "identification": {
                "common_name": "Palmier des Canaries",
                "scientific_name": "Phoenix canariensis",
                "family": "Arecaceae"
            }
        },
        "diagnosis": {
            "hypotheses": []
        },
        "weather": null,
        "prediction": {
            "available": false,
            "experimental": true
        },
        "decision": {
            "health_status": "stressed",
            "urgency": "orange",
            "summary": "Inspection complémentaire recommandée."
        },
        "warnings": []
    }
}
```

En utilisation réelle, le frontend transmet le rapport complet généré par le backend IA.

La réponse HTTP 201 contient deux objets :

- `tree` : fiche de l'arbre enregistré.
- `analysis` : première analyse enregistrée.

### 8.2. Ajouter une nouvelle analyse

```http
POST /api/trees/{tree_id}/analyses
```

Le corps de la requête utilise la même structure JSON que lors de la création d'un arbre.

Cette opération conserve l'identifiant permanent de l'arbre et ajoute une nouvelle entrée dans son historique.

### 8.3. Enregistrer les photographies

```powershell
curl.exe -X POST "http://localhost:8001/api/analyses/ANALYSIS_ID/photos" `
  -F "files=@images/arbre_1.jpg" `
  -F "files=@images/arbre_2.jpg"
```

Remplacer `ANALYSIS_ID` par l'identifiant de l'analyse.

### 8.4. Enregistrer une intervention

```http
POST /api/trees/{tree_id}/interventions
```

```json
{
    "intervention_date": "2026-12-10T09:00:00+01:00",
    "type": "inspection",
    "description": "Inspection complémentaire de l'arbre.",
    "status": "planned",
    "notes": "Vérifier l'évolution des symptômes."
}
```

### 8.5. Modifier le statut d'une intervention

```http
PATCH /api/interventions/{intervention_id}
```

```json
{
    "status": "completed",
    "notes": "Inspection réalisée."
}
```

### 8.6. Récupérer la cartographie

```http
GET /api/map/trees
```

Exemple de réponse GeoJSON :

```json
{
    "type": "FeatureCollection",
    "features": [
        {
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [
                    6.638,
                    43.309
                ]
            },
            "properties": {
                "tree_id": "00000000-0000-4000-8000-000000000001",
                "common_name": "Palmier des Canaries",
                "scientific_name": "Phoenix canariensis",
                "urgency": "orange",
                "health_status": "stressed",
                "last_analysis_at": "2026-12-09T14:00:00Z",
                "last_analysis_id": "00000000-0000-4000-8000-000000000002"
            }
        }
    ]
}
```

Le frontend peut exploiter cette réponse avec `L.geoJSON()` de Leaflet et utiliser `tree_id` pour ouvrir la fiche détaillée.

---

## 9. Parcours fonctionnel

### 9.1. Première inspection

```mermaid
sequenceDiagram

    actor Agent
    participant Frontend
    participant AI as Backend IA
    participant Management as Backend Management
    participant DB as PostgreSQL
    participant Storage as Stockage local

    Agent->>Frontend: Importer les photos et le GPS

    Frontend->>AI: POST /api/analysis

    AI-->>Frontend: Rapport sanitaire complet

    Frontend-->>Agent: Afficher les résultats

    Agent->>Frontend: Valider l'enregistrement

    Frontend->>Management: POST /api/trees

    Management->>DB: Enregistrer arbre et analyse

    DB-->>Management: Enregistrement réussi

    Management-->>Frontend: tree_id et analysis_id

    Frontend->>Management: Envoyer les photographies

    Management->>Storage: Enregistrer les fichiers

    Management->>DB: Enregistrer les métadonnées

    Management-->>Frontend: Photographies enregistrées
```

### 9.2. Nouvelle inspection

Lorsqu'un arbre existe déjà :

1. L'agent sélectionne sa fiche.
2. Il réalise une nouvelle inspection.
3. Les photographies sont transmises au backend IA.
4. Le backend IA génère un nouveau rapport.
5. Le frontend transmet le rapport au backend Management.
6. La nouvelle analyse est associée à l'arbre existant.
7. Les photographies sont enregistrées.
8. La cartographie affiche le dernier état sanitaire.

### 9.3. Archivage

L'archivage repose sur le champ `is_archived`.

Un arbre archivé :

- N'apparaît plus dans la liste des arbres actifs.
- N'apparaît plus sur la cartographie.
- Ne peut plus recevoir de nouvelles analyses.
- Ne peut plus recevoir de nouvelles photographies.
- Ne peut plus recevoir de nouvelles interventions.
- Conserve son historique sanitaire.
- Conserve ses photographies.
- Conserve ses interventions.
- Peut être restauré.

Aucune suppression physique des données n'est effectuée par cette opération.

---

## 10. Installation

### 10.1. Prérequis

- Python
- Docker
- Docker Compose
- Git

Le développement a été effectué sous Windows avec Python 3.14.

### 10.2. Création de l'environnement virtuel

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

### 10.3. Dépendances

Fichier `requirements.txt` :

```txt
fastapi
uvicorn[standard]
sqlalchemy
psycopg[binary]
alembic
pydantic
pydantic-settings
python-dotenv
python-multipart
Pillow>=12.0.0
```

### 10.4. Variables d'environnement

Créer un fichier `.env` à la racine du projet.

```dotenv
APP_NAME=ARBORIA Management
APP_ENV=development

POSTGRES_DB=arboria
POSTGRES_USER=arboria
POSTGRES_PASSWORD=arboria_dev_password
POSTGRES_PORT=5433

DATABASE_URL=postgresql+psycopg://arboria:arboria_dev_password@localhost:5433/arboria

UPLOAD_DIR=uploads
```

Ces identifiants sont des exemples réservés au développement local.

Le fichier `.env` ne doit jamais être publié sur GitHub.

---

## 11. Configuration PostgreSQL

Fichier `docker-compose.yml` :

```yaml
services:

  postgres:

    image: postgres:17-alpine

    container_name: arboria-postgres

    restart: unless-stopped

    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}

    ports:
      - "127.0.0.1:${POSTGRES_PORT}:5432"

    volumes:
      - arboria_postgres_data:/var/lib/postgresql/data

    healthcheck:
      test:
        - CMD-SHELL
        - pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}

      interval: 5s
      timeout: 5s
      retries: 5

volumes:

  arboria_postgres_data:

    driver: local
```

### 11.1. Démarrer PostgreSQL

```powershell
docker compose up -d --wait
```

Vérifier le conteneur :

```powershell
docker compose ps
```

### 11.2. Appliquer les migrations

```powershell
alembic upgrade head
```

Pour une future modification des modèles :

```powershell
alembic revision --autogenerate -m "Description de la modification"
```

Puis, après vérification de la migration :

```powershell
alembic upgrade head
```

Il n'est pas nécessaire de régénérer la migration initiale si elle existe déjà dans le dépôt.

### 11.3. Vérifier les tables

```powershell
docker compose exec postgres psql -U arboria -d arboria -c "\dt"
```

Tables attendues :

```text
alembic_version
trees
analyses
photos
interventions
```

---

## 12. Volumes persistants

Le conteneur PostgreSQL utilise un volume Docker nommé :

```text
arboria_postgres_data
```

Ce volume est monté dans le conteneur :

```text
/var/lib/postgresql/data
```

Dans l'environnement de développement actuel, Docker Compose utilise le nom :

```text
arbor-ia-management-backend_arboria_postgres_data
```

Les données PostgreSQL restent disponibles après l'arrêt ou la recréation du conteneur, tant que le même volume est réutilisé.

```mermaid
flowchart TD

    A[Management Backend] --> B[PostgreSQL Container]

    B --> V[(Volume Docker persistant)]

    V --> T[Arbres]
    V --> AN[Analyses]
    V --> I[Interventions]
    V --> P[Metadonnees des photos]

    A --> U[Stockage local uploads]

    U --> PH[Photographies]
```

### 12.1. Vérifier les volumes

```powershell
docker volume ls
```

```powershell
docker inspect arboria-postgres --format '{{json .Mounts}}'
```

### 12.2. Recréer le conteneur

```powershell
docker compose up -d --force-recreate --wait
```

### 12.3. Vérifier la conservation des données

```powershell
docker compose exec postgres psql -U arboria -d arboria -c "SELECT COUNT(*) FROM trees;"
```

### 12.4. Commandes Docker

| Commande | Comportement |
|---|---|
| docker compose stop | Arrête les conteneurs |
| docker compose restart | Redémarre les conteneurs |
| docker compose down | Supprime les conteneurs en conservant les volumes nommés |
| docker compose up -d | Démarre les services |
| docker compose up -d --force-recreate | Recrée les conteneurs |
| docker compose down -v | Supprime les conteneurs et leurs volumes |

Attention : la commande suivante peut entraîner la perte de toutes les données PostgreSQL.

```powershell
docker compose down -v
```

Un volume persistant ne constitue pas une sauvegarde.

Les sauvegardes doivent couvrir à la fois PostgreSQL et les photographies.

### 12.5. Persistance des photographies

Les photographies sont actuellement conservées dans le dossier local `uploads/`.

Si le backend Management est conteneurisé ultérieurement, un montage persistant supplémentaire sera nécessaire.

---

## 13. Démarrage du backend

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

Documentation Swagger :

```text
http://localhost:8001/docs
```

Vérification du fonctionnement :

```http
GET http://localhost:8001/health
```

Réponse attendue :

```json
{
    "status": "healthy",
    "database": "connected"
}
```

### Infrastructure locale

| Composant | Port |
|---|---:|
| Backend IA | 8000 |
| Backend Management | 8001 |
| PostgreSQL | 5433 |

Le backend IA peut fonctionner indépendamment du backend Management.

---

## 14. Sécurité

Les mesures de sécurité actuelles comprennent :

- Validation des données avec Pydantic.
- Validation des coordonnées GPS.
- Utilisation d'identifiants UUID.
- Transactions PostgreSQL.
- Vérification des formats réels des images.
- Limitation de la taille des photographies.
- Limitation de la résolution.
- Suppression des métadonnées des images.
- Vérification des chemins de stockage.
- Archivage logique des fiches.
- Configuration des origines CORS.
- Exposition locale de PostgreSQL.
- Stockage des identifiants dans `.env`.

### Fichier `.gitignore`

```gitignore
.env
.venv/
__pycache__/
*.pyc
uploads/
.pytest_cache/
.idea/
.vscode/
```

Le prototype ne dispose pas encore d'authentification ni de contrôle d'accès par agent.

Le JSON reçu est validé structurellement, mais son origine IA n'est pas authentifiée.

Le backend ne doit pas être exposé publiquement en l'état.

---

## 15. Gestion des erreurs

| Code HTTP | Description |
|---|---|
| 200 | Opération réussie |
| 201 | Ressource créée |
| 400 | Requête ou image invalide |
| 404 | Ressource introuvable |
| 409 | Conflit métier |
| 413 | Fichier trop volumineux |
| 415 | Format non supporté |
| 422 | Erreur de validation |
| 500 | Erreur interne |
| 503 | Base de données indisponible |

Exemples de conflits métier :

- Ajout d'une analyse à un arbre archivé.
- Ajout d'une intervention à un arbre archivé.
- Photographies déjà enregistrées.
- Transition interdite entre deux statuts d'intervention.

---

## 16. État d'avancement

### Fonctionnalités validées

- [x] Initialisation FastAPI
- [x] Configuration PostgreSQL
- [x] Connexion SQLAlchemy
- [x] Création des entités
- [x] Migrations Alembic
- [x] Volume Docker persistant
- [x] Conservation des données après recréation du conteneur
- [x] Enregistrement des fiches d'arbres
- [x] Enregistrement des analyses
- [x] Consultation des fiches
- [x] Historique sanitaire daté
- [x] Stockage des photographies
- [x] Consultation des photographies
- [x] Cartographie GeoJSON
- [x] Filtrage par urgence
- [x] Filtrage par espèce
- [x] Création des interventions
- [x] Consultation des interventions

### Fonctionnalités implémentées à valider

- [ ] Modification des fiches après correction du repository
- [ ] Archivage des arbres
- [ ] Restauration des arbres
- [ ] Transitions de statut des interventions

### Évolutions prévues

- [ ] Dashboard statistique
- [ ] Historique consolidé des analyses et interventions
- [ ] Recherche géographique avancée
- [ ] Prévention des doublons
- [ ] Identification des agents
- [ ] Authentification et autorisation
- [ ] Tests automatisés
- [ ] Sauvegarde PostgreSQL
- [ ] Gestion des fichiers orphelins
- [ ] Stockage objet des photographies
- [ ] Conteneurisation du backend Management
- [ ] Intégration complète avec le frontend
- [ ] Déploiement en production

L'état d'avancement repose sur les tests communiqués pendant le développement. Le dépôt local complet n'a pas fait l'objet d'un audit.

---

## 17. Limites actuelles

Le backend Management constitue un prototype fonctionnel destiné à la gestion des données sanitaires des arbres.

Les principales limites sont :

- Absence d'authentification.
- Absence de contrôle d'accès par utilisateur.
- Stockage local des photographies.
- Absence de sauvegardes automatisées.
- Absence de journal détaillé des modifications.
- Absence de mécanisme complet de prévention des doublons.
- Absence de tests automatisés complets.

Les résultats sanitaires conservés restent des aides à la décision.

Les prédictions du backend IA reposent actuellement sur des modèles entraînés avec des données synthétiques et ne constituent pas des probabilités sanitaires validées sur le terrain.

---

## 18. Conclusion

Le backend Management d'ARBOR'IA complète le backend IA en apportant une couche de gestion et de persistance des données.

Cette séparation permet de distinguer deux responsabilités :

- Le backend IA observe, analyse et anticipe.
- Le backend Management enregistre, organise et restitue.

Grâce à PostgreSQL, aux historiques datés et aux photographies associées aux inspections, les agents municipaux disposent d'une base permettant de suivre l'évolution sanitaire de chaque arbre dans le temps.

La cartographie GeoJSON permet également de visualiser le patrimoine arboricole et d'identifier les arbres nécessitant une attention particulière.