// Comptes d'usuari (Entrar amb Google + Firestore). Cada compte té:
//   users/{uid}   = {estado:{}, notes:{}, compartit:[adreces], actualitzat}   preferits, valoracions i comentaris (privat)
//   cerques/{uid} = {json, actualitzat[, admin]}                              els criteris de recerca, que llegeix la recerca diària
// config/acces = {emails:[...]} és la llista de convidats; només la veu i la canvia l'administrador.
// compartits/{adreça} = {uid, nom}: el compte {uid} es comparteix amb aquesta adreça (la parella, per exemple).
//   Qui entra amb aquesta adreça fa servir els documents de {uid}: mateixos criteris, preferits, valoracions i comentaris.
// registre/{adreça} = {nom, primer, darrer, dies, favs, desc, valorats, comentaris, criteris, compartit, de}: activitat de cada persona.
//   L'escriu cadascú en entrar i només la pot llegir l'administrador (panell «Usuaris»).
// Les regles són a firestore.rules.
const FH = window.FH;
const cfg = window.FIREBASE_CONFIG;
const btn = document.getElementById('bUser');
const $ = id => document.getElementById(id);
const denegat = e => e && e.code === 'permission-denied';
// JSON amb les claus ordenades, per comparar dades sense que l'ordre de les claus hi influeixi
const J = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);
if (cfg && FH && btn) init().catch(e => { console.error(e); FH.splash(false); FH.toast('No s\'ha pogut connectar la sincronització'); });

async function init() {
  const fb = await import('./firebase.js');
  const app = fb.initializeApp(cfg);
  const auth = fb.getAuth(app);
  const db = fb.getFirestore(app);
  await fb.setPersistence(auth, fb.browserLocalPersistence);
  btn.hidden = false;
  let user = null, timer = null;
  let owner = null, deQui = null;     // owner: uid del compte que es fa servir (el propi, o el que algú comparteix amb mi); deQui: nom de qui el comparteix
  let admin = false, ownerAdmin = false, convidats = [], compartit = [];
  let critOk = false;                 // les regles noves ja hi són i es poden sincronitzar els criteris
  const ref = () => fb.doc(db, 'users', owner);
  const cref = () => fb.doc(db, 'cerques', owner);
  const aref = fb.doc(db, 'config', 'acces');
  const sref = m => fb.doc(db, 'compartits', m);
  const adreca = () => (user.email || '').toLowerCase();
  const snapshot = () => { const s = FH.getState(); return { estado: s.estado, notes: s.notes }; };

  // ---- Preferits, valoracions i comentaris ----
  // Un compte el poden fer servir dues persones alhora: abans de desar es llegeix el núvol i s'hi ajunten només els canvis fets aquí
  // des de l'última sincronització (base), perquè ningú trepitgi els canvis de l'altre.
  const BASE = 'pisos.base';
  const llegeixBase = () => { try { const b = JSON.parse(localStorage.getItem(BASE)); return b && b.o === owner ? b : null; } catch { return null; } };
  const desaBase = m => { try { localStorage.setItem(BASE, J({ o: owner, estado: m.estado, notes: m.notes })); } catch {} };
  const ajunta = (b, l, r) => { // per a cada pis: si aquí ha canviat, val el d'aquí; si no, el del núvol
    const out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) { const v = J(l[k]) !== J(b[k]) ? l[k] : r[k]; if (v !== undefined) out[k] = v; }
    return out;
  };
  let cua = Promise.resolve();
  const sincronitza = primer => (cua = cua.catch(() => {}).then(() => sinc(primer)));
  async function sinc(primer) {
    if (!user) return;
    const s = await fb.getDoc(ref());
    const d = s.exists() ? s.data() : {};
    const r = { estado: d.estado || {}, notes: d.notes || {} };
    if (owner === user.uid || Array.isArray(d.compartit)) compartit = d.compartit || [];
    const l = snapshot();
    let m;
    if (primer) {
      // Primer inici de sessió en aquest dispositiu: ajunta el que hi havia aquí amb el del núvol.
      const notes = { ...r.notes };
      for (const [id, n] of Object.entries(l.notes)) {
        const o = notes[id] || {};
        notes[id] = { stars: o.stars || n.stars || 0, txt: o.txt && n.txt && o.txt !== n.txt && !o.txt.includes(n.txt) ? o.txt + '\n' + n.txt : (o.txt || n.txt || '') };
      }
      m = { estado: { ...l.estado, ...r.estado }, notes };
    } else {
      const b = llegeixBase() || l; // sense base (primer cop amb aquesta versió o amb aquest compte): val el núvol
      m = { estado: ajunta(b.estado, l.estado, r.estado), notes: ajunta(b.notes, l.notes, r.notes) };
    }
    if (J(m) !== J(r) || !s.exists()) await fb.setDoc(ref(), { ...m, compartit, actualitzat: new Date().toISOString() });
    if (J(snapshot()) !== J(l)) { clearTimeout(timer); timer = setTimeout(desa, 300); return; } // ha canviat mentre es desava: es torna a fer
    if (J(m) !== J(l)) FH.applyRemote(m);
    desaBase(m);
  }
  const desa = () => sincronitza(false).then(() => FH.syncState('ok'), e => { console.error(e); FH.syncState('err'); });

  // ---- Criteris de recerca ----
  const DIRTY = 'pisos.critDirty'; // hi ha un canvi local que encara no ha arribat al núvol
  async function pushCrit() {
    if (!user || !critOk) return;
    const d = { json: JSON.stringify(FH.getCrit()), actualitzat: new Date().toISOString() };
    if (admin || ownerAdmin) d.admin = true; // la recerca diària sap quina és la cerca de l'administrador (per a les alertes)
    try { await fb.setDoc(cref(), d); localStorage.removeItem(DIRTY); localStorage.setItem('pisos.critQuan', J(d.actualitzat)); FH.syncState('ok'); }
    catch (e) { console.error(e); FH.syncState('err'); FH.toast('No s\'han pogut desar els criteris al núvol'); }
  }
  // Llegeix els criteris del núvol. La primera vegada: l'administrador hi puja els que ja tenia; la resta de persones els han de definir.
  async function pullCrit(inici) {
    if (!user) return;
    let s;
    try { s = await fb.getDoc(cref()); critOk = true; }
    catch (e) { if (denegat(e)) { critOk = false; return; } throw e; } // regles antigues: tot continua com abans
    ownerAdmin = owner !== user.uid && s.exists() && s.data().admin === true;
    if (inici) {
      try { const a = await fb.getDoc(aref); admin = true; convidats = (a.exists() && a.data().emails) || []; }
      catch (e) { if (!denegat(e)) throw e; admin = false; }
    }
    FH.setAdmin(admin || ownerAdmin); // qui comparteix el compte de l'administrador veu el mateix que ell
    if (localStorage.getItem(DIRTY)) return pushCrit();
    if (s.exists()) {
      let c = null; try { c = JSON.parse(s.data().json); } catch {}
      if (c) FH.applyCrit(c, s.data().actualitzat || null);
      if (admin && !s.data().admin) await pushCrit();
    } else if (admin) await pushCrit();
    else { FH.senseCrit(); if (inici) setTimeout(FH.benvinguda, 60); } // usuari nou: tot buit; la benvinguda, quan ja s'ha tret la pantalla d'entrada
  }
  addEventListener('fh:crit', () => { localStorage.setItem(DIRTY, '1'); if (!user) return; critOk ? pushCrit().then(() => registra(true)) : FH.toast('Criteris desats només en aquest dispositiu'); });

  // ---- Sessió ----
  const msg = t => { const m = $('splMsg'); m.textContent = t || ''; m.hidden = !t; };
  const go = $('splGo'), goHTML = go.innerHTML;
  const carregant = on => { go.disabled = on; if (on) go.textContent = 'Carregant…'; else go.innerHTML = goHTML; };
  fb.getRedirectResult(auth).catch(e => console.error(e));
  fb.onAuthStateChanged(auth, async u => {
    user = u; admin = false; ownerAdmin = false; critOk = false; owner = u ? u.uid : null; deQui = null; compartit = [];
    FH.setUser(u ? { nom: u.displayName || u.email, foto: u.photoURL } : null);
    if (!u) { carregant(false); FH.splash(!sessionStorage.getItem('pisos.skipLogin')); return; }
    const k = 'pisos.syncUid', abans = localStorage.getItem(k), first = abans !== u.uid;
    if (abans && first) FH.reset(); // un altre usuari en aquest dispositiu: no s'han de barrejar les dades
    // El primer cop en aquest dispositiu, la pantalla d'entrada es manté fins que se sap si el compte té accés
    if (first) { msg(''); carregant(true); FH.splash(true); } else FH.splash(false);
    try {
      // Algú comparteix el seu compte amb aquesta adreça? Llavors es fan servir les seves dades.
      try { const c = await fb.getDoc(sref(adreca())); if (c.exists() && c.data().uid) { owner = c.data().uid; deQui = c.data().nom || ''; } }
      catch (e) { if (!denegat(e)) throw e; } // regles antigues: sense comptes compartits
      await sincronitza(first && !abans);
      await pullCrit(true);
      localStorage.setItem(k, u.uid); FH.syncState('ok'); FH.splash(false); carregant(false);
      registra();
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

  // ---- Registre d'activitat (per al panell de l'administrador) ----
  const rref = m => fb.doc(db, 'registre', m);
  const avui = () => new Date().toLocaleDateString('sv');
  async function registra(forca) {
    if (!user || !critOk || !user.email) return;
    try {
      const s = await fb.getDoc(rref(adreca())), a = s.exists() ? s.data() : {}, ara = new Date().toISOString();
      if (forca !== true && a.darrer && Date.now() - new Date(a.darrer) < 10 * 60e3) return; // com a molt un apunt cada 10 minuts, si no ha canviat res important
      const l = snapshot(), est = Object.values(l.estado), nts = Object.values(l.notes);
      await fb.setDoc(rref(adreca()), {
        nom: user.displayName || '', primer: a.primer || ara, darrer: ara,
        dies: (a.dies || 0) + (a.dia === avui() ? 0 : 1), dia: avui(),
        favs: est.filter(x => x === 'fav').length, desc: est.filter(x => x === 'desc').length,
        valorats: nts.filter(n => n && n.stars).length, comentaris: nts.filter(n => n && n.txt).length,
        criteris: localStorage.getItem('pisos.buit') !== '1',
        compartit: owner === user.uid ? compartit : [], de: owner === user.uid ? null : (deQui || 'una altra persona'),
      });
    } catch (e) { if (!denegat(e)) console.error(e); } // amb les regles antigues no hi ha registre
  }

  const llest = () => !!user && localStorage.getItem('pisos.syncUid') === user.uid; // ja s'ha fet la primera càrrega
  addEventListener('fh:changed', () => { if (!llest()) return; clearTimeout(timer); timer = setTimeout(desa, 600); });
  document.addEventListener('visibilitychange', () => {
    if (!llest()) return;
    clearTimeout(timer);
    if (document.visibilityState === 'visible') sincronitza(false).then(() => pullCrit(false)).then(() => registra()).catch(() => {});
    else desa();
  });

  // ---- El meu compte: tancar la sessió, compartir el compte i, per a l'administrador, la llista de persones convidades ----
  const dUser = $('dUser');
  const llista = (ul, items, buit, treu) => {
    ul.innerHTML = '';
    if (!items.length) { const li = document.createElement('li'); li.className = 'buit'; li.textContent = buit; ul.appendChild(li); }
    items.forEach(m => {
      const li = document.createElement('li'), b = document.createElement('button');
      li.append(m); b.type = 'button'; b.textContent = 'Treure'; b.setAttribute('aria-label', 'Treure ' + m);
      b.onclick = () => treu(m); li.appendChild(b); ul.appendChild(li);
    });
  };
  const pinta = () => llista($('uLlista'), convidats, 'Encara no has convidat ningú.', m => desaConvidats(convidats.filter(x => x !== m), m + ' ja no té accés'));
  async function desaConvidats(nova, text) {
    try { await fb.setDoc(aref, { emails: nova, actualitzat: new Date().toISOString() }); convidats = nova; pinta(); FH.toast(text); return true; }
    catch (e) { console.error(e); FH.toast('No s\'ha pogut desar la llista de convidats'); return false; }
  }
  $('uForm').addEventListener('submit', async e => {
    e.preventDefault();
    const m = $('uMail').value.trim().toLowerCase();
    if (!m) return;
    if (m === adreca() || convidats.includes(m)) { FH.toast('Aquesta adreça ja té accés'); return; }
    if (await desaConvidats([...convidats, m], 'Convidat: ja pot entrar amb ' + m)) $('uMail').value = '';
  });

  // Compartir el compte: l'altra persona entra amb el seu Google i veu i canvia el mateix que jo
  const pintaComp = () => llista($('uCLlista'), compartit, 'No comparteixes el compte amb ningú.', m => desaCompartit(m, false));
  async function desaCompartit(m, afegir) {
    try {
      await fb.setDoc(sref(m), afegir ? { uid: user.uid, nom: user.displayName || user.email || '' } : { uid: null });
      compartit = afegir ? [...compartit, m] : compartit.filter(x => x !== m);
      await fb.setDoc(ref(), { ...snapshot(), compartit, actualitzat: new Date().toISOString() });
      pintaComp(); registra(true); FH.toast(afegir ? 'Compte compartit amb ' + m : m + ' ja no comparteix el teu compte'); return true;
    } catch (e) {
      console.error(e);
      FH.toast(denegat(e) && afegir ? 'No es pot: aquesta adreça ja comparteix un altre compte' : 'No s\'ha pogut desar'); return false;
    }
  }
  $('uCForm').addEventListener('submit', async e => {
    e.preventDefault();
    const m = $('uCMail').value.trim().toLowerCase();
    if (!m) return;
    if (m === adreca()) { FH.toast('Aquesta és la teva adreça'); return; }
    if (compartit.includes(m)) { FH.toast('Ja comparteixes el compte amb aquesta adreça'); return; }
    await sincronitza(false).catch(() => {}); // el que hi hagi pendent, abans de tocar el document
    if (await desaCompartit(m, true)) $('uCMail').value = '';
  });

  // Panell de l'administrador: qui té accés, quan ha entrat per última vegada i què hi ha fet
  const quan = d => new Date(d).toLocaleString('ca-ES', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const n = (k, u, p) => k + ' ' + (k === 1 ? u : p);
  async function obreUsuaris() {
    const ul = $('sLlista'); ul.innerHTML = ''; $('sRes').textContent = 'Carregant…'; dUser.close(); $('dStats').showModal();
    const vist = new Map(), pend = [adreca(), ...convidats, ...compartit];
    try {
      while (pend.length) {
        const m = pend.shift(); if (vist.has(m)) continue;
        const s = await fb.getDoc(rref(m)), d = s.exists() ? s.data() : null;
        vist.set(m, d); if (d) pend.push(...(d.compartit || []));
      }
    } catch (e) { console.error(e); $('sRes').textContent = 'No s\'ha pogut llegir l\'activitat dels usuaris.'; return; }
    const files = [...vist].sort((a, b) => String((b[1] || {}).darrer || '').localeCompare(String((a[1] || {}).darrer || '')));
    const actius = files.filter(([, d]) => d && Date.now() - new Date(d.darrer) < 7 * 864e5).length;
    $('sRes').textContent = n(files.length, 'persona', 'persones') + ' amb accés · ' + (actius === 1 ? '1 ha entrat' : actius + ' han entrat') + ' els últims 7 dies';
    for (const [m, d] of files) {
      const li = document.createElement('li'), cap = document.createElement('div'), b = document.createElement('b'), em = document.createElement('span');
      cap.className = 'sn'; b.textContent = (d && d.nom) || m; em.textContent = d && d.nom ? m : ''; cap.append(b, em); li.appendChild(cap);
      const p = t => { const e = document.createElement('p'); e.textContent = t; li.appendChild(e); };
      if (!d) p('Encara no ha entrat.');
      else {
        p('Darrer accés: ' + quan(d.darrer) + ' · ' + n(d.dies || 1, 'dia d\'ús', 'dies d\'ús') + ' des del ' + new Date(d.primer).toLocaleDateString('ca-ES'));
        p([n(d.favs || 0, 'preferit', 'preferits'), n(d.desc || 0, 'descartat', 'descartats'), n(d.valorats || 0, 'valoració', 'valoracions'), n(d.comentaris || 0, 'comentari', 'comentaris')].join(' · '));
      }
      const tags = [m === adreca() && 'Administrador', d && d.de && 'Comparteix el compte de ' + d.de, d && (d.compartit || []).length && 'Comparteix el seu compte', d && !d.criteris && 'Sense criteris'].filter(Boolean);
      if (tags.length) { const t = document.createElement('div'); t.className = 'st'; tags.forEach(x => { const i = document.createElement('i'); i.textContent = x; t.appendChild(i); }); li.appendChild(t); }
      ul.appendChild(li);
    }
  }
  $('uStats').onclick = () => registra(true).then(obreUsuaris);
  $('sX').onclick = () => $('dStats').close();

  $('uX').onclick = () => dUser.close();
  $('uOut').onclick = async () => {
    dUser.close(); clearTimeout(timer);
    await sincronitza(false).catch(() => {}); if (localStorage.getItem(DIRTY)) await pushCrit();
    FH.reset(); localStorage.removeItem(BASE); await fb.signOut(auth); FH.toast('Sessió tancada');
  };
  btn.addEventListener('click', () => {
    if (!user) return login();
    $('uQui').textContent = 'Sessió iniciada com a ' + [user.displayName, user.email].filter(Boolean).join(' · ');
    const convidatMeu = owner !== user.uid;
    $('uDe').hidden = !convidatMeu;
    if (convidatMeu) $('uDe').textContent = 'Comparteixes el compte ' + (deQui ? 'de ' + deQui : 'd\'una altra persona') + ': veieu i canvieu els mateixos criteris de recerca, preferits, valoracions i comentaris.';
    $('uComp').hidden = convidatMeu || !critOk; if (!$('uComp').hidden) pintaComp();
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
    try { await fb.signInWithPopup(auth, prov); }
    catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return fb.signInWithRedirect(auth, prov);
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') { console.error(e); FH.toast('No s\'ha pogut iniciar la sessió'); }
    }
  }
}
