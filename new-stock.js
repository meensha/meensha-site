// New stock update: pick the pieces once, then use them for the WhatsApp channel, customer messages or a reel.
// Loaded by kiosk.html and uses its helpers. Nothing is sent from here: it opens WhatsApp Business or the
// phone's share sheet with everything ready, and the owner taps send.
const NS_CHANNEL='https://whatsapp.com/channel/0029VbC1rowCHDyn3aulnS2v';
const NS_SHOP='https://meensha.in/#open-shop';
const NS_MAX=9, NS_QUIET_DAYS=7;
let NS=null;
const nsEl=id=>document.getElementById(id);

// goal: '' (send page) or 'potential' / 'existing' (straight to the customer list)
async function openNewStock(goal=''){
  closeSidebar();
  nsStopReel();
  const ns=NS={goal,all:false,type:'',items:[],sel:[],text:{},people:[],caps:{},style:'grid',skip:new Set(),files:{}};
  showScreen('scr-ns-pick');
  nsEl('ns-grid').innerHTML='<div class="center-wait" style="padding:30px 0;"><span class="spin"></span> Loading…</div>';
  nsEl('ns-next').disabled=true;
  let skus,units;
  try{
    [skus,units]=await Promise.all([
      sdReadAll('inventory_skus?select=id,name,display_variant,photos,tags,created_at,india_available,au_available'),
      sdReadAll('inventory_units?select=id,sku_id&status=eq.available')]);
  }catch{ if(NS===ns)nsEl('ns-grid').innerHTML='<p class="hint">Could not load the stock. Check the connection and open this again.</p>'; return; }
  if(NS!==ns)return;
  const n={}; units.forEach(u=>n[u.sku_id]=(n[u.sku_id]||0)+1);
  const here=purchaseRegion()==='australia'?'au_available':'india_available';
  ns.items=skus.filter(s=>n[s.id]&&s[here]&&(s.photos||[]).length)
    .map(s=>({...s,avail:n[s.id],fresh:isNewStock(s)}))
    .sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
  ns.sel=ns.items.filter(s=>s.fresh).slice(0,NS_MAX).map(s=>s.id);
  ns.all=!ns.sel.length;
  nsEl('ns-head').value=nsDefaultHead();
  nsRenderPick();
  if(goal&&ns.sel.length)nsPeople(goal);
}
function nsDefaultHead(){ const d=isoDay(); return d.slice(5)<='01-15'?'New Year, new stock':'New stock is in'; }
function nsPicked(){ return NS.sel.map(id=>NS.items.find(s=>s.id===id)).filter(Boolean); }
function nsRenderPick(){
  const all=NS.items.filter(s=>NS.all||s.fresh), n={};
  all.forEach(s=>{ const w=categoryOf(s.name); n[w]=(n[w]||0)+1; });
  if(!n[NS.type])NS.type='';
  nsEl('ns-types').innerHTML=Object.keys(n).sort((a,b)=>n[b]-n[a]).map(w=>`<button class="chip" data-w="${esc(w)}" aria-pressed="${w===NS.type}" onclick="nsType(this.dataset.w)">${esc(w)}</button>`).join('');
  const list=all.filter(s=>!NS.type||categoryOf(s.name)===NS.type);
  nsEl('ns-tab-new').setAttribute('aria-pressed',!NS.all);
  nsEl('ns-tab-all').setAttribute('aria-pressed',NS.all);
  nsEl('ns-grid').innerHTML=list.length?`<div class="ns-grid">${list.map(s=>`<button class="ns-item" aria-pressed="${NS.sel.includes(s.id)}" onclick="nsToggle('${s.id}')"><img src="${esc(smallPhoto(s.photos[0]))}" alt="" loading="lazy"><span class="ns-tick">${ic('check')}</span><span class="ns-name">${esc(s.name)}</span><span class="hint">${s.avail} in stock</span></button>`).join('')}</div>`
    :`<p class="hint">${NS.all?'No items with a photo are in stock.':'Nothing new with a photo in the last 14 days. Tap All in stock.'}</p>`;
  nsEl('ns-next').disabled=!NS.sel.length;
  nsEl('ns-next').textContent=NS.sel.length?`Continue (${NS.sel.length})`:'Continue';
}
function nsTab(all){ NS.all=all; nsRenderPick(); }
function nsType(w){ NS.type=NS.type===w?'':w; nsRenderPick(); }
function nsToggle(id){
  const at=NS.sel.indexOf(id);
  if(at>=0)NS.sel.splice(at,1);
  else if(NS.sel.length>=NS_MAX){ toast(`Up to ${NS_MAX} pieces. Untick one first.`); return; }
  else NS.sel.push(id);
  NS.text={}; NS.files={}; NS.pics=null; // wording and pictures follow the pieces
  nsRenderPick();
}

// ── Wording ──────────────────────────────────────────
function nsNames(max){
  const all=[...new Set(nsPicked().map(s=>s.name.trim()))];
  return {list:all.slice(0,max),more:all.length>max};
}
// Only says "single piece" when the stock count says so.
function nsUrgency(){
  const p=nsPicked(), one=p.filter(s=>s.avail===1).length;
  if(one&&one===p.length)return p.length===1?'There is only one piece. Once it is sold, it is gone.':'There is only one piece of each. Once sold, it is gone.';
  if(one)return `${one} of these ${one===1?'is a single piece':'are single pieces'}. Once sold, ${one===1?'it is':'they are'} gone.`;
  return 'See them on the website and pick yours early.';
}
function nsText(kind){
  if(NS.text[kind]!=null)return NS.text[kind];
  const head=nsEl('ns-head').value.trim()||nsDefaultHead(), {list,more}=nsNames(5), me=CU?.display_name||CU?.username||'';
  const names=list.map(n=>'• '+n).join('\n')+(more?'\n• and more':'');
  const stop='If you would rather not get these messages, just reply STOP.';
  if(kind==='channel')return `✨ *${head}* ✨\n\nJust in at Meensha:\n${names}\n\n${nsUrgency()}\n\n🛍️ See and buy: ${NS_SHOP}`;
  if(kind==='reel')return `${head} at Meensha ✨\n\n${names}\n\n${nsUrgency()}\n\n🛍️ Shop at meensha.in\n\n#meensha #handloom #sareelove #indianhandloom #newstock`;
  if(kind==='potential')return `Hey {name} 👋\n\n${head} at Meensha:\n${names}\n\n💬 Join our WhatsApp channel to see every new arrival first:\n${NS_CHANNEL}\n\n🛍️ Or shop now: ${NS_SHOP}\n\nRegards,\n${me}\n\n${stop}`;
  return `Hey {name} 👋\n\nThank you for shopping with Meensha. ${head}! Check out:\n${names}\n\n${nsUrgency()}\n\n🛍️ Come shop: ${NS_SHOP}\n💬 New arrivals on our WhatsApp channel: ${NS_CHANNEL}\n\nRegards,\n${me}\n\n${stop}`;
}
function nsHeadChanged(){ NS.text={}; nsRedraw(); }

// ── Picture ──────────────────────────────────────────
// Loaded once per choice of pieces, so changing the style or a caption is quick.
async function nsPhotos(){
  const ns=NS;
  if(ns.pics)return ns.pics;
  const key=ns.sel.join(), out=await Promise.all(nsPicked().map(async s=>{
    try{
      const r=await fetch(s.photos[0]);
      if(!r.ok)return null;
      const full=await createImageBitmap(await r.blob()), k=Math.min(1,1400/Math.max(full.width,full.height));
      if(k===1)return {s,img:full};
      const c=document.createElement('canvas'); c.width=Math.round(full.width*k); c.height=Math.round(full.height*k);
      c.getContext('2d').drawImage(full,0,0,c.width,c.height); full.close();
      return {s,img:c};
    }catch{ return null; }
  }));
  const got=out.filter(Boolean);
  if(got.length===out.length&&ns.sel.join()===key)ns.pics=got;
  return got;
}
function nsCover(x,img,l,t,w,h,zoom=1){
  const k=Math.max(w/img.width,h/img.height)*zoom, sw=w/k, sh=h/k;
  x.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,l,t,w,h);
}
function nsLine(x,text,cx,y,size,max,color,weight=600){
  x.fillStyle=color; x.textAlign='center'; x.textBaseline='middle';
  do{ x.font=`${weight} ${size}px "Anek Latin", sans-serif`; size-=2; }while(size>20&&x.measureText(text).width>max);
  x.fillText(text,cx,y);
}
const nsCap=s=>(NS.caps[s.id]??s.name).trim();
// A caption in one or two lines (three in a narrow space), as large as fits.
function nsWrap(x,text,cx,cy,w,h,color){
  const most=w<250?3:2; let size=32, lines;
  for(;;size-=2){
    x.font=`600 ${size}px "Anek Latin", sans-serif`; lines=[''];
    for(const word of text.split(/\s+/)){ const l=lines[lines.length-1], t=l?l+' '+word:word; if(l&&x.measureText(t).width>w)lines.push(word); else lines[lines.length-1]=t; }
    if(size<=16||lines.length<=most&&lines.length*size*1.15<=h&&lines.every(l=>x.measureText(l).width<=w))break;
  }
  lines=lines.slice(0,most);
  lines.forEach((l,i)=>nsLine(x,l,cx,cy+(i-(lines.length-1)/2)*size*1.15,size,w,color));
}
const NS_STYLES=[['grid','Grid'],['feature','One large'],['strips','Strips'],['frames','Frames']];
const NS_LOOKS=[['band','Band'],['label','Gold label'],['below','Below photo'],['none','No names']];
const nsLook=()=>NS.look||(NS.style==='frames'?'below':'band');
function nsCollage(pics,head,style,look){
  const W=1080,H=1350,top=190,foot=130,light=style==='frames',gap=light?28:10,edge=light?36:0,n=pics.length;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  const x=c.getContext('2d'), dark='#1a1208', gold='#c9a84c', pale='#f7f3ec';
  x.fillStyle=light?pale:dark; x.fillRect(0,0,W,H);
  nsLine(x,head,W/2,82,84,W-100,light?dark:gold);
  nsLine(x,'Just in at Meensha',W/2,150,36,W-100,light?'#6b5f4a':pale,400);
  const tile=(p,l,t,w,h)=>{
    if(light){ x.fillStyle='#fff'; x.shadowColor='rgba(26,18,8,.25)'; x.shadowBlur=18; x.shadowOffsetY=6; x.fillRect(l,t,w,h); x.shadowColor='transparent'; l+=12; t+=12; w-=24; h-=24; }
    const text=look!=='none'&&nsCap(p.s), band=w<250?96:84;
    nsCover(x,p.img,l,t,w,text&&look==='below'?h-band:h);
    if(!text)return;
    if(look==='band'){ x.fillStyle='rgba(26,18,8,.78)'; x.fillRect(l,t+h-band,w,band); }
    if(look==='label'){ x.fillStyle=gold; x.beginPath(); x.roundRect(l+12,t+h-band-12,w-24,band,14); x.fill(); }
    nsWrap(x,text,l+w/2,t+h-band/2-(look==='label'?12:0),w-(look==='label'?44:20),band-10,look==='label'||light&&look==='below'?dark:pale);
  };
  const rowsOf=(list,cols,t,h)=>{
    const rows=Math.ceil(list.length/cols), rh=(h-gap*(rows-1))/rows, full=W-2*edge;
    for(let r=0,i=0;r<rows;r++){
      // spread the pieces so no row is left with one stretched photo beside full rows
      const inRow=Math.ceil((list.length-i)/(rows-r)), w=(full-gap*(inRow-1))/inRow;
      for(let k=0;k<inRow;k++,i++)tile(list[i],edge+k*(w+gap),t+r*(rh+gap),w,rh);
    }
  };
  const room=H-top-foot;
  if(style==='feature'&&n>1){
    const big=Math.round(room*(n>5?.5:.62));
    tile(pics[0],0,top,W,big);
    rowsOf(pics.slice(1),n>5?4:n-1,top+big+gap,room-big-gap);
  }else if(style==='strips')rowsOf(pics,n>4?Math.ceil(n/2):n,top,room);
  else rowsOf(pics,n<3?1:n<5?2:3,top,room);
  nsLine(x,'Shop now at meensha.in',W/2,H-foot/2,50,W-100,light?dark:gold);
  return c;
}
function nsRenderStyle(){
  nsEl('ns-styles').innerHTML=NS_STYLES.map(([k,l])=>`<button class="chip" aria-pressed="${k===NS.style}" onclick="nsStyle('${k}')">${l}</button>`).join('');
  nsEl('ns-looks').innerHTML=NS_LOOKS.map(([k,l])=>`<button class="chip" aria-pressed="${k===nsLook()}" onclick="NS.look='${k}';nsRenderStyle();nsRedraw(0)">${l}</button>`).join('');
  nsEl('ns-make').style.display=NS.own?'none':''; nsEl('ns-own-off').style.display=NS.own?'':'none';
  nsEl('ns-caps').innerHTML=nsPicked().map(s=>`<div class="ns-cap"><img src="${esc(smallPhoto(s.photos[0]))}" alt=""><input type="text" maxlength="60" aria-label="Caption" value="${esc(nsCap(s))}" oninput="nsCapChanged('${s.id}',this.value)"></div>`).join('');
}
function nsStyle(k){ NS.style=k; nsRenderStyle(); nsRedraw(0); }
function nsRedraw(wait=500){ NS.files={}; clearTimeout(nsRedraw.t); nsRedraw.t=setTimeout(nsDrawCollage,wait); }
// The owner's own picture, such as the saved collage after editing, takes the collage's place.
const nsPic=()=>NS.own||NS.files.pic;
async function nsUseOwn(e){
  const f=e.target.files[0], ns=NS; e.target.value='';
  if(!f)return;
  const own=await compressImage(f,1600,.9);
  if(NS!==ns)return;
  ns.own=own; nsRenderStyle(); nsShowPic();
}
function nsOwnOff(){ delete NS.own; nsRenderStyle(); NS.files.pic?nsShowPic():nsDrawCollage(); }
function nsShowPic(){
  if(NS.url)URL.revokeObjectURL(NS.url);
  NS.url=URL.createObjectURL(nsPic());
  nsEl('ns-dests').inert=false;
  nsEl('ns-collage').innerHTML=`<img src="${NS.url}" alt="${NS.own?'Your picture':'New stock picture'}">`;
}
function nsCapChanged(id,v){ NS.caps[id]=v; nsRedraw(); }
const nsBlob=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
async function nsDrawCollage(){
  if(NS.own)return;
  const ns=NS, run=ns.run=(ns.run||0)+1, box=nsEl('ns-collage');
  box.innerHTML='<div class="center-wait" style="padding:30px 0;"><span class="spin"></span> Making the picture…</div>';
  nsEl('ns-dests').inert=true;
  const head=nsEl('ns-head').value.trim()||nsDefaultHead();
  const [pics]=await Promise.all([nsPhotos(),document.fonts.load('600 60px "Anek Latin"').catch(()=>{})]);
  if(NS!==ns||ns.run!==run||ns.own)return;
  nsEl('ns-dests').inert=false;
  if(!pics.length){ box.innerHTML='<p class="hint">The photos could not be loaded. Go back and try again.</p>'; return; }
  const c=nsCollage(pics,head,ns.style,nsLook()), n=pics.length;
  const blob=await nsBlob(c,'image/jpeg',.9);
  if(NS!==ns||ns.run!==run)return;
  ns.files.pic=new File([blob],'meensha-new-stock.jpg',{type:'image/jpeg'});
  if(ns.own)return;
  nsShowPic();
  const lost=ns.sel.length-n;
  if(lost)toast(`${lost} photo${lost>1?'s':''} could not be loaded and ${lost>1?'are':'is'} left out.`,5000);
}
function nsSend(){ nsStopReel(); NS.goal=''; showScreen('scr-ns-send'); nsRenderStyle(); nsPic()?nsShowPic():nsDrawCollage(); }
function nsNext(){ NS.goal?nsPeople(NS.goal):nsSend(); }

// ── Share, save, copy ────────────────────────────────
async function nsShare(file,text){
  if(!file)return toast('The file is not ready yet.');
  const data={files:[file]}; if(text)data.text=text;
  if(!navigator.canShare||!navigator.canShare(data))return toast('This device cannot share files. Save it and post it from the app.',4500);
  try{ await navigator.share(data); }catch(e){ if(e?.name!=='AbortError')toast('Could not open sharing. Save it and post it from the app.',4500); }
}
function nsSave(file){
  if(!file)return toast('The file is not ready yet.');
  const a=document.createElement('a'), url=URL.createObjectURL(file);
  a.href=url; a.download=file.name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
async function nsCopy(id){
  try{ await navigator.clipboard.writeText(nsEl(id).value); toast('Message copied.'); }
  catch{ nsEl(id).select(); toast('Could not copy by itself. The text is selected: copy it from there.',4500); }
}
function nsChannel(){ showScreen('scr-ns-channel'); nsEl('ns-ch-text').value=nsText('channel'); }

// ── Customers, one tap each ──────────────────────────
// Who was messaged or asked not to be: saved in the database, so it holds on every phone. This phone keeps
// a copy, under a short code instead of the number, for when the database cannot be reached.
const nsCode=d=>{ let h=5381; for(const c of d)h=(h*33^c.charCodeAt(0))>>>0; return h.toString(36)+d.slice(-2); };
function nsLog(){ try{ return JSON.parse(localStorage.getItem('MSN_NS_LOG')||'{}'); }catch{ return {}; } }
async function nsNote(p,data){
  Object.assign(p,data);
  const log=nsLog(); log[p.code]={...log[p.code],...data};
  try{ localStorage.setItem('MSN_NS_LOG',JSON.stringify(log)); }catch{}
  const ok=await rpcA('mark_customer_message',{p_wa:p.to,p_region:purchaseRegion(),p_opened:!!data.t,p_stopped:data.off??null});
  if(ok!==true&&'off' in data)toast('Saved on this phone only. The shared list could not be reached.',4500);
}
async function nsPeople(kind){
  const ns=NS, load=ns.load=(ns.load||0)+1; ns.kind=kind;
  showScreen('scr-ns-people');
  nsEl('ns-tab-pot').setAttribute('aria-pressed',kind==='potential');
  nsEl('ns-tab-ex').setAttribute('aria-pressed',kind==='existing');
  nsEl('ns-p-about').textContent=kind==='potential'?'Invites them to the WhatsApp channel and tells them what is new.':'Tells past buyers what is new and where to shop.';
  nsEl('ns-p-text').value=nsText(kind);
  nsEl('ns-p-list').innerHTML='<div class="center-wait" style="padding:20px 0;"><span class="spin"></span> Loading…</div>';
  ns.people=[]; nsGoLabel();
  const region=purchaseRegion(); let rows, shared;
  try{
    shared=rpcA('list_customer_messages',{p_region:region});
    rows=kind==='potential'?await sdReadAll(`potential_customers?select=id,name,wa&region=eq.${region}`)
      :(await sdReadAll('sales?select=id,source,customer')).filter(s=>/_au$/.test(s.source||'')===(region==='australia')).map(s=>({name:s.customer?.name,wa:s.customer?.wa}));
    shared=await shared;
  }catch{ if(NS===ns&&ns.load===load)nsEl('ns-p-list').innerHTML='<p class="hint">Could not load the customers. Check the connection and try again.</p>'; return; }
  if(NS!==ns||ns.load!==load)return;
  const log=nsLog(), seen=new Map(), all=new Map((shared||[]).map(m=>[m.wa,{t:m.opened_at?Date.parse(m.opened_at):0,off:m.stopped}])); let bad=0;
  for(const r of rows){
    if(!waValidForRegion(r.wa,region)){ bad++; continue; }
    const to=waIntlDigits(r.wa,region);
    if(!seen.has(to)){ const code=nsCode(to); seen.set(to,{to,code,name:(r.name||'').trim(),...(all.get(to)||log[code])}); }
  }
  ns.people=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name));
  ns.skip=new Set(ns.people.filter(p=>p.off||nsRecent(p)).map(p=>p.to));
  ns.bad=bad; ns.alone=!shared;
  nsRenderPeople();
  // A Stop tapped while the database was out of reach is passed on now.
  if(shared)ns.people.filter(p=>p.off&&!all.has(p.to)).forEach(p=>nsNote(p,{off:true}));
}
const nsRecent=p=>p.t&&Date.now()-p.t<NS_QUIET_DAYS*864e5;
const nsQueue=()=>NS.people.filter(p=>!NS.skip.has(p.to));
function nsRenderPeople(){
  const bad=(NS.alone?'<p class="hint" style="margin-bottom:8px;">The shared list could not be reached: this shows only what was done on this phone.</p>':'')+(NS.bad?`<p class="hint" style="margin-bottom:8px;">${NS.bad} ${NS.bad===1?'entry has':'entries have'} no usable WhatsApp number and ${NS.bad===1?'is':'are'} left out.</p>`:'');
  nsEl('ns-p-list').innerHTML=bad+(NS.people.map((p,i)=>`<div class="ns-person"><label><input type="checkbox" ${NS.skip.has(p.to)?'':'checked'} ${p.off?'disabled':''} onchange="nsTick(${i},this.checked)"><span><b>${esc(p.name||'No name')}</b><span class="hint">+${esc(p.to)}${p.off?' · Do not message':p.t?' · Opened '+mshDay(new Date(p.t)):''}</span></span></label><button class="btn btn-ghost btn-sm" onclick="nsOff(${i})">${p.off?'Allow':'Stop'}</button></div>`).join('')||'<p class="hint">No customers here yet.</p>');
  nsGoLabel();
}
function nsGoLabel(){
  nsEl('ns-five').innerHTML=''; NS.five=null; // the next five may have changed
  const q=nsQueue(), b=nsEl('ns-p-go');
  b.disabled=!q.length;
  b.textContent=q.length?`Message ${q[0].name||'+'+q[0].to} (${q.length} left)`:'No one left to message';
}
function nsTick(i,on){ const to=NS.people[i].to; on?NS.skip.delete(to):NS.skip.add(to); nsGoLabel(); }
function nsOff(i){ const p=NS.people[i]; nsNote(p,{off:!p.off}); p.off||nsRecent(p)?NS.skip.add(p.to):NS.skip.delete(p.to); nsRenderPeople(); }
// Five at once: WhatsApp lets the owner tick several chats for one shared message. One text for all, so no names.
const nsFive=()=>nsQueue().slice(0,5);
async function nsFiveOpen(){
  const ns=NS, box=nsEl('ns-five'), five=ns.five=nsFive();
  if(!five.length)return toast('No one left to message.');
  box.innerHTML=`<p><b>Tick these ${five.length} in WhatsApp Business:</b></p><ol>${five.map(p=>`<li>${esc(p.name||'No name')} <span class="hint">+${esc(p.to)}</span></li>`).join('')}</ol>
    <button class="btn btn-primary btn-block" id="ns-five-go" disabled onclick="nsFiveShare()">${ic('send')}<span>Making the picture…</span></button>
    <button class="btn btn-outline btn-block" onclick="nsFiveDone()">${ic('check')}Sent: mark these ${five.length}</button>
    <button class="btn btn-ghost btn-block" onclick="nsFiveContacts()">${ic('book')}Save these contacts first</button>
    <p class="hint">WhatsApp finds people by their saved contact or an earlier chat. Save the contacts if someone does not show up.</p>`;
  if(!nsPic())await nsDrawCollage();
  const go=nsEl('ns-five-go');
  if(NS!==ns||ns.five!==five||!go)return;
  go.disabled=!nsPic(); go.lastChild.textContent=nsPic()?'Share picture and message':'The picture could not be made';
}
const nsFiveText=()=>nsEl('ns-p-text').value.replaceAll(' {name}','').replaceAll('{name}','there');
function nsFiveShare(){ nsShare(nsPic(),nsFiveText()); }
function nsFiveDone(){ NS.five.forEach(p=>{ nsNote(p,{t:Date.now()}); NS.skip.add(p.to); }); const n=NS.five.length; nsRenderPeople(); toast(`${n} marked as messaged.`); }
function nsFiveContacts(){
  nsSave(new File([NS.five.map(p=>{ const n=((p.name||'+'+p.to)+' Meensha customer').replace(/[\r\n;,\\]/g,' '); return `BEGIN:VCARD\r\nVERSION:3.0\r\nN:;${n};;;\r\nFN:${n}\r\nTEL;TYPE=CELL:+${p.to}\r\nEND:VCARD\r\n`; }).join('')],'meensha-customers.vcf',{type:'text/vcard'}));
}
function nsMessageNext(){
  const p=nsQueue()[0]; if(!p)return;
  const text=nsEl('ns-p-text').value.replaceAll('{name}',p.name||'there');
  window.open(`https://wa.me/${p.to}?text=${encodeURIComponent(text)}`,'_blank');
  nsNote(p,{t:Date.now()}); NS.skip.add(p.to);
  nsRenderPeople();
}

// ── Reel, 9:16, made on the phone ────────────────────
let nsReelStop=null;
function nsStopReel(){ if(nsReelStop)nsReelStop(); }
function nsReel(){
  showScreen('scr-ns-reel');
  nsEl('ns-r-text').value=nsText('reel');
  if(!NS.files.reel){ nsEl('ns-r-view').innerHTML=''; nsEl('ns-r-note').textContent=''; nsReelButtons(false); }
}
function nsReelButtons(done){ nsEl('ns-r-share').style.display=nsEl('ns-r-save').style.display=done?'':'none'; nsEl('ns-r-make').lastChild.textContent=done?'Make it again':'Make the reel'; }
async function nsMakeReel(){
  const type=window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&
    ['video/mp4;codecs=avc1.640028','video/mp4;codecs=avc1.4D0028','video/mp4;codecs=avc1.42E028','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  const note=nsEl('ns-r-note'), btn=nsEl('ns-r-make'), ns=NS;
  if(!type){ note.textContent='This browser cannot make videos. Update it, or use Chrome on the phone.'; return; }
  nsStopReel(); btn.disabled=true; delete ns.files.reel; nsReelButtons(false); note.textContent='Loading the photos…';
  const head=nsEl('ns-head').value.trim()||nsDefaultHead();
  const [pics]=await Promise.all([nsPhotos(),document.fonts.load('600 60px "Anek Latin"').catch(()=>{})]);
  if(NS!==ns||!isActive('scr-ns-reel')){ btn.disabled=false; return; }
  if(!pics.length){ btn.disabled=false; note.textContent='The photos could not be loaded. Try again.'; return; }
  const W=1080,H=1920,INTRO=1.8,EACH=2.2,OUTRO=2.4,total=INTRO+EACH*pics.length+OUTRO;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  nsEl('ns-r-view').replaceChildren(c);
  const x=c.getContext('2d');
  const card=(a,b,d)=>{ x.fillStyle='#1a1208'; x.fillRect(0,0,W,H); nsLine(x,a,W/2,H/2-60,96,W-140,'#c9a84c'); nsLine(x,b,W/2,H/2+50,50,W-140,'#f7f3ec',400); if(d)nsLine(x,d,W/2,H/2+130,42,W-140,'#f7f3ec',400); };
  const draw=t=>{
    if(t<INTRO)return card(head,'Just in at Meensha');
    const k=(t-INTRO)/EACH, i=Math.floor(k);
    if(i>=pics.length)return card('Shop now','meensha.in','Join our WhatsApp channel');
    nsCover(x,pics[i].img,0,0,W,H,1+.08*(k-i));
    x.fillStyle='rgba(26,18,8,.78)'; x.fillRect(0,1330,W,190);
    nsLine(x,nsCap(pics[i].s),W/2,pics[i].s.avail===1?1395:1425,58,W-120,'#f7f3ec');
    if(pics[i].s.avail===1)nsLine(x,'Single piece',W/2,1470,42,W-120,'#c9a84c',400);
  };
  draw(0);
  const rec=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:8e6}), parts=[];
  let frame, stopped=false;
  const hidden=()=>{ if(document.hidden)nsStopReel(); };
  const end=()=>{ cancelAnimationFrame(frame); document.removeEventListener('visibilitychange',hidden); nsReelStop=null; btn.disabled=false; if(rec.state!=='inactive')rec.stop(); };
  nsReelStop=()=>{ stopped=true; end(); note.textContent='Stopped. Keep this page open while the reel is being made.'; };
  rec.onerror=()=>{ if(nsReelStop)nsReelStop(); note.textContent='The reel could not be made on this phone. Try fewer pieces.'; };
  rec.ondataavailable=e=>{ if(e.data.size)parts.push(e.data); };
  rec.onstop=()=>{
    if(stopped||NS!==ns)return;
    const mp4=type.startsWith('video/mp4'), base=type.split(';')[0], blob=new Blob(parts,{type:base});
    ns.files.reel=new File([blob],'meensha-new-stock-reel.'+(mp4?'mp4':'webm'),{type:base});
    const v=document.createElement('video'); v.controls=v.muted=v.playsInline=true; v.src=URL.createObjectURL(blob);
    nsEl('ns-r-view').replaceChildren(v);
    note.textContent=mp4?'Ready. Add music inside Instagram or YouTube when you post.':'Ready for YouTube. This browser cannot make the MP4 that Instagram needs: open the kiosk in Chrome or Safari on the phone for that.';
    nsReelButtons(true);
  };
  document.addEventListener('visibilitychange',hidden);
  rec.start(1000);
  const t0=performance.now();
  const tick=()=>{
    const t=(performance.now()-t0)/1000;
    if(t>=total)return end();
    if(!isActive('scr-ns-reel'))return nsStopReel();
    draw(t); note.textContent=`Making the reel: ${Math.ceil(total-t)} seconds left. Keep this page open.`;
    frame=requestAnimationFrame(tick);
  };
  tick();
}
