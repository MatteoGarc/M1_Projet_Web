# Visualisations audio de la bibliothèque

La page **Backing tracks** affiche des visuels WebGL qui réagissent à la piste en cours de lecture. Ils n'utilisent ni le micro ni aucun service externe : la musique est analysée dans le navigateur, et tous les fichiers (moteurs, presets, aperçus) sont servis par l'application.

- Utilisation, réglage par réglage : [guide utilisateur, « Les visualisations »](../docs/GUIDE_UTILISATEUR.md#les-visualisations).
- Place dans l'architecture : [`ARCHITECTURE.md`, « Visualisations audio »](../ARCHITECTURE.md#visualisations-audio).

## Les trois modes

| Mode | Moteur | Contenu |
|---|---|---|
| **Fond réactif** (par défaut) | Shader GLSL dessiné directement en WebGL | Adaptation du shader « Squares Background v2 » de vamoss (Shadertoy), dont l'origine est notée dans `shader-source.ts`. Les graves modulent la taille, les médiums la vitesse, les aigus et l'énergie la luminosité. ⚠️ Sa licence de réutilisation reste à vérifier (voir [`LIMITES.md`](../docs/LIMITES.md#fonctionnalités)). |
| **Butterchurn** | [Butterchurn](https://github.com/jberg/butterchurn) 2.6.7, moteur MilkDrop en WebGL 2, chargé à la demande | 17 presets copiés du paquet `butterchurn-presets` 2.4.7 dans `public/visualizers/` (`butter-0.json` à `butter-16.json`), avec leur licence MIT (`BUTTERCHURN-PRESETS-LICENSE.txt`). Les noms d'auteurs sont conservés dans `butter-catalog.ts`. Transitions de 2,5 s, changement automatique toutes les 30 s en option. L'intensité règle l'opacité du rendu, pas les paramètres internes des presets. |
| **ISF** | `interactive-shader-format` 2.8.1 (licence ISC), chargé à la demande | 8 shaders écrits pour le projet, sous licence MIT (`isf-catalog.ts`) : Onde, Anneaux, Géométrie, Tunnel prismatique, Océan sonore, Nébuleuse, Anneaux solaires, Géométrie musicale. Ils reçoivent l'onde et le spectre sous forme de textures, plus deux paramètres : `energy` et `detail` (0 à 1). |

Seul le preset ou le shader choisi est téléchargé : le paquet complet de presets n'est jamais inclus dans l'application. Changer de preset réutilise le moteur Butterchurn déjà créé, et changer de shader réutilise le contexte ISF, au lieu d'en créer un nouveau à chaque clic.

## Catalogue

Le catalogue (`visual-catalog.ts`) réunit les 25 visuels. Chacun a un aperçu JPEG de 640 × 360 (`public/visualizers/previews/`), chargé seulement quand il apparaît à l'écran, et une ambiance **calme** ou **énergique**. Cette ambiance est un classement fait à la main, pas une analyse automatique de la musique.

Les favoris sont enregistrés dans `localStorage` sous la clé `gpc-visual-favorites`. À la lecture, les identifiants inconnus ou en double sont écartés, et un contenu illisible donne une liste vide.

Les aperçus sont des **images fixes**, prises avec un signal de référence : l'animation réelle varie avec la musique et, pour Butterchurn, avec le hasard propre à chaque preset.

## Analyse de la musique

`AudioAnalysisService` est fourni par la page de la bibliothèque. Il possède son propre `AudioContext`, distinct de celui de l'enregistreur, et fait passer le son de l'élément `<audio>` du lecteur par un analyseur (FFT de 2048 points) avant les haut-parleurs. Il n'y a qu'un seul chemin audible : la musique n'est jamais jouée deux fois. Le même élément `<audio>` est réutilisé d'une piste à l'autre.

À chaque image sont calculés :

- l'**énergie** (RMS) et trois bandes : **graves** (< 250 Hz), **médiums** (250 à 2000 Hz) et **aigus** (> 2000 Hz) ;
- un **lissage** qui dépend du temps écoulé et non du nombre d'images (montée en 60 ms, descente en 350 ms) : la réaction est la même à 30 ou à 60 images par seconde ;
- des **attaques**, détectées par le flux spectral (`audio-reaction.ts`).

Les réactions **s'adaptent au morceau** : un morceau calme et un morceau très compressé font tous deux bouger les visuels. Paramètres principaux :

| Élément | Valeur |
|---|---|
| Conversion des décibels | magnitude = 10^(dB/20), valeurs non finies remplacées par zéro |
| Références de niveau | montée en 1 s, descente en 6 s, écart minimal 0,02 |
| Silence | sous un RMS de 0,001 ; réveil au-dessus de 0,002, confirmé pendant 50 ms. Pas d'apprentissage des références pendant un silence. |
| Sensibilité | de 0,5 à 2, lissée sur 300 ms, indépendante du volume |
| Attaques | fond estimé sur 1,5 s, plancher 0,006, préparation de 600 ms, période réfractaire de 150 ms, relâchement de 220 ms |
| Discontinuités | un trou de plus de 250 ms relance la préparation. Une pause, un saut dans la piste ou un changement de piste effacent les comparaisons, pour ne pas créer de fausse attaque. |

Chaque attaque reçoit un numéro croissant. `reactive-mapping.ts` consomme chaque numéro une seule fois et fait avancer une onde dans le fond réactif. À intensité nulle, la musique n'a plus aucun effet sur le fond réactif et les shaders ISF.

## Boucle de rendu

- Un seul moteur actif à la fois (`renderer-slot.ts`). Si l'utilisateur change de choix pendant un chargement, le moteur arrivé trop tard est détruit aussitôt.
- La boucle tourne hors de la zone Angular et se limite à environ **60 images par seconde**. Le tampon de dessin est limité à une densité de 1,5 et à **2 millions de pixels**.
- Elle s'arrête quand l'onglet est masqué ou que le visuel sort de l'écran. Le temps des shaders ISF est corrigé pour éviter un saut à la reprise.
- La préférence système « réduire les animations » est prioritaire sur tous les réglages.
- Si le contexte WebGL est perdu ou qu'un moteur ne se charge pas, la musique continue ; l'utilisateur peut **Réessayer** ou **Revenir au fond**.
- Les moteurs tiers ne fournissent pas tous un destructeur complet : au changement de mode, l'analyse de Butterchurn est déconnectée, les buffers ISF sont libérés et le contexte WebGL dédié est explicitement perdu, pour rendre la mémoire graphique.

### Adaptation d'ISF

`interactive-shader-format` reconnaît les images en entrée, mais pas directement les types audio d'ISF. L'adaptateur (`isf-renderer.ts`, `isf-host.ts`) convertit les entrées `audio` et `audioFFT` en images RGBA d'une ligne : onde centrée sur 128, spectre de 0 à 255. Un parseur d'ISF refusait les appels `clamp` imbriqués dans `IMG_NORM_PIXEL` : les coordonnées sont donc calculées avant l'appel.

Le paquet ISF 2.8.1 dépend d'un ancien `mathjs-expression-parser`. Le dossier `vendor/mathjs-expression-parser/` le remplace, par une surcharge npm (`overrides` de `package.json`), par un adaptateur vers l'API maintenue de `mathjs`. Ne le supprimez pas, et ne lancez pas `npm audit fix` pour mettre ISF à jour sans vérifier ses dépendances.

## Fichiers

| Fichier | Rôle |
|---|---|
| `components/shader-background/` | Composant : contrôles, catalogue, boucle de rendu, vue immersive |
| `shared/services/audio-analysis.service.ts` | Analyse du son joué par le lecteur |
| `shared/audio/audio-features.ts`, `audio-reaction.ts`, `reactive-mapping.ts` | Calculs purs : bandes, lissage, attaques, adaptation au morceau |
| `shared/audio/visual-renderer.ts` | Interface commune des moteurs (`resize`, `render`, `destroy`) |
| `shared/audio/reactive-renderer.ts`, `butterchurn-renderer.ts`, `isf-renderer.ts`, `isf-host.ts` | Les trois moteurs |
| `shared/audio/renderer-slot.ts`, `reactive-renderer-factory.ts` | Un seul moteur à la fois ; fabrique remplaçable dans les tests |
| `shared/audio/visual-catalog.ts`, `butter-catalog.ts`, `isf-catalog.ts` | Catalogue, presets, shaders, favoris |
| `public/visualizers/` | Presets JSON, aperçus JPEG, licence des presets |
| `scripts/serve-preview-capture.cjs`, `scripts/capture-previews.ts` | Capture des aperçus |

## Régénérer les aperçus

Depuis `frontend-starter/` :

```bash
node scripts/serve-preview-capture.cjs
```

Ouvrez <http://127.0.0.1:4202>, cliquez sur **Capture 25 previews**, puis arrêtez le serveur. L'outil assemble en mémoire les vrais moteurs du projet (avec esbuild, déjà installé par Angular) et n'écrit que les 25 fichiers JPEG attendus.

- **Butterchurn** reçoit un oscillateur de 110 Hz (gain 0,3), non relié aux haut-parleurs. Chaque preset tourne 90 images avant la capture.
- **ISF** reçoit une onde synthétique à deux sinusoïdes et un spectre décroissant, avec `energy` 0,5, `detail` 0,5, intensité 1 et un temps de 3 s.
- Aucun micro, aucune donnée de compte ni aucun fichier de musique n'est utilisé.

Redémarrez ensuite `npm start` : un serveur de développement déjà lancé peut ne pas voir les nouveaux fichiers.

## Vérifications

**Tests automatiques** (`npm test`) : bandes à plusieurs fréquences d'échantillonnage, RMS et silence, lissage indépendant du nombre d'images, réutilisation et remplacement des sources audio, décroissance, destruction des moteurs et rejet des sélections arrivées trop tard, réduction des animations, contexte perdu, onglet masqué, catalogue (nombre, identités, ambiances, favoris invalides ou en double, filtres combinés). Le test de la bibliothèque vérifie aussi que le lecteur reste dans la page, masqué et sans source, au lieu d'être supprimé.

**Contrôle dans le navigateur** (1er décembre 2026, Edge 158 sous Windows, avec la bibliothèque de démonstration) :

| Vérification | Résultat |
|---|---|
| Les 25 visuels, sélectionnés un par un | Aucune erreur WebGL (`getError() = 0`), pas de perte de contexte, un seul `<canvas>` du début à la fin |
| Changements de mode répétés (Butterchurn → ISF → fond réactif → Butterchurn → ISF) | La lecture continue, le volume ne change pas ; un seul élément `<audio>` et un seul `<canvas>` |
| Pause, saut dans la piste, reprise, dans les trois modes | Le lecteur se comporte normalement : la position reste fixe en pause, la lecture reprend au bon endroit |
| Changement de piste, dans les trois modes | La nouvelle piste démarre dans le même élément `<audio>`, sans erreur WebGL |
| Onglet Réseau | Uniquement des fichiers locaux (moteurs, presets, aperçus) ; aucune requête d'analyse vers un service externe |
| Animations réduites (émulées) | Aucune animation |
| Favoris et filtres | Favoris conservés après rechargement ; « Favoris uniquement » n'affiche que les favoris, et l'ambiance « Calme » les 11 visuels calmes |

Ces contrôles portent sur l'état du navigateur, WebGL et le réseau. Ils ne remplacent ni une écoute sur un ensemble varié de musiques, ni une mesure des performances sur un vrai téléphone, qui restent à faire (voir [`LIMITES.md`](../docs/LIMITES.md)). Aucune précision de tempo ni de détection universelle des attaques n'est revendiquée.
