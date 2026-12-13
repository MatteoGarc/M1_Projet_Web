# Spécification — fond animé de la bibliothèque musicale

## Objectif et périmètre

Ajouter le shader « Squares Background v2 » à la page de liste des musiques, comme fond décoratif animé. La présente spécification ne constitue pas une implémentation.

Source : https://www.shadertoy.com/view/MdVXzw. Le code de référence ci-dessous est celui fourni par l’utilisateur. Vérifier la licence et les conditions d’attribution avant de distribuer le shader ; conserver son origine et les crédits requis dans le futur fichier source.

La page concernée est `frontend-starter/src/app/components/tracks-page/`. Conserver les comportements d’import, pagination, suppression et lecture audio, ainsi que leurs messages et états de chargement. Aucun changement du backend, du contrat HTTP ni des autres pages n’est prévu. Le shader ne réagit pas au son dans cette première version.

## Rendu attendu

- Un seul fond animé derrière l’ensemble de la page bibliothèque, couvrant la zone visible, y compris pendant le défilement.
- Le fond est limité au cycle de vie de cette page et reste derrière le contenu et la navigation de l’application.
- Garder initialement les couleurs bleues du shader fourni. Ajuster si nécessaire un voile de contraste et l’opacité des panneaux pour préserver la lisibilité ; toute modification des couleurs du shader doit être un choix visuel explicite.
- Les panneaux d’import et de liste restent suffisamment opaques ; textes, boutons, focus clavier, messages et lecteur audio demeurent lisibles.
- Aucun son, contrôle Shadertoy ou interaction souris n’est ajouté au fond.
- Un fond CSS statique cohérent est visible avant l’initialisation et en cas d’indisponibilité du rendu.

## Architecture prévue

Créer un composant Angular autonome `shader-background` dans `src/app/components/shader-background/`, avec fichiers TypeScript, HTML et CSS séparés, puis l’importer uniquement dans `TracksPageComponent`. Respecter `frontend-starter/AGENTS.md` et lire `best-practices.md` avant l’implémentation.

Le composant possède le canvas, l’initialisation WebGL, le redimensionnement, l’horloge d’animation et le nettoyage. La page conserve sa logique métier actuelle. Garder les sources GLSL dans un fichier TypeScript dédié du dossier du composant, sans chargement distant ni dépendance supplémentaire. WebGL natif suffit ; aucun iframe Shadertoy ou bibliothèque de rendu n’est prévu.

Initialiser le rendu après la création du DOM, par exemple avec `afterNextRender`. Exécuter la boucle en dehors de la détection de changements Angular si nécessaire. Utiliser les conventions Angular du projet, dont `inject()` et `DestroyRef` pour le nettoyage.

## Adaptation du shader

Le code fourni utilise uniquement `iTime` et `iResolution` : aucune texture, entrée audio, souris ou passe intermédiaire n’est requise.

- Prévoir un vertex shader minimal et un triangle plein écran.
- Cibler WebGL 1 / GLSL ES 1.00 pour cette première version. Déclarer la précision des flottants et tester celle disponible sur l’appareil.
- Ajouter `uniform float iTime` et `uniform vec3 iResolution` au fragment shader.
- Ajouter un point d’entrée `main()` appelant `mainImage(gl_FragColor, gl_FragCoord.xy)`.
- Fournir le temps en secondes et la résolution réelle du tampon de rendu, pas uniquement les dimensions CSS. La troisième composante de `iResolution` vaut 1.
- Conserver le ratio largeur/hauteur et les formules du shader de référence.
- Pour la compatibilité des compilateurs WebGL 1, remplacer si nécessaire la boucle flottante par une boucle entière bornée à 60, avec conversion locale de l’indice en flottant, sans modifier son résultat.
- Vérifier les logs de compilation et de liaison ; en cas d’échec, garder le fond CSS et produire un diagnostic console unique.

Le shader peut produire des valeurs hors de l’intervalle d’affichage et comporte une division par `0.1 - rz`. Vérifier le rendu sur les navigateurs ciblés avant toute correction numérique ; documenter une éventuelle protection si des artefacts apparaissent.

## Performances et cycle de vie

- Utiliser `requestAnimationFrame` en plafonnant le rendu à environ 30 images/s ; calculer le temps à partir d’une horloge, indépendamment du nombre d’images.
- Plafonner le ratio de pixels à 1,5 et le tampon à environ 2 millions de pixels, en conservant le ratio d’aspect. Ces valeurs sont des paramètres initiaux à valider sur mobile.
- Observer les dimensions du conteneur avec `ResizeObserver`, mettre à jour le tampon et le viewport uniquement lorsque les dimensions changent et ignorer les tailles nulles.
- Suspendre l’animation lorsque le document est masqué. À la reprise, éviter une accumulation d’images à rattraper et reprendre le temps animé sans saut important.
- À la destruction du composant : annuler la frame planifiée, retirer les écouteurs, déconnecter l’observateur et libérer shaders, programme et buffer WebGL.
- En cas de perte du contexte WebGL, arrêter la boucle et afficher le fond statique. La restauration automatique n’est pas requise dans cette première version.
- Vérifier particulièrement le coût des 60 rectangles et du bruit procédural. Si le rendu est trop coûteux, diminuer d’abord la résolution plutôt que modifier silencieusement l’aspect du shader.

## Accessibilité et comportement dégradé

Le canvas porte `aria-hidden="true"`, ne reçoit pas de focus et utilise `pointer-events: none`. Il ne doit intercepter ni clic, ni défilement, ni interaction avec le lecteur.

Avec `prefers-reduced-motion: reduce`, utiliser le fond statique et arrêter la boucle. Réagir aux changements de préférence sans rechargement. Prévoir également un contrôle accessible « Animations du fond » pour suspendre/reprendre le décor ; la préférence de réduction des mouvements reste prioritaire. Ce contrôle est distinct des commandes audio.

Une erreur WebGL n’affiche pas d’alerte métier et n’empêche jamais l’utilisation de la bibliothèque.

## Validation et critères d’acceptation

1. Le fond apparaît uniquement sur la bibliothèque ; les carrés tournent et se déplacent conformément au shader de référence, sans déformation liée au ratio d’écran.
2. Import, progression, erreurs, pagination, suppression et lecture audio fonctionnent avec le fond actif ; aucune requête externe n’est nécessaire au shader.
3. Vérifier la lisibilité et le focus clavier sur ordinateur et mobile, avec une liste vide, remplie et en cours de chargement, ainsi qu’avec les messages d’erreur et de succès.
4. Vérifier redimensionnement, changement d’orientation et défilement sans débordement ni interception des interactions.
5. Vérifier réduction des mouvements, contrôle d’animation, onglet masqué, absence de WebGL et perte du contexte : la page reste utilisable et la boucle s’arrête quand attendu.
6. Naviguer plusieurs fois vers la bibliothèque puis vers une autre page : aucune boucle, écouteur ou ressource GPU du composant ne persiste après sa destruction.
7. Contrôler les performances sur un ordinateur et un téléphone représentatifs : viser 30 images/s lorsque l’animation est active et aucune dégradation perceptible de la lecture ou des interactions. Consigner appareils, navigateur et éventuels réglages retenus.
8. Après implémentation, exécuter `npm run build` dans `frontend-starter` et vérifier manuellement le panneau Network comme demandé par les instructions du projet. Ajouter seulement des tests ciblés utiles pour les branches de cycle de vie et de repli, sans comparer pixel par pixel le shader.

## Fichiers locaux de spécification

Nommer les spécifications `specification_*.md`. La règle racine `.gitignore` correspondante exclut ces noms, y compris dans les sous-dossiers. Elle ne retire pas un fichier déjà suivi : vérifier avec `git check-ignore` et `git ls-files` avant toute mise en staging. Le présent document doit rester local ; la règle `.gitignore` peut être versionnée.

## Code GLSL de référence fourni

```glsl
vec3 bgColor = vec3(0.01, 0.16, 0.42);
vec3 rectColor = vec3(0.01, 0.26, 0.57);

//noise background
const float noiseIntensity = 2.8;
const float noiseDefinition = 0.6;
const vec2 glowPos = vec2(-2., 0.);

//rectangles
const float total = 60.;//number of rectangles
const float minSize = 0.03;//rectangle min size
const float maxSize = 0.08-minSize;//rectangle max size
const float yDistribution = 0.5;

float random(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

float noise( in vec2 p )
{
    p*=noiseIntensity;
    vec2 i = floor( p );
    vec2 f = fract( p );
    vec2 u = f*f*(3.0-2.0*f);
    return mix( mix( random( i + vec2(0.0,0.0) ),
                     random( i + vec2(1.0,0.0) ), u.x),
                mix( random( i + vec2(0.0,1.0) ),
                     random( i + vec2(1.0,1.0) ), u.x), u.y);
}

float fbm( in vec2 uv )
{
    uv *= 5.0;
    mat2 m = mat2( 1.6,  1.2, -1.2,  1.6 );
    float f  = 0.5000*noise( uv ); uv = m*uv;
    f += 0.2500*noise( uv ); uv = m*uv;
    f += 0.1250*noise( uv ); uv = m*uv;
    f += 0.0625*noise( uv ); uv = m*uv;
    f = 0.5 + 0.5*f;
    return f;
}

vec3 bg(vec2 uv )
{
    float velocity = iTime/1.6;
    float intensity = sin(uv.x*3.+velocity*2.)*1.1+1.5;
    uv.y -= 2.;
    vec2 bp = uv+glowPos;
    uv *= noiseDefinition;

    //ripple
    float rb = fbm(vec2(uv.x*.5-velocity*.03, uv.y))*.1;
    //rb = sqrt(rb);
    uv += rb;

    //coloring
    float rz = fbm(uv*.9+vec2(velocity*.35, 0.0));
    rz *= dot(bp*intensity,bp)+1.2;

    //bazooca line
    //rz *= sin(uv.x*.5+velocity*.8);

    vec3 col = bgColor/(.1-rz);
    return sqrt(abs(col));
}

float rectangle(vec2 uv, vec2 pos, float width, float height, float blur) {
    pos = (vec2(width, height) + .01)/2. - abs(uv - pos);
    pos = smoothstep(0., blur , pos);
    return pos.x * pos.y;
}

mat2 rotate2d(float _angle){
    return mat2(cos(_angle),-sin(_angle),
                sin(_angle),cos(_angle));
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = fragCoord.xy / iResolution.xy * 2. - 1.;
    uv.x *= iResolution.x/iResolution.y;

    //bg
    vec3 color = bg(uv)*(2.-abs(uv.y*2.));

    //rectangles
    float velX = -iTime/8.;
    float velY = iTime/10.;
    for(float i=0.; i<total; i++){
        float index = i/total;
        float rnd = random(vec2(index));
        vec3 pos = vec3(0, 0., 0.);
        pos.x = fract(velX*rnd+index)*4.-2.0;
        pos.y = sin(index*rnd*1000.+velY) * yDistribution;
        pos.z = maxSize*rnd+minSize;
        vec2 uvRot = uv - pos.xy + pos.z/2.;
        uvRot = rotate2d( i+iTime/2. ) * uvRot;
        uvRot += pos.xy+pos.z/2.;
        float rect = rectangle(uvRot, pos.xy, pos.z, pos.z, (maxSize+minSize-pos.z)/2.);
        color += rectColor * rect * pos.z/maxSize;
    }

    fragColor = vec4(color, 1.0);
}
```
