// Firebase simulat: base de dades a localStorage (__db), usuari a localStorage (__user), regles a __rules ('old'|'new')
const ADMIN='xavi@example.com';
const db=()=>JSON.parse(localStorage.getItem('__db')||'{}'), save=d=>localStorage.setItem('__db',JSON.stringify(d));
const usr=()=>JSON.parse(localStorage.getItem('__user')||'null');
const deny=()=>Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});
const eqv=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
// Imita firestore.rules ('new'). 'v1' són les regles sense comptes compartits; 'old', les d'abans de la versió multiusuari.
function ok(op,path,data){const u=usr(),[col,id]=path.split('/'),d=db(),cur=d[path],R=localStorage.getItem('__rules')||'new';
  if(R==='old')return col==='users'&&u&&u.uid===id;
  const admin=!!u&&u.email===ADMIN,acc=d['config/acces'],conv=!!u&&(admin||(!!acc&&(acc.emails||[]).includes(u.email)));
  const propi=!!u&&u.uid===id&&conv,sh=u&&R!=='v1'?d['compartits/'+u.email]:null,comp=!!sh&&sh.uid===id;
  if(col==='users')return op==='read'?propi||comp:propi||(comp&&!!cur&&eqv(data.compartit||[],cur.compartit||[]));
  if(col==='cerques')return op==='read'?true:((propi||comp)&&Object.keys(data).every(k=>['json','actualitzat','admin'].includes(k))&&typeof data.json==='string'&&(admin||(data.admin||false)===((cur&&cur.admin)||false)));
  if(col==='compartits'){if(R==='v1')return false;if(op==='read')return !!u&&(u.email===id||(!!cur&&cur.uid===u.uid));
    return conv&&(!cur||cur.uid===null||cur.uid===u.uid)&&(data.uid===u.uid||(!!cur&&data.uid===null))}
  if(col==='registre'){if(R==='v1')return false;return op==='read'?admin||(!!u&&u.email===id):!!u&&u.email===id&&(conv||(!!sh&&sh.uid!==null))}
  if(col==='config')return admin;return false}
let cbs=[];
export const initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),browserLocalPersistence={},setPersistence=async()=>{},getRedirectResult=async()=>null;
export const doc=(_,c,id)=>({path:c+'/'+id});
export const getDoc=async r=>{await new Promise(z=>setTimeout(z,30));if(!ok('read',r.path))throw deny();const v=db()[r.path];return{exists:()=>v!==undefined,data:()=>v}};
export const setDoc=async(r,data)=>{await new Promise(z=>setTimeout(z,30));if(!ok('write',r.path,data))throw deny();const d=db();d[r.path]=JSON.parse(JSON.stringify(data));save(d)};
export const onAuthStateChanged=(_,cb)=>{cbs.push(cb);setTimeout(()=>cb(usr()),20)};
export const signOut=async()=>{localStorage.removeItem('__user');cbs.forEach(c=>c(null))};
export class GoogleAuthProvider{static credential(){return{}}setCustomParameters(){}}
export const signInWithCredential=async()=>{},signInWithPopup=async()=>{},signInWithRedirect=async()=>{};
