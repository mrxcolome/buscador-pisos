# Flat-Hunter: guia per a una sessió nova

Eina personal d'en Xavi (GitHub `mrxcolome`) per buscar pis a Barcelona. És una web estàtica i una PWA publicada amb GitHub Pages des de la branca `main`: https://mrxcolome.github.io/buscador-pisos/ . El repo es diu `buscador-pisos`, però l'app es diu **Flat-Hunter**.

## Regles d'en Xavi (obligatòries)
- **Tot en català**: la interfície, els textos de `data.js` i les respostes a en Xavi. Ell escriu en català i de vegades en castellà.
- **Marge màxim del 10%**: no mostris ni portis mai pisos fora de preu ≤ màx×1,10, m² ≥ mín×0,90, habitacions i banys ≥ ×0,90. La web els amaga. Excepció: els pisos amb `fora: "motiu"`, que en Xavi ha demanat veure. Porten l'etiqueta «FORA DE CRITERI».
- Vol **totes** les fotos de l'anunci, el **plànol** (`planos`) i els vídeos o visites virtuals.
- Pisos nous: `nou: "AAAA-MM-DD"`. La web els marca «NOU» durant 3 dies.
- Abans d'un canvi visual, mira'l a escriptori i a mòbil, i en mode clar i fosc. En Xavi és molt detallista amb l'alineació i els marges.
- Fes commits amb les línies d'atribució de la sessió i `git push origin main`. Pages publica en 1–2 minuts. L'estat es pot veure amb `gh api "repos/mrxcolome/buscador-pisos/actions/runs?per_page=1"`.
- Cada vegada que canviïs un fitxer de l'app, puja la versió de `CACHE` a `sw.js` (`pisos-vNN`).

## Fitxers
| Fitxer | Què és |
|---|---|
| `index.html` | Tota l'app: CSS i JS en línia, amb Leaflet. Llista, mapa, fitxa, criteris, favorits, valoració, banner d'instal·lació, pantalla d'entrada |
| `data.js` | `window.BUSQUEDA` (criteris vigents i `actualizado`) i `window.PISOS` (els pisos) |
| `calles.js` | Carrerer d'Overture Maps (OSM), release 2026-12-16.0 |
| `barris.js` | `window.BARRIS=[{n,d,p,c,g}]`: 73 barris amb el preu d'oferta en €/m² (`p:null` = sense dades). Capa «€/m² per barri» |
| `hipoteca.js` | Simulador hipotecari (ITP de Catalunya progressiu). Preferències a `localStorage pisos.hipo` |
| `sync.js`, `firebase.js`, `firebase-config.js` | Login amb Google i sincronització (vegeu més avall). `firebase.js` és un bundle fet amb esbuild de firebase 13.5 (app, auth i firestore/lite) |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA. El service worker fa servir primer la xarxa i només es registra en https |
| `fonts/` | Montserrat (OFL) |

## Format d'un pis a `data.js`
`id` (p. ex. `id-113156276`), `titulo`, `precio`, `m2`, `hab`, `banos`, `planta`, `ascensor`, `exterior`, `terraza`, `reformar`, `zona`, `lat`, `lon`, `approx` (si és true, el cercle indica la zona probable), `portal`, `url`, `agencia`, `descripcion`, `nota` (per què és a la selecció), `extras` (etiquetes), `fotos` [urls], `planos` [urls] ([] vol dir que no en té), `videos` [{tipus: youtube|vimeo|mp4|tour, url}], `publicat` o `actualitzat` (yaencontre només dona l'actualització), `visto`, `nou`, `fora`.

## Criteris de recerca
- Els criteris vigents són a `window.BUSQUEDA.criterios`: `precioMax`, `m2Min`, `hab`, `banos`, `plantaMin`, `estado`, `ascensor`, `exterior`, `terraza`, `parking`, `portales`, `zona` (polígon [[lat,lon]…]) i `notas`.
- Des del 19/12: màxim 575.000 €, mínim 120 m², 4 habitacions, 2 banys, planta 3 o més, a reformar, **ascensor i terrassa o balcó imprescindibles** (exterior ja no), polígon de 18 punts entre Sant Gervasi, Galvany i l'Eixample esquerre, i tots els portals (idealista, fotocasa, habitaclia, yaencontre).
- En Xavi els canvia des de la fitxa «Criteris de recerca» de la web. En desar, s'obre un issue de GitHub «Criteris de recerca» amb el JSON. La recerca diària l'aplica i tanca l'issue.

## Recerca diària (8:35, hora de Madrid)
- És la tasca programada `trig_01YUcNpGvoFymDMosnwdGhuo`. El seu prompt té tot el procediment.
- Els portals bloquegen el núvol, així que es busca amb **Remote Control a l'ordinador d'en Xavi** (carpeta `~\Documents\claude_remote`, navegador integrat). L'ordinador ha d'estar encès i amb l'app de Claude oberta. Només es pot llegir: no s'ha de contactar ningú, ni iniciar sessió, ni omplir formularis. Quan s'acaba, cal fer `stop_remote_control`.
- Idealista funciona al navegador integrat. Habitaclia té un mur de galetes, però té el mateix inventari que fotocasa. A yaencontre, la llista completa de fotos, plànols i vídeos és a les dades de l'anunci un cop carregat. A fotocasa, és al camp `multimedias` de l'HTML.
- Si hi ha un pis nou o una baixada de preu: s'envia una notificació al mòbil i un missatge «🔔 Pis nou» amb l'enllaç `https://mrxcolome.github.io/buscador-pisos/#ID`.

## Login i sincronització (Firebase)
- El projecte Firebase `flat-hunter-c0c3e` és d'en Xavi. La configuració és a `firebase-config.js` i no és secreta.
- `GOOGLE_CLIENT_ID` = `787489462285-a51qt4qk51s6ggbgpqh0b0b08qvq5tcg.apps.googleusercontent.com`. L'origen autoritzat és `https://mrxcolome.github.io` i l'URI de redirecció és `https://mrxcolome.github.io/buscador-pisos/`. Es gestionen a Google Cloud Console → Credencials → «Web client (auto created by Google Service)».
- **L'entrada es fa per redirecció OAuth** (`response_type=token` → `#access_token` → `signInWithCredential`). Al Chrome d'en Xavi les finestres emergents (signInWithPopup i GIS) no tornen a la web i acaben a `github.io/#https://…`: no hi tornis.
- Firestore guarda un document `users/{uid}` = `{estado, notes, actualitzat}`. Regles: només `request.auth.uid == uid`. Hem comprovat que un accés anònim rep un 403.
- `estado[id]` és `'fav'` o `'desc'`. `notes[id]` és `{stars 0–5, txt}`. Amb sessió iniciada, el primer cop a cada dispositiu s'ajunten les dades locals i les del núvol (`pisos.syncUid`). Les dades es tornen a llegir quan es torna a la pestanya.
- Pantalla d'entrada (`#splash`): mostra el logo, «L'aplicació que et troba el pis que estàs buscant.», el botó «Entrar amb Google» i l'enllaç «Continuar sense iniciar sessió» (`sessionStorage pisos.skipLogin`).
- `localStorage` fa servir el prefix `pisos.`: estado, notes, critPend, barris, inst, hipo, syncUid.

## Disseny (decisions d'en Xavi)
- Paleta del logo: taronja `#f28c1b` (`--acc`, amb text `#16181d` a sobre), `--acc2` `#b35a00` en mode clar i `#f6a24a` en mode fosc per als textos, i fons blanc. La pastilla «NOU» és taronja `#ee7a12`. No es fa servir el blau.
- Logo: la imatge original d'en Xavi (`icons/logo.png` en mode fosc, `icons/logo-clar.png` amb el glif taronja sense requadre en mode clar). No vol versions planes ni vectoritzades. Els originals són a `/mnt/project-files/logos/`.
- Escriptori:
  - Un sol scroll, el de la pàgina.
  - Capçalera sticky.
  - Mapa sticky del 40% d'amplada que ocupa l'alçada del navegador (`--hh`).
  - Marges laterals amb un màxim de 1680px.
  - Sense targetes, vores ni ombres.
- Mòbil:
  - Tipografia un 15% més gran (`--fz:1.15`).
  - Mapa de 46,5vh que es mou amb dos dits.
  - La llista no mostra l'adreça.
  - Sense llegenda de barris.
- Fitxa:
  - Galeria sense franja; les fletxes apareixen en passar-hi el ratolí.
  - Preu en negreta.
  - Xecs verds i vermells.
  - Estrelles i comentaris sense títol ni fons, alineats amb el marge.
  - Botons d'acció tots iguals: contorn taronja i píndola.
- El mapa principal és només de consulta. La zona es dibuixa a «Criteris de recerca», amb el mapa a pantalla completa i noms de carrer.
- Capa «€/m² per barri»: amaga els pisos i manté el zoom. Les etiquetes són negres i sense halo.

## Proves locals
Es fa servir Playwright, que ja està instal·lat. Serveix el repo amb `python3 -m http.server`, avorta les peticions externes, posa `sessionStorage pisos.skipLogin=1` per saltar la pantalla d'entrada, i comprova que no hi hagi errors de JS a escriptori, a escriptori fosc i a mòbil.
