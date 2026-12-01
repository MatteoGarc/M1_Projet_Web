# Visualisations audio de la bibliothèque

La bibliothèque propose un fond réactif WebGL, Butterchurn et trois shaders ISF locaux. Les contrôles permettent de suspendre les visuels, régler leur intensité et ouvrir les modes de panneau en vue immersive. La réduction des mouvements système reste prioritaire. Les visuels n’utilisent ni microphone ni service externe.

`AudioAnalysisService`, fourni par la page, possède son propre contexte Web Audio et réutilise la source du lecteur DOM stable. Un analyseur calcule RMS, basses, médiums et aigus, avec attaque et décroissance dépendantes du temps. Le chemin audible reste unique. Le contexte de l’enregistreur est indépendant.

Un coordinateur conserve un seul adaptateur et une boucle plafonnée à 30 images/s. Le ratio de pixels est plafonné à 1,5 et le tampon à environ deux millions de pixels. Les sélections asynchrones obsolètes sont détruites. Les contextes graphiques indisponibles n’arrêtent pas la lecture. La perte d’un contexte exige une nouvelle sélection ou le bouton Réessayer.

## Moteurs et ressources

- Fond : adaptation du shader existant « Squares Background v2 » de vamoss, origine conservée dans `shader-source.ts`. Les basses modulent la taille, les médiums la vitesse intégrée, les aigus et l’énergie la luminosité. L’autorisation de distribution du shader d’origine reste à vérifier comme dans la version précédente.
- Butterchurn 2.6.7 : moteur MilkDrop WebGL 2 chargé dynamiquement. Deux presets sont copiés du paquet `butterchurn-presets` 2.4.7 dans `public/visualizers`, avec sa licence MIT : Geiss + Flexi + Martin — disconnected ; Geiss + Rovastar — Notions Of Tonality 2. Les transitions durent 2,5 secondes ; le changement toutes les 30 secondes est facultatif. L’intensité règle l’opacité, pas les paramètres internes des presets. Aucun catalogue complet ni CDN n’est chargé au démarrage.
- ISF : `interactive-shader-format` 2.8.1 (ISC), importé dynamiquement. Catalogue original du projet sous MIT : Onde, Anneaux, Géométrie. Le catalogue est monopasse ; aucun import utilisateur ni compatibilité ISF universelle n’est annoncé. Ce moteur reconnaît les images mais pas directement les types audio ISF : l’adaptateur convertit les déclarations `audio`/`audioFFT` en transport image et fournit des textures RGBA d’une ligne (onde centrée à 128, spectre 0–255). Le temps est ajusté pour éviter un saut après pause. Le paramètre Détail est borné entre 0 et 1.

Les moteurs tiers ne fournissent pas tous un destructeur complet : la déconnexion de l’analyse Butterchurn, le nettoyage des buffers ISF et la perte explicite du contexte dédié libèrent les ressources GPU lors d’un changement. Les versions actuelles provoquent des avertissements de compilation CommonJS pour Butterchurn et `mathjs-expression-parser` ; le chargement reste différé.

## Vérification

```powershell
cd frontend-starter
npm test
npm run build
```

Tests ciblés : bandes à plusieurs fréquences d’échantillonnage, RMS et silence, lissage indépendant du nombre d’images, réutilisation et remplacement des sources audio, décroissance, destruction des adaptateurs et rejet des sélections obsolètes, réduction des mouvements, contexte perdu et onglet masqué. Les tests de la bibliothèque vérifient désormais un lecteur masqué et sans source au lieu de sa suppression du DOM.

Le contrôle navigateur utilise Edge et un signal WAV synthétique local : vérifier les trois modes, chaque shader ISF, les deux presets, les transitions, la pause, la navigation et la lecture continue au changement de mode. Le panneau Network doit montrer uniquement les chunks et presets locaux à la demande. Les performances GPU sur un téléphone réel et le confort visuel sur un ensemble représentatif de musiques restent à mesurer avant diffusion.
