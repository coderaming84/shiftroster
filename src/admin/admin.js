/* Admin page. There is no secret in this file: it can only publish with the owner's own GitHub key.
   The key is stored encrypted (PBKDF2 + AES-GCM) and used only with api.github.com. There are two places it can be kept:
   - on this device, locked with a password the owner chose;
   - in the repository (content/admin-login.json), so that a password alone opens the page on every device. That file is public, so anyone
     could try passwords on it at leisure. This page therefore makes that password itself: 20 random characters, about 99 bits. */
(()=>{
if(top!==self){document.body.textContent='';return}
const $=i=>document.getElementById(i),REPO=document.body.dataset.repo,DESK=document.body.dataset.desk,API='https://api.github.com/repos/',K='sr.admin.key',BR='main',LF='content/admin-login.json';
let token='',shared=null,made='',head='',C=null,C0='',files={},files0={},uploads={},tab='home',open=null,idle;
document.querySelectorAll('.rn').forEach(x=>x.textContent=REPO.split('/')[1]);
const msg=(t,e)=>{$('msg').textContent=t||'';$('msg').className=e===1?'e':e||''};
const el=(t,p={},...k)=>{const n=document.createElement(t);for(const a in p)if(p[a]!=null)a.startsWith('on')?n.addEventListener(a.slice(2),p[a]):a in n&&a!='list'?n[a]=p[a]:n.setAttribute(a,p[a]);n.append(...k.flat().filter(x=>x!=null&&x!==false));return n};

/* ---------- key storage ---------- */
const b64=u=>{let s='';new Uint8Array(u).forEach(b=>s+=String.fromCharCode(b));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const dk=async(pw,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function seal(tk,pw){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));return{s:b64(salt),i:b64(iv),d:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},await dk(pw,salt),new TextEncoder().encode(tk)))}}
async function unseal(o,pw){return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(o.i)},await dk(pw,un(o.s)),un(o.d)))}

const AB='abcdefghjkmnpqrstuvwxyz23456789',plain=p=>p.toLowerCase().replace(/[^a-z0-9]/g,'');
/* a random password without look-alike letters, every character equally likely */
const makePw=()=>{let s='';while(s.length<20)for(const x of crypto.getRandomValues(new Uint8Array(32)))if(x<248&&s.length<20)s+=AB[x%31];return s.match(/.{5}/g).join('-')};
/* the login file for all devices: an object, null when there is none, undefined when GitHub could not be reached */
async function readShared(){try{const r=await fetch(API+REPO+'/contents/'+LF,{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});if(r.status==404)return null;if(!r.ok)return;const o=await r.json();return o&&o.s&&o.i&&o.d?o:null}catch(e){}}
async function unlock(pw){const l=localStorage.getItem(K);
 if(shared&&plain(pw))try{return await unseal(shared,plain(pw))}catch(e){}
 return unseal(JSON.parse(l),pw)}

/* ---------- GitHub ---------- */
async function ghAt(repo,path,opt={}){let r;
 try{r=await fetch(API+repo+path,{...opt,cache:'no-store',headers:{Accept:opt.raw?'application/vnd.github.raw+json':'application/vnd.github+json',Authorization:'Bearer '+token,...(opt.body?{'Content-Type':'application/json'}:{})}})}catch(e){throw Object.assign(new Error('No connection to GitHub. Check the internet and try again.'),{status:0})}
 if(!r.ok){const e=new Error({401:'GitHub does not accept this key. It may have expired: set up this device again.',403:`This key is not allowed to do that in ${repo.split('/')[1]}. Make a new key with "Forgot the password, or use a new key".`,404:`This key cannot see ${repo}. Give it access to that repository.`,409:'conflict',422:'conflict'}[r.status]||'GitHub answered with error '+r.status+'.');e.status=r.status;throw e}
 return opt.raw?r.blob():r.status==204?null:r.json()}
const gh=(p,o)=>ghAt(REPO,p,o);
const utf=b=>new TextDecoder().decode(un(b.replace(/\s/g,'')));
async function load(){
 msg('Loading…');await loadSite();await desk.enter();
 $('login').hidden=$('setup').hidden=true;$('ed').hidden=$('out').hidden=false;msg('');draw()}
async function loadSite(){
 const repo=await gh('');if(!repo.permissions?.push)throw new Error('This key can read the site but not change it. Give it Contents: Read and write.');
 head=(await gh('/git/ref/heads/'+BR)).object.sha;
 const t=await gh(`/git/trees/${head}?recursive=1`),want=t.tree.filter(x=>x.path=='content/site.json'||x.path=='content/home.md'||/^content\/pages\/[^/]+\.md$/.test(x.path));
 files={};await Promise.all(want.map(async x=>{files[x.path]=utf((await gh('/git/blobs/'+x.sha)).content)}));
 C=JSON.parse(files['content/site.json']);delete files['content/site.json'];
 C0=JSON.stringify(C);files0={...files};uploads={};open=null}
/* a new GitHub key, locked with the password already in use, and kept in the same place as the old one */
async function rekey(t,pw){
 let all=false;if(shared&&plain(pw))try{await unseal(shared,plain(pw));all=true}catch(e){}
 if(!all)try{await unseal(JSON.parse(localStorage.getItem(K)),pw)}catch(e){throw new Error('Wrong password.')}
 const old=token;token=t;
 try{const repo=await gh('');if(!repo.permissions?.push)throw new Error('This key cannot change the site. Check steps 2 and 3.');
  if(all){const o=await seal(t,plain(pw));await commit([{path:LF,content:JSON.stringify(o)+'\n'}],'Admin page: password login');shared=o}else localStorage.setItem(K,JSON.stringify(await seal(t,pw)))
 }catch(e){token=old;throw e.message=='conflict'?new Error('The site was changed somewhere else since you opened this page. Lock and unlock, then try again.'):e}}
const keyLink='https://github.com/settings/personal-access-tokens/new?'+new URLSearchParams({name:'Shift Roster admin page',description:'Used only by shiftroster.customercareone.com/perunna',expires_in:'365',contents:'write',issues:'write',pull_requests:'write',actions:'write'});
$('mktok').href=keyLink;$('dn').textContent=DESK.split('/')[1];
const changes=()=>{const o=[];if(JSON.stringify(C)!=C0)o.push({path:'content/site.json',content:JSON.stringify(C,null,2)+'\n'});
 for(const f in files)if(files[f]!==files0[f])o.push({path:f,content:files[f]});
 for(const f in files0)if(!(f in files))o.push({path:f,del:true});
 for(const f in uploads)if(JSON.stringify(C).includes(f.replace('content','')))o.push({path:f,b64:uploads[f]});return o};
const mark=()=>{const n=changes().length;$('pub').disabled=$('disc').disabled=!n;$('st').textContent=n?'You have website changes that are not published yet.':'Everything is published.';$('bar').hidden=!n&&!(tab in P)};
/* one commit on top of the version that was loaded; never overwrites someone else's change */
async function commit(ch,text){
  const now=(await gh('/git/ref/heads/'+BR)).object.sha;
  if(now!=head)throw Object.assign(new Error('conflict'),{status:409});
  const base=(await gh('/git/commits/'+head)).tree.sha,tree=[];
  for(const c of ch)tree.push({path:c.path,mode:'100644',type:'blob',...(c.del?{sha:null}:c.b64?{sha:(await gh('/git/blobs',{method:'POST',body:JSON.stringify({content:c.b64,encoding:'base64'})})).sha}:{content:c.content})});
  const t=await gh('/git/trees',{method:'POST',body:JSON.stringify({base_tree:base,tree})});
  const m=await gh('/git/commits',{method:'POST',body:JSON.stringify({message:text,tree:t.sha,parents:[head]})});
  await gh('/git/refs/heads/'+BR,{method:'PATCH',body:JSON.stringify({sha:m.sha,force:false})});
  head=m.sha;return m.sha}
async function publish(){
 const bad=check();if(bad){msg(bad,1);return}
 const ch=changes();$('pub').disabled=true;msg('Publishing…');
 try{
  const sha=await commit(ch,'Admin page: update '+ch.map(c=>c.path.replace('content/','')).join(', '));
  C0=JSON.stringify(C);files0={...files};uploads={};mark();watch(sha)
 }catch(e){msg(e.message=='conflict'?'The site was changed somewhere else since you opened this page. Copy any long text you wrote, then lock and unlock to load the latest version.':'Not published. '+e.message,1);mark()}}
/* the site is rebuilt after each change: wait until the live copy shows it */
async function watch(sha){const t0=Date.now();msg('Saved. The site is being rebuilt, which normally takes one to two minutes…');
 while(Date.now()-t0<6e5){await new Promise(r=>setTimeout(r,8000));if(sha!=head)return;try{const v=await(await fetch('/version.json?'+Date.now(),{cache:'no-store'})).json();if(v.sha==sha){msg('Live now. If you still see the old page, refresh it after a few minutes.');return}}catch(e){}}
 msg('Saved, but the new version is not live after 10 minutes. Open the Actions tab of the GitHub repository to see why.',1)}

/* ---------- checks before publishing (the build repeats them) ---------- */
function check(){const url=u=>/^https?:\/\/[^\s"'<>]+$/.test(u),A=C.ads;
 if(!C.title.trim()||!C.description.trim())return'The page title and description cannot be empty.';
 if(!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(C.contactEmail))return'The contact email is not a valid address.';
 for(const k of'ABCG')if(!C.shifts[k].name.trim())return`Shift ${k} needs a name.`;
 if(A.adsense.client&&!/^ca-pub-\d{16}$/.test(A.adsense.client))return'The AdSense publisher ID must look like ca-pub- followed by 16 digits.';
 if(A.adsense.on&&!A.adsense.client)return'Enter the AdSense publisher ID before you switch AdSense on.';
 for(const n in A.slots){const s=A.slots[n],nm=SL[n][0];if(s.mode=='banner'&&!(s.image&&url(s.link)))return`${nm}: your own banner needs a picture and a link that starts with https://`;if(s.mode=='adsense'&&!/^\d{6,14}$/.test(s.adsenseSlot))return`${nm}: enter the ad unit number from AdSense.`}
 if(C.app.ads.bannerId&&!/^ca-app-pub-\d{16}\/\d{8,12}$/.test(C.app.ads.bannerId))return'The AdMob banner ID must look like ca-app-pub-0000000000000000/0000000000.';
 if(C.app.playUrl&&!/^https:\/\/play\.google\.com\//.test(C.app.playUrl))return'The Google Play link must start with https://play.google.com/';
 if(C.notice.on&&!C.notice.text.trim())return'The notice is on but has no text.';if(C.notice.link&&!/^https:\/\//.test(C.notice.link))return'The notice link must start with https://';
 for(const f in files){if(f=='content/home.md')continue;const p=split(files[f]);if(!p||!p.h.title||!p.h.description)return`${f.split('/').pop()}: title and description are required.`}
 return''}

/* ---------- form pieces ---------- */
const at=(o,p)=>p.split('.').reduce((a,k)=>a[k],o),put=(o,p,v)=>{const k=p.split('.'),l=k.pop();at0(o,k)[l]=v},at0=(o,k)=>k.reduce((a,x)=>a[x],o);
const hint=t=>t?el('small',{},t):null;
const txt=(l,p,h,max)=>{const i=el('input',{type:'text',value:at(C,p)??'',oninput:e=>{put(C,p,e.target.value.trim());cnt();mark()}}),n=max?el('small'):null,cnt=()=>{if(n)n.textContent=`${i.value.length} characters. Google usually shows about ${max}.`};cnt();return el('label',{},l,i,n,hint(h))};
const area=(l,p,h)=>el('label',{},l,el('textarea',{value:at(C,p)??'',oninput:e=>{put(C,p,e.target.value.trim());mark()}}),hint(h));
const num=(l,p,lo,hi,h)=>el('label',{},l,el('input',{type:'number',min:lo,max:hi,value:at(C,p),onchange:e=>{const v=Math.min(hi,Math.max(lo,Math.round(+e.target.value)||0));e.target.value=v;put(C,p,v);mark()}}),hint(h));
const chk=(l,p,h)=>el('div',{},el('label',{className:'ck'},el('input',{type:'checkbox',checked:!!at(C,p),onchange:e=>{put(C,p,e.target.checked);mark()}}),l),hint(h));
const card=(t,...k)=>el('section',{className:'card g'},t?el('h2',{},t):null,...k),g2=(...k)=>el('div',{className:'g2'},...k);
const SL={belowTool:['Below the roster tool','Home page, under the Checks list. The most seen place.'],homeMiddle:['Middle of the home page','Between the text sections.'],guideTop:['Guide, near the top','After the first part of each guide.'],guideBottom:['Guide, at the end','After the last part of each guide.']};

/* ---------- panes ---------- */
const P={
 text:['Text and SEO',()=>[card('Search result',txt('Page title','title','What people see as the blue link in Google.',60),area('Page description','description','One or two sentences. Google may show it under the title.')),
  card('Roster header',txt('Line under the name','subline')),
  card('Notice',chk('Show a notice above the roster','notice.on','Appears on the website and in the Android app.'),txt('Text','notice.text'),g2(txt('Link (optional)','notice.link'),txt('Link text','notice.linkText'))),
  card('Contact',txt('Contact email','contactEmail','Shown on the contact, privacy and terms pages. Make sure this mailbox works.')),
  card('Search engine verification',g2(txt('Google Search Console code','verification.google','Only the code inside content="…"'),txt('Bing Webmaster code','verification.bing')))]],
 shifts:['Shifts and rules',()=>[card('Shift names and hours',...'ABCG'.split('').map(k=>g2(txt(`Shift ${k} name`,`shifts.${k}.name`),txt(`Shift ${k} hours`,`shifts.${k}.time`))),hint('If you rename a shift, also update the line under the name on the Text and SEO tab.')),
  card('Starting rules for new users',hint('People who already have a roster keep their own rules.'),g2(...'ABC'.split('').map(k=>num(`Minimum on ${k}`,`defaults.min.${k}`,0,100))),g2(num('Most days in a week','defaults.max7',1,7),num('Most days in a row','defaults.maxRun',1,14)),g2(num('Weekends off, target','defaults.wk',0,5),num('Weekends off, minimum','defaults.wkMin',0,5)),chk('No night shift straight into a morning shift','defaults.noCA'),num('People in the sample team','sampleSize',6,50))]],
 faq:['Questions',()=>[card('Questions and answers',hint('Shown on the home page and given to search engines and AI assistants. Short, factual answers work best.'),...C.faq.map((f,i)=>el('div',{className:'card g'},txt('Question','faq.'+i+'.q'),area('Answer','faq.'+i+'.a'),el('div',{className:'row'},el('button',{onclick(){if(i){[C.faq[i-1],C.faq[i]]=[C.faq[i],C.faq[i-1]];draw()}},disabled:!i},'Move up'),el('button',{className:'del',onclick(){C.faq.splice(i,1);draw()}},'Remove')))),el('button',{onclick(){C.faq.push({q:'',a:''});draw()}},'Add a question'))]],
 ads:['Adverts',()=>[card('Google AdSense',hint('Switch this on after Google has approved the site.'),chk('Show Google adverts on the website','ads.adsense.on'),txt('Publisher ID','ads.adsense.client','Looks like ca-pub-1234567890123456. Fill it in when you apply, so Google can verify the site.')),...Object.keys(SL).map(slotCard)]],
 pages:['Guides and pages',pagesPane],
 app:['Android app',()=>[card('Google Play',txt('Google Play link','app.playUrl','Adds an Android app link to the menu.')),card('AdMob adverts in the app',hint('Takes effect the next time each person opens the app. The AdMob app ID is fixed inside the app: see docs/RELEASE.md.'),chk('Show a banner advert in the app','app.ads.on'),txt('Banner ad unit ID','app.ads.bannerId','Looks like ca-app-pub-1234567890123456/1234567890'))]],
 login:['Login',loginPane]
};
/* turn the password login for all devices on, renew it, or turn it off */
function loginPane(){
 const work=async(ch,text,done)=>{document.querySelectorAll('#pane button').forEach(b=>b.disabled=true);msg('Saving…');try{await commit(ch,text);done()}catch(e){msg(e.message=='conflict'?'The site was changed somewhere else since you opened this page. Lock and unlock, then try again.':'Not saved. '+e.message,1)}draw()};
 if(made){const btn=el('button',{className:'pri',disabled:true,async onclick(){const o=await seal(token,plain(made));await work([{path:LF,content:JSON.stringify(o)+'\n'}],'Admin page: password login',()=>{shared=o;made='';localStorage.removeItem(K);msg('Done. From now on, this password opens the admin page on every device.')})}},'Use this password');
  return[card('Your new password',el('input',{type:'text',readOnly:true,value:made,className:'code','aria-label':'New password',onfocus:e=>e.target.select()}),
   el('div',{className:'row'},el('button',{async onclick(){try{await navigator.clipboard.writeText(made);msg('Copied. Now save it in your password manager.')}catch(e){msg('Select the password and copy it.')}}},'Copy'),el('button',{onclick(){made=makePw();draw()}},'Make a different one')),
   hint('Save it now, for example in Google Password Manager. It is not shown again, and nobody can look it up for you. Capital letters and dashes do not matter when you type it.'),
   el('label',{className:'ck'},el('input',{type:'checkbox',onchange:e=>{btn.disabled=!e.target.checked}}),'I have saved this password'),el('div',{className:'row'},btn,el('button',{onclick(){made='';draw()}},'Cancel')))]}
 return[card('Password login',el('p',{},shared?'On. You open this page with your password on any phone or computer, without a GitHub key.':'Off. Each new phone or computer still asks for a GitHub key once.'),
  el('div',{className:'row'},el('button',{className:shared?'':'pri',onclick(){made=makePw();msg('');draw()}},shared?'Change the password':'Turn on password login'),shared?el('button',{className:'del',onclick(){if(confirm('Turn off password login? Every device will need the GitHub key again.'))work([{path:LF,del:true}],'Admin page: turn off password login',()=>{shared=null;msg('Password login is off.')})}},'Turn off'):null),
  hint('The page makes the password for you. Your GitHub key is kept in the public repository of this site, encrypted with that password, so the password has to be too long for anyone to guess.'),
  hint('If someone may have learned the password, delete the key in your GitHub settings and set this page up again. The old password is then useless.'))]}
function slotCard(n){const p='ads.slots.'+n,s=C.ads.slots[n];
 return card(SL[n][0],hint(SL[n][1]),el('label',{},'What to show',el('select',{onchange:e=>{s.mode=e.target.value;draw()}},...[['off','Nothing (the space is closed)'],['adsense','Google advert'],['banner','My own banner or another advertiser']].map(([v,t])=>el('option',{value:v,selected:s.mode==v},t)))),
  s.mode=='adsense'?txt('Ad unit number',p+'.adsenseSlot','From AdSense: Ads, By ad unit. The number after data-ad-slot.'):null,
  s.mode=='banner'?el('div',{className:'g'},s.image?el('img',{className:'prev',alt:'Current banner',src:uploads['content'+s.image]?'data:image/*;base64,'+uploads['content'+s.image]:s.image}):null,el('label',{},'Picture',el('input',{type:'file',accept:'image/png,image/jpeg,image/webp,image/gif',onchange:e=>pic(e,s)}),hint('PNG, JPG, WebP or GIF, up to 1 MB. 970 × 250 works well on computers and phones.')),txt('Link',p+'.link','Where the advert leads, starting with https://'),txt('Description',p+'.alt','Read aloud by screen readers.')):null)}
async function pic(e,s){const f=e.target.files[0];if(!f)return;const x={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'}[f.type];if(!x||f.size>1048576){msg('Choose a PNG, JPG, WebP or GIF picture up to 1 MB.',1);return}
 const buf=await f.arrayBuffer(),im=new Image(),u=URL.createObjectURL(f);im.src=u;try{await im.decode()}catch(_){msg('That file is not a picture the browser can read.',1);return}
 const h=b64(await crypto.subtle.digest('SHA-256',buf)).replace(/[^a-z0-9]/gi,'').slice(0,10).toLowerCase(),name=`/ads/${h}.${x}`;s.image=name;s.w=im.naturalWidth;s.h=im.naturalHeight;uploads['content'+name]=b64(buf);URL.revokeObjectURL(u);msg('');draw()}
const split=s=>{const m=s.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);if(!m)return null;const h={};m[1].split(/\r?\n/).forEach(l=>{const i=l.indexOf(':');if(i>0)h[l.slice(0,i).trim()]=l.slice(i+1).trim()});return{h,b:m[2]}},join=(h,b)=>'---\n'+Object.keys(h).map(k=>k+': '+String(h[k]).replace(/[\r\n]+/g,' ')).join('\n')+'\n---\n'+b;
const day=()=>new Date().toISOString().slice(0,10);
function pagesPane(){
 if(open=='content/home.md')return[card('Home page text',el('textarea',{className:'big','aria-label':'Text',value:files[open],oninput:e=>{files[open]=e.target.value;mark()}}),fmtHelp(),back())];
 if(open){const p=split(files[open])||{h:{},b:files[open]},f=(l,k,h)=>el('label',{},l,el('input',{type:'text',value:p.h[k]||'',oninput:e=>{p.h[k]=e.target.value.trim();save()}}),hint(h)),save=()=>{p.h.updated=day();files[open]=join(p.h,p.b);mark()};
  return[card(p.h.title||'New page',f('Title','title'),f('Title for Google (optional)','seoTitle','About 60 characters.'),f('Description','description','One or two sentences for search results.'),p.h.type=='guide'?el('label',{className:'ck'},el('input',{type:'checkbox',checked:p.h.ads=='true',onchange:e=>{p.h.ads=String(e.target.checked);save()}}),'Allow adverts on this guide'):null,el('label',{},'Text',el('textarea',{className:'big',value:p.b,oninput:e=>{p.b=e.target.value;save()}})),fmtHelp(),el('div',{className:'row'},back(),p.h.type=='guide'?el('button',{className:'del',onclick(){if(confirm('Delete this guide? Links to it will stop working.')){delete files[open];open=null;draw()}}},'Delete guide'):null))]}
 const L=Object.keys(files).filter(f=>f!='content/home.md').map(f=>({f,h:split(files[f])?.h||{}})).sort((a,b)=>(+a.h.order||99)-(+b.h.order||99)),li=(f,t,n)=>el('li',{},el('span',{},el('b',{},t),hint(n)),el('button',{onclick(){open=f;draw();scrollTo(0,0)}},'Edit'));
 return[card('Home page',el('ul',{className:'pl'},li('content/home.md','Home page text','The text below the roster tool'))),
  card('Guides',el('ul',{className:'pl'},...L.filter(x=>x.h.type=='guide').map(x=>li(x.f,x.h.title,'/'+x.f.split('/').pop().replace('.md','')+'/'))),el('button',{onclick(){const t=(prompt('Title of the new guide')||'').trim();if(!t)return;const s=t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60),f=`content/pages/${s}.md`;if(!s||['perunna','guides','assets','ads'].includes(s)||f in files){msg('Choose a different title: that address is already used.',1);return}files[f]=join({title:t,seoTitle:'',description:'',type:'guide',order:L.length+1,updated:day(),ads:'true'},'Write the short answer first, in one or two sentences.\n\n## First heading\n\nText.\n');open=f;msg('');draw()}},'Add a guide')),
  card('Other pages',el('ul',{className:'pl'},...L.filter(x=>x.h.type!='guide').map(x=>li(x.f,x.h.title,'/'+x.f.split('/').pop().replace('.md','')+'/'))))]}
const back=()=>el('button',{onclick(){open=null;draw()}},'Back to the list'),fmtHelp=()=>hint('Formatting: ## makes a heading, **text** is bold, - starts a list item, [words](https://address) makes a link. Leave lines with {{ }} as they are.');
const go=k=>{tab=k;open=null;desk.at(k);msg('');draw();scrollTo(0,0)};
const desk=Desk({el,msg,ghAt,SITE:REPO,DESK,b64,keyLink,rekey,redraw:()=>draw(),go,tabs:()=>tabs(),afterMerge:async()=>{if(!changes().length)await loadSite()}});
const group=(name,O)=>el('div',{className:'tg'},el('span',{},name),el('div',{role:'tablist','aria-label':name},Object.keys(O).map(k=>{const n=k=='tell'?desk.waiting():0;return el('button',{role:'tab',type:'button','data-t':k,'aria-selected':String(k==tab),onclick(){go(k)}},O[k][0],n?el('span',{className:'dot','aria-label':n+' waiting for you'},String(n)):null)})));
function tabs(){const n=desk.waiting(),f=document.activeElement?.dataset?.t;document.title=(n?`(${n}) `:'')+'Admin | Shift Roster';$('tabs').replaceChildren(group('App and Claude',desk.P),group('Website',P));if(f)$('tabs').querySelector(`[data-t=${f}]`)?.focus({preventScroll:true})}
function draw(){tabs();const d=tab in desk.P;$('pane').replaceChildren(...(d?desk.pane(tab):P[tab][1]()).flat().filter(Boolean));mark()}

/* ---------- sign in and out ---------- */
const gate=async renew=>{desk.leave();tab='home';token='';made='';C=null;files={};uploads={};$('ed').hidden=$('out').hidden=true;$('pane').replaceChildren();$('login').hidden=$('setup').hidden=true;
 if(!renew){const s=await readShared();if(C)return;if(s!==undefined)shared=s;else if(!localStorage.getItem(K))msg('GitHub could not be reached to look for your login. Check the connection and refresh the page.',1)}
 const has=!renew&&!!(shared||localStorage.getItem(K));$('login').hidden=!has;$('setup').hidden=has;$('goback').hidden=!renew;(has?$('pw'):$('tok')).focus()};
$('unlock').addEventListener('submit',async e=>{e.preventDefault();msg('Unlocking…');const pw=$('pw').value;$('pw').value='';try{token=await unlock(pw)}catch(x){msg('Wrong password.',1);return}try{await load()}catch(x){token='';msg(x.message,1)}});
$('mk').addEventListener('submit',async e=>{e.preventDefault();const t=$('tok').value.trim(),p=$('np').value;if(p.length<12){msg('Use a password of at least 12 characters.',1);return}token=t;try{await load();localStorage.setItem(K,JSON.stringify(await seal(t,p)));if(shared)msg('Opened. If your old GitHub key has ended, go to Login and change the password, so that all devices use the new key.');$('tok').value=$('np').value=''}catch(x){token='';msg(x.message,1)}});
$('forget').addEventListener('click',()=>{msg('');gate(true)});
$('goback').addEventListener('click',()=>{msg('');gate()});
const leave=()=>!C||!changes().length||confirm('You have changes that are not published. Lock and lose them?');
$('out').addEventListener('click',()=>{if(leave()){msg('Locked.');gate()}});
$('disc').addEventListener('click',()=>{if(confirm('Discard all changes since the last publish?')){C=JSON.parse(C0);files={...files0};uploads={};open=null;msg('');draw()}});
$('pub').addEventListener('click',publish);
addEventListener('beforeunload',e=>{if(C&&changes().length||desk.busy())e.preventDefault()});
/* lock by itself after 30 minutes without use, unless there is unpublished work */
const poke=()=>{clearTimeout(idle);idle=setTimeout(()=>{if(C&&!changes().length&&!made&&!desk.busy()){gate();msg('Locked after 30 minutes without use.')}},18e5)};['pointerdown','keydown'].forEach(x=>addEventListener(x,poke));poke();
gate();
})();
