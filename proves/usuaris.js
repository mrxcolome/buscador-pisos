// Proves dels comptes d'usuari amb un Firebase simulat (proves/firebase-simulat.js).
// Ús: python3 -m http.server 8765 &   i després   node proves/usuaris.js   (CAPTURES=carpeta per desar-hi les captures)
const {chromium}=require('playwright');const fs=require('fs');
const BASE=process.env.BASE||'http://localhost:8765/',MOCK=fs.readFileSync(__dirname+'/firebase-simulat.js','utf8');
const localStorage_crit=v=>v;
const X={uid:'ux',email:'xavi@example.com',displayName:'Xavi'},B={uid:'ub',email:'b@example.com',displayName:'Berta'},C={uid:'uc',email:'c@example.com',displayName:'Carles'},N={uid:'un',email:'nuria@example.com',displayName:'Núria'};
let fails=0;const eq=(n,a,b)=>{const o=JSON.stringify(a)===JSON.stringify(b);if(!o)fails++;console.log((o?'  ok   ':'  FAIL ')+n+(o?'':'  → '+JSON.stringify(a)+' ≠ '+JSON.stringify(b)))};
(async()=>{
  const br=await chromium.launch();
  async function ses(name,{ls={},ss={},opts={}}={}){
    const ctx=await br.newContext({viewport:{width:1440,height:900},...opts});
    await ctx.route('**/*',r=>{const u=r.request().url();if(u.includes('/firebase.js'))return r.fulfill({contentType:'text/javascript',body:MOCK});if(u.startsWith(BASE))return r.continue();return r.abort()});
    await ctx.addInitScript(({ls,ss})=>{if(!sessionStorage.getItem('__init')){sessionStorage.setItem('__init','1');for(const k in ls)localStorage.setItem(k,typeof ls[k]==='string'?ls[k]:JSON.stringify(ls[k]));for(const k in ss)sessionStorage.setItem(k,ss[k])}},{ls,ss});
    const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(m.type()==='error'&&!/net::ERR|Failed to load resource|permissions/.test(m.text()))errs.push(m.text())});
    await pg.goto(BASE);await pg.waitForTimeout(900);
    const h={pg,ctx,errs,name,rows:()=>pg.locator('#side .row').count(),foras:()=>pg.locator('#side .row .fora').count(),db:()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('__db')||'{}')),
      splash:()=>pg.evaluate(()=>!document.getElementById('splash').hidden),shot:n=>pg.screenshot({path:(process.env.CAPTURES||require('os').tmpdir())+'/'+n+'.png'}),end:async()=>{eq(name+': sense errors de JS',errs,[]);await ctx.close()}};
    console.log(name);return h}

  // 0. Sense sessió (mode de proves)
  let s=await ses('0 sense sessió',{ss:{'pisos.skipLogin':'1'}});
  const base=await s.rows();eq('files',[base,await s.foras()],[15,3]);eq('sense pantalla d\'entrada',await s.splash(),false);await s.end();

  // 1. Xavi amb les regles antigues (abans d'enganxar les noves): tot com abans
  s=await ses('1 Xavi, regles antigues',{ls:{__user:X,__rules:'old','pisos.syncUid':'ux',__db:{'users/ux':{estado:{'id-113156276':'fav'},notes:{}}}}});
  eq('files',[await s.rows(),await s.foras()],[15,3]);eq('favorit del núvol',await s.pg.locator('.row .heart.on').count(),1);
  await s.pg.click('#bCrit');await s.pg.waitForTimeout(300);await s.pg.fill('#cPre','560000');await s.pg.click('#critForm button[type=submit]');await s.pg.waitForTimeout(300);
  eq('avís de desat local',await s.pg.locator('#toast').textContent(),'Criteris desats només en aquest dispositiu');eq('cap document de cerca',Object.keys(await s.db()),['users/ux']);await s.end();

  // 2. Xavi amb les regles noves: migració dels criteris i invitacions
  s=await ses('2 Xavi, regles noves',{ls:{__user:X,'pisos.syncUid':'ux',__db:{'users/ux':{estado:{},notes:{}}}}});
  let d=await s.db();eq('files',[await s.rows(),await s.foras()],[15,3]);
  eq('cerca migrada amb admin',[!!d['cerques/ux'],d['cerques/ux']&&d['cerques/ux'].admin,d['cerques/ux']&&JSON.parse(d['cerques/ux'].json).precioMax],[true,true,575000]);
  eq('zona de 18 punts',JSON.parse(d['cerques/ux'].json).zona.length,18);
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);eq('secció de convidats visible',await s.pg.locator('#uAdm').isVisible(),true);
  await s.pg.fill('#uMail','B@Example.com ');await s.pg.click('#uForm button');await s.pg.waitForTimeout(300);
  d=await s.db();eq('convidat desat',d['config/acces'].emails,['b@example.com']);await s.shot('compte-escriptori');
  await s.pg.click('#uX');await s.pg.click('#bCrit');await s.pg.waitForTimeout(400);await s.shot('criteris-escriptori');
  await s.pg.fill('#cPre','600000');await s.pg.click('#critForm button[type=submit]');await s.pg.waitForTimeout(400);
  d=await s.db();eq('criteris al núvol',JSON.parse(d['cerques/ux'].json).precioMax,600000);eq('més pisos amb 600.000',await s.rows(),16);
  await s.pg.reload();await s.pg.waitForTimeout(900);eq('es mantenen en recarregar',await s.rows(),16);
  const dbX=await s.db();await s.end();

  // 3. Berta (convidada), primer cop: benvinguda amb tot buit, sense «fora de criteri», criteris propis
  s=await ses('3 Berta convidada',{ls:{__user:B,__db:dbX}});
  eq('benvinguda oberta',[await s.pg.locator('#dCrit').isVisible(),(await s.pg.locator('#cIntro').textContent()).slice(0,22)],[true,'Et donem la benvinguda']);eq('pantalla d\'entrada fora',await s.splash(),false);
  eq('formulari buit',await s.pg.evaluate(()=>[...['cPre','cM2','cHab','cBan','cPla','cEst','cNot'].map(i=>document.getElementById(i).value),...['cAsc','cExt','cTer','cPar'].map(i=>document.getElementById(i).checked),document.getElementById('cZonaTxt').textContent,document.getElementById('cZDraw').textContent,document.querySelectorAll('#cMap path[stroke-dasharray]').length,document.getElementById('cZDef')]),['','','','','','cualquiera','',false,false,false,false,'Encara no has dibuixat cap zona.','Dibuixar la zona',0,null]);
  eq('darrere, cap pis ni cap zona',[await s.rows(),await s.pg.locator('#map .pill').count(),await s.pg.locator('#map path[stroke-dasharray]').count()],[0,0,0]);
  await s.shot('benvinguda-escriptori');
  await s.pg.fill('#cPre','800000');await s.pg.click('#critForm button[type=submit]');await s.pg.waitForTimeout(300);
  eq('sense zona no es desa',[await s.pg.locator('#toast').textContent(),await s.pg.locator('#dCrit').isVisible(),'cerques/ub' in await s.db()],['Dibuixa la zona on vols buscar',true,false]);
  // tancar sense desar: continua buit, amb el botó per definir els criteris; en recarregar torna la benvinguda
  await s.pg.click('#cX');await s.pg.waitForTimeout(300);
  eq('tancat sense desar: llista buida amb botó',[await s.rows(),await s.pg.locator('#bDef').isVisible(),await s.pg.locator('#map .pill').count()],[0,true,0]);await s.shot('sense-criteris-escriptori');
  await s.pg.reload();await s.pg.waitForTimeout(900);eq('en recarregar torna la benvinguda buida',[await s.pg.locator('#dCrit').isVisible(),await s.pg.inputValue('#cPre'),await s.rows()],[true,'',0]);
  // ara sí: preu, zona dibuixada i desar
  await s.pg.fill('#cPre','800000');await s.pg.fill('#cM2','100');
  await s.pg.click('#cZDraw');await s.pg.waitForTimeout(400);
  {const bx=await s.pg.locator('#cMap').boundingBox();for(const[fx,fy]of[[.1,.1],[.9,.1],[.9,.9],[.1,.9]]){await s.pg.mouse.click(bx.x+bx.width*fx,bx.y+bx.height*fy);await s.pg.waitForTimeout(120)}}
  await s.pg.click('#cZFin');await s.pg.waitForTimeout(300);eq('zona dibuixada',await s.pg.locator('#cZonaTxt').textContent(),'Zona dibuixada (4 punts).');
  await s.pg.click('#critForm button[type=submit]');await s.pg.waitForTimeout(400);
  d=await s.db();{const c=JSON.parse(d['cerques/ub'].json);eq('cerca de la Berta sense admin',[c.precioMax,c.m2Min,c.hab,c.banos,c.plantaMin,c.zona.length,'admin' in d['cerques/ub']],[800000,100,0,0,0,4,false])}
  eq('no veu els fora de criteri',await s.foras()===0&&await s.rows()>0,true);const nb=await s.rows();console.log('    files de la Berta:',nb);
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);eq('sense secció de convidats',await s.pg.locator('#uAdm').isVisible(),false);await s.pg.click('#uX');
  await s.pg.reload();await s.pg.waitForTimeout(900);eq('en recarregar: mateixes files i sense benvinguda',[await s.rows(),await s.pg.locator('#dCrit').isVisible()],[nb,false]);
  eq('la cerca d\'en Xavi no ha canviat',JSON.parse((await s.db())['cerques/ux'].json).precioMax,600000);
  // tancar la sessió esborra les dades locals
  await s.pg.locator('.row .heart').first().click();await s.pg.waitForTimeout(900);
  await s.pg.click('#bUser');await s.pg.click('#uOut');await s.pg.waitForTimeout(500);
  eq('sessió tancada: pantalla d\'entrada i res local',[await s.splash(),await s.pg.evaluate(()=>[localStorage.getItem('pisos.estado'),localStorage.getItem('pisos.crit'),localStorage.getItem('pisos.syncUid')])],[true,[null,null,null]]);
  d=await s.db();eq('el favorit ha quedat al núvol',Object.values(d['users/ub'].estado),['fav']);const dbB=d;await s.end();

  // 4. Carles (no convidat)
  s=await ses('4 Carles no convidat',{ls:{__user:C,__db:dbB}});
  eq('pantalla d\'entrada amb avís',[await s.splash(),await s.pg.locator('#splMsg').textContent()],[true,'c@example.com no té accés al Flat-Hunter. Demana que et convidin amb aquesta adreça.']);
  eq('botó d\'entrar actiu',[await s.pg.locator('#splGo').isEnabled(),(await s.pg.locator('#splGo').textContent()).trim()],[true,'Entrar amb Google']);
  eq('sense documents seus',Object.keys(await s.db()).filter(k=>k.includes('uc')),[]);await s.shot('sense-acces');await s.end();

  // 5. Canvi d'usuari al mateix dispositiu: les dades d'en Xavi no passen a la Berta
  s=await ses('5 canvi d\'usuari',{ls:{__user:B,__db:dbB,'pisos.syncUid':'ux','pisos.admin':'1','pisos.estado':{'id-111469805':'fav','id-112795926':'desc'},'pisos.crit':{precioMax:999000}}});
  d=await s.db();eq('preferits de la Berta intactes',Object.keys(d['users/ub'].estado).length,1);eq('criteris de la Berta',JSON.parse(d['cerques/ub'].json).precioMax,800000);
  eq('veu els seus',[await s.rows(),await s.foras()],[nb,0]);await s.end();

  // 6. Xavi en un dispositiu nou amb dades locals: s'ajunten amb el núvol
  s=await ses('6 Xavi, dispositiu nou',{ls:{__user:X,__db:dbB,'pisos.estado':{'id-111469805':'fav'}}});
  d=await s.db();eq('favorit local pujat',d['users/ux'].estado,{'id-111469805':'fav'});eq('criteris del núvol',[await s.rows(),await s.foras()],[16,3]);const db6=await s.db();await s.end();

  // 10. Compte compartit: en Xavi comparteix el seu compte amb la Núria
  s=await ses('10 Xavi comparteix el compte',{ls:{__user:X,__db:db6,'pisos.syncUid':'ux'}});
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);eq('secció «Compte compartit» visible',[await s.pg.locator('#uComp').isVisible(),await s.pg.locator('#uDe').isVisible()],[true,false]);
  await s.pg.fill('#uCMail',' Nuria@Example.com');await s.pg.click('#uCForm button');await s.pg.waitForTimeout(500);
  d=await s.db();eq('compartit desat',[d['compartits/nuria@example.com'],d['users/ux'].compartit,d['users/ux'].estado],[{uid:'ux',nom:'Xavi'},['nuria@example.com'],{'id-111469805':'fav'}]);
  await s.shot('compartit-escriptori');const db10=d;await s.end();

  // 11. La Núria entra amb el seu Google: veu i canvia el mateix que en Xavi
  s=await ses('11 Núria, compte compartit',{ls:{__user:N,__db:db10}});
  eq('veu el mateix que en Xavi',[await s.rows(),await s.foras(),await s.pg.locator('.row .heart.on').count(),await s.pg.locator('#dCrit').isVisible(),await s.splash()],[16,3,1,false,false]);
  await s.pg.locator('.row[data-id="id-112795926"] .heart').click();await s.pg.waitForTimeout(1200);
  d=await s.db();eq('el seu preferit va al compte d\'en Xavi',[d['users/ux'].estado,d['users/ux'].compartit,Object.keys(d).filter(k=>k==='users/un'||k==='cerques/un')],[{'id-111469805':'fav','id-112795926':'fav'},['nuria@example.com'],[]]);
  await s.pg.click('#bCrit');await s.pg.waitForTimeout(400);eq('criteris d\'en Xavi al formulari',[await s.pg.inputValue('#cPre'),await s.pg.locator('#cZonaTxt').textContent()],['600000','Zona dibuixada (18 punts).']);
  await s.pg.fill('#cPre','590000');await s.pg.click('#critForm button[type=submit]');await s.pg.waitForTimeout(500);
  d=await s.db();eq('els criteris canvien per a tots dos i continuen sent els de l\'admin',[JSON.parse(d['cerques/ux'].json).precioMax,d['cerques/ux'].admin],[590000,true]);
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);
  eq('el seu compte',[await s.pg.locator('#uDe').textContent(),await s.pg.locator('#uComp').isVisible(),await s.pg.locator('#uAdm').isVisible()],['Comparteixes el compte de Xavi: veieu i canvieu els mateixos criteris de recerca, preferits, valoracions i comentaris.',false,false]);
  await s.shot('compartit-nuria');await s.pg.click('#uX');
  eq('registre de la Núria',[d['registre/nuria@example.com'].nom,d['registre/nuria@example.com'].de,d['registre/nuria@example.com'].dies],['Núria','Xavi',1]);
  const db11=await s.db();await s.end();

  // 12. Tots dos alhora: en Xavi té el mòbil amb dades antigues i un canvi sense desar; no es trepitgen
  s=await ses('12 canvis de tots dos',{ls:{__user:X,__db:db11,'pisos.syncUid':'ux','pisos.estado':{'id-111469805':'fav','id-112582747':'fav'},'pisos.base':{o:'ux',estado:{'id-111469805':'fav'},notes:{}}}});
  d=await s.db();eq('queden els preferits de tots dos',[d['users/ux'].estado,await s.pg.locator('.row .heart.on').count(),d['users/ux'].compartit],[{'id-111469805':'fav','id-112582747':'fav','id-112795926':'fav'},3,['nuria@example.com']]);
  eq('i els criteris que ha canviat la Núria',JSON.parse(localStorage_crit(await s.pg.evaluate(()=>localStorage.getItem('pisos.crit')))).precioMax,590000);
  // treure un preferit aquí no el torna a posar l'altre dispositiu
  await s.pg.locator('.row[data-id="id-112795926"] .heart').click();await s.pg.waitForTimeout(1200);
  d=await s.db();eq('treure un preferit',Object.keys(d['users/ux'].estado).sort(),['id-111469805','id-112582747']);
  // panell d'usuaris
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);await s.pg.click('#uStats');await s.pg.waitForTimeout(700);
  eq('panell d\'usuaris',[await s.pg.locator('#sRes').textContent(),await s.pg.locator('#sLlista li').count(),await s.pg.locator('#sLlista li .sn b').allTextContents().then(a=>a.sort())],['3 persones amb accés · 3 han entrat els últims 7 dies',3,['Berta','Núria','Xavi']]);
  eq('etiquetes',await s.pg.locator('#sLlista .st i').allTextContents().then(a=>a.sort()),['Administrador','Comparteix el compte de Xavi','Comparteix el seu compte']);
  await s.shot('usuaris-escriptori');await s.pg.click('#sX');
  // deixar de compartir
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);await s.pg.locator('#uCLlista button').click();await s.pg.waitForTimeout(500);
  d=await s.db();eq('ja no es comparteix',[d['compartits/nuria@example.com'],d['users/ux'].compartit],[{uid:null},[]]);const db12=d;await s.end();
  s=await ses('13 Núria sense compte compartit',{ls:{__user:N,__db:db12}});
  eq('ja no té accés',[await s.splash(),(await s.pg.locator('#splMsg').textContent()).slice(0,36)],[true,'nuria@example.com no té accés al Fla']);await s.end();
  // una convidada (Berta) no veu el panell ni pot llegir el registre dels altres
  s=await ses('14 Berta no veu el panell',{ls:{__user:B,__db:db12,'pisos.syncUid':'ub'}});
  await s.pg.click('#bUser');await s.pg.waitForTimeout(200);eq('sense panell, però pot compartir el seu compte',[await s.pg.locator('#uStats').isVisible(),await s.pg.locator('#uComp').isVisible()],[false,true]);await s.end();
  // amb les regles d'abans dels comptes compartits, tot continua funcionant
  s=await ses('15 regles sense compartits',{ls:{__user:X,__db:db12,__rules:'v1','pisos.syncUid':'ux'}});
  eq('funciona igual',[await s.rows(),await s.foras()],[15,3]);await s.end();

  // 7. Aspecte: fosc i mòbil
  s=await ses('7 fosc',{ls:{__user:X,__db:dbB,'pisos.syncUid':'ux'},opts:{colorScheme:'dark'}});await s.pg.click('#bUser');await s.pg.waitForTimeout(300);await s.shot('compte-fosc');await s.end();
  s=await ses('8 mòbil',{ls:{__user:X,__db:dbB,'pisos.syncUid':'ux'},opts:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});await s.pg.click('#bUser');await s.pg.waitForTimeout(300);await s.shot('compte-mobil');
  await s.pg.click('#uStats');await s.pg.waitForTimeout(700);await s.shot('usuaris-mobil');await s.pg.click('#sX');await s.pg.click('#bCrit');await s.pg.waitForTimeout(400);await s.shot('criteris-mobil');await s.end();
  s=await ses('9 mòbil sense accés',{ls:{__user:C,__db:dbB},opts:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});await s.shot('sense-acces-mobil-fosc');await s.end();
  await br.close();console.log(fails?fails+' FALLADES':'TOT BÉ');process.exit(fails?1:0)
})();
