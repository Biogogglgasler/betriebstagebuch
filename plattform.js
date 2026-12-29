// Eigenständige Fassung: ersetzt die Claude-Umgebung.
// Daten liegen als daten/<Sammlung>.json (Fütterung je Jahr: daten/tage-2027.json) in einem privaten GitHub-Speicher.
(()=>{
 const API=window.EIGEN_API||'https://api.github.com',LSV='btb-verbindung';
 const lies=()=>{try{return JSON.parse(localStorage.getItem(LSV))}catch{return null}};
 let v=lies(),stand={},alt={},letzte=null,aboListe=[],schreibt=Promise.resolve(),uhr=null;
 const fehl=code=>Object.assign(new Error(code),{code});
 async function api(pfad,opt={},vb=v){
  let r;try{r=await fetch(API+pfad,{cache:'no-store',...opt,headers:{Accept:opt.roh?'application/vnd.github.raw+json':'application/vnd.github+json',Authorization:'Bearer '+vb.schluessel,'X-GitHub-Api-Version':'2022-11-28',...(opt.body?{'Content-Type':'application/json'}:{})}})}catch{throw fehl('unavailable')}
  if(r.status===401)throw fehl('revoked');
  return r}
 const R=(vb=v)=>'/repos/'+vb.speicher.split('/').map(encodeURIComponent).join('/');
 const datei=(c,id)=>c==='tage'?`tage-${id.slice(0,4)}.json`:c+'.json';
 const b64=s=>{const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(o)};
 // Verzeichnis lesen und nur geänderte Dateien nachladen. Fehlt das Verzeichnis, ist das ein Fehler und kein leerer Speicher.
 async function hole(){
  const r=await api(R()+'/contents/daten');if(!r.ok)throw fehl('unavailable');
  const neu={};
  for(const f of await r.json()){if(!f.name.endsWith('.json'))continue;
   const a=alt[f.name],h=stand[f.name];
   // GitHub zeigt kurz nach dem Schreiben manchmal noch die Fassung davor
   if(h&&a&&a.sha===f.sha&&Date.now()<a.bis){neu[f.name]=h;continue}
   if(h?.sha===f.sha){neu[f.name]=h;continue}
   const b=await api(R()+'/git/blobs/'+f.sha,{roh:true});if(!b.ok)throw fehl('unavailable');
   let d;try{d=JSON.parse(await b.text())}catch{throw fehl('beschaedigt')}
   neu[f.name]={sha:f.sha,d}}
  for(const n in stand)if(!neu[n]&&alt[n]?.sha===null&&Date.now()<alt[n].bis)neu[n]=stand[n];
  stand=neu}
 let lauf=null;const frisch=()=>lauf??=hole().finally(()=>{lauf=null});
 async function schreib(c,id,d){
  // Nacheinander schreiben. Hat ein anderes Gerät dazwischen geschrieben, lehnt GitHub wegen der alten sha ab, und der Abgleich prüft neu.
  const n=datei(c,id),h=stand[n],neu={...h?.d};if(d)neu[id]=d;else delete neu[id];
  const sort=Object.fromEntries(Object.keys(neu).sort().map(k=>[k,neu[k]]));
  const r=await api(R()+'/contents/daten/'+encodeURIComponent(n),{method:'PUT',body:JSON.stringify({message:(d?'Eintrag ':'Gelöscht ')+c+'/'+id,content:b64(JSON.stringify(sort,null,1)+'\n'),...(h?{sha:h.sha}:{})})});
  if(r.status===409||r.status===422){delete alt[n];throw fehl('neu')}
  if(r.status===403||r.status===404)throw fehl('nurlesen');
  if(!r.ok)throw fehl('unavailable');
  const j=await r.json();alt[n]={sha:h?.sha??null,bis:Date.now()+60000};stand={...stand,[n]:{sha:j.content.sha,d:sort}};kopieBald()}
 const reihe=f=>{const p=schreibt.then(f,f);schreibt=p.catch(()=>{});return p};
 const alle=c=>Object.entries(stand).filter(([n])=>c==='tage'?/^tage-\d{4}\.json$/.test(n):n===c+'.json').flatMap(([,x])=>Object.entries(x.d));
 function sicht(q){let a=alle(q.c).filter(([,e])=>q.w.every(([f,o,x])=>o==='>='?e[f]>=x:o==='<='?e[f]<=x:e[f]===x));
  if(q.o)a.sort((x,y)=>String(x[1][q.o[0]]).localeCompare(String(y[1][q.o[0]]))*(q.o[1]==='desc'?-1:1));if(q.l)a=a.slice(0,q.l);
  return{docs:a.map(([id,e])=>({id,data:()=>e})),metadata:{fromCache:false,hasPendingWrites:false}}}
 async function runde(){try{await frisch();for(const a of [...aboListe]){const s=sicht(a.q),j=JSON.stringify(s.docs.map(d=>[d.id,d.data()]));if(j!==a.j){a.j=j;a.next(s);kopieBald()}}}
  catch(x){if(x.code==='revoked'){const l=aboListe;aboListe=[];for(const a of l)a.err?.(x)}}}
 const frage=q=>({where:(...w)=>frage({...q,w:[...q.w,w]}),orderBy:(...o)=>frage({...q,o}),limit:l=>frage({...q,l}),
  async get(){await frisch();return sicht(q)},
  onSnapshot(next,err){const a={q,next,err};aboListe.push(a);clearTimeout(uhr);uhr=setTimeout(runde,50);return()=>{aboListe=aboListe.filter(x=>x!==a)}}});
 const db={collection:c=>frage({c,w:[]}),doc:p=>{const[c,id]=p.split('/');return{
  async get(){await frisch();const d=stand[datei(c,id)]?.d[id];return{exists:!!d,data:()=>d,metadata:{fromCache:false}}},
  set:d=>reihe(()=>schreib(c,id,d)),delete:()=>reihe(()=>stand[datei(c,id)]?.d[id]?schreib(c,id,null):undefined)}}};
 setInterval(()=>{if(!document.hidden&&aboListe.length)runde()},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&aboListe.length)runde()});
 const $=i=>document.getElementById(i);
 // Kopie in einem Ordner auf dem PC, zum Beispiel in OneDrive. Nur Browser mit Ordnerzugriff (Edge, Chrome am PC). Die Kopie wird nie eingelesen.
 const kann='showDirectoryPicker'in window;let ordner=null,kUhr=null,kLauf=null;
 const idb=f=>new Promise((ok,nein)=>{const r=indexedDB.open('btb-kopie',1);r.onupgradeneeded=()=>r.result.createObjectStore('x');r.onerror=()=>nein(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction('x','readwrite'),q=f(t.objectStore('x'));t.oncomplete=()=>{d.close();ok(q.result)};t.onerror=()=>{d.close();nein(t.error)}}});
 function daten(){const o={};for(const k of Object.keys(localStorage))if(k.startsWith('btb-c-')&&k!=='btb-c-strom')try{o[k.slice(6)]={...JSON.parse(localStorage[k]).d}}catch{}
  try{for(const[p,e]of Object.entries(JSON.parse(localStorage['btb-post']||'{}'))){const[c,id]=p.split('/');o[c]??={};if(e.d)o[c][id]=e.d;else delete o[c][id]}}catch{}return o}
 // Sicherung und Tabellen als {Dateiname:Inhalt}, null ohne Einträge
 function dateien(){const d=daten(),o={};if(!Object.values(d).some(x=>Object.keys(x).length))return null;
   o['Betriebstagebuch_Sicherung.json']=JSON.stringify(d,null,1);
   for(const y of new Set(Object.keys(d.tage||{}).map(k=>k.slice(0,4))))if(window.eigen.tabelle)o[`Betriebstagebuch_${y}.csv`]=window.eigen.tabelle(y);
   const F=[['gas','h1','Haube 1 (%)'],['gas','h2','Haube 2 (%)'],['kontrolle','fermenter','Fermenter (°C)'],['kontrolle','nachgaerer','Nachgärer (°C)'],['stunden','dosierer','Dosierer (h)'],['stunden','rw_fermenter','Rührwerk Fermenter (h)'],['stunden','rw_nachgaerer','Rührwerk Nachgärer (h)'],['stunden','rw_endlager','Rührwerk Endlager (h)']],Z={};
   for(const[c,k]of F)for(const e of Object.values(d[c]||{})){const x=c==='gas'?e[k]:e.werte?.[k];if(Number.isFinite(x)&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(e.zeit))(Z[e.zeit.slice(0,16)]??={})[k]=x}
   o['Betriebstagebuch_Kontrolle.csv']='\ufeff'+[['Zeit',...F.map(f=>f[2])].join(';'),...Object.keys(Z).sort().map(z=>[z.slice(8,10)+'.'+z.slice(5,7)+'.'+z.slice(0,4)+' '+z.slice(11),...F.map(f=>String(Z[z][f[1]]??'').replace('.',','))].join(';'))].join('\r\n');
   return o}
 async function lege(n,t){const w=await(await ordner.getFileHandle(n,{create:true})).createWritable();await w.write(t);await w.close()}
 async function kopiere(){
  if(!ordner)return zeigK();if(await ordner.queryPermission({mode:'readwrite'})!=='granted')return zeigK('erlauben');
  const o=dateien();if(!o)return zeigK('leer');
  try{for(const n in o)await lege(n,o[n]);
   zeigK('gut')}catch(x){zeigK(x?.name==='NotFoundError'?'weg':'fehler')}}
 // Handy: kein Ordnerzugriff, aber Teilen an die OneDrive-App. Manche Browser teilen keine .json, darum .txt
 const teilbar=()=>{try{return!!navigator.canShare?.({files:[new File(['x'],'x.csv',{type:'text/csv'})]})}catch{return false}};
 async function teile(){const o=dateien();if(!o)return $('k-txt').textContent='Noch keine Einträge zum Senden.';
  const files=Object.entries(o).map(([n,t])=>n.endsWith('.json')?new File([t],n.replace('.json','.txt'),{type:'text/plain'}):new File([t],n,{type:'text/csv'}));
  try{await navigator.share({files});$('k-txt').textContent='Weitergegeben. Bitte in OneDrive kurz nachsehen, ob die Dateien da sind.'}catch(x){if(x?.name!=='AbortError')$('k-txt').textContent='Senden hat nicht geklappt. Bitte noch einmal versuchen.'}}
 const kopie=()=>kLauf=(kLauf||Promise.resolve()).then(kopiere).catch(()=>zeigK('fehler'));
 function kopieBald(){if(!ordner)return;clearTimeout(kUhr);kUhr=setTimeout(kopie,3000)}
 function zeigK(a){if(!kann)return;$('k-box').hidden=false;$('k-aus').hidden=!ordner;$('k-ok').textContent=!ordner?'Ordner wählen':a==='erlauben'?'Kopie wieder erlauben':'Jetzt kopieren';
  $('k-txt').textContent=!ordner?'Wähle einen Ordner in deinem OneDrive. Dort liegen dann immer eine Sicherung und Tabellen für Excel.':a==='erlauben'?`Der Browser möchte den Zugriff auf „${ordner.name}“ noch einmal bestätigt haben.`:a==='gut'?`Kopiert nach „${ordner.name}“ um ${new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})} Uhr.`:a==='leer'?'Noch keine Einträge zum Kopieren.':a==='weg'?'Der Ordner ist nicht mehr da. Bitte neu wählen.':a==='fehler'?'Kopieren hat nicht geklappt. Ist eine der Dateien gerade in Excel offen?':`Ordner „${ordner.name}“`;
  if(a==='erlauben'||a==='weg'||a==='fehler'){$('syncv').textContent='Kopie prüfen'}else $('syncv').textContent='GitHub'}
 // Verbindung prüfen und erst danach auf dem Gerät merken
 async function pruefe(vb){
  const r=await api(R(vb),{},vb);
  if(r.status===404||r.status===403)throw fehl('kein');
  if(!r.ok)throw fehl('unavailable');
  const j=await r.json();if(!j.private)throw fehl('offen');if(j.permissions&&!j.permissions.push)throw fehl('nurlesen');
  const d=await api(R(vb)+'/contents/daten',{},vb);
  if(d.status===404){const p=await api(R(vb)+'/contents/daten/LIESMICH.md',{method:'PUT',body:JSON.stringify({message:'Speicher eingerichtet',content:b64('Hier liegen die Einträge des Betriebstagebuchs. Bitte nicht von Hand ändern.\n')})},vb);
   if(p.status===403||p.status===404)throw fehl('nurlesen');if(!p.ok)throw fehl('unavailable')}
  else if(!d.ok)throw fehl('unavailable')}
 const TEXT={revoked:'GitHub kennt diesen Schlüssel nicht. Bitte noch einmal kopieren.',kein:'Mit diesem Schlüssel ist der Speicher nicht erreichbar. Stimmt der Name, und ist er beim Schlüssel ausgewählt?',offen:'Dieser Speicher ist öffentlich. Bitte bei GitHub auf privat stellen.',nurlesen:'Der Schlüssel darf nur lesen. Er braucht bei „Contents“ die Einstellung „Read and write“.',unavailable:'GitHub ist gerade nicht erreichbar. Bitte noch einmal versuchen.'};
 function maske(){
  $('v-sp').value=v?.speicher||window.EIGEN_SPEICHER||'';$('v-key').value='';$('v-st').textContent=v?'Dieses Gerät ist verbunden.':'';$('v-st').className='';$('v-weg').hidden=!v;neuLink();$('verb').showModal()}
 function neuLink(){const o=$('v-sp').value.split('/')[0].trim();$('v-neu').href='https://github.com/settings/personal-access-tokens/new?name=Betriebstagebuch&expires_in=none&contents=write'+(o?'&target_name='+encodeURIComponent(o):'')}
 window.eigen={maske,
  verbunden:()=>!!v,
  text:w=>v?(w?w+' auf diesem Gerät. ':'')+'GitHub nimmt den Schlüssel nicht mehr an. Bitte neu verbinden.':w?w+' auf diesem Gerät. Zum Abgleichen GitHub verbinden.':'Nur auf diesem Gerät. Zum Abgleichen GitHub verbinden.',
  start(an){
   if(!kann&&teilbar()){$('k-box').hidden=false;$('k-txt').textContent='Öffnet das Teilen-Menü. Dort OneDrive wählen und den Ordner bestätigen.';$('k-ok').textContent='An OneDrive senden';$('k-ok').onclick=teile}
   if(kann){zeigK();idb(s=>s.get('ordner')).then(h=>{if(h){ordner=h;kopie()}}).catch(()=>{});
    $('k-ok').onclick=async()=>{try{if(!ordner){ordner=await showDirectoryPicker({id:'btb',mode:'readwrite',startIn:'documents'});await idb(s=>s.put(ordner,'ordner'))}else if(await ordner.requestPermission({mode:'readwrite'})!=='granted')return zeigK('erlauben');await kopie()}catch(x){if(x?.name!=='AbortError')zeigK('fehler')}};
    $('k-aus').onclick=()=>{ordner=null;idb(s=>s.delete('ordner')).catch(()=>{});zeigK()};
    addEventListener('storage',ev=>{if(ev.key?.startsWith('btb-c-'))kopieBald()})}
   $('v-sp').oninput=neuLink;$('v-zu').onclick=()=>$('verb').close();
   $('v-form').onsubmit=async ev=>{ev.preventDefault();const st=(t,e)=>{$('v-st').textContent=t;$('v-st').className=e?'err':''};
    const vb={speicher:$('v-sp').value.trim().replace(/^https:\/\/github\.com\//,'').replace(/\/$/,''),schluessel:$('v-key').value.trim()};
    if(!/^[\w.-]+\/[\w.-]+$/.test(vb.speicher))return st('Bitte den Speicher so eintragen: name/speicher',true);
    if(!/^[\w-]{20,}$/.test(vb.schluessel))return st('Bitte den ganzen Schlüssel einfügen.',true);
    $('v-ok').disabled=true;st('Wird geprüft …');
    try{await pruefe(vb);const neu=v?.speicher&&v.speicher!==vb.speicher;localStorage.setItem(LSV,JSON.stringify(vb));v=vb;stand={};alt={};aboListe=[];
     // Anderer Speicher: gemerkter Serverstand gilt nicht mehr
     if(neu)for(const k of Object.keys(localStorage))if(k.startsWith('btb-c-'))localStorage.removeItem(k);
     $('v-key').value='';navigator.storage?.persist?.().catch?.(()=>{});an(db);$('verb').close()}
    catch(x){st(TEXT[x.code]||TEXT.unavailable,true)}
    $('v-ok').disabled=false};
   $('v-weg').onclick=()=>{localStorage.removeItem(LSV);v=null;aboListe=[];an(null);$('verb').close()}}};
 window.claude={use:async n=>n==='db'?(v?db:null):n==='downloads'?{save:async o=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([o.data],{type:'text/csv;charset=utf-8'}));a.download=o.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}:null};
 if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
