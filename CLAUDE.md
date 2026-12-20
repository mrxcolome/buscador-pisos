# Flat-Hunter: guia per a una sessió nova

Eina personal d'en Xavi (GitHub `mrxcolome`) per buscar pis a Barcelona. És una web estàtica i una PWA publicada amb GitHub Pages des de la branca `main`: https://mrxcolome.github.io/buscador-pisos/ . El repo es diu `buscador-pisos`, però l'app es diu **Flat-Hunter**.

## Regles d'en Xavi (obligatòries)
- **Tot en català**: la interfície, els textos de `data.js` i les respostes a en Xavi. Ell escriu en català i de vegades en castellà.
- **Marge màxim del 10%**: no mostris ni portis mai pisos fora de preu ≤ màx×1,10, m² ≥ mín×0,90, habitacions i banys ≥ ×0,90, i com a molt 200 m fora de la zona. La web els amaga, i també amaga els que diuen explícitament que no tenen un imprescindible (ascensor, exterior, terrassa). Excepció: els pisos amb `fora: "motiu"`, que en Xavi ha demanat veure. Porten l'etiqueta «FORA DE CRITERI» i només els veu l'administrador.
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
| `sync.js`, `firebase.js`, `firebase-config.js` | Login amb Google, comptes d'usuari i sincronització (vegeu més avall). `firebase.js` és un bundle fet amb esbuild de firebase 13.5 (app, auth i firestore/lite); només exporta `doc`, `getDoc` i `setDoc` de Firestore |
| `firestore.rules` | Còpia de les regles de Firestore. En Xavi les enganxa a la consola de Firebase; l'adreça de l'administrador (`ADMIN_EMAIL`) no es desa al repo |
| `proves/` | Proves dels comptes d'usuari amb un Firebase simulat: `node proves/usuaris.js` |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA. El service worker fa servir primer la xarxa i només es registra en https |
| `fonts/` | Montserrat (OFL) |

## Format d'un pis a `data.js`
`id` (p. ex. `id-113156276`), `titulo`, `precio`, `m2`, `hab`, `banos`, `planta`, `ascensor`, `exterior`, `terraza`, `reformar`, `zona`, `lat`, `lon`, `approx` (si és true, el cercle indica la zona probable), `portal`, `url`, `agencia`, `descripcion`, `nota` (per què és a la selecció), `extras` (etiquetes), `fotos` [urls], `planos` [urls] ([] vol dir que no en té), `videos` [{tipus: youtube|vimeo|mp4|tour, url}], `publicat` o `actualitzat` (yaencontre només dona l'actualització), `visto`, `nou`, `fora`.

## Usuaris i criteris de recerca
- L'app és **multiusuari per invitació**. En Xavi és l'administrador i convida adreces de Google des d'«El meu compte» (la icona de l'usuari).
- **Cada usuari té els seus criteris**: `precioMax`, `m2Min`, `hab`, `banos`, `plantaMin`, `estado`, `ascensor`, `exterior`, `terraza`, `parking`, `portales`, `zona` (polígon [[lat,lon]…]) i `notas`. Els canvia a la fitxa «Criteris de recerca» i es desen a Firestore (`cerques/{uid}`), no a GitHub.
- **Compte compartit**: qualsevol persona convidada pot compartir el seu compte amb una altra adreça de Google (la parella) des d'«El meu compte». Les dues persones veuen i canvien el mateix: criteris, preferits, valoracions, comentaris i, si el compte és el de l'administrador, els «FORA DE CRITERI». En Xavi el comparteix amb la seva dona, la Núria. Per a la recerca diària és una sola cerca.
- **Panell «Usuaris»** (només l'administrador, a «El meu compte» → «Veure els usuaris»): qui té accés, darrer accés, dies d'ús i recomptes de preferits, descartats, valoracions i comentaris.
- **`data.js` és la llista comuna** de pisos trobats per a tots els usuaris. La web mostra a cadascú només els que s'acosten als seus criteris (marge del 10% i 200 m de zona).
- `window.BUSQUEDA.criterios` només és la reserva si la recerca no pot llegir Firestore (i el que es veu a les proves sense sessió). La recerca diària el manté igual que els criteris de l'administrador. **Un usuari nou no l'ha de veure mai**.
- **Un usuari nou ho troba tot buit** (decisió d'en Xavi): cap pis, cap zona al mapa i el formulari de criteris en blanc, amb els portals marcats. Només el preu màxim i la zona són obligatoris; la resta de mínims en blanc volen dir «Qualsevol» i es desen com a 0. Ja no hi ha «Zona per defecte».
- Criteris d'en Xavi des del 19/12: màxim 575.000 €, mínim 120 m², 4 habitacions, 2 banys, planta 3 o més, a reformar, **ascensor i terrassa o balcó imprescindibles** (exterior ja no), polígon de 18 punts entre Sant Gervasi, Galvany i l'Eixample esquerre, i tots els portals.

## Recerca diària (8:35, hora de Madrid)
- És la tasca programada `trig_01YUcNpGvoFymDMosnwdGhuo`. El seu prompt té tot el procediment. **El prompt només es pot canviar des del fil on la tasca escriu els resultats**: des d'una altra sessió, `update_trigger` només permet pausar-la o reactivar-la.
- Els portals bloquegen el núvol, així que es busca amb **Remote Control a l'ordinador d'en Xavi** (`OrdenadorTorreXavi`, encès les 24 h, carpeta `~\Documents\claude_remote`, navegador integrat), amb `start_remote_control`. L'ordinador ha de tenir l'app de Claude oberta. Només es pot llegir: no s'ha de contactar ningú, ni iniciar sessió, ni omplir formularis. Quan s'acaba, cal fer `stop_remote_control`.
- **No moguis la tasca a la sessió de treball**: una sessió amb una tasca programada pendent no pot connectar cap ordinador (`routine_pinned`), i pausar-la no n'hi ha prou. Es va provar el 20/12 i es va desfer.
- Busca per a **tots els usuaris**: les cerques es llegeixen sense clau a `https://firestore.googleapis.com/v1/projects/flat-hunter-c0c3e/databases/(default)/documents/cerques` (camp `json` de cada document; el document amb `admin: true` és el d'en Xavi).
- Idealista i yaencontre donen un 403 des del núvol. Fotocasa i habitaclia sí que responen des del núvol amb `curl` i un User-Agent de navegador, i tenen el mateix inventari.
- Idealista funciona al navegador integrat. Habitaclia té un mur de galetes. A yaencontre, la llista completa de fotos, plànols i vídeos és a les dades de l'anunci un cop carregat. A fotocasa, és al camp `multimedias` de l'HTML.
- Si hi ha un pis nou o una baixada de preu per a en Xavi: s'envia una notificació al mòbil i un missatge «🔔 Pis nou» amb l'enllaç `https://mrxcolome.github.io/buscador-pisos/#ID`. Els altres usuaris veuen l'etiqueta «NOU» a l'app.
- La sessió de treball també pot fer servir l'ordinador per a feines puntuals: `list_computer_folders` i `request_computer_folder` amb la carpeta `claude_remote` (a l'app de l'ordinador ha d'estar activat «Let cloud sessions use this computer»).

## Login i sincronització (Firebase)
- El projecte Firebase `flat-hunter-c0c3e` és d'en Xavi. La configuració és a `firebase-config.js` i no és secreta.
- `GOOGLE_CLIENT_ID` = `787489462285-a51qt4qk51s6ggbgpqh0b0b08qvq5tcg.apps.googleusercontent.com`. L'origen autoritzat és `https://mrxcolome.github.io` i l'URI de redirecció és `https://mrxcolome.github.io/buscador-pisos/`. Es gestionen a Google Cloud Console → Credencials → «Web client (auto created by Google Service)».
- **L'entrada es fa per redirecció OAuth** (`response_type=token` → `#access_token` → `signInWithCredential`). Al Chrome d'en Xavi les finestres emergents (signInWithPopup i GIS) no tornen a la web i acaben a `github.io/#https://…`: no hi tornis.
- Documents de Firestore (regles a `firestore.rules`):
  - `users/{uid}` = `{estado, notes, compartit, actualitzat}`: privat del compte i de qui el comparteix. `compartit` és la llista d'adreces amb qui es comparteix.
  - `compartits/{adreça}` = `{uid, nom}`: el compte `uid` es comparteix amb aquesta adreça. Qui entra amb aquesta adreça fa servir `users/{uid}` i `cerques/{uid}` en lloc dels seus. Per deixar de compartir s'hi posa `uid: null` (el bundle no té `deleteDoc`).
  - `registre/{adreça}` = `{nom, primer, darrer, dies, dia, favs, desc, valorats, comentaris, criteris, compartit, de}`: activitat de cada persona. L'escriu ella mateixa en entrar (com a molt cada 10 minuts) i només la llegeix l'administrador. El panell llegeix els documents un per un a partir de la llista de convidats i dels `compartit`, perquè el bundle no pot llistar col·leccions.
  - `cerques/{uid}` = `{json, actualitzat[, admin]}`: els criteris de l'usuari com a text JSON (Firestore no admet llistes dins de llistes). **Lectura oberta i anònima**, perquè la recerca diària no té cap clau; només hi escriu el seu usuari.
  - `config/acces` = `{emails: […]}`: les adreces convidades. Només el llegeix i l'escriu l'administrador; l'app sap que ets administrador perquè el pots llegir.
- Un compte no convidat rep un `permission-denied` en llegir `users/{uid}`: la pantalla d'entrada li diu que no té accés i tanca la sessió.
- Si en llegir `cerques/{uid}` hi ha `permission-denied`, vol dir que encara hi ha les regles antigues: l'app continua com abans i els criteris només es desen al dispositiu.
- `estado[id]` és `'fav'` o `'desc'`. `notes[id]` és `{stars 0–5, txt}`. El primer cop a cada dispositiu s'ajunten les dades locals i les del núvol (`pisos.syncUid`). Si entra un altre usuari al mateix dispositiu o es tanca la sessió, les dades locals s'esborren. Les dades es tornen a llegir quan es torna a la pestanya.
- **Sincronització a tres bandes**: com que un compte el poden fer servir dues persones alhora, abans de desar es llegeix el núvol i només s'hi apliquen els canvis locals fets des de l'última sincronització (`pisos.base`), pis per pis. Els criteris són un sol document: val l'últim que es desa.
- Si en llegir `compartits/{adreça}` o `registre` hi ha `permission-denied`, vol dir que hi ha unes regles anteriors: l'app continua sense comptes compartits ni registre.
- El primer cop, l'administrador puja al núvol els criteris que ja tenia. Un usuari sense document a `cerques` queda en estat «sense criteris» (`pisos.buit`): se li obre «Criteris de recerca» amb una benvinguda i, si la tanca, la llista només mostra el botó «Definir els criteris».
- Pantalla d'entrada (`#splash`): mostra el logo, «L'aplicació que et troba el pis que estàs buscant.» i el botó «Entrar amb Google». Cal iniciar sessió; `sessionStorage pisos.skipLogin=1` la salta, només per a les proves.
- `localStorage` fa servir el prefix `pisos.`: estado, notes, base, crit, critQuan, critDirty, buit, admin, barris, inst, hipo, syncUid.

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
  - Botó «Descartar» / «Recuperar el pis» al costat dels altres botons d'acció. Un pis descartat (`estado[id]='desc'`) no s'amaga: es veu apagat (opacitat i foto en gris) a la llista i al mapa, amb l'etiqueta «DESCARTAT». Preferit i descartat són excloents.
- Ordre de la llista, sempre: preferits, nous, la resta, «FORA DE CRITERI» i, al final, els descartats. Dins de cada grup, per data i després per preu.
- El preu i les etiquetes («NOU», «DESCARTAT», «FORA DE CRITERI») van en una línia flexible (`.rp` a la llista, `.fpr` a la fitxa): si no hi caben, salta l'etiqueta sencera, mai el «€».
- El mapa principal és només de consulta. La zona es dibuixa a «Criteris de recerca», amb el mapa a pantalla completa i noms de carrer.
- Capa «€/m² per barri»: amaga els pisos i manté el zoom. Les etiquetes són negres i sense halo.

## Proves locals
Es fa servir Playwright, que ja està instal·lat. Serveix el repo amb `python3 -m http.server`, avorta les peticions externes, posa `sessionStorage pisos.skipLogin=1` per saltar la pantalla d'entrada, i comprova que no hi hagi errors de JS a escriptori, a escriptori fosc i a mòbil.

Per provar res que toqui usuaris, criteris o sincronització, executa `node proves/usuaris.js` amb el servidor al port 8765. Substitueix `firebase.js` per `proves/firebase-simulat.js`, que imita les regles, i comprova l'administrador, una convidada, un no convidat, el canvi d'usuari, el compte compartit i el panell d'usuaris.
