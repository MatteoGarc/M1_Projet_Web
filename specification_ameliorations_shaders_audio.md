# Spécification — amélioration des réactions musicales du fond

## Objectif et périmètre

Améliorer la synchronisation perçue du fond réactif grâce à une sensibilité adaptative, une détection des attaques et un mapping visuel distinguant les sons tenus des impacts.

## État actuel — 1er décembre 2026

Les réactions adaptatives sont implémentées dans `audio-reaction.ts`, `AudioAnalysisService` et `reactive-mapping.ts`. Les sections suivantes conservent les objectifs initiaux ; elles ne constituent pas une preuve de validation de chaque critère.

- FFT 2048 ; conversion des décibels en magnitudes `10^(dB/20)` ; valeurs non finies remplacées par zéro. Textures en octets conservées pour les moteurs tiers.
- Estimateurs progressifs plutôt que quantiles : référence haute, montée 1 s et descente 6 s ; référence basse vers 20 % de la mesure sur 6 s. Écart minimal 0,02 et facteur 1,4 sur la référence haute.
- Silence : seuils RMS 0,001 / 0,002, confirmation 50 ms ; apprentissage suspendu sous le seuil utile.
- Attaques : flux spectral positif pondéré, moyenne progressive sur 1,5 s plutôt que médiane robuste ; seuil `max(0,006, score × 3)`, hausse RMS requise, préparation 600 ms, intervalle minimal 150 ms. Enveloppe immédiate puis décroissance 220 ms : la montée progressive proposée plus bas reste non implémentée.
- Pause, recherche, reprise et suspension réinitialisent les comparaisons ; un changement de source réinitialise les références. Au-delà de 250 ms sans analyse, nouvelle préparation. Identifiants monotones, consommés une fois par le mapping.
- Sensibilité 0,5–2 (défaut 1), lissée sur 300 ms ; intensité 0–1 (défaut 0,55). Ces réglages ne sont pas persistés. La pause visuelle est mémorisée via `PreferencesService`.
- Analyse et rendu dans une boucle `requestAnimationFrame` plafonnée à environ 60 Hz ; aucun ordonnanceur audio indépendant. Ratio maximal 1,5 et tampon limité à deux millions de pixels.

Validation après correction du merge : **318 tests réussis dans 50 fichiers**, build réussi avec avertissements CommonJS. Aucun nouveau contrôle navigateur effectué pour cette correction. Calibration musicale comparative et mesures CPU/GPU sur téléphone réel restent à réaliser. Voir [VISUALIZERS.md](frontend-starter/VISUALIZERS.md) pour les validations navigateur historiques.

Le périmètre concerne l’analyse audio commune et le mode Fond réactif de la bibliothèque. Conserver le lecteur stable, son chemin sonore unique, les API HTTP et le stockage existants. Ne pas modifier le son, demander un accès microphone ou transmettre les mesures à un service externe. Aucun changement backend n’est prévu.

Butterchurn conserve son analyse interne. Les nouvelles mesures ne doivent pas être présentées comme modifiant automatiquement ses presets. Pour ISF, conserver le transport des textures actuel ; une évolution de ses shaders est hors périmètre de cette étape.

## Situation de départ historique (avant amélioration)

`AudioAnalysisService` fournit une forme d’onde, un spectre et quatre mesures : basses, médiums, aigus et énergie RMS. `audio-features.ts` calcule actuellement des moyennes de spectre en octets et applique un lissage commun avec attaque de 60 ms et décroissance de 350 ms.

Le fond utilise les basses pour la taille des carrés, les médiums pour la vitesse intégrée et les aigus et l’énergie pour la luminosité. L’intensité utilisateur module la contribution audio. Cette première version ne distingue pas un impact bref d’un son tenu et n’adapte pas sa sensibilité au niveau du morceau.

## Comportements attendus

- Un morceau calme reste expressif sans amplifier le bruit de fond.
- Un morceau fort ou compressé ne maintient pas toutes les réactions à leur maximum.
- Une basse tenue crée un mouvement doux ; une attaque provoque une impulsion distincte et courte.
- La pause, le silence, une recherche dans le morceau ou un changement de piste ne produisent pas de faux impact.
- Les sorties restent finies, bornées et visuellement continues.
- Les réglages visuels ne modifient jamais le volume sonore.
- Les animations respectent les contrôles de pause, la désactivation du mode et la préférence de réduction des mouvements.

## Architecture et données

Séparer les traitements testables du cycle de vie Web Audio :

1. Extraction du signal : mesures fréquentielles et RMS depuis l’analyseur existant.
2. Normalisation adaptative : estimation des niveaux de référence et calcul des mesures normalisées.
3. Détection des attaques : calcul d’une nouveauté spectrale et décision de déclenchement.
4. Enveloppes et mapping : transformation des mesures en paramètres stables pour le fond.

Prévoir des fonctions ou objets d’état dédiés dans `src/app/shared/audio`, orchestrés par le service de la bibliothèque. Respecter les instructions Angular du projet. Les tableaux et historiques sont alloués à l’initialisation ou au redimensionnement, pas à chaque image.

Conserver les textures en octets pour les moteurs existants. Prévoir des tableaux flottants supplémentaires pour les calculs énergétiques, sans faire d’une moyenne d’octets FFT une puissance physique. Si `getFloatFrequencyData()` est utilisé, convertir les décibels en magnitude ou puissance suivant le calcul retenu et documenter ce choix. Remplacer les valeurs non finies par le plancher défini avant toute opération.

Exposer aux visuels les bandes normalisées, l’énergie normalisée, une enveloppe d’attaque continue dans `[0, 1]`, la force du dernier impact et un identifiant d’événement monotone. Les réactions ponctuelles doivent être déclenchées une seule fois par nouvel identifiant, pas à chaque image où l’enveloppe est positive.

Conserver des mesures brutes séparées pour la détection et le diagnostic. La détection doit rester indépendante de l’intensité visuelle et de la normalisation adaptative afin qu’un changement de gain visuel ne fabrique pas une attaque.

## Sensibilité adaptative

### Mesures et références

Conserver initialement les bandes 20–250 Hz, 250–2000 Hz et 2000–12000 Hz, bornées par Nyquist. Calculer leurs indices à partir de la fréquence d’échantillonnage réelle.

Pour chaque bande et l’énergie globale, maintenir une référence basse et une référence haute sur une fenêtre glissante de quelques secondes. Une approche proposée est celle de quantiles robustes, par exemple P20 et P95 sur environ six secondes. Valider son coût ou choisir un estimateur progressif équivalent avant implémentation.

Calculer la sortie normalisée selon une formule du type :

```text
normalisé = clamp((mesure - référence_basse) / max(écart_minimal, référence_haute - référence_basse), 0, 1)
```

Le plancher et l’écart minimal sont exprimés dans le même domaine que la mesure utilisée. Ne pas ajuster les références instantanément : lisser leur évolution, avec une diminution du gain assez lente pour éviter un pompage visible. Définir les constantes dans une configuration centralisée et testable.

### Silence et initialisation

Utiliser une porte de silence avec hystérésis, fondée sur le niveau RMS absolu avant adaptation. Valeurs initiales à calibrer : entrée en silence sous environ −60 dBFS et sortie au-dessus d’environ −54 dBFS, avec une courte durée de confirmation. Ces valeurs sont des hypothèses de réglage, pas une garantie pour tous les enregistrements.

En silence, les contributions audio décroissent vers zéro ; le gain ne doit pas augmenter sans limite et le bruit ne doit pas remplir la fenêtre de référence. Suspendre l’apprentissage des niveaux sous le seuil utile et conserver des références sûres.

Au début d’un morceau, utiliser des références initiales bornées, puis une calibration progressive sur environ une à deux secondes. Prévoir un seuil minimal d’amplitude absolue en plus des quantiles : un signal constant ne doit pas être amplifié à cause d’un écart statistique presque nul. Ne pas déclencher d’impact pendant la préparation de l’historique.

### Réglages utilisateur

Ajouter un réglage « Sensibilité » distinct de « Intensité » :

- Sensibilité : ajuste le gain de réaction après calcul des références, avec une plage bornée.
- Intensité : règle l’amplitude des effets visuels finaux.

La sensibilité ne change ni les seuils de détection des attaques ni le chemin sonore. Un changement utilisateur est lissé pour éviter les sauts. Prévoir un bouton de retour aux réglages par défaut ; la persistance locale est facultative et doit valider les valeurs stockées.

## Détection des attaques

### Principe

Comparer deux spectres successifs et agréger leurs augmentations positives, par exemple avec un flux spectral positif sur des magnitudes. Écarter les fréquences très basses non utiles et choisir une pondération qui ne laisse pas les seuls aigus dominer. Normaliser le score pour que les seuils ne dépendent pas directement du nombre de bins.

Maintenir un historique temporel du score pour estimer un seuil adaptatif. Une combinaison médiane et dispersion robuste, avec plancher absolu, constitue une approche initiale. Un impact candidat doit :

- Dépasser le seuil adaptatif et le plancher absolu.
- Survenir hors silence et après la préparation de l’historique.
- Respecter un intervalle minimal d’environ 120 à 180 ms depuis le dernier impact.
- Être confirmé par une hausse utile du signal, sans considérer une simple adaptation de référence comme une hausse audio.

Les paramètres sont centralisés et ajustables pour les tests. La première version détecte des attaques, sans annoncer un BPM ni des temps musicaux précis. Une tenue, un crescendo ou un changement d’accord ne doivent pas être systématiquement interprétés comme des coups de grosse caisse.

### Enveloppe visuelle

Transformer chaque détection en une force bornée et une enveloppe rapide : attaque de l’ordre de 10–30 ms et relâchement de 150–300 ms, à calibrer. Utiliser une enveloppe calculée dans le temps, distincte du lissage des bandes continues.

Pour les impulsions rapprochées, définir une règle explicite, par exemple conserver le maximum entre l’enveloppe courante et la nouvelle force, sans somme non bornée. Éviter les variations globales de luminosité abruptes.

### Cadence d’analyse et discontinuités

Ne pas déduire le temps de l’analyse d’un nombre supposé d’images. Utiliser une horloge monotone et des horodatages. Pour conserver une sensibilité reproductible, viser une cadence d’analyse contrôlée proche de 60 Hz lorsque les visuels sont actifs ; le rendu peut rester à 30 Hz.

Un ordonnanceur de contrôle à cadence visée est suffisant pour cette étape, sans garantie temps réel audio. Ne pas échantillonner plusieurs fois le même instant pour rattraper un retard. Définir une durée maximale acceptable entre deux analyses ; au-delà, réinitialiser la comparaison spectrale et préparer à nouveau la détection plutôt que fabriquer un impact après le trou temporel.

Si une précision supérieure exige ultérieurement un traitement à pas audio constant, l’évaluer séparément avec un `AudioWorklet`. Ce travail supplémentaire n’est pas requis ici.

À la pause, à la fin, à la recherche dans le morceau, au changement de source, après un onglet masqué ou lors d’une reprise du contexte audio : remettre à zéro les comparaisons spectrales et les enveloppes d’attaque. Une recherche peut conserver les références adaptatives déjà apprises pour le même morceau ; un nouveau morceau les réinitialise. Toujours appliquer une courte préparation avant une nouvelle détection.

## Amélioration du fond réactif

### Répartition des réactions

| Donnée | Effet attendu |
| --- | --- |
| Basses lissées | Gonflement progressif et faible déplacement des grandes formes |
| Médiums lissés | Rotation et déformation douces |
| Aigus lissés | Éclat local des petits détails, borné |
| Énergie moyenne | Amplitude générale et profondeur apparente |
| Nouvelle attaque | Courte onde de propagation et impulsion de taille ou de zoom modérée |

Différencier les carrés par une profondeur déterministe dérivée de leur indice : tailles, vitesses et réactions légèrement différentes. Ne pas utiliser une nouvelle valeur aléatoire à chaque image.

Prévoir de nouveaux uniforms strictement nécessaires : enveloppe d’attaque, temps depuis l’impact ou état de l’onde, force d’impact et éventuellement sensibilité déjà appliquée aux mesures. Préférer un mapping calculé dans un module testable aux coefficients dispersés dans le shader.

### Mouvement et stabilité numérique

- Intégrer les vitesses modulées dans le temps au lieu de multiplier le temps total par une énergie instantanée.
- Utiliser des enveloppes continues pour le zoom et la taille afin de revenir à la position de base sans saut.
- Borner zoom, luminosité et déformations ; conserver une épaisseur de flou valide après agrandissement des carrés.
- Protéger les divisions et les normalisations contre les valeurs nulles ou non finies.
- À intensité nulle, retrouver le fond d’ambiance sans modulation audio.
- Au silence ou à la pause, laisser les effets audio décroître puis arrêter les mises à jour inutiles. Le mouvement d’ambiance sans morceau peut conserver le comportement discret actuel.

Le fond doit rester décoratif : aucune variation ne doit masquer les textes, modifier le focus, bloquer les clics ou faire passer le canvas devant la navigation. Conserver les couleurs de base sauf choix graphique explicite.

## Cycle de vie, performances et accessibilité

Réutiliser le contexte et la source existants. Il ne doit y avoir ni deuxième lecteur, ni deuxième sortie sonore, ni contexte recréé au changement d’intensité ou de sensibilité.

Ne conserver qu’un ordonnanceur d’analyse utile et une boucle de rendu. Arrêter leur activité quand le mode est désactivé, lorsque les visuels sont suspendus, quand le document est masqué ou lorsque la réduction des mouvements s’applique. Le chemin sonore reste actif si la musique continue volontairement. À la reprise, ignorer le temps écoulé pendant la suspension pour les effets ponctuels.

Conserver initialement les plafonds de résolution et de rendu existants. Mesurer le coût supplémentaire des statistiques et de la détection ; réduire leur complexité ou la résolution avant d’ajouter des effets plus coûteux. Ne pas allouer ni trier un grand tableau à chaque image.

La préférence de réduction des mouvements reste prioritaire. Les impacts doivent privilégier la géométrie plutôt que des flashes de plein écran. Les réglages ont des libellés, des bornes et un focus clavier visibles. Les niveaux audio et les impacts ne sont pas annoncés continuellement aux lecteurs d’écran.

## Tests automatisés prévus

### Extraction et normalisation

- Bandes vérifiées à 44,1, 48 et 96 kHz, avec plusieurs tailles FFT, et absence de dépassement de Nyquist.
- Conversion décibels/magnitude ou puissance, traitement de `−Infinity`, tableaux vides et entrées anormales.
- Silence prolongé : valeurs proches de zéro, gain borné et absence d’impact.
- Même motif à plusieurs amplitudes au-dessus du seuil utile : réactions normalisées comparables après calibration, avec tolérance définie.
- Signal constant et écart de référence presque nul : aucune division instable ni amplification vers le maximum.
- Morceau dense ou compressé : sortie non bloquée à 1 et références bornées.
- Changement progressif de niveau : adaptation continue, sans saut de gain ni faux impact.
- Changement de sensibilité : sortie bornée et lissée, son et détecteur inchangés.

### Détecteur d’attaques

- Trains d’impulsions déterministes : nombre de détections et horodatages conformes, avec tolérance liée à la cadence réelle d’analyse.
- Basse tenue : pas de répétition d’impacts après l’attaque initiale et la préparation.
- Deux impacts espacés au-delà de l’intervalle minimal : deux événements ; rapprochement inférieur : pas de double déclenchement incontrôlé.
- Bruit faible et variations sous le seuil : aucun événement.
- Force et enveloppe bornées, décroissance correcte et aucune somme explosive.
- Identifiant d’événement : une attaque n’est consommée qu’une fois par le mapping visuel.
- Cadences 30/60 Hz et séquences irrégulières : enveloppes comparables pour une durée donnée ; les détections restent dans les tolérances prévues, sans promettre de capturer un impact absent des échantillons.
- Gros trou temporel : réinitialisation de la comparaison plutôt que détection de rattrapage.

### Cycle de vie et mapping

- Pause, fin, changement de piste, recherche, onglet masqué et reprise de contexte : aucun faux impact à la reprise.
- Réinitialisation complète pour un nouveau morceau, préservation contrôlée des références pour une recherche dans le même morceau.
- Intensité zéro : contributions audio nulles et fond de base préservé.
- Énergie ou force maximale : paramètres dans leurs bornes, valeurs finies et absence de saut de phase.
- Désactivation, réduction des mouvements et destruction : ordonnanceurs arrêtés et ressources propres au traitement libérées, sans coupure sonore indue.
- Changements de mode répétés : aucune multiplication des sources, connexions ou boucles ; Butterchurn et ISF existants restent utilisables.

Utiliser des signaux et horloges déterministes. Tester les calculs et paramètres transmis, sans comparaison GPU pixel par pixel. Les tests existants du lecteur, du service, du coordinateur et des adaptateurs doivent continuer à passer.

## Vérifications navigateur prévues

1. Comparer ancienne et nouvelle réaction avec un morceau calme, une basse tenue, une séquence percussive, un morceau compressé et un signal silencieux ou bruité.
2. Vérifier la distinction visible entre tenue et impact, sans saturation permanente ni faux flashes dans les silences.
3. Tester début de lecture, pause, reprise, recherche, changement de piste et retour d’un onglet masqué.
4. Vérifier les réglages au clavier, la pause visuelle et la réduction des mouvements.
5. Confirmer l’absence de variation du son et de requête externe liée à l’analyse.
6. Contrôler les erreurs WebGL, le nettoyage et les modes Butterchurn/ISF après plusieurs changements.
7. Mesurer le coût CPU/GPU et la fluidité sur ordinateur et téléphone réel ; consigner les appareils, morceaux, paramètres et limites observées. Une simple émulation mobile n’est pas suffisante.

Après implémentation, exécuter `npm test` et `npm run build` dans `frontend-starter`, puis réaliser les contrôles navigateur et Network prévus par les instructions du projet.

## Critères d’acceptation et ordre de réalisation

La fonctionnalité est validée si les mesures restent bornées, les morceaux de niveaux différents restent expressifs, les impacts sont distincts des tenues, aucune discontinuité de lecture ne crée de faux déclenchement et les contrôles d’accessibilité et de cycle de vie restent fonctionnels.

Ordre proposé : extraction flottante et porte de silence ; adaptation des références ; détecteur et enveloppe ; mapping du fond ; contrôles utilisateur ; validation sur musiques et appareils représentatifs.

Les valeurs numériques proposées sont des points de départ. Documenter les valeurs finalement retenues dans `frontend-starter/VISUALIZERS.md`, avec les résultats des tests et les compromis de latence ou de sensibilité. Ne pas déclarer une précision de tempo ou une robustesse universelle à partir de la seule couverture de code.

## Conservation locale

Ce fichier suit la convention `specification_*.md` déjà exclue de Git. Il doit rester local et ne pas être ajouté de force au dépôt.
