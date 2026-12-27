/* Diapasón — lo que solo existe en la versión instalada: instalación, uso sin conexión, botón «atrás» de Android,
   accesos directos del icono y copia del progreso en el Drive del usuario. El juego está entero en index.html. */
const VERSION='2026.12.27b';
{
const mm=q=>matchMedia(q).matches,installed=mm('(display-mode: fullscreen)')||mm('(display-mode: standalone)')||navigator.standalone===true;
/* instalada ya se abre a pantalla completa: el botón sobra */
if(mm('(display-mode: fullscreen)')&&!document.fullscreenElement)document.querySelectorAll('.fs').forEach(b=>b.hidden=true);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
/* los menús siguen al teléfono (de pie o tumbado); el mástil se fija en horizontal mientras se juega o se explora */
const flat=()=>{try{const b=document.body.classList,neck=(b.contains('play')&&!b.contains('free'))||view==='mastil';
  if(!installed&&!document.fullscreenElement)return;if(neck)screen.orientation.lock('landscape').catch(()=>{});else screen.orientation.unlock()}catch(e){}};
window.onOrient=flat;flat();document.addEventListener('fullscreenchange',flat);
if(installed&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});

/* ── instalar ── */
const home=$('htoday'),line=(id,html)=>{const b=document.createElement('button');b.id=id;b.className='flat appline';b.innerHTML=html;b.hidden=true;home.before(b);return b};
const st=document.createElement('style');st.textContent='.appline{display:block;width:100%;min-height:48px;height:auto;padding:8px 12px;margin-bottom:12px;font-size:15px}.appline[hidden]{display:none}#xrow p{margin:0}';document.head.appendChild(st);
const inst=line('inst','Instalar en el teléfono');let ev=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;inst.hidden=false});
addEventListener('appinstalled',()=>{inst.hidden=true;toast('Instalada. Ábrela desde su icono.')});
const ios=/iPhone|iPad/.test(navigator.userAgent)&&!installed;if(ios)inst.hidden=false;
inst.onclick=async()=>{if(ios){toast('En Safari: Compartir y «Añadir a pantalla de inicio».');return}if(!ev)return;const e=ev;ev=null;inst.hidden=true;await e.prompt()};

/* ── «atrás» de Android: vuelve a la ruta en vez de cerrar la app ── */
const show0=show;let skip=false;
show=v=>{show0(v);const d=history.state&&history.state.d;if(v!=='ruta'&&!d)history.pushState({d:1},'');else if(v==='ruta'&&d){skip=true;history.back()}};
addEventListener('popstate',()=>{if(skip){skip=false;return}const p=document.querySelector('.party');if(p)p.remove();if(view==='juego')quit();else if(view!=='ruta')show('ruta')});

/* ── copia en Google Drive: un archivo en la carpeta oculta de la app (permiso drive.appdata, no ve nada más).
      Mismo cliente OAuth que GuitarStudio, otro archivo. El progreso se junta, nunca se pisa ── */
const CID='505313657471-pdo8crvo7cupcpuu4btk8sf7r3jjq7bo.apps.googleusercontent.com',SCOPE='https://www.googleapis.com/auth/drive.appdata',FILE='diapason-sync.json';
const GD='https://www.googleapis.com/drive/v3/files',GDU='https://www.googleapis.com/upload/drive/v3/files';
let M=J(LS.g('gsd.sync'),{}),TK=J(LS.g('gsd.tok'),null),state='',busyD=false,againD=false,tm=0,gis=null;
const keep=()=>LS.s('gsd.sync',JSON.stringify(M)),tok=()=>TK&&TK.exp>Date.now()+30000?TK.t:null;
const canon=v=>v===null||typeof v!=='object'?JSON.stringify(v===undefined?null:v):Array.isArray(v)?'['+v.map(canon).join()+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join()+'}';
const loadGIS=()=>gis||(gis=new Promise((ok,ko)=>{if(window.google&&google.accounts)return ok();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=()=>ok();s.onerror=()=>{gis=null;ko()};document.head.appendChild(s)}));
/* tiene que salir de un toque: si no, el navegador bloquea la ventana de Google */
function auth(then){
  if(!(window.google&&google.accounts&&google.accounts.oauth2)){toast('Conectando con Google. Toca otra vez en un momento.');loadGIS().catch(()=>toast('Sin conexión con Google.'));return}
  google.accounts.oauth2.initTokenClient({client_id:CID,scope:SCOPE,prompt:M.email?'':'consent',login_hint:M.email||undefined,
    callback:r=>{if(!r||!r.access_token){paintD();if(r&&r.error&&r.error!=='access_denied')toast('Google no ha dado acceso: '+r.error);return}
      TK={t:r.access_token,exp:Date.now()+(+r.expires_in||3600)*1000};LS.s('gsd.tok',JSON.stringify(TK));then()},error_callback:()=>paintD()}).requestAccessToken();
}
async function api(u,o={}){
  const t=tok();if(!t)throw {status:401};o.headers={Authorization:'Bearer '+t,...o.headers};const r=await fetch(u,o);
  if(r.status===401){TK=null;LS.s('gsd.tok','null');throw {status:401}}if(!r.ok)throw {status:r.status};return r;
}
const find=async()=>((await(await api(GD+'?spaces=appDataFolder&q='+encodeURIComponent("name='"+FILE+"' and trashed=false")+'&fields=files(id,modifiedTime)&orderBy=modifiedTime desc')).json()).files||[])[0];
async function write(id,p){
  const body=JSON.stringify({app:'diapason',v:1,p});
  if(id)return api(GDU+'/'+id+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body});
  const b='dp'+Math.random().toString(36).slice(2);
  return api(GDU+'?uploadType=multipart',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:FILE,parents:['appDataFolder']})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`});
}
async function syncD(){
  clearTimeout(tm);if(!M.on)return;if(busyD){againD=true;return}
  if(!tok()){state='auth';return paintD()}if(!navigator.onLine){state='off';return paintD()}
  busyD=true;state='up';paintD();
  try{
    const f=await find(),d=f?await(await api(GD+'/'+f.id+'?alt=media',{cache:'no-store'})).json():null,R=d&&d.p&&typeof d.p.it==='object'?d.p:null;
    const m=R?merge(P,R):P;
    if(R&&canon(m)!==canon(P)){P=m;LS.s('gsd.p',JSON.stringify(P));if(!document.body.classList.contains('play'))show(view)}
    if(!R||canon(m)!==canon(R))await write(f&&f.id,m);
    M.last=Date.now();M.pend=0;keep();state='ok';
  }catch(e){state=e&&e.status===401?'auth':navigator.onLine?'err':'off'}
  busyD=false;paintD();if(againD){againD=false;tm=setTimeout(syncD,800)}
}
window.onProgress=()=>{if(!M.on)return;M.pend=1;keep();clearTimeout(tm);tm=setTimeout(syncD,1200);paintD()};
function link(){auth(async()=>{M.on=true;try{const j=await(await api('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json();M.email=j.user&&j.user.emailAddress||M.email||''}catch(e){}keep();syncD()})}
const again=line('relink','Reconectar con Google para guardar el progreso');again.onclick=()=>auth(syncD);
function paintD(){
  const x=$('xrow');x.hidden=false;
  const T={ok:'Sincronizado'+(M.last?' a las '+new Date(M.last).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'')+'.',up:'Sincronizando…',auth:'Google pide volver a conectar.',off:'Sin conexión: se guarda aquí y se sincroniza después.',err:'No se ha podido sincronizar. Se intentará otra vez.','':'Vinculado.'};
  x.innerHTML='<b>vincular la app de este dispositivo con tu Drive</b><p></p>'+(M.on?'<div class="two"><button class="flat" id="dnow">Sincronizar</button><button class="flat" id="doff">Desvincular</button></div>':'<button class="flat" id="don">Conectar con Google Drive</button>');
  x.querySelector('p').textContent=M.on?(M.email?M.email+' · ':'')+T[state]:'La misma racha y el mismo progreso en el móvil y en la tableta. Usa el permiso de GuitarStudio: solo ve su carpeta oculta.';
  if(M.on){$('dnow').onclick=()=>tok()?syncD():auth(syncD);$('doff').onclick=()=>{M={};keep();TK=null;LS.s('gsd.tok','null');state='';paintD();toast('Este dispositivo deja de sincronizar. El progreso se queda aquí.')}}
  else $('don').onclick=link;
  again.hidden=!(M.on&&!tok()&&(M.pend||Date.now()-(M.last||0)>12*36e5));
  $('syn').textContent='Progreso guardado en este dispositivo'+(M.on?' y en tu Drive.':'.')+' Versión '+VERSION+'.';
}
$('bset').addEventListener('click',()=>{loadGIS().catch(()=>{});paintD()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&M.on)syncD()});addEventListener('online',()=>syncD());
paintD();if(M.on){loadGIS().catch(()=>{});setTimeout(syncD,800)}

/* ── accesos directos (pulsación larga en el icono) ── */
const jump=()=>{const h=location.hash;if(!h)return;history.replaceState(null,'',location.pathname);if($('dsnd').open)$('dsnd').close();if(view==='juego')quit();
  if(h==='#repaso')dues().length?askSnd(()=>start('repaso')):toast('No hay nada pendiente: estás al día.');else if(h==='#60s')askSnd(()=>start('crono'));else if(h==='#racha')show('racha')};
addEventListener('hashchange',jump);jump();
}
