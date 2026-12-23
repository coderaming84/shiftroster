(()=>{
/* Shift Roster: the scheduling tool. Runs in the browser and inside the Android app.
   Everything the user enters stays on the device (localStorage). */
const $=i=>document.getElementById(i);
const NA=window.Native&&window.Native.isNative?window.Native:null;
let CFG=JSON.parse($('cfg').textContent);
const SH=['A','B','C'],SN={A:'Morning',B:'Evening',C:'Night',G:'General'},ST={A:'',B:'',C:'',G:''};
const p2=x=>String(x).padStart(2,'0');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],WD='SMTWTFS';
const fmt=k=>{const[y,m,d]=k.split('-').map(Number);return d+' '+MON[m-1]};
const LS='shiftRoster.v1',MAXP=300;
const lsGet=()=>{try{return JSON.parse(localStorage.getItem(LS)||'null')}catch(e){return null}};
const lsSet=v=>{try{localStorage.setItem(LS,JSON.stringify(v));return true}catch(e){return false}};
let S,tab='roster',hist=[];

/* ---------- starting data ---------- */
const NAMES='Asha,Ben,Carlos,Diya,Elena,Farid,Grace,Hiro,Isha,Jonas,Kavya,Liam,Meera,Noah,Olivia,Pavel,Priya,Quinn,Rosa,Samir,Tara,Umar,Vera,Wen,Yusuf,Zoe,Anil,Bella,Chen,Dinesh,Emma,Faisal,Gita,Hugo,Ines,Jaya,Karl,Leena,Marco,Nisha,Omar,Petra,Rohan,Sofia,Tomas,Usha,Victor,Wanda,Yara,Zubin'.split(',');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)};
const rulesDef=()=>({min:{A:2,B:2,C:2},max:{A:20,B:20,C:20},max7:5,maxRun:5,wk:2,wkMin:1,noCA:true,mix:'mixed',...JSON.parse(JSON.stringify(CFG.defaults||{}))});
function blank(){return{v:3,month:today(),rules:rulesDef(),emps:[],rosters:{},manual:{}}}
function sample(){const s=blank(),n=Math.min(NAMES.length,Math.max(6,CFG.sampleSize||16)),mo=s.month;s.sample=true;
 const M=mInfo(mo),sat=M.wks[1]||M.wks[0];
 s.emps=NAMES.slice(0,n).map((name,i)=>({id:'s'+i,name,pref:{0:'G',3:'A',6:'C'}[i]||'',off:[]}));
 const D=i=>M.days[Math.min(i,M.n-1)].key,add=(i,f,t,k)=>s.emps[i]&&s.emps[i].off.push({f,t,k});
 add(1,D(11),D(11),'S');add(2,D(16),D(18),'L');add(4,D(sat[0]),D(sat[1]),'W');add(5,D(20),D(20),'H');return s}
/* Accept only what this app writes: used for stored data and for backup files, which can come from anywhere. */
function clean(x){
 if(!x||typeof x!='object'||!Array.isArray(x.emps))return null;
 const s=blank(),n=(v,lo,hi,d)=>Number.isFinite(+v)&&v!==null&&v!==''?Math.min(hi,Math.max(lo,Math.round(+v))):d,DT=/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,MO=/^\d{4}-(0[1-9]|1[0-2])$/;
 if(MO.test(x.month))s.month=x.month;
 const R=x.rules||{},r=s.rules;SH.forEach(k=>{r.min[k]=n(R.min?.[k],0,100,r.min[k]);r.max[k]=Math.max(r.min[k],n(R.max?.[k],0,100,r.max[k]))});
 r.max7=n(R.max7,1,7,r.max7);r.maxRun=n(R.maxRun,1,14,r.maxRun);r.wk=n(R.wk,0,5,r.wk);r.wkMin=Math.min(r.wk,n(R.wkMin,0,5,r.wkMin));if(typeof R.noCA=='boolean')r.noCA=R.noCA;if(R.mix=='all'||R.mix=='mixed')r.mix=R.mix;
 const ids=new Set();
 for(const e of x.emps.slice(0,MAXP)){if(!e||typeof e!='object'||!/^[a-z0-9]{1,24}$/i.test(e.id)||ids.has(e.id))continue;ids.add(e.id);
  s.emps.push({id:String(e.id),name:String(e.name??'').slice(0,60),pref:['A','B','C','G'].includes(e.pref)?e.pref:'',off:(Array.isArray(e.off)?e.off:[]).filter(o=>o&&DT.test(o.f)&&(!o.t||DT.test(o.t))&&'HSWL'.includes(o.k)&&String(o.k).length==1).slice(0,400).map(o=>({f:o.f,t:o.t||o.f,k:o.k}))})}
 for(const mo in x.rosters||{})if(MO.test(mo)){s.rosters[mo]={};for(const id in x.rosters[mo])if(ids.has(id)&&/^[ABCG.]{1,31}$/.test(x.rosters[mo][id]))s.rosters[mo][id]=x.rosters[mo][id]}
 for(const mo in x.manual||{})if(MO.test(mo)){s.manual[mo]={};for(const k in x.manual[mo]){const[id,d]=k.split('|');if(ids.has(id)&&/^\d{1,2}$/.test(d))s.manual[mo][k]=1}}
 if(x.sample===true)s.sample=true;
 return s}

function mInfo(mo){const[y,m]=mo.split('-').map(Number);const n=new Date(y,m,0).getDate(),days=[];for(let d=1;d<=n;d++){const dw=new Date(y,m-1,d).getDay();days.push({d,dw,key:`${y}-${p2(m)}-${p2(d)}`,we:dw==0||dw==6})}const wks=[];days.forEach((x,i)=>{if(x.dw==6&&i+1<n)wks.push([i,i+1])});return{y,m,n,days,wks,mo}}
const KT={H:'Holiday',S:'Birthday / Special Day off',W:'Weekend Request',L:'Leave Request'},RK={H:4,S:3,W:2,L:1,'':0},hard=k=>k=='H'||k=='S',req=k=>k=='L'||k=='W';
function offArr(e,M){const a=M.days.map(()=>'');for(const o of e.off||[])M.days.forEach((x,d)=>{if(x.key>=o.f&&x.key<=(o.t||o.f)&&RK[o.k]>RK[a[d]])a[d]=o.k});return a}
function getAsg(M){const R=S.rosters[M.mo];return S.emps.map(e=>{const s=R?.[e.id]||'';return M.days.map((_,d)=>{const c=s[d];return c&&c!='.'?c:''})})}
function setAsg(M,asg){const R={};S.emps.forEach((e,i)=>R[e.id]=asg[i].map(c=>c||'.').join(''));S.rosters[M.mo]=R}
const man=(mo,id,d)=>!!S.manual[mo]?.[id+'|'+d];

/* ---------- generator ---------- */
function targets(M){const R=S.rules,wk=[];M.days.forEach((x,d)=>{if(!d||x.dw==1)wk.push([]);wk[wk.length-1].push(d)});
 const cap=w=>Math.round(w.length*R.max7/7),full=wk.reduce((a,w)=>a+cap(w),0);
 return{full,T:S.emps.map(e=>{const o=offArr(e,M);if(isG(e))return M.days.filter((x,d)=>!x.we&&!o[d]).length;return wk.reduce((a,w)=>a+Math.min(cap(w),w.length-w.filter(d=>o[d]).length),0)})}}
const isG=e=>e.pref=='G',hon=(R,e)=>isG(e)||(R.mix!='all'&&!!e.pref);
function shares(M,T){const R=S.rules,E=S.emps,minTot=SH.reduce((a,s)=>a+R.min[s],0),sum=T.reduce((a,b,i)=>a+(isG(E[i])?0:b),0),rem={};
 SH.forEach(s=>{rem[s]=Math.max(0,sum*(minTot?R.min[s]/minTot:1/3)-E.reduce((a,e,i)=>a+(hon(R,e)&&e.pref==s?T[i]:0),0))});
 const t=rem.A+rem.B+rem.C;const f={};SH.forEach(s=>f[s]=t>0?rem[s]/t:1/3);return f}
function build(M,jit){
 const E=S.emps,R=S.rules,n=M.n,GE=E.map(isG),N=GE.filter(g=>!g).length;
 const off=E.map(e=>offArr(e,M)),cur=getAsg(M),{T}=targets(M),f=shares(M,T),H=E.map(e=>hon(R,e));
 const fix=E.map((e,i)=>M.days.map((_,d)=>man(M.mo,e.id,d)?(cur[i][d]||'O'):null));
 const minTot=SH.reduce((a,s)=>a+R.min[s],0),maxTot=SH.reduce((a,s)=>a+R.max[s],0),capOff=Math.max(1,N-minTot);
 const mx=R.max7,isSun=M.days.map((x,d)=>x.dw==0&&d>0);
 /* step 1: each person's working days, planned with dynamic programming:
    at most max7 days per Mon-Sun week, at most maxRun in a row, exactly T days */
 /* guaranteed weekends: give each person R.wkMin full weekends up front, spread across weekends of full Mon-Sun weeks */
 const forced=E.map(()=>new Array(n).fill(false)),wkLoad=M.wks.map(([a,b])=>E.filter((_,i)=>!GE[i]&&(off[i][a]||off[i][b])).length);
 const fullWk=M.wks.map(([a])=>a>=5&&a+1<n),hasW=E.map((_,i)=>M.wks.filter(([a,b])=>off[i][a]&&off[i][b]).length);
 for(let t=0;t<R.wkMin;t++)for(const i of E.map((_,i)=>i).sort(()=>Math.random()-.5)){
  if(GE[i]||hasW[i]>t)continue;let best=-1,bc=1e9;
  M.wks.forEach(([a,b],w)=>{if(forced[i][a]||(off[i][a]&&off[i][b])||(fix[i][a]&&fix[i][a]!='O')||(fix[i][b]&&fix[i][b]!='O')||hard(off[i][a])&&hard(off[i][b]))return;
   const wkOffs=[0,1,2,3,4,5,6].filter(j=>off[i][a-5+j]).length,c=wkLoad[w]*10+(fullWk[w]?0:500)+(wkOffs>0?1000:0)+(wkLoad[w]>=capOff?1e5:0)+((forced[i][a-7]||forced[i][a+7])?15:0)+Math.random();if(c<bc){bc=c;best=w}});
  if(best<0||bc>=1e5)continue;const[a,b]=M.wks[best];forced[i][a]=forced[i][b]=true;wkLoad[best]++;
 }
 const oc=new Array(n).fill(0),plan=E.map(()=>null),avgOff=Math.max(1,(N*n-T.reduce((a,b,i)=>a+(GE[i]?0:b),0))/n);
 const dp=i=>{
  const Ti=T[i],RW=R.maxRun,RS=RW+2,CW=mx+1,K=3,sz=(Ti+1)*RS*CW*K,id=(w,r,c,k)=>((w*RS+r)*CW+c)*K+k;
  /* r: 0 = off 2+ days (or month start), 1 = off 1 day after work, 1+j = j-th day of a work run */
  let cur=new Float64Array(sz).fill(Infinity);const back=[];
  cur[id(0,0,0,0)]=0;
  for(let d=0;d<n;d++){
   const nx=new Float64Array(sz).fill(Infinity),bp=new Int32Array(sz).fill(-1),f=fix[i][d],o=off[i][d],mon=M.days[d].dw==1;
   const canW=!hard(o)&&f!='O'&&!forced[i][d],canO=!(f&&f!='O');
   const others=oc[d];
   const oCost=o||forced[i][d]?0:120*Math.max(0,others+1-avgOff)+10*others/avgOff+(others>=capOff?4000:0)-(N-1-others>=maxTot?400:0);
   const wCost=o=='L'?600:o=='W'?900:0;
   for(let w=0;w<=Ti;w++)for(let r=0;r<RS;r++)for(let c=0;c<CW;c++)for(let k=0;k<K;k++){
    const v=cur[id(w,r,c,k)];if(v===Infinity)continue;
    const c0=mon?0:c,run=r>=2?r-1:0,from=id(w,r,c,k);
    if(canW&&w<Ti&&run<RW&&c0<mx){const j=id(w+1,run+2,c0+1,k),cc=v+wCost+(r==1?30:0)+(isSun[d]&&r<2?150:0)+Math.random()*jit*.25;if(cc<nx[j]){nx[j]=cc;bp[j]=from}}
    if(canO){let cc=v+oCost+Math.random()*jit*.25,k2=k;
     if(isSun[d]&&r<2){if(k<wTgt)cc-=250;k2=Math.min(2,k+1)}else if(isSun[d])cc+=150;
     const j=id(w,r>=2?1:0,c0,k2);if(cc<nx[j]){nx[j]=cc;bp[j]=from}}
   }
   back.push(bp);cur=nx;
  }
  let best=-1,bv=Infinity;
  for(let w=Ti;w>=0&&best<0;w--)for(let r=0;r<RS;r++)for(let c=0;c<CW;c++)for(let k=0;k<K;k++){const v=cur[id(w,r,c,k)];if(v<bv){bv=v;best=id(w,r,c,k)}}
  const work=new Array(n).fill(false);let s=best;
  for(let d=n-1;d>=0;d--){work[d]=Math.floor(Math.floor(s/K)/CW)%RS>=2;s=back[d][s]}
  return work};
 const order=E.map((_,i)=>i).filter(i=>!GE[i]).sort(()=>Math.random()-.5);
 let wMin=Math.max(1,R.wkMin),wTgt=wMin;
 for(let round=0;round<3;round++){if(round==2)wMin=R.wkMin,wTgt=R.wk;for(const i of order){
  if(plan[i])plan[i].forEach((w,d)=>{if(!w)oc[d]--});
  plan[i]=dp(i);plan[i].forEach((w,d)=>{if(!w)oc[d]++});
 }}
 /* step 2: shifts for each day's workers */
 const asg=E.map(()=>new Array(n).fill('')),cs=E.map(()=>({A:0,B:0,C:0}));
 const FWD={AB:10,BC:10,AC:10,BA:60,CB:60,CA:1e6,AA:0,BB:0,CC:0};
 for(let d=0;d<n;d++){
  const W=E.map((_,i)=>i).filter(i=>plan[i]&&plan[i][d]),q={...R.min};
  const fixed=W.filter(i=>fix[i][d]&&fix[i][d]!='O');fixed.forEach(i=>asg[i][d]=fix[i][d]);
  let extra=W.length-minTot;
  while(extra>0){let s=SH.filter(s=>q[s]<R.max[s]).sort((a,b)=>q[a]/(R.min[a]||1)-q[b]/(R.min[b]||1))[0]||SH.slice().sort((a,b)=>q[a]-q[b])[0];q[s]++;extra--}
  while(extra<0){const s=SH.slice().sort((a,b)=>q[b]-q[a])[0];q[s]--;extra++}
  fixed.forEach(i=>q[asg[i][d]]--);
  const free=W.filter(i=>!asg[i][d]);
  const cost=(i,s)=>{const p=d>0?asg[i][d-1]:'',nt=d<n-1&&fix[i][d+1];let c=0;
   if(p){if(R.noCA||p+s!='CA')c+=FWD[p+s]}
   if(R.noCA&&s=='C'&&nt=='A')c+=1e6;
   const tot=cs[i].A+cs[i].B+cs[i].C;
   if(H[i])c+=E[i].pref!=s?200:0;else c+=(cs[i][s]-tot*f[s])*(p?9:30);
   return c};
  const rnd=new Map(free.map(i=>[i,SH.map(()=>Math.random()*jit*.3)]));
  const C=(i,s)=>cost(i,s)+rnd.get(i)[SH.indexOf(s)];
  const pairs=[];free.forEach(i=>SH.forEach(s=>pairs.push([C(i,s),i,s])));pairs.sort((a,b)=>a[0]-b[0]);
  const got=new Set();
  for(const[c,i,s]of pairs){if(got.has(i)||q[s]<=0||c>=1e6)continue;asg[i][d]=s;q[s]--;got.add(i)}
  free.filter(i=>!got.has(i)).forEach(i=>{const s=SH.filter(s=>C(i,s)<1e6).sort((a,b)=>q[b]-q[a])[0];if(s){asg[i][d]=s;q[s]--}});
  const cnt=s=>W.filter(i=>asg[i][d]==s).length,can=(i,s)=>cost(i,s)<1e6&&!(fix[i][d]&&fix[i][d]!='O');
  for(let g=0;g<20;g++){const need=SH.find(s=>cnt(s)<R.min[s]);if(!need)break;
   const spare=SH.filter(t=>t!=need&&cnt(t)>R.min[t]);let moved=false;
   for(const t of spare){const j=W.find(i=>asg[i][d]==t&&can(i,need));if(j!=null){asg[j][d]=need;moved=true;break}}
   if(!moved)for(const t of SH.filter(t=>t!=need))for(const u of spare){if(moved||u==t)continue;const j=W.find(i=>asg[i][d]==t&&can(i,need)),l=W.find(i=>asg[i][d]==u&&can(i,t));if(j!=null&&l!=null){asg[j][d]=need;asg[l][d]=t;moved=true}}
   if(!moved)break}
  for(let pass=0;pass<2;pass++)for(const a of free)for(const b of free){const sa=asg[a][d],sb=asg[b][d];if(!sa||!sb||sa==sb)continue;if(C(a,sb)+C(b,sa)<C(a,sa)+C(b,sb)-1e-6){asg[a][d]=sb;asg[b][d]=sa}}
  for(let g=0;g<20;g++){const o=SH.find(s=>cnt(s)>R.max[s]);if(!o)break;const t=SH.filter(t=>t!=o&&cnt(t)<R.max[t]);let mv=false;
   for(const u of t){const j=W.find(i=>asg[i][d]==o&&can(i,u));if(j!=null){asg[j][d]=u;mv=true;break}}if(!mv)break}
  W.forEach(i=>{if(asg[i][d])cs[i][asg[i][d]]++});
 }
 /* step 3: swap shifts between two people on the same day when it evens out both mixes */
 const fw=(a,b)=>a&&b?(R.noCA||a+b!='CA'?FWD[a+b]:0):0;
 const tr=(i,d)=>fw(d>0?asg[i][d-1]:'',asg[i][d])+fw(asg[i][d],d<n-1?asg[i][d+1]:'');
 const bal=i=>{if(H[i])return 0;const c=cs[i],t=c.A+c.B+c.C;return SH.reduce((a,s)=>a+(c[s]-t*f[s])**2,0)*8};
 const pc=(i,d)=>H[i]&&asg[i][d]&&E[i].pref!=asg[i][d]?200:0;
 const val=(a,b,d)=>tr(a,d)+tr(b,d)+bal(a)+bal(b)+pc(a,d)+pc(b,d);
 const sw=(a,b,d)=>{const x=asg[a][d],y=asg[b][d];cs[a][x]--;cs[a][y]++;cs[b][y]--;cs[b][x]++;asg[a][d]=y;asg[b][d]=x};
 for(let sweep=0;sweep<4;sweep++){let imp=0;
  for(let d=0;d<n;d++){const W=E.map((_,i)=>i).filter(i=>!GE[i]&&asg[i][d]&&!(fix[i][d]&&fix[i][d]!='O'));
   for(let x=0;x<W.length;x++)for(let y=x+1;y<W.length;y++){const a=W[x],b=W[y];if(asg[a][d]==asg[b][d])continue;
    const v0=val(a,b,d);sw(a,b,d);if(val(a,b,d)<v0-1e-9)imp++;else sw(a,b,d)}}
  if(!imp)break}
 /* General shift: Monday to Friday, no rotation */
 E.forEach((_,i)=>{if(GE[i])M.days.forEach((x,d)=>{const fx=fix[i][d];asg[i][d]=fx?(fx=='O'?'':fx):(!x.we&&!off[i][d]?'G':'')})});
 return asg;
}
function generate(){
 const M=mInfo(S.month),N=S.emps.length,tries=Math.max(6,Math.min(40,Math.round(600/Math.max(N,1))));
 return new Promise(res=>{let best=null,bs=1e18,t=0;const step=()=>{const t0=Date.now();while(t<tries&&Date.now()-t0<120){const a=build(M,t?24:0),sc=check(M,a).score;if(sc<bs){bs=sc;best=a}t++}say(`Working out the best roster… ${Math.round(t/tries*100)}%`);if(t<tries)setTimeout(step,0);else{setAsg(M,best);res()}};step()});
}

/* ---------- checker ---------- */
function check(M,asg){
 const E=S.emps,R=S.rules,n=M.n,{T}=targets(M),f=shares(M,T);
 const day=M.days.map((_,d)=>{const c={A:0,B:0,C:0,G:0};asg.forEach(r=>{if(r[d])c[r[d]]++});return c});
 let under=0,over=0,uDays=[];
 day.forEach((c,d)=>SH.forEach(s=>{if(c[s]<R.min[s]){under+=R.min[s]-c[s];uDays.push(d)}if(c[s]>R.max[s])over+=c[s]-R.max[s]}));
 let pen=0;const per=E.map((e,i)=>{
  const r=asg[i],off=offArr(e,M),w=r.filter(Boolean).length,sc={A:0,B:0,C:0,G:0};r.forEach(x=>x&&sc[x]++);
  let m7=0,wc=0,run=0,mr=0;r.forEach((x,d)=>{if(M.days[d].dw==1)wc=0;if(x)wc++;m7=Math.max(m7,wc);run=x?run+1:0;mr=Math.max(mr,run)});
  let ca=0,single=0,back=0;r.forEach((x,d)=>{if(x=='A'&&d>0&&r[d-1]=='C')ca++;if(d>0&&r[d-1]&&x&&((r[d-1]=='B'&&x=='A')||(r[d-1]=='C'&&x=='B')))back++;if(!x&&d>0&&d<n-1&&r[d-1]&&r[d+1])single++});
  const fw=M.wks.filter(([a,b])=>!r[a]&&!r[b]).length,wd=M.days.filter((x,d)=>x.we&&!r[d]).length;
  const hw=off.filter((k,d)=>hard(k)&&r[d]).length,lt=off.filter(req).length,lg=off.filter((k,d)=>req(k)&&!r[d]).length;
  const h=hon(R,e),pm=e.pref?r.filter(x=>x&&x!=e.pref).length:0,spread=h?0:Math.max(...SH.map(s=>Math.abs(sc[s]-w*f[s])));
  const wkT=isG(e)?0:Math.min(R.wk,M.wks.length),wkM=isG(e)?0:Math.min(R.wkMin,M.wks.length),t=T[i];
  pen+=(m7>R.max7)*1e5+(mr>R.maxRun)*1e5+hw*1e5+(R.noCA?ca*1e5:0)+Math.abs(w-t)*3000+Math.max(0,spread-1)*150+Math.max(0,wkM-fw)*5000+Math.max(0,wkT-fw)*150+(lt-lg)*300+(h?pm*200:0)+single*10+back*25;
  return{e,h,w,t,sc,spread,m7,mr,ca,fw,wd,hw,lt,lg,pm,wkT,wkM}});
 return{day,under,over,uDays,per,score:under*1e6+over*1e4+pen};
}
/* ---------- state helpers ---------- */
function snap(){hist.push(JSON.stringify(S));if(hist.length>60)hist.shift();$('undo').disabled=false}
let persisted=false;
function store(){const ok=lsSet(S);$('saved').textContent=ok?'Saved on this device':'Not saved: storage is full or blocked';$('saved').classList.toggle('bad',!ok);return ok}
function changed(edit=true){if(edit&&S.sample)delete S.sample;store();$('samplebar').hidden=!S.sample;if(!persisted){persisted=true;try{navigator.storage?.persist?.()}catch(e){}}}
function say(t){$('msg').textContent=t}

/* ---------- rendering ---------- */
function render(){
 $('month').value=S.month;
 const M=mInfo(S.month),has=!!S.rosters[M.mo],asg=getAsg(M),r=check(M,asg),E=S.emps,R=S.rules;
 const slots=(R.min.A+R.min.B+R.min.C)*M.n;
 const errs=[],warns=[];
 const need=R.min.A+R.min.B+R.min.C,cap=E.reduce((a,e)=>a+offArr(e,M).filter(x=>!hard(x)).length,0)*R.max7/7;
 if(need*M.n>cap+.01)errs.push([`Not enough people: the minimums need ${need*M.n} shifts this month, but the team can give about ${Math.floor(cap)} under the ${R.max7}-days-a-week rule.`,`Add about ${Math.ceil((need*M.n-cap)/(M.n*R.max7/7))} people on the Team tab, or lower the minimums on the Rules tab.`]);
 if(has){
  if(r.under){const ds=[...new Set(r.uDays)].slice(0,8).map(d=>M.days[d].d).join(', ');errs.push([`${r.under} shift places below the minimum on ${MON[M.m-1]} ${ds}${new Set(r.uDays).size>8?'…':''}.`,'The bottom rows of the grid show these in orange. Tap cells on those days to add someone, add people, or lower the minimum.'])}
  if(r.over)warns.push([`${r.over} shift places above the maximum.`,'This is extra cover, not a problem. Raise the maximum on the Rules tab to clear it.']);
  const grp=(list,arr,txt,hint)=>{const ps=r.per.filter(list);if(!ps.length)return;arr.push([txt(ps.length)+'.',hint,ps.map(p=>p.e.name||'Unnamed')])};
  grp(p=>p.m7>R.max7,errs,k=>`${k} ${k>1?'people work':'person works'} more than ${R.max7} days in a Mon–Sun week`,'A manual edit usually causes this. Change those cells, or press Generate roster.');
  grp(p=>p.mr>R.maxRun,errs,k=>`${k} ${k>1?'people work':'person works'} more than ${R.maxRun} days in a row`,'A manual edit usually causes this. Change those cells, or press Generate roster.');
  grp(p=>p.hw,errs,k=>`${k} ${k>1?'people are':'person is'} rostered on a holiday or special day off`,'A manual edit usually causes this. Change those cells, or press Generate roster.');
  if(R.noCA)grp(p=>p.ca,errs,k=>`${k} ${k>1?'people go':'person goes'} from night shift straight into morning shift`,'A manual edit usually causes this. Change those cells, or press Generate roster.');
  grp(p=>p.w!=p.t,warns,k=>`${k} ${k>1?'people are':'person is'} off their working-day target`,'See the Days / target column below. Press Generate roster again, or adjust by hand.');
  grp(p=>!p.h&&p.spread>2,warns,k=>`${k} ${k>1?'people have':'person has'} an uneven A/B/C mix`,'Press Generate roster again: each run tries a new mix.');
  grp(p=>p.h&&p.pm>0,warns,k=>`${k} ${k>1?'people':'person'} did not get their preferred shift on every day`,'Too many people prefer the same shift. Raise that shift\'s maximum, or set some people to Any Shift.');
  grp(p=>p.fw<p.wkM,warns,k=>`${k} ${k>1?'people get':'person gets'} fewer than ${R.wkMin} full weekend${R.wkMin>1?'s':''} off`,'Cover is too tight at weekends. Add people, or lower the weekend minimum on the Rules tab.');
  grp(p=>p.fw>=p.wkM&&p.fw<p.wkT,warns,k=>`${k} ${k>1?'people get':'person gets'} ${R.wkMin} full weekend${R.wkMin>1?'s':''} off instead of ${R.wk}`,'Normal when cover is tight: not everyone can have 2 weekends. Lower the target on the Rules tab to clear this.');
  grp(p=>p.lt>p.lg,warns,k=>`${k} ${k>1?'people have':'person has'} leave or weekend request days that could not be given`,'Cover was too tight on those days. Their shift shows a red underline in the grid.');
 }
 const filled=has?slots-r.under:0;
 $('figs').innerHTML=`<div class="fig"><b>${E.length}</b><span>people</span></div><div class="fig"><b>${has?Math.round(filled/slots*100):0}%</b><span>of minimum cover filled</span></div><button class="fig go${errs.length?' bad':''}" data-go="1"><b>${errs.length}</b><span>rule ${errs.length==1?'break':'breaks'} ›</span></button><button class="fig go" data-go="1"><b>${warns.length}</b><span>${warns.length==1?'warning':'warnings'} ›</span></button>`;
 const top=errs[0]||warns[0];
 $('hsum').innerHTML=top?`<b>${errs.length?'Rule break':'Warning'}:</b> ${esc(top[0])}${errs.length+warns.length>1?` <span>+${errs.length+warns.length-1} more</span>`:''} <button class="link" data-go="1">See what to do ›</button>`:has?'<b>All clear:</b> every rule and preference is met.':'';
 const li=(x,c)=>`<li class="${c}"><b>${c=='err'?'Rule break':'Warning'}:</b> ${esc(x[0])}${x[2]?` <span class="who">${esc(x[2].slice(0,6).join(', '))}${x[2].length>6?` <details><summary>and ${x[2].length-6} more</summary>${esc(x[2].slice(6).join(', '))}</details>`:''}</span>`:''}<small>${esc(x[1])}</small></li>`;
 $('iss').innerHTML=errs.map(x=>li(x,'err')).join('')+warns.map(x=>li(x,'warn')).join('')+(has&&!errs.length&&!warns.length?'<li class="good">Every rule and preference is met.</li>':'')+(!has?'<li>No roster for this month yet.</li>':'');
 if(!has||!E.length){$('gridbox').innerHTML=`<div class="empty">${E.length?'No roster for '+MON[M.m-1]+' '+M.y+' yet. Press <b>Generate roster</b>.':'Add your team on the Team tab first.'}</div>`;$('sum').innerHTML='';return}
 const offs=E.map(e=>offArr(e,M));
 let h=`<thead><tr><th class="nm">Name</th>${M.days.map(x=>`<th class="${x.we?'we':''}">${x.d}<br>${WD[x.dw]}</th>`).join('')}</tr></thead><tbody>`;
 E.forEach((e,i)=>{h+=`<tr><th class="nm" title="${esc(e.name)}">${esc(e.name||'Unnamed')}${e.pref?`<small>${e.pref}</small>`:''}</th>`+M.days.map((x,d)=>{const s=asg[i][d],o=offs[i][d];let c='',t='';if(s){c='c'+s+(req(o)?' lw':'');t=s}else if(o){c='c'+o;t=o}else c='cO';if(man(M.mo,e.id,d))c+=' man';return`<td class="${x.we?'we':''}"><button class="${c}" data-i="${i}" data-d="${d}" aria-label="${esc(e.name)} ${fmt(x.key)}: ${s?SN[s]:o?KT[o]:'week off'}">${t}</button></td>`}).join('')+'</tr>'});
 h+='</tbody><tfoot>'+[...SH,'G'].map(s=>`<tr><th class="nm">${s} ${SN[s].toLowerCase()} <small>${s=='G'?'no minimum':'min '+R.min[s]}</small></th>${r.day.map(c=>`<td class="${s!='G'&&c[s]<R.min[s]?'low':''}">${c[s]}</td>`).join('')}</tr>`).join('')+'</tfoot>';
 $('gridbox').innerHTML=`<div class="gw"><table id="grid">${h}</table></div>`;
 const H=['Name','Days / target','G','A','B','C','Weekends off','Most in a week / in a row','Requests given','Preferred shift'];
 $('sum').innerHTML=`<thead><tr>${H.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>`+r.per.map(p=>{const v=[esc(p.e.name||'Unnamed'),`<span class="${p.w!=p.t?'bad':''}">${p.w} / ${p.t}</span>`,p.sc.G,p.sc.A,p.sc.B,p.sc.C,`<span class="${p.fw<p.wkM?'bad':''}">${p.fw} full · ${p.wd} days</span>`,`<span class="${p.m7>R.max7||p.mr>R.maxRun?'bad':''}">${p.m7} / ${p.mr}</span>`,p.lt?`<span class="${p.lg<p.lt?'bad':''}">${p.lg} of ${p.lt}</span>`:'—',p.e.pref?`${p.e.pref} · ${p.w-p.pm} of ${p.w}`:'Any'];return'<tr>'+v.map((x,k)=>`<td data-l="${H[k]}" class="${k&&k<6?'n':''}">${x}</td>`).join('')+'</tr>'}).join('')+'</tbody>';
}
function renderTeam(){
 $('emps').innerHTML=S.emps.map((e,i)=>`<div class="emp" data-i="${i}">
 <div class="er"><input type="text" id="nm-${e.id}" value="${esc(e.name)}" aria-label="Name" data-f="name"><select id="pf-${e.id}" data-f="pref" aria-label="Shift preference">${[['','Any Shift'],['G',SN.G],['A','A : '+SN.A],['B','B : '+SN.B],['C','C : '+SN.C]].map(([v,t])=>`<option value="${v}"${e.pref==v?' selected':''}>${t}</option>`).join('')}</select></div>
 <div class="chips">${(e.off||[]).map((o,j)=>`<span class="chip c${o.k}">${o.f==o.t||!o.t?fmt(o.f):fmt(o.f)+' – '+fmt(o.t)} · ${KT[o.k]||o.k}<button data-rm="${j}" aria-label="Remove">×</button></span>`).join('')||'<span class="note" style="margin:0">No days off entered</span>'}</div>
 <div class="er"><label for="df-${e.id}">Add days off: from, to (optional), type</label><input type="date" id="df-${e.id}"><input type="date" id="dt-${e.id}" aria-label="To"><select id="dk-${e.id}" aria-label="Type"><option value="H">Holiday</option><option value="S">Birthday / Special Day off</option><option value="L">Leave Request</option><option value="W">Weekend Request</option></select><button data-add>Add</button></div>
 <div class="er"><button class="x" data-del>Remove ${esc(e.name||'person')}</button></div>
</div>`).join('');
}
function renderRules(){const R=S.rules;SH.forEach(s=>{$('min'+s).value=R.min[s];$('max'+s).value=R.max[s]});$('max7').value=R.max7;$('maxRun').value=R.maxRun;$('wk').value=R.wk;$('wkMin').value=R.wkMin;$('noCA').checked=R.noCA;$('mix').value=R.mix||'mixed';const M=mInfo(S.month),{full}=targets(M);$('prio').innerHTML=[`Fill every shift's minimum, every day. Never break: holidays and special days off, ${R.max7} days a week, ${R.maxRun} days in a row${R.noCA?', night straight into morning':''}.`,`Same number of working days for everyone: ${full} in ${MON[M.m-1]}. Holiday and leave first use up that week's normal ${7-R.max7} days off; only extra days lower a person's target.`,`Extra people go to the thinnest shift, up to its maximum.`,R.mix=='all'?'Equal mix of A, B and C shifts per person, worked in runs of the same shift.':'Preferred shifts for people who chose one; an even share of mornings, evenings and nights for everyone else, worked in runs of the same shift.',`Full weekends off: ${R.wk} target, ${R.wkMin} minimum, shared out fairly.`,'Weekend Requests, then Leave Requests.',`${SN.G} shift staff work Monday to Friday${ST.G?', '+ST.G:''}, with no rotation. They are not counted in A, B and C cover.`].map(t=>`<li>${esc(t)}</li>`).join('')}
function showTab(t){tab=t;document.querySelectorAll('.t').forEach(b=>b.classList.toggle('on',b.dataset.t==t));['roster','team','rules','data'].forEach(x=>$('p-'+x).hidden=x!=t);if(t=='team')renderTeam();if(t=='rules')renderRules();if(t=='roster')render()}

/* ---------- events ---------- */
document.querySelectorAll('.t').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.t)));
document.querySelector('header').addEventListener('click',e=>{if(!e.target.closest('[data-go]'))return;showTab('roster');$('checks').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
$('month').addEventListener('change',e=>{if(!e.target.value)return;S.month=e.target.value;changed(false);render()});
$('gen').addEventListener('click',async()=>{if(!S.emps.length){say('Add people on the Team tab first.');return}const b=$('gen');b.disabled=true;snap();await generate();b.disabled=false;changed(false);showTab('roster');const r=check(mInfo(S.month),getAsg(mInfo(S.month)));say(r.under?'Roster made, but some shifts could not be filled: see Checks.':'Roster made. Tap any cell to adjust it, it saves by itself.')});
$('gridbox').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;const M=mInfo(S.month),asg=getAsg(M),i=+b.dataset.i,d=+b.dataset.d,c=asg[i][d];snap();asg[i][d]=['A','B','C','G',''][(['A','B','C','G',''].indexOf(c)+1)%5];setAsg(M,asg);(S.manual[M.mo]??={})[S.emps[i].id+'|'+d]=1;changed();render();const nb=document.querySelector(`#grid button[data-i="${i}"][data-d="${d}"]`);nb&&nb.focus()});
$('clr').addEventListener('click',()=>{if(!S.manual[S.month])return say('No edits to clear.');snap();delete S.manual[S.month];changed();render();say('Your edits are unpinned. Generate again to redo those cells.')});
$('undo').addEventListener('click',()=>{const h=hist.pop();if(!h)return;S=JSON.parse(h);$('undo').disabled=!hist.length;changed(false);showTab(tab);say('Undone.')});
function csv(){const M=mInfo(S.month),a=getAsg(M);const q=v=>{if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};return[['Name',...M.days.map(x=>x.key)].join(','),...S.emps.map((e,i)=>[q(e.name),...a[i].map((s,d)=>s||offArr(e,M)[d]||'off')].join(','))].join('\n')}
$('csv').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(csv());say('Roster copied as CSV: paste it into Excel or Google Sheets.')}catch(e){say('Copy was blocked by the browser.')}});
async function saveFile(name,text,type){
 if(NA){try{await NA.shareFile(name,text);return true}catch(e){return false}}
 const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4);return true}
$('dl').addEventListener('click',async()=>{if(await saveFile(`roster-${S.month}.csv`,'\ufeff'+csv(),'text/csv'))say(NA?'':'Roster downloaded. It opens in Excel or Google Sheets.')});
$('emps').addEventListener('input',e=>{const t=e.target,c=t.closest('.emp');if(!c||t.dataset.f!='name')return;S.emps[+c.dataset.i].name=t.value;changed()});
$('emps').addEventListener('focusin',e=>{if(e.target.dataset.f=='name')snap()});
$('emps').addEventListener('change',e=>{const t=e.target,c=t.closest('.emp');if(!c||t.dataset.f!='pref')return;snap();S.emps[+c.dataset.i].pref=t.value;changed()});
$('emps').addEventListener('click',e=>{const b=e.target.closest('button'),c=e.target.closest('.emp');if(!b||!c)return;const i=+c.dataset.i,em=S.emps[i];
 if(b.dataset.rm!=null){snap();em.off.splice(+b.dataset.rm,1);changed();renderTeam()}
 else if(b.hasAttribute('data-add')){let f=$('df-'+em.id).value,t=$('dt-'+em.id).value||f;if(!f){say('Pick a date first.');return}if(t<f)[f,t]=[t,f];const k=$('dk-'+em.id).value;
  if(k=='W'){const sh=(v,n)=>{const[y,m,d]=v.split('-').map(Number),x=new Date(y,m-1,d+n);return`${x.getFullYear()}-${p2(x.getMonth()+1)}-${p2(x.getDate())}`},dw=v=>{const[y,m,d]=v.split('-').map(Number);return new Date(y,m-1,d).getDay()};
   if(dw(f)==0)f=sh(f,-1);if(dw(t)==6)t=sh(t,1);if(dw(f)!=6&&dw(f)!=0&&f==t){say('A Weekend Request needs a Saturday or Sunday.');return}}
  snap();em.off.push({f,t,k});em.off.sort((a,b)=>a.f<b.f?-1:1);changed();renderTeam();say('Day off added. Generate again to update the roster.')}
 else if(b.hasAttribute('data-del')){snap();S.emps.splice(i,1);changed();renderTeam();say(`Removed ${em.name||'person'}. Undo brings them back.`)}});
$('addAll').addEventListener('click',()=>{const ns=$('bulk').value.split('\n').map(s=>s.trim()).filter(Boolean);if(!ns.length)return;if(S.emps.length+ns.length>MAXP){say(`Up to ${MAXP} people per roster.`);return}snap();let k=Date.now();ns.forEach(n=>S.emps.push({id:'e'+(k++).toString(36),name:n.slice(0,60),pref:'',off:[]}));$('bulk').value='';changed();renderTeam();say(`Added ${ns.length} ${ns.length>1?'people':'person'}.`)});
document.querySelector('.rules').addEventListener('change',e=>{const t=e.target,R=S.rules;snap();const v=Math.max(0,parseInt(t.value)||0);
 if(/^m(in|ax)[ABC]$/.test(t.id))R[t.id.slice(0,3)][t.id[3]]=v;else if(t.id=='max7')R.max7=Math.min(7,Math.max(1,v));else if(t.id=='maxRun')R.maxRun=Math.min(14,Math.max(1,v));else if(t.id=='wk'||t.id=='wkMin')R[t.id]=Math.min(5,v);else if(t.id=='noCA')R[t.id]=t.checked;else if(t.id=='mix')R.mix=t.value;
 SH.forEach(s=>{if(R.max[s]<R.min[s])R.max[s]=R.min[s]});if(R.wkMin>R.wk)R.wkMin=R.wk;renderRules();changed()});

/* ---------- my data ---------- */
const reload=()=>{showTab(tab);$('samplebar').hidden=!S.sample};
async function useSample(){S=sample();await generate();changed(false);showTab('roster')}
$('own').addEventListener('click',()=>{snap();const m=S.month;S=blank();S.month=m;changed();showTab('team');say('Paste your team\u2019s names below, one per line.');$('bulk').focus()});
$('smp').addEventListener('click',async()=>{snap();await useSample();say('Sample team loaded. Undo brings yours back.')});
$('bk').addEventListener('click',async()=>{if(await saveFile(`shift-roster-backup-${S.month}.json`,JSON.stringify({app:'shift-roster',...S}),'application/json'))say(NA?'':'Backup downloaded.')});
$('rs').addEventListener('click',()=>$('rsf').click());
$('rsf').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let s=null;try{if(f.size<2e7)s=clean(JSON.parse(await f.text()))}catch(x){}if(!s){say('That file is not a Shift Roster backup, so nothing was changed.');return}snap();S=s;changed(false);showTab('roster');say(`Restored ${S.emps.length} people.`)});
$('wipe').addEventListener('click',()=>{if(!confirm('Delete every name, day off, rule and roster from this device? This cannot be undone.'))return;hist=[];$('undo').disabled=true;S=blank();try{localStorage.removeItem(LS)}catch(e){}$('samplebar').hidden=true;$('saved').textContent='Nothing saved';showTab('team');say('All data deleted from this device.')});
/* the same roster open in two tabs: take over what the other tab saved */
window.addEventListener('storage',e=>{if(e.key!=LS||!e.newValue)return;const s=clean(JSON.parse(e.newValue));if(s){S=s;hist=[];$('undo').disabled=true;reload();say('Updated from another tab.')}});

/* ---------- settings from the admin page ---------- */
function applyCfg(){
 for(const k in SN){const c=CFG.shifts?.[k];if(c){SN[k]=c.name||SN[k];ST[k]=c.time||''}}
 document.querySelectorAll('[data-sn]').forEach(x=>{const k=x.dataset.sn;x.textContent=SN[k];if(ST[k])x.title=ST[k]});
 $('subline').textContent=CFG.subline;
 const end=ST.C.split(/[–-]/)[1]?.trim(),st=ST.A.split(/[–-]/)[0]?.trim();
 $('noCAnote').textContent=end&&st?`C ends ${end}, A starts ${st}${end==st?': no rest at all':''}.`:'Avoids a morning shift with little or no rest after a night.';
 const n=CFG.notice,b=$('notice');b.hidden=!(n&&n.on&&n.text);if(!b.hidden){b.textContent=n.text+' ';if(/^https:\/\//.test(n.link||'')){const a=document.createElement('a');a.href=n.link;a.textContent=n.linkText||'Read more';if(NA)a.target='_blank';b.append(a)}}
}
async function start(){
 applyCfg();
 const l=clean(lsGet());
 if(l){S=l;showTab(tab);$('samplebar').hidden=!S.sample;if(!S.rosters[S.month]&&S.sample)await useSample()}
 else{S=sample();render();await useSample();say('')}
 document.documentElement.dataset.ready='1';
 if(NA)NA.boot({get tab(){return tab},showTab,links:$('applinks'),config:c=>{CFG={...CFG,...c};applyCfg();reload()}});
}
start();
})();
