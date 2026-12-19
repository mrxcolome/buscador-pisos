// Sincronització de preferits, valoracions i comentaris entre dispositius (Entrar amb Google + Firestore).
// Cada usuari té un sol document users/{uid} = {estado:{}, notes:{}, actualitzat}.
const FH = window.FH;
const cfg = window.FIREBASE_CONFIG;
const btn = document.getElementById('bUser');
const skip = document.getElementById('splSkip');
if (skip) skip.onclick = () => { sessionStorage.setItem('pisos.skipLogin', '1'); FH && FH.splash(false); };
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

  fb.getRedirectResult(auth).catch(e => console.error(e));
  fb.onAuthStateChanged(auth, async u => {
    user = u;
    FH.setUser(u ? { nom: u.displayName || u.email, foto: u.photoURL } : null);
    FH.splash(!u && !sessionStorage.getItem('pisos.skipLogin'));
    if (!u) return;
    const k = 'pisos.syncUid';
    const first = localStorage.getItem(k) !== u.uid;
    try { await pull(first); localStorage.setItem(k, u.uid); FH.syncState('ok'); }
    catch (e) { console.error(e); FH.syncState('err'); FH.toast('No s\'han pogut llegir les dades del núvol'); }
  });

  addEventListener('fh:changed', () => { clearTimeout(timer); timer = setTimeout(push, 600); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(false).catch(() => {}); else { clearTimeout(timer); push(); } });

  btn.addEventListener('click', async () => {
    if (user) {
      if (confirm('Tens la sessió iniciada com a ' + (user.displayName || user.email) + '.\nVols tancar la sessió en aquest dispositiu?')) {
        await push(); await fb.signOut(auth); localStorage.removeItem('pisos.syncUid'); FH.toast('Sessió tancada');
      }
      return;
    }
    login();
  });
  const go = document.getElementById('splGo'); go.addEventListener('click', login); go.disabled = false;

  // Entrar amb el client de Google (accounts.google.com): no depèn de la finestra de firebaseapp.com,
  // que alguns navegadors deixen penjada. Si no hi ha client_id, es fa servir la finestra de Firebase.
  let tokenClient = null;
  function gis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise((ok, ko) => { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); });
  }
  if (window.GOOGLE_CLIENT_ID) gis().catch(() => {});
  async function login() {
    if (window.GOOGLE_CLIENT_ID) {
      try {
        await gis();
        tokenClient = tokenClient || google.accounts.oauth2.initTokenClient({
          client_id: window.GOOGLE_CLIENT_ID, scope: 'openid email profile', prompt: 'select_account',
          callback: async r => {
            if (r.error || !r.access_token) { if (r.error !== 'access_denied') FH.toast('No s\'ha pogut iniciar la sessió'); return; }
            try { await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(null, r.access_token)); FH.toast('Sessió iniciada: ara es sincronitza entre dispositius'); }
            catch (e) { console.error(e); FH.toast('No s\'ha pogut iniciar la sessió'); }
          },
          error_callback: e => { if (e && e.type !== 'popup_closed') { console.error(e); FH.toast('No s\'ha pogut obrir la finestra de Google'); } }
        });
        tokenClient.requestAccessToken();
        return;
      } catch (e) { console.error(e); }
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
