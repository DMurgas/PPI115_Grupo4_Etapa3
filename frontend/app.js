const API='/api/v1';
const $=selector=>document.querySelector(selector);
let token=sessionStorage.getItem('biblioteca_access_token')||'';
let currentUser=null;

function showToast(message){const el=$('#toast');el.textContent=message;el.classList.remove('hidden');setTimeout(()=>el.classList.add('hidden'),3800)}
function showMessage(selector,message,ok=false){const el=$(selector);if(!el)return;el.textContent=message;el.style.color=ok?'#477e78':'#a74444'}
async function api(path,options={}){
  const headers={'Content-Type':'application/json',...(options.headers||{})};
  if(token)headers.Authorization=`Bearer ${token}`;
  let response;
  try{response=await fetch(`${API}${path}`,{...options,headers});}
  catch{throw new Error('No fue posible conectar con el servidor de Biblioteca.');}
  const data=await response.json().catch(()=>({}));
  if(!response.ok){if(response.status===401){token='';sessionStorage.removeItem('biblioteca_access_token');showLogin();}throw new Error(data.mensaje||data.error_code||`Error HTTP ${response.status}`)}
  return data;
}
function showLogin(){currentUser=null;$('#workspace').classList.add('hidden');$('#login-view').classList.remove('hidden');$('#logout-button').classList.add('hidden');$('#current-user').textContent='Sin sesión'}
function showWorkspace(){ $('#login-view').classList.add('hidden');$('#workspace').classList.remove('hidden');$('#logout-button').classList.remove('hidden'); }
async function loadMe(){const result=await api('/auth/me');currentUser=result.data;$('#current-user').textContent=currentUser.full_name;$('#welcome-title').textContent='Catálogo bibliográfico';$('.staff-tab').classList.toggle('hidden',!currentUser.roles.includes('BIBLIOTECARIO'));showWorkspace();await searchCatalog('')}
async function devLogin(){const institutional_id=$('#demo-user').value;showMessage('#login-message','Conectando con el backend de laboratorio...',true);try{const result=await api('/auth/dev-token',{method:'POST',body:JSON.stringify({institutional_id})});token=result.data.access_token;sessionStorage.setItem('biblioteca_access_token',token);await loadMe();showToast('Sesión local de laboratorio iniciada.')}catch(error){showMessage('#login-message',error.message)}}
async function oidcLogin(){window.location.href=`${API}/auth/login`}
async function logout(){try{await api('/auth/logout',{method:'POST'});}catch(error){showToast(`Aviso al cerrar sesión: ${error.message}`)}finally{token='';sessionStorage.removeItem('biblioteca_access_token');localStorage.removeItem('biblioteca-user-data');for(const name of await caches.keys())await caches.delete(name);showLogin();showMessage('#login-message','La sesión local fue eliminada.',true)}}
async function searchCatalog(q){$('#catalog-results').innerHTML='<div class="empty-state">Consultando catálogo...</div>';try{const result=await api(`/catalogo?q=${encodeURIComponent(q)}&limit=24`);renderCatalog(result.data||[],result.meta||{});}catch(error){$('#catalog-results').innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function renderCatalog(items,meta){$('#catalog-meta').textContent=`${meta.total??items.length} material(es) encontrado(s)`;const host=$('#catalog-results');if(!items.length){host.innerHTML='<div class="empty-state">No se encontraron materiales que coincidan con la búsqueda.</div>';return}host.innerHTML=items.map(item=>`<article class="book-card"><span class="book-label">${escapeHtml(item.material_type)} · ${escapeHtml(item.material_code)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.authors||'Autoría no disponible')}</p><p>${escapeHtml(item.publisher_name||'Editorial no indicada')} · ${escapeHtml(item.publication_year||'s.f.')}</p><div class="book-bottom"><span class="availability">${Number(item.available_copies)>0?`${item.available_copies} disponible(s)`:'Sin ejemplares disponibles'}</span><button class="button button-outline" data-reserve="${item.material_id}" ${Number(item.available_copies)===0?'disabled':''}>Reservar</button></div></article>`).join('');host.querySelectorAll('[data-reserve]').forEach(btn=>btn.addEventListener('click',()=>reserveOnline(Number(btn.dataset.reserve))))}
async function reserveOnline(material_id){try{const result=await api('/reservas',{method:'POST',body:JSON.stringify({material_id})});showToast(`Reserva ${result.data.reservation_code} registrada. Notificación: ${result.data.notification_status}.`);await searchCatalog($('#search-query').value)}catch(error){showToast(error.message)}}
async function loadReservations(){const host=$('#reservation-results');host.innerHTML='<div class="empty-state">Consultando reservas...</div>';try{const result=await api('/reservas/mias');if(!result.data.length){host.innerHTML='<div class="empty-state">Todavía no tienes reservas registradas.</div>';return}host.innerHTML=`<table><thead><tr><th>Código</th><th>Material</th><th>Ejemplar</th><th>Canal</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>${result.data.map(r=>`<tr><td>${escapeHtml(r.reservation_code)}</td><td>${escapeHtml(r.title)}</td><td>${escapeHtml(r.copy_code||'—')}</td><td>${escapeHtml(r.reservation_channel)}</td><td>${escapeHtml(r.reservation_status)}</td><td>${new Date(r.reserved_at).toLocaleString()}</td></tr>`).join('')}</tbody></table>`}catch(error){host.innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}}
function activateView(id){document.querySelectorAll('.view-panel').forEach(v=>v.classList.toggle('hidden',v.id!==id));document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===id));if(id==='reservations-view')loadReservations()}
function formValues(form){return Object.fromEntries(new FormData(form).entries())}
$('#demo-login').addEventListener('click',devLogin);$('#oidc-login').addEventListener('click',oidcLogin);$('#logout-button').addEventListener('click',logout);
$('#search-form').addEventListener('submit',e=>{e.preventDefault();searchCatalog($('#search-query').value.trim())});
$('#refresh-reservations').addEventListener('click',loadReservations);
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>activateView(tab.dataset.view)));
$('#staff-reservation-form').addEventListener('submit',async e=>{e.preventDefault();const v=formValues(e.currentTarget);try{const result=await api('/reservas/presencial',{method:'POST',body:JSON.stringify({institutional_id:v.institutional_id,material_id:Number(v.material_id)})});showMessage('#staff-reservation-message',`Reserva ${result.data.reservation_code} registrada.`,true);e.currentTarget.reset()}catch(error){showMessage('#staff-reservation-message',error.message)}});
$('#loan-form').addEventListener('submit',async e=>{e.preventDefault();const v=formValues(e.currentTarget);const due=new Date(v.due_at);try{const result=await api('/bibliotecario/prestamos',{method:'POST',body:JSON.stringify({...v,due_at:due.toISOString()})});showMessage('#loan-message',`Préstamo ${result.data.loan_code} registrado.`,true);e.currentTarget.reset()}catch(error){showMessage('#loan-message',error.message)}});
$('#return-form').addEventListener('submit',async e=>{e.preventDefault();const v=formValues(e.currentTarget);try{const result=await api('/bibliotecario/devoluciones',{method:'POST',body:JSON.stringify(v)});showMessage('#return-message',`Devolución registrada. Estado multa: ${result.data.fine.status}.`,true);e.currentTarget.reset()}catch(error){showMessage('#return-message',error.message)}});

// El token del flujo Authorization Code llega en el fragmento, no en query string.
if(location.hash.startsWith('#access_token=')){token=new URLSearchParams(location.hash.slice(1)).get('access_token')||'';if(token)sessionStorage.setItem('biblioteca_access_token',token);history.replaceState(null,'',location.pathname)}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
if(token){loadMe().catch(()=>showLogin())}else showLogin();
