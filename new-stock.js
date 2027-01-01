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
  const ns=NS={goal,all:false,type:'',items:[],sel:[],text:{},people:[],skip:new Set(),files:{}};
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
  NS.text={}; NS.files={}; // wording and pictures follow the pieces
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
function nsHeadChanged(){ NS.text={}; NS.files={}; clearTimeout(nsHeadChanged.t); nsHeadChanged.t=setTimeout(nsDrawCollage,400); }

// ── Picture ──────────────────────────────────────────
async function nsPhotos(){
  const out=await Promise.all(nsPicked().map(async s=>{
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
  return out.filter(Boolean);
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
const nsBlob=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
async function nsDrawCollage(){
  const ns=NS, run=ns.run=(ns.run||0)+1, box=nsEl('ns-collage');
  box.innerHTML='<div class="center-wait" style="padding:30px 0;"><span class="spin"></span> Making the picture…</div>';
  nsEl('ns-dests').inert=true;
  const head=nsEl('ns-head').value.trim()||nsDefaultHead();
  const [pics]=await Promise.all([nsPhotos(),document.fonts.load('600 60px "Anek Latin"').catch(()=>{})]);
  if(NS!==ns||ns.run!==run)return;
  nsEl('ns-dests').inert=false;
  if(!pics.length){ box.innerHTML='<p class="hint">The photos could not be loaded. Go back and try again.</p>'; return; }
  const W=1080,H=1350,top=190,foot=130,gap=10,c=document.createElement('canvas'); c.width=W; c.height=H;
  const x=c.getContext('2d'); x.fillStyle='#1a1208'; x.fillRect(0,0,W,H);
  nsLine(x,head,W/2,82,84,W-100,'#c9a84c');
  nsLine(x,'Just in at Meensha',W/2,150,36,W-100,'#f7f3ec',400);
  const n=pics.length, cols=n<3?1:n<5?2:3, rows=Math.ceil(n/cols), h=(H-top-foot-gap*(rows-1))/rows;
  for(let r=0,i=0;r<rows;r++){
    const inRow=Math.min(cols,n-i), w=(W-gap*(inRow-1))/inRow;
    for(let k=0;k<inRow;k++,i++)nsCover(x,pics[i].img,k*(w+gap),top+r*(h+gap),w,h);
  }
  nsLine(x,'Shop now at meensha.in',W/2,H-foot/2,50,W-100,'#c9a84c');
  const blob=await nsBlob(c,'image/jpeg',.9);
  if(NS!==ns||ns.run!==run)return;
  ns.files.pic=new File([blob],'meensha-new-stock.jpg',{type:'image/jpeg'});
  if(ns.url)URL.revokeObjectURL(ns.url);
  ns.url=URL.createObjectURL(blob);
  box.innerHTML=`<img src="${ns.url}" alt="New stock picture">`;
  const lost=ns.sel.length-n;
  if(lost)toast(`${lost} photo${lost>1?'s':''} could not be loaded and ${lost>1?'are':'is'} left out.`,5000);
}
function nsSend(){ nsStopReel(); NS.goal=''; showScreen('scr-ns-send'); if(!NS.files.pic)nsDrawCollage(); }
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
// Who was messaged or asked not to be is kept on this phone only, under a short code instead of the number.
const nsCode=d=>{ let h=5381; for(const c of d)h=(h*33^c.charCodeAt(0))>>>0; return h.toString(36)+d.slice(-2); };
function nsLog(){ try{ return JSON.parse(localStorage.getItem('MSN_NS_LOG')||'{}'); }catch{ return {}; } }
function nsNote(p,data){
  const log=nsLog(); log[p.code]={...log[p.code],...data};
  try{ localStorage.setItem('MSN_NS_LOG',JSON.stringify(log)); }catch{}
  Object.assign(p,data);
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
  const region=purchaseRegion(); let rows;
  try{
    rows=kind==='potential'?await sdReadAll(`potential_customers?select=id,name,wa&region=eq.${region}`)
      :(await sdReadAll('sales?select=id,source,customer')).filter(s=>/_au$/.test(s.source||'')===(region==='australia')).map(s=>({name:s.customer?.name,wa:s.customer?.wa}));
  }catch{ if(NS===ns&&ns.load===load)nsEl('ns-p-list').innerHTML='<p class="hint">Could not load the customers. Check the connection and try again.</p>'; return; }
  if(NS!==ns||ns.load!==load)return;
  const log=nsLog(), seen=new Map(); let bad=0;
  for(const r of rows){
    if(!waValidForRegion(r.wa,region)){ bad++; continue; }
    const to=waIntlDigits(r.wa,region);
    if(!seen.has(to)){ const code=nsCode(to); seen.set(to,{to,code,name:(r.name||'').trim(),...log[code]}); }
  }
  ns.people=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name));
  ns.skip=new Set(ns.people.filter(p=>p.off||nsRecent(p)).map(p=>p.to));
  ns.bad=bad;
  nsRenderPeople();
}
const nsRecent=p=>p.t&&Date.now()-p.t<NS_QUIET_DAYS*864e5;
const nsQueue=()=>NS.people.filter(p=>!NS.skip.has(p.to));
function nsRenderPeople(){
  const bad=NS.bad?`<p class="hint" style="margin-bottom:8px;">${NS.bad} ${NS.bad===1?'entry has':'entries have'} no usable WhatsApp number and ${NS.bad===1?'is':'are'} left out.</p>`:'';
  nsEl('ns-p-list').innerHTML=bad+(NS.people.map((p,i)=>`<div class="ns-person"><label><input type="checkbox" ${NS.skip.has(p.to)?'':'checked'} ${p.off?'disabled':''} onchange="nsTick(${i},this.checked)"><span><b>${esc(p.name||'No name')}</b><span class="hint">+${esc(p.to)}${p.off?' · Do not message':p.t?' · Opened '+mshDay(new Date(p.t)):''}</span></span></label><button class="btn btn-ghost btn-sm" onclick="nsOff(${i})">${p.off?'Allow':'Stop'}</button></div>`).join('')||'<p class="hint">No customers here yet.</p>');
  nsGoLabel();
}
function nsGoLabel(){
  const q=nsQueue(), b=nsEl('ns-p-go');
  b.disabled=!q.length;
  b.textContent=q.length?`Message ${q[0].name||'+'+q[0].to} (${q.length} left)`:'No one left to message';
}
function nsTick(i,on){ const to=NS.people[i].to; on?NS.skip.delete(to):NS.skip.add(to); nsGoLabel(); }
function nsOff(i){ const p=NS.people[i]; nsNote(p,{off:!p.off}); p.off||nsRecent(p)?NS.skip.add(p.to):NS.skip.delete(p.to); nsRenderPeople(); }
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
    nsLine(x,pics[i].s.name,W/2,pics[i].s.avail===1?1395:1425,58,W-120,'#f7f3ec');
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
