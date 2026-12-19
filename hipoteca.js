// Simulador hipotecari. Les preferències es desen en aquest navegador (localStorage «pisos.hipo»).
(function(){
const DEF={preu:575000,entradaPct:20,anys:30,tipus:'fix',interesFix:3.0,euribor:2.95,diferencial:0.6,
  itpReduit:false,despeses:4000,reforma:60000,reformaHipo:false,ingressos:0,estalvis:0};
const K='pisos.hipo';
const llegir=()=>{try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(K))||{})}catch{return Object.assign({},DEF)}};
const desar=v=>{try{localStorage.setItem(K,JSON.stringify(v));return true}catch{return false}};
const eur=n=>isFinite(n)?Math.round(n).toLocaleString('ca-ES')+' €':'—';
const eur2=n=>isFinite(n)?n.toLocaleString('ca-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'—';
const pct=n=>isFinite(n)?n.toLocaleString('ca-ES',{maximumFractionDigits:1})+' %':'—';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ITP Catalunya, habitatge de segona mà (tarifa progressiva vigent el 2026): 10% fins a 600.000 €, 11% fins a 900.000 €, 12% fins a 1,5 M€, 13% la resta.
function itp(preu,reduit){
  if(reduit)return preu*0.05;
  const T=[[600000,.10],[900000,.11],[1500000,.12],[Infinity,.13]];let r=0,prev=0;
  for(const[lim,t]of T){if(preu>prev){r+=(Math.min(preu,lim)-prev)*t}prev=lim}return r;
}
const quota=(P,iAnual,anys)=>{const n=anys*12,i=iAnual/100/12;return P<=0?0:i===0?P/n:P*i/(1-Math.pow(1+i,-n))};

const css=`
#dHipo{max-width:980px}
#dHipo .hx{position:sticky;top:0;float:right;z-index:5;width:44px;height:44px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:0;background:var(--bg);color:var(--mut);margin:-6px -6px 0 8px}#dHipo .hx:hover{color:var(--ink);background:var(--card)}
#dHipo h2{font-size:28px;margin:0 0 4px}
#dHipo .hsub{color:var(--mut);margin:0 0 14px;font-size:15px}
#dHipo .hgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:22px}
#dHipo .hform{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-content:start}
#dHipo .hform label{display:grid;gap:4px;font-size:14px;color:var(--mut);align-content:end}
#dHipo input[type=range]{accent-color:var(--acc);padding:0;border:0}
#dHipo .hform .full{grid-column:1/-1}
#dHipo .hform input,#dHipo .hform select{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}
#dHipo .hform small{color:var(--mut);font-size:12px}
#dHipo .seg{display:flex;border:1px solid var(--line);border-radius:999px;overflow:hidden}
#dHipo .seg button{flex:1;border:0;border-radius:0;min-height:40px;background:var(--bg);color:var(--ink)}
#dHipo .seg button.on{background:var(--acc);color:var(--onacc);font-weight:600}
#dHipo .chk{display:flex!important;align-items:center;gap:8px;color:var(--ink)!important}
#dHipo .chk input{width:18px;height:18px;accent-color:var(--acc)}
#dHipo .big{background:var(--card);border-radius:12px;padding:16px 18px;margin-bottom:12px}
#dHipo .big .q{font-size:42px;font-weight:800;line-height:1.1}
#dHipo .big .ql{color:var(--mut);font-size:14px}
#dHipo .kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px}
#dHipo .kpi{border:1px solid var(--line);border-radius:10px;padding:10px 12px}
#dHipo .kpi b{display:block;font-size:19px}
#dHipo .kpi span{color:var(--mut);font-size:13px}
#dHipo .avis{border:1.5px dashed var(--mut);border-radius:8px;padding:8px 12px;font-size:14px;margin:0 0 10px}
#dHipo .avis.ok{border-style:solid;border-color:var(--ok);color:var(--ok)}
#dHipo .avis.ko{border-color:var(--ko);color:var(--ko)}
#dHipo h3{font-size:16px;margin:14px 0 6px}
#dHipo .desg{width:100%;border-collapse:collapse;font-size:14px}
#dHipo .desg td{padding:4px 0;border-bottom:1px solid var(--line)}#dHipo .desg td:last-child{text-align:right;font-weight:600}
#dHipo .desg tr.tot td{border-bottom:0;font-weight:800}
#dHipo .bars{width:100%;height:auto;display:block}
#dHipo .ley{display:flex;gap:14px;font-size:12px;color:var(--mut);margin-top:4px}
#dHipo .ley i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
#dHipo details{margin-top:10px}#dHipo summary{cursor:pointer;font-weight:600}
#dHipo .amort{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}
#dHipo .amort th,#dHipo .amort td{padding:4px 6px;text-align:right;border-bottom:1px solid var(--line)}#dHipo .amort th:first-child,#dHipo .amort td:first-child{text-align:left}
#dHipo .amortw{max-height:260px;overflow:auto}
#dHipo .hbar{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px}
#dHipo .hpis{font-size:14px;color:var(--ink);background:var(--card);border-radius:8px;padding:6px 10px;margin-bottom:10px}
@media(max-width:860px){#dHipo .hgrid{grid-template-columns:minmax(0,1fr)}#dHipo .hres{order:-1}#dHipo .big .q{font-size:36px}}
`;
const html=`
<button type="button" class="hx" id="hX" aria-label="Tancar" title="Tancar"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
<h2>Simulador hipotecari</h2>
<p class="hsub">Calcula la quota mensual i tot el que costa la compra. Els valors són orientatius: el banc et donarà les condicions reals.</p>
<div id="hPis" class="hpis" hidden></div>
<div class="hgrid">
 <form class="hform" id="hForm" onsubmit="return false">
  <label class="full">Preu de l'habitatge (€) <input id="hPreu" type="number" min="0" step="5000"></label>
  <label>Entrada (%) <input id="hEntPct" type="number" min="0" max="100" step="1"></label>
  <label>Entrada (€) <input id="hEntEur" type="number" min="0" step="1000"></label>
  <label class="full">Anys d'hipoteca <input id="hAnys" type="range" min="5" max="40" step="1"><small id="hAnysT"></small></label>
  <div class="full"><div style="font-size:14px;color:var(--mut);margin-bottom:4px">Tipus d'interès</div>
   <div class="seg" role="group" aria-label="Tipus d'interès"><button type="button" data-t="fix">Fix</button><button type="button" data-t="variable">Variable</button></div></div>
  <label class="tFix full">Interès fix (TIN, %) <input id="hFix" type="number" min="0" max="15" step="0.05"></label>
  <label class="tVar">Euríbor (%) <input id="hEur" type="number" min="-1" max="10" step="0.05"></label>
  <label class="tVar">Diferencial (%) <input id="hDif" type="number" min="0" max="5" step="0.05"></label>
  <label class="chk full"><input type="checkbox" id="hItpR"> ITP reduït del 5% (menors de 33 anys, família nombrosa…)</label>
  <label>Notaria, registre, gestoria i taxació (€) <input id="hDesp" type="number" min="0" step="500"></label>
  <label>Pressupost de reforma (€) <input id="hRef" type="number" min="0" step="5000"></label>
  <label class="chk full"><input type="checkbox" id="hRefH"> Finançar la reforma dins de la hipoteca</label>
  <label>Ingressos nets mensuals de la llar (€) <input id="hIng" type="number" min="0" step="100"></label>
  <label>Estalvis disponibles (€) <input id="hEst" type="number" min="0" step="1000"></label>
 </form>
 <div class="hres">
  <div class="big"><div class="ql">Quota mensual</div><div class="q" id="oQuota"></div><div class="ql" id="oQuotaSub"></div></div>
  <div id="oAvisos"></div>
  <div class="kpis">
   <div class="kpi"><b id="oPrest"></b><span>Import del préstec</span></div>
   <div class="kpi"><b id="oLtv"></b><span>Percentatge finançat</span></div>
   <div class="kpi"><b id="oInt"></b><span>Total d'interessos</span></div>
   <div class="kpi"><b id="oTot"></b><span>Total a tornar al banc</span></div>
   <div class="kpi"><b id="oEsf"></b><span>Esforç (quota / ingressos)</span></div>
   <div class="kpi"><b id="oIngMin"></b><span>Ingressos nets recomanats (35%)</span></div>
  </div>
  <h3>Diners que necessites el dia de la compra</h3>
  <table class="desg" id="oDesg"></table>
 </div>
</div>
<p id="hMsg" style="color:var(--mut);font-size:13px;margin:10px 0 0"></p>
<div class="hbar"><button type="button" id="hReset">Restablir valors</button><button type="button" id="hClose">Tancar</button><button type="button" class="pri" id="hSave">Desar preferències</button></div>`;

let st=llegir(), pis=null, dlg;
const $=id=>document.getElementById(id);
function build(){
  if(dlg)return;
  const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  dlg=document.createElement('dialog');dlg.id='dHipo';dlg.innerHTML=html;document.body.appendChild(dlg);
  const num=(id,k)=>$(id).addEventListener('input',()=>{st[k]=parseFloat($(id).value)||0;calc()});
  num('hFix','interesFix');num('hEur','euribor');num('hDif','diferencial');num('hDesp','despeses');num('hRef','reforma');num('hIng','ingressos');num('hEst','estalvis');
  $('hPreu').addEventListener('input',()=>{st.preu=parseFloat($('hPreu').value)||0;$('hEntEur').value=Math.round(st.preu*st.entradaPct/100);calc()});
  $('hEntPct').addEventListener('input',()=>{st.entradaPct=parseFloat($('hEntPct').value)||0;$('hEntEur').value=Math.round(st.preu*st.entradaPct/100);calc()});
  $('hEntEur').addEventListener('input',()=>{const v=parseFloat($('hEntEur').value)||0;st.entradaPct=st.preu?v/st.preu*100:0;$('hEntPct').value=Math.round(st.entradaPct*10)/10;calc()});
  $('hAnys').addEventListener('input',()=>{st.anys=+$('hAnys').value;calc()});
  $('hItpR').addEventListener('change',()=>{st.itpReduit=$('hItpR').checked;calc()});
  $('hRefH').addEventListener('change',()=>{st.reformaHipo=$('hRefH').checked;calc()});
  dlg.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{st.tipus=b.dataset.t;calc()});
  $('hClose').onclick=()=>dlg.close();
  $('hX').onclick=()=>dlg.close();
  $('hSave').onclick=()=>{const v=Object.assign({},st);if(pis)v.preu=llegir().preu;$('hMsg').textContent=desar(v)?'Preferències desades en aquest navegador'+(pis?' (el preu del pis no es desa: es desa el preu per defecte).':'.'):'No s\'han pogut desar en aquest navegador.'};
  $('hReset').onclick=()=>{const pr=pis?st.preu:DEF.preu;st=Object.assign({},DEF,{preu:pr});omplir();$('hMsg').textContent='Valors per defecte (prem «Desar preferències» per guardar-los).'};
}
function omplir(){
  $('hPreu').value=st.preu;$('hEntPct').value=Math.round(st.entradaPct*10)/10;$('hEntEur').value=Math.round(st.preu*st.entradaPct/100);
  $('hAnys').value=st.anys;$('hFix').value=st.interesFix;$('hEur').value=st.euribor;$('hDif').value=st.diferencial;
  $('hItpR').checked=st.itpReduit;$('hDesp').value=st.despeses;$('hRef').value=st.reforma;$('hRefH').checked=st.reformaHipo;
  $('hIng').value=st.ingressos||'';$('hEst').value=st.estalvis||'';calc();
}
function calc(){
  const fix=st.tipus==='fix';
  dlg.querySelectorAll('.seg button').forEach(b=>b.classList.toggle('on',b.dataset.t===st.tipus));
  dlg.querySelectorAll('.tFix').forEach(e=>e.hidden=!fix);dlg.querySelectorAll('.tVar').forEach(e=>e.hidden=fix);
  $('hAnysT').textContent=st.anys+' anys ('+st.anys*12+' quotes)';
  const preu=st.preu, entrada=preu*st.entradaPct/100, imp=itp(preu,st.itpReduit), ref=st.reforma||0;
  const prest=Math.max(0,preu-entrada+(st.reformaHipo?ref:0));
  const tin=fix?st.interesFix:st.euribor+st.diferencial;
  const q=quota(prest,tin,st.anys), n=st.anys*12, tot=q*n, inter=tot-prest;
  const ltv=preu?prest/preu*100:0;
  $('oQuota').textContent=eur2(q);
  $('oQuotaSub').textContent=`${fix?'Interès fix':'Variable: Euríbor '+pct(st.euribor)+' + '+pct(st.diferencial)} · TIN ${pct(tin)} · ${st.anys} anys`;
  $('oPrest').textContent=eur(prest);$('oLtv').textContent=pct(ltv);$('oInt').textContent=eur(inter);$('oTot').textContent=eur(tot);
  const esf=st.ingressos?q/st.ingressos*100:NaN;
  $('oEsf').textContent=st.ingressos?pct(esf):'Posa els ingressos';$('oIngMin').textContent=eur(q/0.35);
  const necessari=entrada+imp+st.despeses+(st.reformaHipo?0:ref);
  const av=[];
  if(ltv>80)av.push(['ko',`El banc sol finançar com a màxim el 80% del preu. Ara demanes el ${pct(ltv)}: caldria més entrada (${eur(preu*0.2-(st.reformaHipo?ref:0))} com a mínim) o una hipoteca especial.`]);
  if(st.ingressos&&esf>35)av.push(['ko',`La quota és el ${pct(esf)} dels ingressos. Els bancs recomanen no passar del 35%.`]);
  else if(st.ingressos)av.push(['ok',`La quota és el ${pct(esf)} dels ingressos: dins del 35% recomanat.`]);
  if(st.estalvis)av.push(st.estalvis>=necessari?['ok',`Amb ${eur(st.estalvis)} d'estalvis cobreixes el que cal el dia de la compra i et queden ${eur(st.estalvis-necessari)}.`]:['ko',`Et falten ${eur(necessari-st.estalvis)} d'estalvis per cobrir entrada, impostos i despeses${st.reformaHipo?'':' i reforma'}.`]);
  if(st.anys>30)av.push(['','Moltes entitats limiten el termini a 30 anys o a que acabis de pagar abans dels 70-75 anys.']);
  $('oAvisos').innerHTML=av.map(([c,t])=>`<p class="avis ${c}">${esc(t)}</p>`).join('');
  const row=(a,b,c='')=>`<tr class="${c}"><td>${esc(a)}</td><td>${esc(b)}</td></tr>`;
  $('oDesg').innerHTML=row(`Entrada (${pct(st.entradaPct)})`,eur(entrada))+row(st.itpReduit?'ITP (5%)':`ITP Catalunya (${pct(preu?imp/preu*100:0)} efectiu)`,eur(imp))+row('Notaria, registre, gestoria i taxació',eur(st.despeses))+(ref&&!st.reformaHipo?row('Reforma',eur(ref)):'')+row('Total',eur(necessari),'tot');
}
window.obrirHipoteca=function(preu,titol){
  build();st=llegir();pis=null;
  if(preu){st.preu=preu;pis=titol||'aquest pis'}
  $('hPis').hidden=!pis;if(pis)$('hPis').innerHTML='Simulació per a: <b>'+esc(pis)+'</b> · '+esc(eur(preu));
  $('hMsg').textContent='';omplir();dlg.showModal();
};
})();
