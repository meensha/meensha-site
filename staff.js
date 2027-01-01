// One log-in for the kiosk and Admin. staff.html, kiosk.html, admin.html and admin-voucher.html load this first.
// It only decides which page opens; what a person may see or change is decided by the database.
// staffEnd() uses SB and AHDR from the page that loads this file.
const STAFF_KEY='MSN_ADMIN_SESSION', STAFF_HOME='MSN_STAFF_HOME';
const STAFF_PAGES={kiosk:'kiosk.html',admin:'admin.html',voucher:'admin-voucher.html'};
const STAFF_PARAM={admin:'invoice',voucher:'code'}; // the one detail of a deep link that survives the log-in
const STAFF_PAGE=document.currentScript.dataset.page; // unset on staff.html
// Admin tabs for each role until the super admin changes them (settings key role_permissions).
const DEFAULT_PERMS={super_admin:['home','inv','stock','sale','sum','pnl','vend','appr','coup','rev','usr','conn','req','drafts'],owner:['home','inv','stock','sale','sum','pnl','vend','appr','coup','rev','conn','req','drafts'],sales:['sale','inv']};

function staffUser(){
  try{const u=JSON.parse(localStorage.getItem(STAFF_KEY));return u&&u.session_token?u:null;}catch{return null;}
}
// Opens the log-in page, which brings the person back to this page unless they logged out.
function staffLogin(why){
  document.documentElement.style.display='none';
  const here=new URLSearchParams(location.search), q=new URLSearchParams(), extra=STAFF_PARAM[STAFF_PAGE], token=here.get('reset_token');
  if(token)q.set('reset_token',token); // reset links emailed before staff.html existed point at Admin
  else if(why!=='out'){
    q.set('to',STAFF_PAGE);
    if(extra&&here.get(extra))q.set(extra,here.get(extra));
  }
  if(why)q.set('why',why);
  location.replace('staff.html?'+q);
}
function staffExpired(){
  try{localStorage.removeItem(STAFF_KEY);}catch{}
  staffLogin('expired');
}
// Ends the session here and on the server. The kiosk and Admin share it, so this logs out of both.
async function staffEnd(){
  const headers=AHDR(), p_token=headers['x-admin-session'];
  try{localStorage.removeItem(STAFF_KEY);}catch{}
  try{
    await Promise.race([new Promise(r=>setTimeout(r,3000)),
      fetch(`${SB}/rest/v1/rpc/logout_admin_session`,{method:'POST',headers,body:JSON.stringify({p_token}),keepalive:true})]);
  }catch{}
}
async function staffLogout(){ await staffEnd(); staffLogin('out'); }
const staffApp=()=>matchMedia('(display-mode:standalone)').matches||!!navigator.standalone; // installed on the home screen
// The visible switch between the two pages. The choice is remembered on this device.
function staffOpen(page,newTab){
  try{localStorage.setItem(STAFF_HOME,page);}catch{}
  if(newTab)window.open(STAFF_PAGES[page],'_blank','noopener');
  else location.href=STAFF_PAGES[page];
}

async function sha256(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
function randomAlphanum(n){
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'; // no ambiguous chars
  return Array.from(crypto.getRandomValues(new Uint32Array(n)),x=>chars[x%chars.length]).join('');
}

if(STAFF_PAGE){
  const token=staffUser()?.session_token;
  const check=()=>{
    const u=staffUser();
    if(!u||u.must_change_password||new URLSearchParams(location.search).get('reset_token'))staffLogin();
    else if(u.session_token!==token)location.reload();
  };
  check();
  // Back button after a log-out, and a log-out in another tab.
  addEventListener('pageshow',e=>{if(e.persisted)check();});
  addEventListener('storage',e=>{if((e.key===STAFF_KEY||e.key===null)&&!staffUser())staffLogin();});
}

// One date style on every staff screen: DD/MM/YY, the order India and Australia both use. The database keeps YYYY-MM-DD.
// isoDay() is today on this person's own clock; toISOString() is London's and is a day behind in the early morning.
function isoDay(d=new Date()){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function mshDay(v){
  if(!v)return '';
  const s=String(v);
  if(typeof v==='string'&&!/^\d{4}-\d\d-\d\d/.test(s))return s; // typed by hand, such as "3-5 May 2030"
  const iso=s.length===10?s:(d=>isNaN(d)?'':isoDay(d))(new Date(v));
  return iso?iso.slice(8)+'/'+iso.slice(5,7)+'/'+iso.slice(2,4):s;
}
function mshDayTime(v=new Date()){ const d=new Date(v); return !v||isNaN(d)?'':mshDay(d)+', '+d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}); }
// A date for an Excel cell: a real date, so it sorts, shown as DD/MM/YY.
function xlDay(v){ return /^\d{4}-\d\d-\d\d$/.test(v||'')?{t:'n',v:Date.parse(v)/864e5+25569,z:'dd/mm/yy'}:v||''; }
// Date boxes: browsers write the date in the device's own language order, so ours is drawn over it. Tapping opens the calendar.
// iPhones and Firefox keep their own box, in the order of the phone's region.
function mshDates(root=document){
  root.querySelectorAll('input[type=date]:not([data-day])').forEach(i=>{
    const own=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
    const draw=()=>{ i.dataset.day=mshDay(own.get.call(i))||'DD/MM/YY'; };
    Object.defineProperty(i,'value',{get(){return own.get.call(this);},set(v){own.set.call(this,v);draw();},configurable:true});
    i.addEventListener('input',draw); i.addEventListener('change',draw);
    if(matchMedia('(hover:hover)').matches)i.addEventListener('click',()=>{ try{i.showPicker();}catch{} });
    draw();
  });
}
document.head.insertAdjacentHTML('beforeend',`<style>
@supports selector(::-webkit-datetime-edit) and (not (-webkit-touch-callout:none)){
  input[type=date]{position:relative}
  input[type=date][data-day]::before{content:attr(data-day);position:absolute;top:0;bottom:0;display:flex;align-items:center;pointer-events:none}
  input[type=date][data-day]::-webkit-datetime-edit{opacity:0}
}</style>`);
document.addEventListener('DOMContentLoaded',()=>mshDates());
