# Rapport — intégration des visualisations audio

Date : 1er décembre 2026.

## Actualisation après merge

Le catalogue compte désormais **17 presets Butterchurn et 8 shaders ISF**, présentés par 25 captures JPEG avec filtres d’ambiance et favoris locaux. Les réactions adaptatives et la sensibilité sont implémentées ; analyse et rendu partagent une boucle plafonnée à environ **60 Hz**. Les sections suivantes décrivent l’intégration initiale et ses validations historiques, notamment le catalogue initial et le plafond initial de 30 Hz.

Dernière validation après correction du merge : **318 tests réussis dans 50 fichiers**, build réussi avec avertissements CommonJS. Les contrôles navigateur historiques n’ont pas été renouvelés pour cette correction. Voir [VISUALIZERS.md](frontend-starter/VISUALIZERS.md) et [la spécification actualisée](specification_ameliorations_shaders_audio.md) pour les évolutions et limites restantes.

## Objectif

L’intégration ajoute à la bibliothèque musicale trois modes visuels animés à partir du morceau en cours de lecture : le fond de carrés existant rendu réactif, Butterchurn et un catalogue de shaders ISF.

Les visuels sont calculés dans le navigateur à partir du lecteur de la bibliothèque. Ils n’utilisent ni microphone ni service externe d’analyse. Aucun changement du backend, des routes HTTP ou du stockage des musiques n’a été nécessaire.

## Les trois modes intégrés

### Fond réactif

Le shader de carrés existant, issu de « Squares Background v2 » de vamoss, reste affiché derrière les panneaux de la bibliothèque. Ses couleurs et son ambiance initiale sont conservées.

Des paramètres GLSL supplémentaires permettent de moduler son rendu avec la musique :

| Mesure audio | Réaction du fond |
| --- | --- |
| Basses | Augmentation modérée de la taille des carrés |
| Médiums | Modulation de la vitesse de l’animation |
| Aigus | Variation de l’éclat |
| Énergie globale | Modulation complémentaire de la luminosité |

Le temps animé est intégré progressivement. Une variation d’énergie ne multiplie pas brutalement tout le temps écoulé, ce qui évite les sauts de phase. Le contrôle d’intensité module la contribution audio.

Ce mode conserve un fond CSS statique de secours. Les panneaux opaques et l’ordre d’affichage de la navigation préservent la lisibilité et l’utilisation de la page.

### Butterchurn

Butterchurn est un visualiseur MilkDrop utilisant WebGL 2. Il reçoit un nœud du graphe audio commun et réalise sa propre analyse pour alimenter ses presets.

Deux presets locaux ont été intégrés :

- Geiss + Flexi + Martin — disconnected.
- Geiss + Rovastar — Notions Of Tonality 2.

L’utilisateur peut sélectionner un preset ou activer un changement automatique toutes les 30 secondes pendant la lecture. Les transitions utilisent un fondu de 2,5 secondes. Le réglage d’intensité atténue l’opacité du rendu ; il ne constitue pas un réglage universel des paramètres internes des presets.

Le moteur est chargé à la demande et seuls les presets sélectionnés sont récupérés depuis les ressources locales de l’application. La bibliothèque complète de presets n’est pas incluse dans le chargement initial. La licence du paquet de presets est conservée avec les fichiers distribués.

### Shaders ISF

ISF associe un shader GLSL à des métadonnées décrivant ses entrées. L’intégration utilise `interactive-shader-format` avec un catalogue local de trois shaders originaux du projet :

| Shader | Fonctionnement |
| --- | --- |
| Onde | Trace la forme d’onde audio |
| Anneaux | Combine un motif radial, le spectre et l’énergie |
| Géométrie | Module un champ de formes géométriques avec le spectre et l’énergie |

L’utilisateur peut choisir le shader et régler le paramètre Détail ainsi que l’intensité commune. Le catalogue est monopasse et maîtrisé par le projet : l’import arbitraire de fichiers ISF et une compatibilité universelle ISF ne font pas partie de cette version.

Le moteur retenu reconnaît les entrées image mais pas directement les types audio ISF. L’adaptateur convertit donc les déclarations `audio` et `audioFFT` en transport image, puis fournit des textures RGBA d’une ligne. La forme d’onde est centrée à 128, tandis que le spectre utilise des valeurs de 0 à 255. Les tableaux et les données de texture sont réutilisés pour limiter les allocations dans la boucle de rendu.

## Fonctionnement avec la musique

### Graphe audio commun

Le lecteur `<audio>` de la bibliothèque est relié au graphe Web Audio suivant :

```text
Lecteur HTML audio → Source média → Analyseur → Sortie sonore
                         │
                         └→ Analyse Butterchurn lorsque ce mode est actif

Analyseur → Forme d’onde et spectre → Mesures lissées → Fond réactif ou ISF
```

Le chemin sonore principal reste unique. La branche Butterchurn sert à l’analyse et ne crée pas une deuxième sortie audible. Changer de visualisation ne doit donc ni doubler le son ni relancer le morceau.

`AudioAnalysisService` appartient à la page bibliothèque. Son contexte audio est indépendant de celui de l’enregistreur présent dans l’application. Il crée ou reprend le contexte à partir d’une interaction avec la lecture et réutilise la source associée au même élément audio.

### Mesures et lissage

L’analyse utilise une FFT de 2048 échantillons, un spectre de 1024 valeurs et une forme d’onde de 2048 valeurs. Les indices des bandes sont calculés à partir de la fréquence d’échantillonnage réelle :

- Basses : environ 20 à 250 Hz.
- Médiums : environ 250 à 2000 Hz.
- Aigus : environ 2000 à 12000 Hz, dans les limites du signal disponible.
- Énergie globale : mesure RMS de la forme d’onde.

Les mesures sont normalisées entre 0 et 1. Une attaque rapide et une décroissance plus lente évitent les changements visuels trop abrupts. Le lissage dépend du temps écoulé, afin de rester cohérent lorsque la fréquence de rendu varie.

À la pause, les données audio utilisées par les modes personnalisés reviennent vers le silence et leurs contributions décroissent. Les mesures sont réinitialisées lors du changement de piste ou de source et lors des opérations prévues de recherche dans le morceau.

Ces réactions reposent sur les caractéristiques du signal ; elles ne constituent pas une détection précise du BPM ou une synchronisation garantie sur les temps musicaux.

## Changements réalisés dans le frontend

### Lecteur stable

Le lecteur audio reste désormais présent dans le DOM pendant la vie de la page. Lorsqu’aucune piste n’est disponible, il est masqué et sans attribut `src`, au lieu d’être détruit.

Cette stabilité permet de réutiliser son `MediaElementAudioSourceNode`, car Web Audio ne permet pas de recréer librement une source média pour un même élément. Un cache associe les éléments audio à leurs sources. Lorsqu’une piste est arrêtée ou remplacée, le lecteur est mis en pause, sa source retirée et rechargée, et l’URL `blob:` précédente est révoquée.

### Coordination des moteurs

Le composant `shader-background` coordonne les modes, les contrôles et la boucle de rendu. Trois adaptateurs possèdent les ressources de leurs moteurs respectifs. `RendererSlot` empêche un chargement ancien, terminé après une nouvelle sélection, de remplacer le mode demandé.

Un seul moteur est actif à la fois. Lors d’un changement, l’adaptateur précédent est détruit. Les ressources graphiques, les branches d’analyse et les contextes dédiés sont libérés selon les API disponibles. Le nettoyage couvre aussi la navigation hors de la page et la destruction d’une instance créée après une sélection devenue obsolète.

### Contrôles et replis

L’interface propose :

- Un sélecteur Désactivé, Fond réactif, Butterchurn ou ISF.
- Un réglage d’intensité et une pause/reprise des visuels indépendante de l’audio.
- Le choix des presets ou shaders et les réglages associés.
- Une vue immersive pour Butterchurn et ISF, avec fermeture et repli intégré si le plein écran n’est pas disponible.
- Un message et une possibilité de réessayer ou de revenir au fond en cas d’erreur.

La préférence système `prefers-reduced-motion` reste prioritaire : elle désactive les animations et retire le moteur actif. Les canvases sont décoratifs et n’interceptent pas les interactions. Les contrôles restent accessibles au clavier.

### Performances

Le rendu est plafonné à environ 30 images par seconde, avec un ratio de pixels maximal de 1,5 et un tampon d’environ deux millions de pixels au maximum. Les dimensions sont observées et adaptées au conteneur. Le rendu est suspendu lorsque l’onglet est masqué ; les panneaux hors de la zone visible sont également pris en compte.

Butterchurn et le moteur ISF sont chargés dynamiquement. La compilation produit des chunks séparés, sans placer ces moteurs dans le bundle initial.

## Fichiers et dépendances principaux

| Élément | Rôle |
| --- | --- |
| `shared/services/audio-analysis.service.ts` | Contexte, source et analyse audio de la bibliothèque |
| `shared/audio/audio-features.ts` | Bandes fréquentielles, RMS et lissage |
| `shared/audio/reactive-renderer.ts` | Rendu du fond réactif |
| `shared/audio/butterchurn-renderer.ts` | Connexion et rendu Butterchurn, chargement des presets |
| `shared/audio/isf-renderer.ts` | Adaptation et rendu ISF |
| `shared/audio/isf-host.ts` | Conversion des entrées audio en textures |
| `shared/audio/isf-catalog.ts` | Trois shaders locaux et leurs métadonnées |
| `shared/audio/renderer-slot.ts` | Gestion des sélections asynchrones et du nettoyage |
| `components/shader-background/` | Coordination, interface et fond GLSL |
| `components/tracks-page/` | Intégration du lecteur stable et de l’analyse |
| `public/visualizers/` | Presets Butterchurn et licence |

Les chemins du tableau sont relatifs à `frontend-starter/src/app`, sauf `public/visualizers`, relatif à `frontend-starter`.

Dépendances ajoutées : Butterchurn 2.6.7, `butterchurn-presets` 2.4.7 et `interactive-shader-format` 2.8.1. Les déclarations TypeScript nécessaires aux moteurs sont regroupées dans `frontend-starter/src/visualizer-vendors.d.ts`.

## Tests effectués

### Tests automatisés

Les tests ajoutés ou adaptés vérifient notamment :

- Le calcul des bandes à 44,1, 48 et 96 kHz.
- Le RMS, le silence, les tableaux vides et les bornes des mesures.
- La cohérence du lissage entre 30 et 60 mises à jour par seconde.
- La réutilisation d’une source média, le remplacement d’un élément et le chemin audible unique.
- La décroissance à la pause et la réinitialisation des mesures.
- Le conditionnement des textures audio ISF et la conversion des déclarations du catalogue.
- La déconnexion de la branche Butterchurn et le rejet d’un preset reçu après destruction.
- La destruction des adaptateurs et le rejet des sélections asynchrones obsolètes.
- La réduction des mouvements, l’arrêt des frames en onglet masqué et le repli après perte de contexte.
- Le maintien d’un lecteur masqué et sans source après une erreur ou une suppression de piste, au lieu de sa disparition du DOM.

La validation finale a utilisé les commandes suivantes :

```powershell
npm test --prefix frontend-starter
npm run build --prefix frontend-starter
```

**Résultats : 221 tests réussis dans 34 fichiers de tests, aucun échec, et compilation réussie.** Le nombre de 221 correspond à l’ensemble de la suite frontend exécutée, pas uniquement aux nouveaux tests de visualisation.

### Vérifications navigateur

Les contrôles ont été réalisés dans Edge en mode headless, avec un signal WAV synthétique local. Ils ont confirmé :

- Le fonctionnement du fond réactif, des deux presets Butterchurn et des trois shaders ISF.
- L’absence d’erreur WebGL remontée lors des vérifications des presets et shaders.
- La continuité de la lecture audio pendant les changements de mode et de sélection.
- Le chargement à la demande des chunks et presets depuis le serveur local, sans CDN pour les ressources des visualiseurs.
- L’ouverture et la fermeture de la vue immersive.
- L’absence de débordement horizontal dans le format mobile simulé contrôlé.
- Le retrait du canvas et le message explicatif lorsque la réduction des mouvements est activée.

Une capture du mode Onde a également permis de vérifier visuellement la forme d’onde et la présentation du panneau.

Ces vérifications ne constituent pas une validation complète avec le backend réel : une partie des données de bibliothèque a été simulée, et le signal audio a été fourni localement. Les erreurs 502 observées lorsque l’API locale était indisponible sont distinctes du fonctionnement des moteurs visuels.

## Limites et points restant à valider

- Les performances GPU et la consommation sur un téléphone réel restent à mesurer. Une simulation de taille d’écran ne remplace pas cette mesure.
- Le confort visuel doit être vérifié sur des morceaux variés, notamment pour les presets tiers et les changements lumineux.
- Le moteur ISF est limité au catalogue validé et au transport audio adapté décrit dans ce rapport.
- La compilation signale des dépendances CommonJS pour Butterchurn et `mathjs-expression-parser`. Ces avertissements n’empêchent pas la compilation ; les moteurs restent chargés à la demande.
- L’origine du shader de fond est conservée, mais ses conditions de distribution restent à vérifier comme dans la version précédente. La licence du paquet de presets est fournie avec les ressources.
- Les tests automatisés et les vérifications navigateur apportent une couverture des scénarios exécutés, sans garantir toutes les combinaisons de matériel, de navigateur et de musique.

## Documentation associée

- [frontend-starter/VISUALIZERS.md](frontend-starter/VISUALIZERS.md) décrit les moteurs, leurs versions, les ressources et les vérifications.
- La spécification locale `specification_shaders_audio.md` décrit le périmètre et les objectifs initiaux.

Ce rapport suit la convention locale `rapport_*.md`, déjà exclue de Git par le `.gitignore` racine.
