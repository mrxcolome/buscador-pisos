// Firebase simulat: base de dades a localStorage (__db), usuari a localStorage (__user), regles a __rules ('old'|'new')
const ADMIN='xavi@example.com';
const db=()=>JSON.parse(localStorage.getItem('__db')||'{}'), save=d=>localStorage.setItem('__db',JSON.stringify(d));
const usr=()=>JSON.parse(localStorage.getItem('__user')||'null');
const deny=()=>Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'});
function ok(op,path,data){const u=usr(),[col,id]=path.split('/'),d=db();
  if((localStorage.getItem('__rules')||'new')==='old')return col==='users'&&u&&u.uid===id;
  const admin=!!u&&u.email===ADMIN,acc=d['config/acces'],conv=!!u&&(admin||(!!acc&&(acc.emails||[]).includes(u.email)));
  if(col==='users')return !!u&&u.uid===id&&conv;
  if(col==='cerques')return op==='read'?true:(!!u&&u.uid===id&&conv&&Object.keys(data).every(k=>['json','actualitzat','admin'].includes(k))&&typeof data.json==='string'&&(!('admin' in data)||admin));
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
