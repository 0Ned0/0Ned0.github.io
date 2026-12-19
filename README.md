# Portfolio d'Eden Lorenzo

Site personnel d'Eden Lorenzo, étudiant en 3e année de BUT Informatique (parcours DACS) à l'IUT de Montpellier-Sète.
En ligne : https://eden-lorenzo.github.io/

Le site présente mon projet de poursuite d'études en cybersécurité et infrastructure, quatre réalisations depuis le S4 (datées et reliées aux compétences du référentiel), l'analyse de mon stage, mon parcours et mon CV. Il existe en français et en anglais (`/en/`).

## Organisation

```
index.html                 Accueil : intro animée, message central, atouts, réalisations
a-propos.html              Présentation, projet après le BUT, méthodes de travail
parcours.html              Frise du parcours, langues, CV
realisations/              Les 4 réalisations (une page chacune) et les autres projets
stage/analyse.html         Analyse de l'expérience en entreprise
competences.html           Compétences C1, C3, C6 reliées aux réalisations
contact.html               E-mail, LinkedIn, GitHub, CV
en/                        Version anglaise (même structure)
CV_Eden_Lorenzo.pdf        CV
assets/css/                charte.css (commun), hero.css (accueil), pages.css (pages intérieures)
assets/js/                 site.js (défilement doux, apparitions, menu, retour en haut, changement de langue), hero.js (intro et portrait)
assets/fonts/              Mona Sans et Martian Mono, auto-hébergées
assets/vendor/             GSAP, ScrollTrigger, SplitText, Lenis
assets/img/                Images WebP, sans métadonnées
```

## Technique

HTML, CSS et JavaScript sans étape de build : GitHub Pages sert les fichiers tels quels. Les animations utilisent GSAP et Lenis. L'intro (moins de 2,5 s) n'est jouée qu'une fois par visite, peut être passée, et toutes les animations sont désactivées si le système demande de réduire les animations.

Pour tester en local : `python3 -m http.server 8000`, puis http://localhost:8000.
