// Comptes d'usuari (Entrar amb Google + Firestore). Cada persona convidada té:
//   users/{uid}   = {estado:{}, notes:{}, actualitzat}   preferits, valoracions i comentaris (privat)
//   cerques/{uid} = {json, actualitzat[, admin]}         els seus criteris de recerca, que llegeix la recerca diària
// config/acces = {emails:[...]} és la llista de convidats; només la veu i la canvia l'administrador (regles a firestore.rules).
const FH = window.FH;
const cfg = window.FIREBASE_CONFIG;
const btn = document.getElementById('bUser');
const $ = id => document.getElementById(id);
const denegat = e => e && e.code === 'permission-denied';
if (cfg && FH && btn) init().catch(e => { console.error(e); FH.splash(false); FH.toast('No s\'ha pogut connectar la sincronització'); });

async function init() {
  const fb = await import('./firebase.js');
  const app = fb.initializeApp(cfg);
  const auth = fb.getAuth(app);
  const db = fb.getFirestore(app);
  await fb.setPersistence(auth, fb.browserLocalPersistence);
  btn.hidden = false;
  let user = null, timer = null, writing = Promise.resolve(), lastJSON = '';
  const ref = () => fb.doc(db, 'users', user.uid);
  const cref = () => fb.doc(db, 'cerques', user.uid);
  const aref = fb.doc(db, 'config', 'acces');
  let admin = false, convidats = [], critOk = false; // critOk: les regles noves ja hi són i es poden sincronitzar els criteris
  const snapshot = () => { const s = FH.getState(); return { estado: s.estado, notes: s.notes }; };

  async function push() {
    if (!user) return;
    const d = snapshot(), j = JSON.stringify(d);
    if (j === lastJSON) return;
    writing = fb.setDoc(ref(), { ...d, actualitzat: new Date().toISOString() });
    try { await writing; lastJSON = j; FH.syncState('ok'); } catch (e) { console.error(e); FH.syncState('err'); }
  }
  async function pull(merge) {
    if (!user) return;
    await writing.catch(() => {});
    const s = await fb.getDoc(ref());
    const r = s.exists() ? s.data() : { estado: {}, notes: {} };
    if (merge) {
      // Primer inici de sessió en aquest dispositiu: ajunta el que hi havia aquí amb el del núvol.
      const l = snapshot(), notes = { ...(r.notes || {}) };
      for (const [id, n] of Object.entries(l.notes)) {
        const o = notes[id] || {};
        notes[id] = { stars: o.stars || n.stars || 0, txt: o.txt && n.txt && o.txt !== n.txt && !o.txt.includes(n.txt) ? o.txt + '\n' + n.txt : (o.txt || n.txt || '') };
      }
      FH.applyRemote({ estado: { ...l.estado, ...(r.estado || {}) }, notes });
      await push();
    } else {
      lastJSON = JSON.stringify({ estado: r.estado || {}, notes: r.notes || {} });
      FH.applyRemote({ estado: r.estado || {}, notes: r.notes || {} });
    }
  }

  // ---- Criteris de recerca de l'usuari ----
  const DIRTY = 'pisos.critDirty'; // hi ha un canvi local que encara no ha arribat al núvol
  async function pushCrit() {
    if (!user || !critOk) return;
    const d = { json: JSON.stringify(FH.getCrit()), actualitzat: new Date().toISOString() };
    if (admin) d.admin = true; // la recerca diària sap quina és la cerca de l'administrador (per a les alertes)
    try { await fb.setDoc(cref(), d); localStorage.removeItem(DIRTY); localStorage.setItem('pisos.critQuan', JSON.stringify(d.actualitzat)); FH.syncState('ok'); }
    catch (e) { console.error(e); FH.syncState('err'); FH.toast('No s\'han pogut desar els criteris al núvol'); }
  }
  // Llegeix els criteris del núvol. La primera vegada: l'administrador hi puja els que ja tenia; la resta de persones els han de definir.
  async function pullCrit(inici) {
    if (!user) return;
    let s;
    try { s = await fb.getDoc(cref()); critOk = true; }
    catch (e) { if (denegat(e)) { critOk = false; return; } throw e; } // regles antigues: tot continua com abans
    if (inici) {
      try { const a = await fb.getDoc(aref); admin = true; convidats = (a.exists() && a.data().emails) || []; }
      catch (e) { if (!denegat(e)) throw e; admin = false; }
      FH.setAdmin(admin);
    }
    if (localStorage.getItem(DIRTY)) return pushCrit();
    if (s.exists()) {
      let c = null; try { c = JSON.parse(s.data().json); } catch {}
      if (c) FH.applyCrit(c, s.data().actualitzat || null);
      if (admin && !s.data().admin) await pushCrit();
    } else if (admin) await pushCrit();
    else { FH.senseCrit(); if (inici) setTimeout(FH.benvinguda, 60); } // usuari nou: tot buit; la benvinguda, quan ja s'ha tret la pantalla d'entrada
  }
  addEventListener('fh:crit', () => { localStorage.setItem(DIRTY, '1'); if (!user) return; critOk ? pushCrit() : FH.toast('Criteris desats només en aquest dispositiu'); });

  // ---- Sessió ----
  const msg = t => { const m = $('splMsg'); m.textContent = t || ''; m.hidden = !t; };
  const go = $('splGo'), goHTML = go.innerHTML;
  const carregant = on => { go.disabled = on; if (on) go.textContent = 'Carregant…'; else go.innerHTML = goHTML; };
  fb.getRedirectResult(auth).catch(e => console.error(e));
  fb.onAuthStateChanged(auth, async u => {
    user = u; admin = false; critOk = false; lastJSON = '';
    FH.setUser(u ? { nom: u.displayName || u.email, foto: u.photoURL } : null);
    if (!u) { carregant(false); FH.splash(!sessionStorage.getItem('pisos.skipLogin')); return; }
    const k = 'pisos.syncUid', abans = localStorage.getItem(k), first = abans !== u.uid;
    if (abans && first) FH.reset(); // un altre usuari en aquest dispositiu: no s'han de barrejar les dades
    // El primer cop en aquest dispositiu, la pantalla d'entrada es manté fins que se sap si el compte té accés
    if (first) { msg(''); carregant(true); FH.splash(true); } else FH.splash(false);
    try {
      await pull(first && !abans);
      await pullCrit(true);
      localStorage.setItem(k, u.uid); FH.syncState('ok'); FH.splash(false); carregant(false);
    } catch (e) {
      console.error(e);
      if (denegat(e)) { // el compte no és a la llista de convidats
        const qui = u.email || 'Aquest compte';
        await fb.signOut(auth).catch(() => {});
        msg(qui + ' no té accés al Flat-Hunter. Demana que et convidin amb aquesta adreça.');
        return;
      }
      FH.splash(false); carregant(false); FH.syncState('err'); FH.toast('No s\'han pogut llegir les dades del núvol');
    }
  });

  addEventListener('fh:changed', () => { clearTimeout(timer); timer = setTimeout(push, 600); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (localStorage.getItem('pisos.syncUid') === (user && user.uid)) pull(false).then(() => pullCrit(false)).catch(() => {}); }
    else { clearTimeout(timer); push(); }
  });

  // ---- El meu compte: tancar la sessió i, per a l'administrador, la llista de persones convidades ----
  const dUser = $('dUser');
  const pinta = () => {
    $('uLlista').innerHTML = '';
    if (!convidats.length) { const li = document.createElement('li'); li.className = 'buit'; li.textContent = 'Encara no has convidat ningú.'; $('uLlista').appendChild(li); }
    convidats.forEach(m => {
      const li = document.createElement('li'), b = document.createElement('button');
      li.append(m); b.type = 'button'; b.textContent = 'Treure'; b.setAttribute('aria-label', 'Treure ' + m);
      b.onclick = () => desaConvidats(convidats.filter(x => x !== m), m + ' ja no té accés');
      li.appendChild(b); $('uLlista').appendChild(li);
    });
  };
  async function desaConvidats(llista, text) {
    try { await fb.setDoc(aref, { emails: llista, actualitzat: new Date().toISOString() }); convidats = llista; pinta(); FH.toast(text); return true; }
    catch (e) { console.error(e); FH.toast('No s\'ha pogut desar la llista de convidats'); return false; }
  }
  $('uForm').addEventListener('submit', async e => {
    e.preventDefault();
    const m = $('uMail').value.trim().toLowerCase();
    if (!m) return;
    if (m === (user.email || '').toLowerCase() || convidats.includes(m)) { FH.toast('Aquesta adreça ja té accés'); return; }
    if (await desaConvidats([...convidats, m], 'Convidat: ja pot entrar amb ' + m)) $('uMail').value = '';
  });
  $('uX').onclick = () => dUser.close();
  $('uOut').onclick = async () => {
    dUser.close(); clearTimeout(timer);
    await push(); if (localStorage.getItem(DIRTY)) await pushCrit();
    FH.reset(); await fb.signOut(auth); FH.toast('Sessió tancada');
  };
  btn.addEventListener('click', () => {
    if (!user) return login();
    $('uQui').textContent = 'Sessió iniciada com a ' + [user.displayName, user.email].filter(Boolean).join(' · ');
    $('uAdm').hidden = !admin; if (admin) pinta();
    dUser.showModal();
  });
  go.addEventListener('click', login); go.disabled = false;

  // Entrar amb Google anant a la pàgina de Google i tornant (sense finestres emergents, que alguns
  // navegadors no deixen tornar). Google retorna el token a l'adreça (#access_token=...).
  const ret = JSON.parse(sessionStorage.getItem('pisos.oauth') || 'null');
  sessionStorage.removeItem('pisos.oauth');
  if (ret) {
    const st = sessionStorage.getItem('pisos.oauthState'); sessionStorage.removeItem('pisos.oauthState');
    if (ret.t && ret.s && ret.s === st) {
      carregant(true); FH.splash(true);
      fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(null, ret.t))
        .catch(e => { console.error(e); FH.toast('No s\'ha pogut iniciar la sessió'); carregant(false); FH.splash(true); });
    } else if (ret.e && ret.e !== 'access_denied') FH.toast('Google ha retornat un error: ' + ret.e);
  }
  async function login() {
    if (window.GOOGLE_CLIENT_ID) {
      const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem('pisos.oauthState', state);
      const q = new URLSearchParams({ client_id: window.GOOGLE_CLIENT_ID, redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ''), response_type: 'token', scope: 'openid email profile', prompt: 'select_account', include_granted_scopes: 'true', state });
      location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
      return;
    }
    const prov = new fb.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    try { await fb.signInWithPopup(auth, prov); FH.toast('Sessió iniciada: ara es sincronitza entre dispositius'); }
    catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return fb.signInWithRedirect(auth, prov);
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') { console.error(e); FH.toast('No s\'ha pogut iniciar la sessió'); }
    }
  }
}
