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


## Adaptive reactions - 2026-12-01

Magnitude conversion: 10^(dB/20), non-finite bins replaced by zero. Progressive references: rise 1 s, fall 6 s, minimum span 0.02. Silence/wake RMS 0.001/0.002, confirmed over 50 ms; no reference learning below the silence floor. Sensitivity 0.5 to 2, smoothed over 300 ms, independent of detector and volume.

Positive weighted spectral flux: background estimate 1.5 s, floor 0.006, preparation 600 ms, refractory 150 ms, release 220 ms. Gaps over 250 ms restart preparation. Media discontinuities and visual suspension clear attack comparisons. Source changes reset references; event IDs stay monotone. ReactiveMapping consumes each ID once and advances a geometric travelling wave. Intensity zero removes audio effects.

Validation: 229 tests passed; production build passed with existing CommonJS warnings. Browser via chrome-devtools-cli: demo library and local track loaded; one canvas (496 x 844), WebGL error 0; sensitivity preserves volume; visual pause switches to Resume. Reduced-motion emulation initially prevented animation. Network: local login, track list and audio succeeded, no external analysis request observed. Favicon 404.

Limits: representative quiet/compressed/percussive listening comparisons, real phone CPU/GPU measurements remain unverified. Progressive estimates avoid per-frame sorting; musical calibration remains necessary. No tempo precision or universal detection accuracy is claimed.


## Browser regression follow-up - 2026-12-01

Environment: Windows, Edge 158 / HeadlessChrome 158, chrome-devtools-cli, local frontend http://localhost:4201 and API proxy to port 3000. Existing demo library, song1 (180 s) and test classe (12.4865 s). Reduced motion disabled for these animation checks.

| Check | Observed result |
| --- | --- |
| Butterchurn presets | Both disconnected and Notions Of Tonality 2 load without an application error status. WebGL getError() = 0, context not lost. |
| ISF shaders | Onde, Anneaux and Geometrie load without an application error status. WebGL getError() = 0, context not lost. |
| Repeated mode changes | Butterchurn -> ISF -> reactive -> Butterchurn -> ISF: audio time keeps advancing, volume stays 1; one audio element and one canvas throughout. |
| Audio pause, all three modes | paused = true and currentTime stable within 20 ms over a 400 ms observation. |
| Seek while paused, all three modes | currentTime becomes 20 s and remains paused. |
| Resume, all three modes | playing = true; time reaches approximately 20.5 s after 500 ms. |
| Seek while playing, all three modes | Seek to 40 s; playing remains true, time reaches approximately 40.6 s after 600 ms. |
| Track replacement | Butterchurn: test classe -> song1; ISF: song1 -> test classe; reactive: test classe -> song1. Source URL changes and playback starts around 0.45 s. The exact same audio DOM element is retained; one audio and one canvas; WebGL error 0, no context loss. |

Network inspection: renderer chunks and both butter-0.json / butter-1.json presets load locally (304 cache validation). Track list/audio requests succeed (200), media blob reads use 206. No remote analysis endpoint observed. Console reports favicon.ico 404; no renderer JavaScript or shader compilation error observed after reload.

An initially stale browser bundle could not fetch its Butterchurn chunk while the frontend server was unavailable; restarting the frontend and reloading resolved it before the matrix above. A first song6 attempt remained in loading during its observation window and was superseded by the completed song1/test classe track replacement checks; song6 loading latency is not validated here.

These are browser state/WebGL/Network checks, not a listening assessment, GPU image comparison, or direct instrumentation of attack event IDs. Absence of false attack events across discontinuities relies on the deterministic tests; this browser run does not independently prove it. Real phone performance and representative musical calibration remain outstanding.
