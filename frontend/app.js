const API='/api/v1';
const $=selector=>document.querySelector(selector);
let token=sessionStorage.getItem('biblioteca_access_token')||'';
let currentUser=null;
let directorSection='resumen';
let directorPage=1;

function showToast(message){const el=$('#toast');el.textContent=message;el.classList.remove('hidden');setTimeout(()=>el.classList.add('hidden'),3800)}
function showMessage(selector,message,ok=false){const el=$(selector);if(!el)return;el.textContent=message;el.style.color=ok?'#477e78':'#a74444'}
async function api(path,options={}){
  const headers={'Content-Type':'application/json',...(options.headers||{})};
  if(token)headers.Authorization=`Bearer ${token}`;
  let response;
  try{response=await fetch(`${API}${path}`,{...options,headers,credentials:'same-origin'});}
  catch{throw new Error('No fue posible conectar con el servidor de Biblioteca.');}
  const data=await response.json().catch(()=>({}));
  if(!response.ok){if(response.status===401){token='';sessionStorage.removeItem('biblioteca_access_token');showLogin();}throw new Error(data.mensaje||data.error_code||`Error HTTP ${response.status}`)}
  return data;
}
function currentRoleLabel(user){
  const roles=new Set([
    ...(Array.isArray(user?.roles)?user.roles:[]),
    ...(Array.isArray(user?.campus_roles)?user.campus_roles:[])
  ].map(role=>String(role).trim().toUpperCase()));

  // La dirección prevalece sobre otros roles, igual que en las reglas de la interfaz.
  if(roles.has('DIRECTOR_BIBLIOTECA')||roles.has('DIRECTOR'))return 'Director de biblioteca';
  if(roles.has('BIBLIOTECARIO'))return 'Bibliotecario';
  if(roles.has('DOCENTE'))return 'Docente';
  if(roles.has('ESTUDIANTE'))return 'Estudiante';

  const userType=String(user?.user_type||'').trim().toUpperCase();
  const labels={DIRECTOR:'Director de biblioteca',DIRECTOR_BIBLIOTECA:'Director de biblioteca',BIBLIOTECARIO:'Bibliotecario',DOCENTE:'Docente',ESTUDIANTE:'Estudiante'};
  return labels[userType]||'Rol no definido';
}
function showLogin(){currentUser=null;$('#workspace').classList.add('hidden');$('#login-view').classList.remove('hidden');$('#logout-button').classList.add('hidden');$('#current-user').textContent='Sin sesión';$('#current-user-role').textContent='';$('#current-user-role').classList.add('hidden')}
function showWorkspace(){ $('#login-view').classList.add('hidden');$('#workspace').classList.remove('hidden');$('#logout-button').classList.remove('hidden'); }
function canBorrow(){const roles=currentUser?.roles||[];const campusRoles=currentUser?.campus_roles||[];return Boolean(currentUser?.local_account_linked&&!roles.includes('DIRECTOR_BIBLIOTECA')&&!campusRoles.includes('DIRECTOR_BIBLIOTECA')&&roles.some(role=>role==='ESTUDIANTE'||role==='DOCENTE'))}
async function loadMe(){const result=await api('/auth/me');currentUser=result.data;$('#current-user').textContent=currentUser.full_name;$('#current-user-role').textContent=currentRoleLabel(currentUser);$('#current-user-role').classList.remove('hidden');$('#welcome-title').textContent='Catálogo bibliográfico';const isDirector=currentUser.roles.includes('DIRECTOR_BIBLIOTECA')||(currentUser.campus_roles||[]).includes('DIRECTOR_BIBLIOTECA');const isLibrarian=currentUser.roles.includes('BIBLIOTECARIO')&&!isDirector;const canOperate=isLibrarian&&currentUser.local_account_linked;$('.staff-tab').classList.toggle('hidden',!isLibrarian);$('.director-tab').classList.toggle('hidden',!isDirector);$('#staff-profile-notice').classList.toggle('hidden',!isLibrarian||canOperate);$('#staff-tools').classList.toggle('hidden',!canOperate);$('[data-view="reservations-view"]').classList.toggle('hidden',!canBorrow());$('#card-link-card').classList.toggle('hidden',!canBorrow()||currentUser.card_code_associated);const cardForm=$('#card-link-form');cardForm.querySelectorAll('input,button').forEach(control=>control.disabled=!currentUser.card_linking_available);if(!currentUser.card_linking_available&&canBorrow()&&!currentUser.card_code_associated)showMessage('#card-link-message','La consulta real con Carné aún no está habilitada en Biblioteca.',false);showWorkspace();await searchCatalog('')}
async function devLogin(){const institutional_id=$('#demo-user').value;showMessage('#login-message','Conectando con el backend de laboratorio...',true);try{const result=await api('/auth/dev-token',{method:'POST',body:JSON.stringify({institutional_id})});token=result.data.access_token;sessionStorage.setItem('biblioteca_access_token',token);await loadMe();showToast('Sesión local de laboratorio iniciada.')}catch(error){showMessage('#login-message',error.message)}}
async function oidcLogin(){if($('#oidc-login').disabled)return;window.location.href=`${API}/auth/login`}
async function logout(){try{await api('/auth/logout',{method:'POST'});}catch(error){showToast(`Aviso al cerrar sesión: ${error.message}`)}finally{token='';sessionStorage.removeItem('biblioteca_access_token');localStorage.removeItem('biblioteca-user-data');for(const name of await caches.keys())await caches.delete(name);showLogin();showMessage('#login-message','La sesión local fue eliminada.',true)}}
async function searchCatalog(q){$('#catalog-results').innerHTML='<div class="empty-state">Consultando catálogo...</div>';try{const result=await api(`/catalogo?q=${encodeURIComponent(q)}&limit=24`);renderCatalog(result.data||[],result.meta||{});}catch(error){$('#catalog-results').innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function renderCatalog(items,meta){$('#catalog-meta').textContent=`${meta.total??items.length} material(es) encontrado(s)`;const host=$('#catalog-results');if(!items.length){host.innerHTML='<div class="empty-state">No se encontraron materiales que coincidan con la búsqueda.</div>';return}host.innerHTML=items.map(item=>`<article class="book-card"><span class="book-label">${escapeHtml(item.material_type)} · ${escapeHtml(item.material_code)}</span><h3>${escapeHtml(item.title)}</h3><p class="book-description">${escapeHtml(item.description||'Descripción no disponible.')}</p><p>${escapeHtml(item.authors||'Autoría no disponible')}</p><p>${escapeHtml(item.publisher_name||'Editorial no indicada')} · ${escapeHtml(item.publication_year||'s.f.')}</p><div class="book-bottom"><span class="availability">${Number(item.available_copies)>0?`${item.available_copies} disponible(s)`:'Sin ejemplares disponibles'}</span>${canBorrow()?(currentUser.card_code_associated?`<button class="button button-outline" data-reserve="${item.material_id}" ${Number(item.available_copies)===0?'disabled':''}>Reservar</button>`:'<span class="availability">Vincula tu carné para reservar</span>'):''}</div></article>`).join('');host.querySelectorAll('[data-reserve]').forEach(btn=>btn.addEventListener('click',()=>reserveOnline(Number(btn.dataset.reserve))))}
async function reserveOnline(material_id){try{const result=await api('/reservas',{method:'POST',body:JSON.stringify({material_id})});showToast(`Reserva ${result.data.reservation_code} registrada. Notificación: ${result.data.notification_status}.`);await searchCatalog($('#search-query').value)}catch(error){showToast(error.message)}}
async function loadReservations(){const host=$('#reservation-results');host.innerHTML='<div class="empty-state">Consultando reservas...</div>';try{const result=await api('/reservas/mias');if(!result.data.length){host.innerHTML='<div class="empty-state">Todavía no tienes reservas registradas.</div>';return}host.innerHTML=`<table><thead><tr><th>Código</th><th>Material</th><th>Ejemplar</th><th>Canal</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>${result.data.map(r=>`<tr><td>${escapeHtml(r.reservation_code)}</td><td>${escapeHtml(r.title)}</td><td>${escapeHtml(r.copy_code||'—')}</td><td>${escapeHtml(r.reservation_channel)}</td><td>${escapeHtml(r.reservation_status)}</td><td>${new Date(r.reserved_at).toLocaleString()}</td></tr>`).join('')}</tbody></table>`}catch(error){host.innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}}
function staffReferenceTable(rows,headers,rowHtml){if(!rows?.length)return '<div class="empty-state">Sin coincidencias.</div>';return `<div class="table-wrap"><table><thead><tr>${headers.map(header=>`<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>rowHtml(row)).join('')}</tbody></table></div>`}
async function loadStaffReferences(){const hosts=['#staff-reference-users','#staff-reference-materials','#staff-reference-copies','#staff-reference-loans'];hosts.forEach(host=>$(host).innerHTML='<div class="empty-state">Consultando…</div>');try{const q=$('#staff-reference-query').value.trim();const result=await api(`/bibliotecario/consultas${q?`?q=${encodeURIComponent(q)}`:''}`);const {users,materials,copies,loans}=result.data;$('#staff-reference-meta').textContent=`${users.length} usuario(s), ${materials.length} material(es), ${copies.length} ejemplar(es) y ${loans.length} préstamo(s) activo(s). Máximo 100 resultados por lista; usa la búsqueda si no aparece el registro.`;$('#staff-reference-users').innerHTML=staffReferenceTable(users,['Identificador','Nombre y tipo','Formulario'],r=>`<tr><td>${escapeHtml(r.institutional_id)}</td><td>${escapeHtml(r.full_name)}<br><span class="muted">${escapeHtml(r.user_type)}</span></td><td><button class="button button-quiet" type="button" data-staff-fill="user" data-value="${escapeHtml(r.institutional_id)}">Usar ID</button></td></tr>`);$('#staff-reference-materials').innerHTML=staffReferenceTable(materials,['ID','Código y título','Disponibles','Formulario'],r=>`<tr><td>${escapeHtml(r.material_id)}</td><td>${escapeHtml(r.material_code)}<br>${escapeHtml(r.title)}</td><td>${escapeHtml(r.available_copies)}</td><td><button class="button button-quiet" type="button" data-staff-fill="material" data-value="${escapeHtml(r.material_id)}">Usar ID</button></td></tr>`);$('#staff-reference-copies').innerHTML=staffReferenceTable(copies,['Ejemplar','Material','Estado','Formulario'],r=>`<tr><td>${escapeHtml(r.copy_code)}</td><td>${escapeHtml(r.material_code)} · ${escapeHtml(r.title)}</td><td>${escapeHtml(statusLabel(r.copy_status))}</td><td><button class="button button-quiet" type="button" data-staff-fill="copy" data-value="${escapeHtml(r.copy_code)}">Usar código</button></td></tr>`);$('#staff-reference-loans').innerHTML=staffReferenceTable(loans,['Préstamo','Usuario','Ejemplar','Vencimiento','Formulario'],r=>`<tr><td>${escapeHtml(r.loan_code)}${r.overdue?' · Vencido':''}</td><td>${escapeHtml(r.full_name)}<br><span class="muted">${escapeHtml(r.institutional_id)}</span></td><td>${escapeHtml(r.copy_code)} · ${escapeHtml(r.title)}</td><td>${escapeHtml(dateLabel(r.due_at))}</td><td><button class="button button-quiet" type="button" data-staff-fill="loan" data-value="${escapeHtml(r.loan_code)}">Usar código</button></td></tr>`);document.querySelectorAll('[data-staff-fill]').forEach(button=>button.addEventListener('click',()=>{const targets={user:['#staff-reservation-form [name="institutional_id"]','#loan-form [name="institutional_id"]'],material:['#staff-reservation-form [name="material_id"]'],copy:['#loan-form [name="copy_code"]'],loan:['#return-form [name="loan_code"]']};(targets[button.dataset.staffFill]||[]).forEach(selector=>{const input=$(selector);input.value=button.dataset.value});const first=$(targets[button.dataset.staffFill]?.[0]);first?.focus();showToast('Identificador agregado al formulario correspondiente.')}))}catch(error){$('#staff-reference-meta').textContent='No se pudieron cargar las consultas.';hosts.forEach(host=>$(host).innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`)} }
function dateLabel(value){return value?new Date(value).toLocaleString():'—'}
function statusLabel(value){return value==='ACTIVE'?'Activo':value==='AVAILABLE'?'Disponible':value==='RESERVED'?'Reservado':value==='ON_LOAN'?'Prestado':value==='MAINTENANCE'?'Mantenimiento':value==='WITHDRAWN'?'Retirado':value==='RETURNED'?'Devuelto':value==='CANCELLED'?'Cancelado':value==='FULFILLED'?'Completada':value==='EXPIRED'?'Vencida':value==='PENDING'?'Pendiente':value==='PAID'?'Pagada':value==='FAILED'?'Fallida':value==='ACCEPTED'?'Aceptada':value||'—'}
function directorTable(rows,columns,meta=null){if(!rows?.length)return '<div class="empty-state">No hay registros para mostrar.</div>';const head=columns.map(c=>`<th>${escapeHtml(c.label)}</th>`).join('');const body=rows.map(row=>`<tr>${columns.map(c=>`<td>${escapeHtml(c.value?c.value(row):row[c.key])}</td>`).join('')}</tr>`).join('');const pager=meta&&meta.pages>1?`<div class="director-pagination"><span>Página ${meta.page} de ${meta.pages} · ${meta.total} registros</span><button type="button" class="button button-quiet" data-director-page="${meta.page-1}" ${meta.page<=1?'disabled':''}>Anterior</button><button type="button" class="button button-quiet" data-director-page="${meta.page+1}" ${meta.page>=meta.pages?'disabled':''}>Siguiente</button></div>`:'';return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${pager}`}
function summaryTable(title,rows,columns){return `<article class="director-summary-panel"><h3>${escapeHtml(title)}</h3>${directorTable(rows,columns)}</article>`}
function renderDirectorSummary(data){const m=data.metricas;const cards=[['Usuarios activos',m.active_users],['Préstamos activos',m.active_loans],['Préstamos vencidos',m.overdue_loans],['Reservas activas',m.active_reservations],['Ejemplares disponibles',m.available_copies],['Multas pendientes',m.pending_fines]].map(([label,value])=>`<article class="metric-card"><span>${escapeHtml(label)}</span><strong>${Number(value||0).toLocaleString()}</strong></article>`).join('');$('#director-summary-cards').innerHTML=cards;$('#director-summary-cards').classList.remove('hidden');const content=$('#director-content');content.innerHTML=`<div class="director-summary-grid">${summaryTable('Préstamos activos / vencimientos',data.prestamos_activos,[{label:'Préstamo',key:'loan_code'},{label:'Usuario',value:r=>`${r.borrower_name} · ${r.borrower_id}`},{label:'Material',key:'title'},{label:'Ejemplar',key:'copy_code'},{label:'Vence',value:r=>dateLabel(r.due_at)}])}${summaryTable('Reservas activas',data.reservas_activas,[{label:'Reserva',key:'reservation_code'},{label:'Usuario',value:r=>`${r.borrower_name} · ${r.borrower_id}`},{label:'Material',key:'title'},{label:'Fecha',value:r=>dateLabel(r.reserved_at)}])}${summaryTable('Devoluciones recientes',data.devoluciones_recientes,[{label:'Préstamo',key:'loan_code'},{label:'Usuario',key:'borrower_name'},{label:'Material',key:'title'},{label:'Recibió',key:'received_by'},{label:'Fecha',value:r=>dateLabel(r.returned_at)}])}${summaryTable('Multas pendientes',data.multas_pendientes,[{label:'Usuario',value:r=>`${r.full_name} · ${r.institutional_id}`},{label:'Monto',value:r=>Number(r.amount).toFixed(2)},{label:'Días tarde',key:'days_late'},{label:'Fuente',key:'source_system'},{label:'Estado',value:r=>statusLabel(r.fine_status)}])}${summaryTable('Notificaciones por revisar',data.notificaciones_pendientes_o_fallidas,[{label:'Tipo',key:'notification_type'},{label:'Usuario',value:r=>`${r.full_name} · ${r.institutional_id}`},{label:'Estado',value:r=>statusLabel(r.delivery_status)},{label:'Detalle',key:'error_code'},{label:'Fecha',value:r=>dateLabel(r.requested_at)}])}</div>`}
function setDirectorFilters(section,clearSearch=false){const filters=$('#director-filters'),search=$('#director-search'),status=$('#director-status');const searchable=['usuarios','inventario'].includes(section);const statuses={prestamos:[['ACTIVE','Activos'],['RETURNED','Devueltos'],['CANCELLED','Cancelados'],['ALL','Todos']],reservas:[['ACTIVE','Activas'],['FULFILLED','Completadas'],['CANCELLED','Canceladas'],['EXPIRED','Vencidas'],['ALL','Todas']],multas:[['PENDING','Pendientes'],['PAID','Pagadas'],['CANCELLED','Canceladas'],['ALL','Todas']]};const options=statuses[section];filters.classList.toggle('hidden',!(searchable||options));search.classList.toggle('hidden',!searchable);$('#director-search-button').classList.toggle('hidden',!searchable);status.classList.toggle('hidden',!options);if(options){const previous=status.value;status.innerHTML=options.map(([value,label])=>`<option value="${value}">${label}</option>`).join('');status.value=options.some(([value])=>value===previous)?previous:options[0][0]}if(clearSearch)search.value=''}
async function loadDirectorSection(section=directorSection,page=1){const sectionChanged=section!==directorSection;directorSection=section;directorPage=page;document.querySelectorAll('.director-nav-button').forEach(button=>button.classList.toggle('active',button.dataset.directorSection===section));$('#director-summary-cards').classList.toggle('hidden',section!=='resumen');setDirectorFilters(section,sectionChanged);const host=$('#director-content');host.innerHTML='<div class="empty-state">Consultando información de Biblioteca…</div>';try{if(section==='resumen'){const result=await api('/direccion/resumen');renderDirectorSummary(result.data);return}const params=new URLSearchParams({page:String(page),limit:'25'});const q=$('#director-search').value.trim();if(['usuarios','inventario'].includes(section)&&q)params.set('q',q);if(['prestamos','reservas','multas'].includes(section))params.set('estado',$('#director-status').value);const result=await api(`/direccion/${section}?${params}`);const cols={
usuarios:[{label:'Identificador',key:'institutional_id'},{label:'Nombre',key:'full_name'},{label:'Tipo',key:'user_type'},{label:'Estado',value:r=>statusLabel(r.status)},{label:'Registrado',value:r=>dateLabel(r.created_at)}],
prestamos:[{label:'Préstamo',key:'loan_code'},{label:'Usuario',value:r=>`${r.borrower_name} · ${r.borrower_id}`},{label:'Material',value:r=>`${r.title} · ${r.copy_code}`},{label:'Tipo',key:'loan_type'},{label:'Estado',value:r=>r.vencido?'Vencido':statusLabel(r.loan_status)},{label:'Vence',value:r=>dateLabel(r.due_at)},{label:'Registró',key:'registered_by'}],
reservas:[{label:'Reserva',key:'reservation_code'},{label:'Usuario',value:r=>`${r.borrower_name} · ${r.borrower_id}`},{label:'Material',value:r=>`${r.title} · ${r.copy_code||'—'}`},{label:'Canal',key:'reservation_channel'},{label:'Estado',value:r=>statusLabel(r.reservation_status)},{label:'Fecha',value:r=>dateLabel(r.reserved_at)}],
inventario:[{label:'Código',key:'material_code'},{label:'Título',key:'title'},{label:'Área',key:'subject_area'},{label:'Total',key:'total_copias'},{label:'Disponibles',key:'disponibles'},{label:'Reservadas',key:'reservadas'},{label:'Prestadas',key:'prestadas'},{label:'Mantenimiento',key:'mantenimiento'}],
devoluciones:[{label:'Fecha',value:r=>dateLabel(r.returned_at)},{label:'Préstamo',key:'loan_code'},{label:'Usuario',value:r=>`${r.borrower_name} · ${r.borrower_id}`},{label:'Material',value:r=>`${r.title} · ${r.copy_code}`},{label:'Recibió',key:'received_by'},{label:'Observaciones',key:'condition_notes'}],
multas:[{label:'Identificador',key:'institutional_id'},{label:'Usuario',key:'full_name'},{label:'Monto',value:r=>Number(r.amount).toFixed(2)},{label:'Días tarde',key:'days_late'},{label:'Fuente',key:'source_system'},{label:'Estado',value:r=>statusLabel(r.fine_status)},{label:'Préstamo',key:'loan_code'},{label:'Recibida',value:r=>dateLabel(r.received_at)}]
};host.innerHTML=`<h3>${({usuarios:'Usuarios institucionales',prestamos:'Registro de préstamos',reservas:'Registro de reservas',inventario:'Inventario por título',devoluciones:'Historial de devoluciones',multas:'Multas registradas'})[section]}</h3>${directorTable(result.data,cols[section],result.meta)}`;host.querySelectorAll('[data-director-page]').forEach(button=>button.addEventListener('click',()=>loadDirectorSection(section,Number(button.dataset.directorPage))))}catch(error){host.innerHTML=`<div class="empty-state">${escapeHtml(error.message)}</div>`}}
function activateView(id){document.querySelectorAll('.view-panel').forEach(v=>v.classList.toggle('hidden',v.id!==id));document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===id));if(id==='reservations-view')loadReservations();if(id==='staff-view')loadStaffReferences();if(id==='director-view')loadDirectorSection('resumen')}
function formValues(form){return Object.fromEntries(new FormData(form).entries())}
$('#demo-login').addEventListener('click',devLogin);$('#oidc-login').addEventListener('click',oidcLogin);$('#logout-button').addEventListener('click',logout);
$('#search-form').addEventListener('submit',e=>{e.preventDefault();searchCatalog($('#search-query').value.trim())});
$('#refresh-reservations').addEventListener('click',loadReservations);
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>activateView(tab.dataset.view)));
document.querySelectorAll('.director-nav-button').forEach(button=>button.addEventListener('click',()=>loadDirectorSection(button.dataset.directorSection,1)));
$('#director-search-button').addEventListener('click',()=>loadDirectorSection(directorSection,1));
$('#director-search').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();loadDirectorSection(directorSection,1)}});
$('#director-status').addEventListener('change',()=>loadDirectorSection(directorSection,1));
$('#director-refresh').addEventListener('click',()=>loadDirectorSection(directorSection,directorPage));
$('#card-link-code').addEventListener('input',event=>{event.currentTarget.value=event.currentTarget.value.toUpperCase()});
$('#card-link-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const cardCode=formValues(form).card_code.trim().toUpperCase();showMessage('#card-link-message','Validando titularidad del carné con el Grupo 2…',true);try{const result=await api('/carnet/vincular',{method:'POST',body:JSON.stringify({card_code:cardCode})});currentUser.card_code_associated=true;form.reset();$('#card-link-card').classList.add('hidden');showToast(result.data.card_valid?'Carné verificado y vinculado. Ya puedes hacer reservas.':'Carné vinculado, pero no está vigente; debes renovarlo antes de reservar.');await searchCatalog($('#search-query').value.trim())}catch(error){showMessage('#card-link-message',error.message)}});
$('#staff-reference-search').addEventListener('submit',e=>{e.preventDefault();loadStaffReferences()});
$('#staff-reference-refresh').addEventListener('click',loadStaffReferences);
$('#staff-reservation-form').addEventListener('submit',async e=>{e.preventDefault();const v=formValues(e.currentTarget);try{const result=await api('/reservas/presencial',{method:'POST',body:JSON.stringify({institutional_id:v.institutional_id,material_id:Number(v.material_id)})});showMessage('#staff-reservation-message',`Reserva ${result.data.reservation_code} registrada.`,true);e.currentTarget.reset();await loadStaffReferences()}catch(error){showMessage('#staff-reservation-message',error.message)}});
$('#loan-form').addEventListener('submit',async e=>{e.preventDefault();const v=formValues(e.currentTarget);const due=new Date(v.due_at);try{const result=await api('/bibliotecario/prestamos',{method:'POST',body:JSON.stringify({...v,due_at:due.toISOString()})});showMessage('#loan-message',`Préstamo ${result.data.loan_code} registrado.`,true);e.currentTarget.reset();await loadStaffReferences()}catch(error){showMessage('#loan-message',error.message)}});
$('#return-form').addEventListener('submit',async e=>{e.preventDefault();const v=formValues(e.currentTarget);try{const result=await api('/bibliotecario/devoluciones',{method:'POST',body:JSON.stringify(v)});showMessage('#return-message',`Devolución registrada. Estado multa: ${result.data.fine.status}.`,true);e.currentTarget.reset();await loadStaffReferences()}catch(error){showMessage('#return-message',error.message)}});

if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});

const authErrorMessages={
  OIDC_STATE_INVALID:'La solicitud de inicio expiró o ya se usó. Presiona de nuevo «Iniciar sesión con Campus» para comenzar otra.',
  IDENTITY_PROVIDER_REJECTED:'Campus rechazó el inicio de sesión.',
  IDENTITY_PROVIDER_NOT_CONFIGURED:'El inicio institucional no está configurado.',
  IDENTITY_PROVIDER_UNAVAILABLE:'No fue posible completar la conexión segura con Campus.',
  UPSTREAM_INVALID_RESPONSE:'Campus devolvió una respuesta que Biblioteca no pudo validar.',
  TOKEN_INVALID:'La respuesta de autenticación de Campus no pasó la validación.',
  TOKEN_EXPIRED:'La autenticación expiró. Inténtalo de nuevo.',
  IDENTITY_PROFILE_REJECTED:'Campus no autorizó la consulta del perfil.',
  IDENTITY_PROFILE_MISMATCH:'El perfil recibido no coincide con la identidad autenticada.',
  IDENTITY_NOT_AUTHORIZED:'Tu cuenta de Campus no tiene un rol autorizado para Biblioteca.',
  IDENTITY_ROLE_AMBIGUOUS:'Los roles de Campus no corresponden a un único perfil de Biblioteca.',
  SESSION_STORE_UNAVAILABLE:'Biblioteca no pudo crear una sesión compartida.'
};

async function initializeLogin(){
  const oidcButton=$('#oidc-login');
  oidcButton.disabled=true;
  try{
    const response=await fetch(`${API}/auth/status`,{credentials:'same-origin',cache:'no-store'});
    const status=await response.json();
    const institutionalEnabled=response.ok&&status.institutional_login_enabled===true;
    const canonicalOrigin=status.canonical_origin;
    const canonicalHost=!canonicalOrigin||location.origin===canonicalOrigin;
    oidcButton.disabled=!institutionalEnabled||!canonicalHost;
    const labEnabled=response.ok&&status.lab_login_enabled===true;
    $('#demo-user').disabled=!labEnabled;
    $('#demo-user').hidden=!labEnabled;
    $('#demo-user-label').hidden=!labEnabled;
    $('#demo-login').hidden=!labEnabled;
    $('#lab-warning').hidden=!labEnabled;
    if(institutionalEnabled&&!canonicalHost){
      showMessage('#login-message',`Para usar Campus, abre Biblioteca en ${canonicalOrigin}.`);
    }else if(!institutionalEnabled){
      const target=canonicalOrigin||'https://10.77.4.10:8081';
      const modeMessage=labEnabled?'Este servidor solo ofrece el acceso de laboratorio.':'El inicio institucional no está habilitado en este servidor.';
      showMessage('#login-message',`${modeMessage} Para ingresar con Campus, abre ${target}.`);
    }
  }catch{
    oidcButton.disabled=true;
    $('#demo-user').disabled=true;
    $('#demo-user').hidden=true;
    $('#demo-user-label').hidden=true;
    $('#demo-login').hidden=true;
    $('#lab-warning').hidden=true;
    showMessage('#login-message','No se pudo consultar el estado de acceso. Recarga la página para volver a intentarlo.');
  }

  const params=new URLSearchParams(location.search);
  const authError=params.get('auth_error');
  if(authError){
    history.replaceState(null,'',location.pathname);
    showMessage('#login-message',authErrorMessages[authError]||'No se pudo iniciar sesión con Campus.');
  }

  try{
    await loadMe();
    if(!currentUser.local_account_linked) showToast('Sesión Campus verificada. Las operaciones de préstamo y reserva requieren perfil local de Biblioteca.');
  }catch{showLogin()}
}

initializeLogin();
