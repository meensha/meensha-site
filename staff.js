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
