(()=>{const $=i=>document.getElementById(i),v=(i,d)=>{const x=parseFloat($(i).value);return Number.isFinite(x)?Math.max(0,x):d};
const run=()=>{const n=(v('ca',0)+v('cb',0)+v('cc',0))*7,d=Math.min(7,Math.max(1,v('cd',5))),l=Math.min(60,v('cl',0)),p=Math.ceil(+(n/d/(1-l/100)).toFixed(6));
$('cr').innerHTML=n?`You need <b>${p} ${p==1?'person':'people'}</b>: ${n} shifts a week, ${d} days each, with ${l}% away.`:'Enter how many people you need on each shift.'};
$('calc').addEventListener('input',run);$('calc').addEventListener('submit',e=>e.preventDefault());run()})();
