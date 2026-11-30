# Contrat HTTP - TP1

Base : `/api`. Sauf inscription et connexion, envoyer `Authorization: Bearer <token>`.

Le contrat HTTP ne dépend pas du choix de persistance : le backend fourni utilise Mongoose et MongoDB. MongoDB conserve les utilisateurs et métadonnées ; les octets des fichiers audio restent sur le disque du serveur.

| Méthode | Route | Requête | Réponse principale |
|---|---|---|---|
| GET | `/health` | - | `{ "status": "ok" }` |
| POST | `/auth/register` | `{name,email,password}` | `201 {token,user}` |
| POST | `/auth/login` | `{email,password}` | `200 {token,user}` |
| GET | `/users/me` | JWT | `200 User` |
| PUT | `/users/me` | `{name}` + JWT | `200 User` |
| GET | `/tracks?page=1&limit=5` | JWT | `Page<Track>` |
| POST | `/tracks` | multipart : `audio`, `title` | `201 Track` |
| GET | `/tracks/:id/audio` | JWT | flux audio |
| DELETE | `/tracks/:id` | JWT | `204` (bonus) |

`Page<Track>` contient `items`, `page`, `limit`, `total` et `pages`. Formats acceptés : MP3, WAV, OGG et M4A, 25 Mo maximum.

Erreurs courantes : `400` validation, `401` authentification, `404` ressource, `409` email déjà utilisé.

## Liste paginée des pistes

**Méthode et URL :** `GET /api/tracks`. Authentification obligatoire par `Authorization: Bearer <token>`. Aucun corps de requête.

Paramètres de query optionnels, chacun présent au maximum une fois :

| Paramètre | Valeur absente | Valeurs acceptées et normalisation |
| --- | --- | --- |
| `page` | `1` | Entier décimal sûr ; zéro ou entier négatif ramené à `1` |
| `limit` | `5` | Entier décimal sûr ; zéro ramené à `5`, entier négatif à `1`, entier supérieur à `20` plafonné à `20` |

Les valeurs fournies doivent contenir uniquement des chiffres, avec éventuellement un signe `-` initial, sans espace. Les zéros initiaux sont acceptés. Les valeurs décimales (y compris `2.0`), les notations exponentielles ou hexadécimales, `NaN`, `Infinity`, les textes et chaînes vides sont refusés. Les tableaux, objets et paramètres répétés sont également refusés.

La valeur numérique de chaque paramètre doit être un entier sûr JavaScript (valeur absolue au plus `9007199254740991`), avant normalisation. Après normalisation, le décalage `(page - 1) × limit` doit également être un entier sûr. Ces vérifications précèdent toute requête MongoDB.

**Succès `200` :** objet `{items, page, limit, total, pages}`. `page` et `limit` sont les entiers normalisés ; `items` contient exclusivement les pistes de l’utilisateur connecté, triées par date de création décroissante. `total` compte ses pistes et `pages = max(1, ceil(total / limit))`. Une bibliothèque vide ou une page supérieure à la dernière renvoie `items: []`, sans ramener la page demandée à la dernière page.

Exemple pour une bibliothèque vide :

```json
{"items":[],"page":1,"limit":5,"total":0,"pages":1}
```

**Erreurs :**

- `400` pour un paramètre de pagination invalide ou un décalage non sûr : `{ "message": "Paramètres de pagination invalides" }`.
- `401` si l’authentification est absente ou invalide, y compris lorsque la pagination est invalide. L’authentification est vérifiée en premier.
- `500` pour une erreur serveur inattendue ; aucun format JSON générique supplémentaire n’est garanti.

Exemples : `page=1.5`, `page=Infinity`, `limit=NaN`, `page=text`, `limit=`, `page=1&page=2` et `page=9007199254740991&limit=20` renvoient `400`. `page=-4&limit=500` renvoie une page normalisée à `1`, limitée à `20` pistes.
