# Spécification — visualisations réactives à la musique

## Objectif et périmètre

Ajouter à la bibliothèque musicale trois modes visuels alimentés par le morceau en cours de lecture :

1. **Fond réactif** : adaptation du shader de carrés existant.
2. **Butterchurn** : visualisations MilkDrop avec sélection de presets et transitions.
3. **ISF** : shaders personnalisables compatibles avec le moteur retenu.

Ce document est une spécification. Il n’installe aucune dépendance et n’implémente aucun de ces modes.

L’intégration concerne initialement le lecteur `<audio>` de `tracks-page`. Le backend, les routes HTTP, le stockage des fichiers et l’authentification restent inchangés. L’analyse se fait localement dans le navigateur, sans microphone ni envoi de données audio à un service externe. Les fonctions de mixage Web Audio présentes ailleurs dans le projet ne font pas partie de cette première intégration.

## Situation de départ

La bibliothèque possède un lecteur audio dont la source est une URL `blob:` obtenue après téléchargement authentifié. Le composant `shader-background` gère déjà un canvas WebGL, un fond statique, une limite de résolution, un contrôle d’animation et la réduction des mouvements.

Conserver les protections et comportements existants : import, lecture, changement de morceau, suppression, pagination, erreurs, navigation et nettoyage des URL temporaires. Lire les instructions Angular du projet avant toute implémentation.

## Expérience utilisateur

Prévoir un sélecteur avec les choix « Désactivé », « Fond réactif », « Butterchurn » et « ISF ». « Désactivé » est un état sans moteur animé, pas un quatrième mode visuel. Le fond réactif constitue le choix initial hors préférence de réduction des mouvements.

Contrôles communs : intensité visuelle, pause/reprise des animations et ouverture/fermeture de la vue immersive. Les commandes de lecture sonore restent distinctes. Les réglages initiaux doivent privilégier un mouvement modéré et préserver la lisibilité.

- Le fond réactif s’affiche derrière les panneaux opaques de la bibliothèque.
- Butterchurn et ISF utilisent initialement un panneau de visualisation dédié, avec accès à une vue immersive. Cela évite de placer leurs motifs détaillés derrière les formulaires.
- Butterchurn propose une sélection de presets et un changement automatique facultatif avec fondu.
- ISF propose une sélection de shaders et uniquement les réglages déclarés et autorisés pour chaque shader.
- La vue immersive propose un bouton de fermeture et des commandes accessibles. Un éventuel plein écran utilise la Fullscreen API sur action utilisateur, avec repli vers une vue intégrée si elle est indisponible. Gérer aussi la sortie par Échap et `fullscreenchange`.

La pause des visuels n’interrompt pas la musique. À la pause audio ou à la fin du morceau, les valeurs réactives décroissent vers zéro ; le mouvement autonome ralentit ou s’arrête. Lorsqu’aucun morceau n’est chargé, seul le fond réactif peut conserver une animation d’ambiance discrète si les animations sont autorisées. Les panneaux Butterchurn/ISF restent alors statiques ou affichent un état d’attente.

Conserver les préférences visuelles simples localement si souhaité, avec validation des valeurs et gestion d’un stockage indisponible. Ne pas conserver d’URL `blob:`, de données audio ou de ressource GPU dans ce stockage.

## Architecture cible

Séparer trois responsabilités :

- Un service d’analyse audio dans `src/app/shared/services`, avec cycle de vie explicitement lié au lecteur de la bibliothèque.
- Un composant coordinateur des modes visuels, de leurs contrôles et de leur état.
- Trois adaptateurs de rendu : WebGL actuel, Butterchurn, ISF. Chaque adaptateur possède ses ressources et son nettoyage.

Un seul moteur visuel et une seule boucle de rendu sont actifs à la fois. Les modes partagent la même source audio ; ils ne créent pas chacun leur lecteur ou leur contexte audio. Le coordinateur initialise, redimensionne, rend et détruit l’adaptateur actif. Les canvases nécessaires à des contextes incompatibles peuvent être distincts, mais seul celui du mode actif est visible et alimenté.

Éviter de publier un Signal Angular pour chaque échantillon ou image : les tableaux audio sont réutilisés et lus directement dans la boucle, hors détection des changements si nécessaire. Les Signals servent aux états et contrôles utilisateur.

## Graphe audio commun

```text
HTMLAudioElement → MediaElementAudioSourceNode → AnalyserNode → destination sonore
                              │
                              └→ entrée Butterchurn lorsque ce mode est actif

AnalyserNode → spectre / forme d’onde → mesures lissées → fond réactif ou ISF
```

Le branchement exact de Butterchurn doit être vérifié contre la version installée : sa branche d’analyse ne doit pas créer un deuxième chemin audible vers la sortie. Vérifier l’absence de double volume et de modification du son lors de chaque changement de mode.

### Création et réutilisation

- Créer ou reprendre l’`AudioContext` au cours d’une interaction utilisateur autorisant l’audio. Une analyse suspendue ne doit pas empêcher les contrôles de lecture d’expliquer ou de reprendre cet état.
- Créer au plus un `MediaElementAudioSourceNode` pour un même élément `<audio>`. Les changements de `src` réutilisent son nœud.
- Le template actuel peut créer ou détruire le lecteur selon l’URL disponible. Prévoir un lecteur DOM stable pendant la vie du composant ou gérer explicitement les nouvelles instances avec leurs nœuds associés. Ne pas réassocier un ancien élément à un nouveau contexte après fermeture de son contexte initial.
- Relier la source à la destination lorsque Web Audio prend en charge le lecteur. Un échec du rendu ne doit jamais couper ce chemin sonore.
- Une fois le mode désactivé, arrêter les analyses inutiles tout en conservant le chemin sonore et les ressources nécessaires à la réutilisation du lecteur.
- L’URL `blob:` existante ne nécessite pas de nouvelle requête audio externe. Si une source distante est ajoutée ultérieurement, traiter séparément ses exigences CORS.

### Données d’analyse

Valeurs initiales à ajuster sur plusieurs morceaux : FFT de 2048 échantillons, spectre réutilisé et analyse au rythme du rendu. Calculer les limites des bandes à partir de la fréquence d’échantillonnage et de la taille FFT, sans indices fixes supposant 44,1 kHz.

| Mesure | Utilisation prévue |
| --- | --- |
| Forme d’onde | Courbes, oscilloscopes, texture ISF `audio` |
| Spectre FFT | Répartition fréquentielle, texture ISF `audioFFT` |
| Énergie globale RMS | Intensité générale |
| Basses, environ 20–250 Hz | Pulsation et taille des formes |
| Médiums, environ 250–2000 Hz | Rotation et déformation |
| Aigus, environ 2000–12000 Hz, bornés par Nyquist | Éclat et détails |

Normaliser les mesures scalaires dans `[0, 1]`, éviter les divisions par zéro, borner les sorties et prévoir des constantes de sensibilité. Appliquer une attaque relativement rapide et une décroissance plus lente, calculées selon le temps écoulé pour rester cohérentes entre 30 et 60 images/s. Réinitialiser les mesures et historiques au changement de morceau pour éviter les impulsions résiduelles.

Une détection de transitoires peut être ajoutée avec seuil adaptatif et intervalle minimal entre impulsions. Elle ne constitue pas une détection précise du BPM et ne doit pas être présentée comme une synchronisation garantie sur les temps musicaux. La détection du tempo n’est pas requise dans cette première version.

## Mode 1 — fond actuel réactif

Conserver la source GLSL, l’origine et les couleurs initiales du shader existant, ainsi que son mode WebGL compatible. Ajouter des uniforms bornés pour `bass`, `mid`, `treble`, `energy` et l’intensité utilisateur.

Mapping initial :

- Basses : augmentation modérée de la taille des carrés et pulsation douce.
- Médiums : modulation de la vitesse de rotation et de la déformation.
- Aigus : modulation de l’éclat, sans flashes abrupts.
- Énergie : amplitude générale des variations.

Faire progresser les vitesses modulées avec une horloge intégrée dans le temps. Multiplier directement tout le temps écoulé par une énergie instantanée provoquerait des sauts de phase et doit être évité. À intensité nulle, retrouver le rendu d’ambiance de référence. Au silence, les contributions audio s’annulent progressivement.

Préserver la navigation au-dessus du fond, `aria-hidden`, `pointer-events: none`, le repli CSS et les panneaux lisibles.

## Mode 2 — Butterchurn

Butterchurn est un moteur MilkDrop WebGL 2. Ses presets ne sont pas des shaders ISF et doivent être gérés par leur propre adaptateur.

Avant intégration, vérifier la version, les exports disponibles, la compatibilité avec le bundler Angular et les API de connexion/déconnexion et de nettoyage. Prévoir le chargement dynamique du moteur et d’un petit ensemble de presets lorsque le mode est sélectionné. Ne pas charger toute la bibliothèque de presets dans le bundle initial.

L’adaptateur doit :

1. Vérifier WebGL 2 et les capacités utiles avant l’initialisation.
2. Créer le visualiseur avec le contexte audio partagé et son canvas.
3. Connecter le nœud audio prévu sans modifier le chemin sonore principal.
4. Charger un preset sélectionné et lancer le rendu dans la boucle commune.
5. Propager les changements de dimensions et effectuer les transitions demandées.
6. Déconnecter les analyses, arrêter les transitions/minuteries et libérer les ressources au changement de mode ou de page, selon les API réellement disponibles.

Valeurs initiales : fondu de 2 à 3 secondes et changement automatique désactivé par défaut ; si activé, intervalle d’environ 30 secondes. Éviter les minuteries concurrentes lors des sélections rapides. Pendant une transition, deux presets peuvent être composités à l’intérieur de ce moteur, sans activer un autre moteur.

Sélectionner des presets compatibles avec une utilisation modérée et vérifier leurs licences et crédits séparément de la licence du moteur. Si le contrôle d’intensité ne peut pas moduler uniformément tous les presets, limiter son effet à une atténuation visuelle documentée ; ne pas promettre un réglage interne universel.

## Mode 3 — shaders ISF

ISF associe un shader GLSL à une description JSON de ses entrées. Le moteur hôte doit interpréter cette description et fournir les paramètres, textures et données audio nécessaires. Il ne suffit pas de copier le shader dans le moteur WebGL actuel.

### Choix du moteur et catalogue

Effectuer d’abord un prototype technique avec un moteur JavaScript ISF, en vérifiant maintenance, licence, compatibilité WebGL, prise en charge des entrées audio et intégration Angular. La documentation ISF référence notamment ISF-JS-Renderer ; aucun package précis n’est imposé sans validation de ces points.

Limiter la première version à un catalogue local de deux ou trois shaders validés : par exemple une forme d’onde, des anneaux réactifs et un champ géométrique. Les shaders sont des ressources maîtrisées par le projet. L’import arbitraire de fichiers ISF par les utilisateurs est hors périmètre.

Pour chaque shader, conserver son identifiant, ses crédits, sa licence, ses paramètres, ses valeurs par défaut et ses capacités requises. Distinguer une source audio ISF d’un paramètre scalaire personnalisé : toutes les œuvres ISF ne possèdent pas de bandes `bass`/`mid`/`treble` ni d’entrée audio.

### Alimentation des entrées

- Fournir le temps et la résolution selon les conventions du moteur.
- Pour `audio`, convertir la forme d’onde au format de texture défini par ISF ; vérifier le centrage, les canaux, les dimensions et le filtrage.
- Pour `audioFFT`, convertir le spectre au format attendu par ISF et son moteur ; vérifier l’échelle et la normalisation, pas seulement la présence d’une texture.
- Pour des shaders personnalisés, exposer éventuellement des floats `bass`, `mid`, `treble`, `energy` dans leurs métadonnées, alimentés par les mesures communes.
- Réutiliser les tableaux et textures quand possible. À la pause, appliquer la décroissance et le comportement de gel prévus.

La prise en charge multipasse et des buffers persistants doit être vérifiée pour chaque shader. Ne pas annoncer une compatibilité universelle ISF. Un shader exigeant des fonctions non prises en charge doit être absent du catalogue ou explicitement indisponible.

Les paramètres numériques exposés respectent leurs bornes et valeurs par défaut. Les presets et fichiers sont chargés localement ; aucune compilation ou récupération distante n’est requise pendant la lecture.

## Changements de mode et cycle de vie

À chaque changement, arrêter le moteur précédent, ses minuteries et sa boucle avant d’activer le suivant. Réutiliser l’analyse audio commune et ne pas recommencer la lecture du morceau.

Protéger les chargements dynamiques contre les courses : une ancienne sélection qui finit de charger ne doit pas remplacer la sélection la plus récente. Détruire également toute instance créée après la destruction de la page ou après l’annulation de sa sélection.

Lors d’une navigation hors de la bibliothèque : annuler les frames et minuteries, déconnecter les observateurs et écouteurs, libérer textures/programmes/buffers, fermer les ressources audio possédées par la page et maintenir le nettoyage existant du lecteur et des URL `blob:`. Ne pas fermer un contexte appartenant à une autre fonctionnalité.

La perte de contexte graphique arrête le moteur concerné et affiche un repli. La restauration peut rester manuelle par resélection du mode dans la première version, sans bloquer l’audio.

## Performances et accessibilité

- Réutiliser comme base le plafond de 30 images/s du fond, un ratio de pixels maximal de 1,5 et environ 2 millions de pixels. Adapter ces plafonds aux mesures Butterchurn/ISF sur mobile.
- Lorsqu’un panneau n’est pas visible, arrêter son rendu et son analyse dédiée. Lorsque l’onglet est masqué, suspendre les visuels sans interrompre une musique volontairement laissée en lecture. À la reprise, réinitialiser le delta temporel pour éviter les sauts.
- Tester la fluidité pendant les transitions de presets, les changements de morceaux et l’import. Réduire d’abord la résolution en cas de coût excessif.
- Avec `prefers-reduced-motion: reduce`, désactiver par défaut les animations, arrêter les boucles et réagir aux changements de préférence. Cette préférence reste prioritaire sur les réglages mémorisés.
- Fournir des contrôles clavier avec libellés, état activé et focus visibles. Ne pas annoncer chaque mesure audio via `aria-live`.
- Éviter les presets présentant des flashes rapides ou des changements lumineux agressifs. Ne pas considérer qu’une faible opacité suffit à rendre tout preset accessible.
- Aucun contexte graphique ou adaptateur indisponible ne doit empêcher la lecture audio ni les opérations de bibliothèque. Afficher une explication courte et proposer un mode compatible ; garder un fond statique si aucun moteur ne fonctionne.

Les performances cibles restent à mesurer sur un ordinateur et un téléphone représentatifs. Une émulation mobile sur ordinateur ne suffit pas à valider le coût GPU réel.

## Tests et critères d’acceptation

### Tests unitaires

- Calcul des bandes à plusieurs fréquences d’échantillonnage et tailles FFT.
- RMS, silence, normalisation, bornes et absence de valeurs non finies.
- Lissage dépendant du temps et décroissance à la pause.
- Réinitialisation au changement de morceau.
- Réutilisation du nœud média pour le même élément et gestion d’un nouvel élément.
- Changement de moteur, nettoyage, annulation d’un chargement obsolète et destruction pendant une initialisation.
- Réduction des mouvements, pause visuelle et indisponibilité des capacités graphiques.

Utiliser des données déterministes pour l’analyse et des adaptateurs simulés pour le cycle de vie. Ne pas comparer des captures GPU pixel par pixel dans les tests unitaires.

### Vérifications navigateur

1. Chaque mode réagit aux variations d’un morceau et à des signaux de référence basses/médiums/aigus, sans sauts visuels brutaux.
2. La musique ne double pas de volume, ne redémarre pas et ne se coupe pas au changement de mode, de preset ou d’intensité.
3. Tester lecture, pause, reprise, recherche dans le morceau, fin, changement de piste et suppression de la piste active.
4. Tester plusieurs cycles de navigation et de sélection rapide : aucune boucle, ressource ou analyse inutilisée ne persiste.
5. Vérifier les replis WebGL/WebGL 2, l’échec de chargement, l’erreur de compilation ISF et la perte de contexte graphique.
6. Vérifier dimensions, orientation, plein écran, clavier, focus, réduction des mouvements et suspension d’un onglet masqué.
7. Contrôler que les requêtes audio authentifiées existantes restent identiques et qu’aucune dépendance ou preset n’est récupéré depuis un CDN pendant la lecture.
8. Mesurer les performances et la consommation de ressources avec des morceaux calmes et denses, puis consigner les appareils et réglages retenus.

Après implémentation, lancer les tests frontend pertinents et `npm run build`, puis effectuer les vérifications navigateur et Network demandées par les instructions du projet. Les tests backend ne valident pas ces nouveaux chemins graphiques et audio.

## Ordre d’implémentation proposé

1. Stabiliser le cycle de vie du lecteur et créer l’analyse commune, avec tests.
2. Adapter le fond actuel et valider sa réaction, le son et les replis.
3. Intégrer Butterchurn à la demande avec quelques presets contrôlés et la vue immersive.
4. Valider le moteur ISF sur un shader simple, puis intégrer le petit catalogue retenu.
5. Finaliser les contrôles, le nettoyage et les vérifications sur appareils réels.

## Références et conservation locale

- Butterchurn : https://github.com/jberg/butterchurn
- Entrées audio ISF : https://docs.isf.video/quickstart
- Moteurs et intégrations ISF : https://docs.isf.video/using_isf

Vérifier les versions, les capacités et les licences au moment de l’implémentation. Ce fichier suit la convention locale `specification_*.md` et doit rester ignoré par Git.
