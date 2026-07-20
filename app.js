// ===========================================================
// app.js — Equipment Maintenance Manager
// ===========================================================

let APP_STATE = { categories: [], equipment: [], settings: {} };
let editingEquipmentId = null;
let activeCategoryFilter = null;
let pinBuffer = '';
let pinMode = 'unlock'; // 'unlock' | 'setup'

const ICONS = ['💧','🔋','❄️','🌀','🧊','🛠️','📺','💻','🚗','🏠','🔌','⚙️','🚿','🔥','📡','🧺'];

/* -------------------- BOOTSTRAP -------------------- */
document.addEventListener('DOMContentLoaded', init);

function init(){
  APP_STATE = DB.load();
  window.APP_STATE = APP_STATE;
  applyTranslations();
  renderCategorySelects();
  updateLangButtons();
  updateSecurityToggles();
  updateAutoBackupToggle();
  bindEvents();
  renderHome();
  refreshTrialStatus();
  maybeNotify();

  if(APP_STATE.settings.pinEnabled && APP_STATE.settings.pin){
    showLockScreen();
  } else {
    document.getElementById('app').classList.remove('hidden');
  }
}

function persist(){ DB.save(APP_STATE); }

function toast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(()=>el.classList.remove('show'), 2200);
}

/* -------------------- NAVIGATION -------------------- */
function bindEvents(){
  document.querySelectorAll('[data-nav]').forEach(btn=>{
    btn.addEventListener('click', ()=> goToScreen(btn.getAttribute('data-nav')));
  });

  document.getElementById('globalSearchBtn').addEventListener('click', openGlobalSearch);
  document.getElementById('closeSearchModal').addEventListener('click', ()=>closeModal('searchModal'));
  document.getElementById('globalSearchInput').addEventListener('input', renderGlobalSearch);

  // Category modal
  document.getElementById('closeCategoryModal').addEventListener('click', ()=>closeModal('categoryModal'));
  document.getElementById('btnCancelCategory').addEventListener('click', ()=>closeModal('categoryModal'));
  document.getElementById('btnSaveCategory').addEventListener('click', saveCategory);

  // Category list modal
  document.getElementById('closeCategoryListModal').addEventListener('click', ()=>closeModal('categoryListModal'));
  document.getElementById('btnAddEquipInCategory').addEventListener('click', ()=>{
    closeModal('categoryListModal');
    openEquipmentModal(null, activeCategoryFilter);
  });

  // Equipment modal
  document.getElementById('closeEquipmentModal').addEventListener('click', ()=>closeModal('equipmentModal'));
  document.getElementById('btnCancelEquip').addEventListener('click', ()=>closeModal('equipmentModal'));
  document.getElementById('btnSaveEquip').addEventListener('click', saveEquipment);
  document.getElementById('btnDeleteEquip').addEventListener('click', deleteEquipment);
  document.getElementById('fWarrantyValue').addEventListener('input', recalcDates);
  document.getElementById('fWarrantyUnit').addEventListener('change', recalcDates);
  document.getElementById('fPurchaseDate').addEventListener('change', recalcDates);
  document.getElementById('fServiceInterval').addEventListener('input', recalcDates);
  document.getElementById('fInstallDate').addEventListener('change', recalcDates);
  document.getElementById('fPhotoCapture').addEventListener('change', e=>readPhoto(e,'fPhotoPreview'));
  document.getElementById('fPhotoUpload').addEventListener('change', e=>readPhoto(e,'fPhotoPreview'));
  document.getElementById('fReceiptCapture').addEventListener('change', e=>readPhoto(e,'fReceiptPreview'));
  document.getElementById('fReceiptUpload').addEventListener('change', e=>readPhoto(e,'fReceiptPreview'));
  document.getElementById('btnScan').addEventListener('click', scanCode);

  // History filters
  document.getElementById('historySearch').addEventListener('input', renderHistory);
  document.getElementById('filterCategory').addEventListener('change', renderHistory);
  document.getElementById('filterBrand').addEventListener('change', renderHistory);
  document.getElementById('filterDate').addEventListener('change', renderHistory);
  document.getElementById('clearFilters').addEventListener('click', ()=>{
    document.getElementById('historySearch').value='';
    document.getElementById('filterCategory').value='';
    document.getElementById('filterBrand').value='';
    document.getElementById('filterDate').value='';
    renderHistory();
  });

  // Reminder tabs
  document.querySelectorAll('.rtab').forEach(tab=>{
    tab.addEventListener('click', ()=>{
      document.querySelectorAll('.rtab').forEach(x=>x.classList.remove('active'));
      tab.classList.add('active');
      renderReminders(tab.getAttribute('data-rtab'));
    });
  });

  // Report actions
  document.getElementById('btnExportPdf').addEventListener('click', exportPdf);
  document.getElementById('btnPrint').addEventListener('click', ()=>window.print());
  document.getElementById('btnShareGeneric').addEventListener('click', shareGeneric);
  document.getElementById('btnWhatsApp').addEventListener('click', shareWhatsApp);
  document.getElementById('btnSms').addEventListener('click', shareSms);

  // Settings — license
  document.getElementById('btnActivate').addEventListener('click', ()=>{
    document.getElementById('activateBox').classList.toggle('hidden');
  });
  document.getElementById('btnSubmitKey').addEventListener('click', submitLicenseKey);

  // Settings — language
  document.querySelectorAll('.lang-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      APP_STATE.settings.language = btn.getAttribute('data-lang');
      persist();
      applyTranslations();
      updateLangButtons();
      renderHome(); renderHistory(); renderReminders('all'); renderReport();
      renderCategorySelects();
    });
  });

  // Settings — security
  document.getElementById('togglePin').addEventListener('change', e=>{
    document.getElementById('pinSetup').classList.toggle('hidden', !e.target.checked);
    if(!e.target.checked){
      APP_STATE.settings.pinEnabled = false;
      APP_STATE.settings.pin = null;
      persist();
    }
  });
  document.getElementById('btnSavePin').addEventListener('click', ()=>{
    const val = document.getElementById('newPinInput').value.trim();
    if(val.length !== 4 || isNaN(val)){ toast('PIN must be 4 digits'); return; }
    APP_STATE.settings.pin = val;
    APP_STATE.settings.pinEnabled = true;
    persist();
    document.getElementById('pinSetup').classList.add('hidden');
    toast(t('toastPinSaved'));
  });
  document.getElementById('toggleFingerprint').addEventListener('change', e=>{
    APP_STATE.settings.fingerprintEnabled = e.target.checked;
    persist();
    toast(e.target.checked ? 'Fingerprint unlock enabled' : 'Fingerprint unlock disabled');
  });

  // Settings — backup
  document.getElementById('toggleAutoBackup').addEventListener('change', e=>{
    APP_STATE.settings.autoBackup = e.target.checked;
    persist();
  });
  document.getElementById('btnBackupNow').addEventListener('click', backupNow);
  document.getElementById('btnRestore').addEventListener('click', ()=>document.getElementById('restoreFileInput').click());
  document.getElementById('restoreFileInput').addEventListener('change', restoreBackup);

  // Support
  document.getElementById('btnWaSupport').href = 'https://wa.me/8801723500365';

  // PIN pad
  document.querySelectorAll('.pin-key').forEach(k=>{
    k.addEventListener('click', ()=>handlePinKey(k.getAttribute('data-key')));
  });
}

function goToScreen(name){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById('screen-'+name).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active', b.getAttribute('data-nav')===name));
  const titles = { home:'navHome', history:'navHistory', reminder:'navReminder', report:'navReport', settings:'navSettings' };
  document.getElementById('screenTitle').textContent = t(titles[name]);

  if(name==='home') renderHome();
  if(name==='history') renderHistory();
  if(name==='reminder') renderReminders('all');
  if(name==='report') renderReport();
  if(name==='settings') { refreshTrialStatus(); renderCharts(); }
}

function closeModal(id){ document.getElementById(id).classList.add('hidden'); }
function openModal(id){ document.getElementById(id).classList.remove('hidden'); }

/* -------------------- DATE / CALC HELPERS -------------------- */
function addMonths(dateStr, months){
  if(!dateStr || !months) return null;
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + Number(months));
  return d.toISOString().slice(0,10);
}
function daysUntil(dateStr){
  if(!dateStr) return null;
  const today = new Date(todayISO());
  const target = new Date(dateStr);
  return Math.round((target - today) / 86400000);
}
function fmtDate(dateStr){
  if(!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
}
function money(n){
  n = Number(n)||0;
  return '৳' + n.toLocaleString('en-US', { maximumFractionDigits:0 });
}

/* -------------------- CATEGORIES -------------------- */
function catName(cat){
  return cat.nameKey ? t(cat.nameKey) : cat.name;
}
function getCategory(id){ return APP_STATE.categories.find(c=>c.id===id); }

function renderCategorySelects(){
  const selects = [document.getElementById('fEquipCategory'), document.getElementById('filterCategory')];
  selects.forEach((sel, idx)=>{
    if(!sel) return;
    const keepValue = sel.value;
    const startHTML = idx===1 ? `<option value="" data-i18n="allCategories">${t('allCategories')}</option>` : '';
    sel.innerHTML = startHTML + APP_STATE.categories.map(c=>`<option value="${c.id}">${c.icon} ${catName(c)}</option>`).join('');
    if(keepValue) sel.value = keepValue;
  });
}

function renderHome(){
  const grid = document.getElementById('categoryGrid');
  grid.innerHTML = APP_STATE.categories.map(cat=>{
    const count = APP_STATE.equipment.filter(e=>e.category===cat.id).length;
    return `<div class="category-card" data-open-cat="${cat.id}">
      <div class="category-icon">${cat.icon}</div>
      <div class="category-name">${catName(cat)}</div>
      <div class="category-count">${count} item${count===1?'':'s'}</div>
    </div>`;
  }).join('') + `<div class="category-card add-card" id="addCategoryCard">
      <div class="category-icon">+</div>
      <div class="category-name" data-i18n="addCategoryShort">${t('addCategoryShort')}</div>
    </div>`;

  grid.querySelectorAll('[data-open-cat]').forEach(el=>{
    el.addEventListener('click', ()=>openCategoryList(el.getAttribute('data-open-cat')));
  });
  document.getElementById('addCategoryCard').addEventListener('click', openCategoryModal);

  // attention list (top 4 most urgent)
  const items = buildReminderData().slice(0,4);
  const list = document.getElementById('homeAttentionList');
  if(items.length===0){
    list.innerHTML = `<div class="empty-state">${t('allCaughtUp')}</div>`;
  } else {
    list.innerHTML = items.map(renderMiniReminderItem).join('');
  }

  refreshTrialStatus();
}

function renderMiniReminderItem(r){
  const badgeClass = r.severity==='urgent' ? 'badge-danger' : (r.severity==='soon' ? 'badge-amber' : 'badge-green');
  return `<div class="mini-item">
    <div class="mini-thumb">${r.equipment.photo ? `<img src="${r.equipment.photo}">` : '⚙️'}</div>
    <div class="mini-info">
      <div class="mini-title">${escapeHtml(r.equipment.name || 'Unnamed')}</div>
      <div class="mini-sub">${r.label}</div>
    </div>
    <div class="mini-badge ${badgeClass}">${r.badge}</div>
  </div>`;
}

function openCategoryModal(){
  document.getElementById('fCategoryName').value = '';
  const picker = document.getElementById('iconPicker');
  picker.innerHTML = ICONS.map((ic,i)=>`<div class="icon-opt ${i===0?'selected':''}" data-icon="${ic}">${ic}</div>`).join('');
  picker.querySelectorAll('.icon-opt').forEach(el=>{
    el.addEventListener('click', ()=>{
      picker.querySelectorAll('.icon-opt').forEach(x=>x.classList.remove('selected'));
      el.classList.add('selected');
    });
  });
  openModal('categoryModal');
}
function saveCategory(){
  const name = document.getElementById('fCategoryName').value.trim();
  if(!name){ toast('Enter a category name'); return; }
  const icon = document.querySelector('#iconPicker .icon-opt.selected')?.getAttribute('data-icon') || '🛠️';
  APP_STATE.categories.push({ id: uid('cat'), name, icon });
  persist();
  closeModal('categoryModal');
  renderCategorySelects();
  renderHome();
  toast(t('toastCategoryAdded'));
}

function openCategoryList(catId){
  activeCategoryFilter = catId;
  const cat = getCategory(catId);
  document.getElementById('categoryListTitle').textContent = `${cat.icon} ${catName(cat)}`;
  const items = APP_STATE.equipment.filter(e=>e.category===catId);
  const body = document.getElementById('categoryListBody');
  if(items.length===0){
    body.innerHTML = `<div class="empty-state">${t('noEquipment')}</div>`;
  } else {
    body.innerHTML = `<div class="mini-list">` + items.map(eq=>{
      const status = computeEquipmentStatus(eq);
      return `<div class="mini-item" data-open-eq="${eq.id}">
        <div class="mini-thumb">${eq.photo ? `<img src="${eq.photo}">`:'⚙️'}</div>
        <div class="mini-info">
          <div class="mini-title">${escapeHtml(eq.name||'Unnamed')}</div>
          <div class="mini-sub">${escapeHtml(eq.brand||'')} ${eq.model?('· '+escapeHtml(eq.model)):''}</div>
        </div>
        <div class="mini-badge ${status.class}">${status.label}</div>
      </div>`;
    }).join('') + `</div>`;
    body.querySelectorAll('[data-open-eq]').forEach(el=>{
      el.addEventListener('click', ()=>{
        closeModal('categoryListModal');
        openEquipmentModal(el.getAttribute('data-open-eq'));
      });
    });
  }
  openModal('categoryListModal');
}

/* -------------------- EQUIPMENT FORM -------------------- */
function openEquipmentModal(equipId, presetCategory){
  editingEquipmentId = equipId || null;
  const eq = equipId ? APP_STATE.equipment.find(e=>e.id===equipId) : null;

  document.getElementById('equipmentModalTitle').textContent = t(eq ? 'editEquipment' : 'addEquipment');
  document.getElementById('btnDeleteEquip').classList.toggle('hidden', !eq);

  const set = (id,val)=>document.getElementById(id).value = val || '';
  set('fEquipCategory', eq?.category || presetCategory || APP_STATE.categories[0]?.id);
  set('fName', eq?.name);
  set('fBrand', eq?.brand);
  set('fModel', eq?.model);
  set('fSerial', eq?.serial);
  set('fLocation', eq?.location);
  set('fPurchaseCompanyName', eq?.purchaseCompanyName);
  set('fPurchaseCompanyAddress', eq?.purchaseCompanyAddress);
  set('fPurchaseCompanyMobile', eq?.purchaseCompanyMobile);
  set('fInstallDate', eq?.installDate);
  set('fPurchaseDate', eq?.purchaseDate);
  set('fPurchasePrice', eq?.purchasePrice);
  set('fWarrantyValue', eq?.warrantyValue);
  document.getElementById('fWarrantyUnit').value = eq?.warrantyUnit || 'months';
  set('fServiceInterval', eq?.serviceInterval);
  set('fServiceHolderName', eq?.serviceHolderName);
  set('fServiceHolderMobile', eq?.serviceHolderMobile);
  set('fServiceDate', '');
  set('fServiceCost', '');
  set('fRemark', eq?.remark);

  const photoPrev = document.getElementById('fPhotoPreview');
  const receiptPrev = document.getElementById('fReceiptPreview');
  photoPrev.src = eq?.photo || ''; photoPrev.classList.toggle('hidden', !eq?.photo);
  receiptPrev.src = eq?.receipt || ''; receiptPrev.classList.toggle('hidden', !eq?.receipt);
  photoPrev.dataset.value = eq?.photo || '';
  receiptPrev.dataset.value = eq?.receipt || '';

  recalcDates();
  openModal('equipmentModal');
}

function recalcDates(){
  const purchaseDate = document.getElementById('fPurchaseDate').value;
  const installDate = document.getElementById('fInstallDate').value;
  const wValue = document.getElementById('fWarrantyValue').value;
  const wUnit = document.getElementById('fWarrantyUnit').value;
  const interval = document.getElementById('fServiceInterval').value;

  const months = wUnit==='years' ? Number(wValue)*12 : Number(wValue);
  const warrantyExpiry = purchaseDate && wValue ? addMonths(purchaseDate, months) : null;
  document.getElementById('fWarrantyExpiry').value = warrantyExpiry ? fmtDate(warrantyExpiry) : '';

  const baseDate = installDate || purchaseDate;
  const nextService = baseDate && interval ? addMonths(baseDate, interval) : null;
  document.getElementById('fNextService').value = nextService ? fmtDate(nextService) : '';
}

function readPhoto(e, previewId){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    const img = document.getElementById(previewId);
    img.src = reader.result;
    img.dataset.value = reader.result;
    img.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function scanCode(){
  if(!('BarcodeDetector' in window)){
    toast('Live scanning not supported on this device — enter the serial manually.');
    return;
  }
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment';
  input.onchange = async ()=>{
    const file = input.files[0];
    if(!file) return;
    try{
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetector();
      const codes = await detector.detect(bitmap);
      if(codes.length){
        document.getElementById('fSerial').value = codes[0].rawValue;
        toast('Code detected and filled in');
      } else {
        toast('No code detected — enter manually');
      }
    }catch(err){
      toast('Scan failed — enter manually');
    }
  };
  input.click();
}

function saveEquipment(){
  const name = document.getElementById('fName').value.trim();
  if(!name){ toast('Equipment name is required'); return; }

  const purchaseDate = document.getElementById('fPurchaseDate').value;
  const installDate = document.getElementById('fInstallDate').value;
  const wValue = document.getElementById('fWarrantyValue').value;
  const wUnit = document.getElementById('fWarrantyUnit').value;
  const interval = document.getElementById('fServiceInterval').value;
  const months = wUnit==='years' ? Number(wValue)*12 : Number(wValue);
  const warrantyExpiry = purchaseDate && wValue ? addMonths(purchaseDate, months) : null;
  const baseDate = installDate || purchaseDate;

  let eq = editingEquipmentId ? APP_STATE.equipment.find(e=>e.id===editingEquipmentId) : null;
  const isNew = !eq;
  if(isNew){
    eq = { id: uid('eq'), serviceHistory: [], createdAt: todayISO() };
    APP_STATE.equipment.push(eq);
  }

  Object.assign(eq, {
    category: document.getElementById('fEquipCategory').value,
    name,
    brand: document.getElementById('fBrand').value.trim(),
    model: document.getElementById('fModel').value.trim(),
    serial: document.getElementById('fSerial').value.trim(),
    location: document.getElementById('fLocation').value.trim(),
    purchaseCompanyName: document.getElementById('fPurchaseCompanyName').value.trim(),
    purchaseCompanyAddress: document.getElementById('fPurchaseCompanyAddress').value.trim(),
    purchaseCompanyMobile: document.getElementById('fPurchaseCompanyMobile').value.trim(),
    installDate, purchaseDate,
    purchasePrice: Number(document.getElementById('fPurchasePrice').value)||0,
    warrantyValue: Number(wValue)||0,
    warrantyUnit: wUnit,
    warrantyExpiry,
    serviceInterval: Number(interval)||0,
    serviceHolderName: document.getElementById('fServiceHolderName').value.trim(),
    serviceHolderMobile: document.getElementById('fServiceHolderMobile').value.trim(),
    photo: document.getElementById('fPhotoPreview').dataset.value || eq.photo || null,
    receipt: document.getElementById('fReceiptPreview').dataset.value || eq.receipt || null,
    remark: document.getElementById('fRemark').value.trim(),
  });

  const serviceDate = document.getElementById('fServiceDate').value;
  const serviceCost = document.getElementById('fServiceCost').value;
  if(serviceDate){
    eq.serviceHistory = eq.serviceHistory || [];
    eq.serviceHistory.push({ date: serviceDate, cost: Number(serviceCost)||0 });
    eq.serviceHistory.sort((a,b)=> a.date < b.date ? 1 : -1);
  }
  const lastService = (eq.serviceHistory && eq.serviceHistory[0]) ? eq.serviceHistory[0].date : null;
  eq.lastServiceDate = lastService;
  eq.nextServiceDate = interval ? addMonths(lastService || baseDate, interval) : null;

  persist();
  closeModal('equipmentModal');
  renderHome(); renderCategorySelects();
  toast(t('toastSaved'));
}

function deleteEquipment(){
  if(!editingEquipmentId) return;
  if(!confirm('Delete this equipment? This cannot be undone.')) return;
  APP_STATE.equipment = APP_STATE.equipment.filter(e=>e.id!==editingEquipmentId);
  persist();
  closeModal('equipmentModal');
  renderHome(); renderHistory();
  toast(t('toastDeleted'));
}

function computeEquipmentStatus(eq){
  const wDays = daysUntil(eq.warrantyExpiry);
  const sDays = daysUntil(eq.nextServiceDate);
  if((sDays!==null && sDays<0)) return { label: t('statusOverdue'), class:'badge-danger' };
  if((wDays!==null && wDays<0)) return { label: t('warrantyExpired'), class:'badge-danger' };
  if((sDays!==null && sDays<=30) || (wDays!==null && wDays<=30)) return { label: t('statusDue'), class:'badge-amber' };
  return { label: t('statusOk'), class:'badge-green' };
}

/* -------------------- HISTORY -------------------- */
function renderHistory(){
  // populate brand filter
  const brandSel = document.getElementById('filterBrand');
  const brands = [...new Set(APP_STATE.equipment.map(e=>e.brand).filter(Boolean))];
  const keep = brandSel.value;
  brandSel.innerHTML = `<option value="">${t('allBrands')}</option>` + brands.map(b=>`<option value="${b}">${escapeHtml(b)}</option>`).join('');
  brandSel.value = keep;

  const q = document.getElementById('historySearch').value.trim().toLowerCase();
  const fCat = document.getElementById('filterCategory').value;
  const fBrand = document.getElementById('filterBrand').value;
  const fDate = document.getElementById('filterDate').value;

  let items = APP_STATE.equipment.filter(eq=>{
    if(fCat && eq.category!==fCat) return false;
    if(fBrand && eq.brand!==fBrand) return false;
    if(fDate && eq.purchaseDate!==fDate) return false;
    if(q){
      const hay = [eq.name,eq.brand,eq.model,eq.serial,eq.barcode].filter(Boolean).join(' ').toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });

  const list = document.getElementById('historyList');
  if(items.length===0){
    list.innerHTML = `<div class="empty-state">${t('noResults')}</div>`;
    return;
  }
  list.innerHTML = items.map(eq=>{
    const cat = getCategory(eq.category);
    const status = computeEquipmentStatus(eq);
    return `<div class="history-card" data-open-eq="${eq.id}">
      <div class="history-card-top">
        <div class="mini-info">
          <div class="mini-title">${escapeHtml(eq.name||'Unnamed')}</div>
          <div class="mini-sub">${cat? cat.icon+' '+catName(cat):''} ${eq.brand?(' · '+escapeHtml(eq.brand)):''}</div>
        </div>
        <div class="mini-badge ${status.class}">${status.label}</div>
      </div>
      <div class="history-tags">
        <span class="history-tag">${t('fieldPurchaseDate')}: ${fmtDate(eq.purchaseDate)}</span>
        <span class="history-tag tag-price">${t('colPrice')}: ${money(eq.purchasePrice)}</span>
        <span class="history-tag tag-warranty">${t('colWarranty')}: ${fmtDate(eq.warrantyExpiry)}</span>
        <span class="history-tag">${t('colNextService')}: ${fmtDate(eq.nextServiceDate)}</span>
      </div>
    </div>`;
  }).join('');
  list.querySelectorAll('[data-open-eq]').forEach(el=>{
    el.addEventListener('click', ()=>openEquipmentModal(el.getAttribute('data-open-eq')));
  });
}

/* -------------------- REMINDERS -------------------- */
function buildReminderData(){
  const results = [];
  APP_STATE.equipment.forEach(eq=>{
    if(eq.warrantyExpiry){
      const d = daysUntil(eq.warrantyExpiry);
      let severity=null,label=null,badge=null;
      if(d<0){ severity='urgent'; label=t('warrantyExpired'); badge=t('warrantyExpired'); }
      else if(d<=7){ severity='urgent'; label=`${t('warranty')} — ${d}d`; badge=`${d}d`; }
      else if(d<=30){ severity='soon'; label=`${t('warranty')} — ${d}d`; badge=`${d}d`; }
      else if(d<=90){ severity='ok'; label=`${t('warranty')} — ${d}d`; badge=`${d}d`; }
      if(severity) results.push({ equipment:eq, type:'warranty', severity, label, badge, sortKey:d });
    }
    if(eq.nextServiceDate){
      const d = daysUntil(eq.nextServiceDate);
      let severity=null,label=null,badge=null;
      if(d<0){ severity='urgent'; label=t('statusOverdue'); badge=t('statusOverdue'); }
      else if(d<=30){ severity= d<=7?'urgent':'soon'; label=`${t('service')} — ${d}d`; badge=`${d}d`; }
      if(severity) results.push({ equipment:eq, type:'service', severity, label, badge, sortKey:d });
    }
  });
  results.sort((a,b)=>a.sortKey-b.sortKey);
  return results;
}

function renderReminders(filter){
  const data = buildReminderData().filter(r=> filter==='all' ? true : r.type===filter);
  const list = document.getElementById('reminderList');
  if(data.length===0){
    list.innerHTML = `<div class="empty-state">${t('allCaughtUp')}</div>`;
    return;
  }
  list.innerHTML = data.map(r=>{
    const cat = getCategory(r.equipment.category);
    return `<div class="reminder-card ${r.severity}" data-open-eq="${r.equipment.id}">
      <div class="mini-thumb">${r.equipment.photo?`<img src="${r.equipment.photo}">`:(cat?cat.icon:'⚙️')}</div>
      <div class="mini-info">
        <div class="mini-title">${escapeHtml(r.equipment.name||'Unnamed')}</div>
        <div class="mini-sub">${r.label}</div>
      </div>
    </div>`;
  }).join('');
  list.querySelectorAll('[data-open-eq]').forEach(el=>{
    el.addEventListener('click', ()=>openEquipmentModal(el.getAttribute('data-open-eq')));
  });
}

/* -------------------- REPORT -------------------- */
function renderReport(){
  const waNumInput = document.getElementById('waNumber');
  if(waNumInput && !waNumInput.value && APP_STATE.settings.lastWaNumber){
    waNumInput.value = APP_STATE.settings.lastWaNumber;
  }
  const eqs = APP_STATE.equipment;
  const totalCost = eqs.reduce((s,e)=>s+(Number(e.purchasePrice)||0),0);
  const totalService = eqs.reduce((s,e)=> s + (e.serviceHistory||[]).reduce((a,h)=>a+(Number(h.cost)||0),0), 0);
  const activeWarranty = eqs.filter(e=> e.warrantyExpiry && daysUntil(e.warrantyExpiry)>=0).length;
  const expiredWarranty = eqs.filter(e=> e.warrantyExpiry && daysUntil(e.warrantyExpiry)<0).length;
  const dueServices = eqs.filter(e=> e.nextServiceDate && daysUntil(e.nextServiceDate)<=30).length;

  const cards = [
    [t('totalEquipment'), eqs.length],
    [t('totalPurchaseCost'), money(totalCost)],
    [t('totalServiceCost'), money(totalService)],
    [t('activeWarrantyLabel'), activeWarranty],
    [t('expiredWarrantyLabel'), expiredWarranty],
    [t('dueServicesLabel'), dueServices],
  ];
  document.getElementById('summaryGrid').innerHTML = cards.map(([label,val])=>
    `<div class="summary-card"><div class="summary-value">${val}</div><div class="summary-label">${label}</div></div>`
  ).join('');

  document.querySelector('#purchaseTable tbody').innerHTML = eqs.map(e=>
    `<tr><td>${escapeHtml(e.name||'')}</td><td>${fmtDate(e.purchaseDate)}</td><td class="cell-price">${money(e.purchasePrice)}</td><td class="cell-warranty">${fmtDate(e.warrantyExpiry)}</td></tr>`
  ).join('') || `<tr><td colspan="4" style="text-align:center;color:var(--ink-400);">${t('noData')}</td></tr>`;

  document.querySelector('#serviceTable tbody').innerHTML = eqs.map(e=>{
    const cost = (e.serviceHistory||[]).reduce((a,h)=>a+(Number(h.cost)||0),0);
    const status = computeEquipmentStatus(e);
    return `<tr><td>${escapeHtml(e.name||'')}</td><td>${fmtDate(e.lastServiceDate)}</td><td>${fmtDate(e.nextServiceDate)}</td><td>${money(cost)}</td>
      <td><span class="status-pill ${status.class}">${status.label}</span></td></tr>`;
  }).join('') || `<tr><td colspan="5" style="text-align:center;color:var(--ink-400);">${t('noData')}</td></tr>`;
}

function buildReportText(){
  const eqs = APP_STATE.equipment;
  let text = `${new Date().toLocaleString()}\n\n`;
  text += `${t('totalEquipment')}: ${eqs.length}\n`;
  text += `${t('totalPurchaseCost')}: ${money(eqs.reduce((s,e)=>s+(Number(e.purchasePrice)||0),0))}\n\n`;
  eqs.forEach(e=>{
    text += `• ${e.name} (${e.brand||'-'}) — Warranty: ${fmtDate(e.warrantyExpiry)}, Next Service: ${fmtDate(e.nextServiceDate)}\n`;
  });
  return text;
}

function exportPdf(){
  buildPrintArea();
  toast('Opening print dialog — choose "Save as PDF" as the destination.');
  setTimeout(()=>window.print(), 300);
}
function shareGeneric(){
  const text = buildReportText();
  if(navigator.share){
    navigator.share({ title:'Equipment Report', text }).catch(()=>{});
  } else {
    navigator.clipboard?.writeText(text);
    toast('Report copied to clipboard');
  }
}
// দ্রষ্টব্য: ব্রাউজার থেকে WhatsApp/SMS সম্পূর্ণ অটোমেটিক পাঠানো সম্ভব না (WhatsApp
// ও মোবাইল অপারেটর উভয়েই নিরাপত্তার কারণে এটা ব্লক করে রাখে) — ব্যবহারকারীকে
// শেষ ধাপে নিজে "Send" চাপতেই হবে। এখানে যতটা সম্ভব সহজ করা হয়েছে: নম্বর ও
// রিপোর্ট টেক্সট আগে থেকেই বসানো থাকবে, পরের বারের জন্য নম্বরটাও মনে রাখা হয়,
// শুধু একবার WhatsApp-এ গিয়ে Send চাপলেই হবে।
// WhatsApp only recognizes a number typed in full international format
// (country code, no leading 0, no '+'). A Bangladeshi local number like
// "01723500365" has to become "8801723500365" or WhatsApp won't attach it —
// this is normalized here so the field auto-fills correctly either way.
function normalizeWaNumber(raw){
  let num = (raw||'').replace(/[^0-9]/g,'');
  if(!num) return '';
  if(num.startsWith('0') && num.length===11) num = '880' + num.slice(1);
  else if(num.length===10 && !num.startsWith('880')) num = '880' + num;
  return num;
}
function shareWhatsApp(){
  const numInput = document.getElementById('waNumber');
  const num = normalizeWaNumber(numInput.value.trim());
  if(num){
    APP_STATE.settings.lastWaNumber = num;
    persist();
  }
  const text = encodeURIComponent(buildReportText());
  const url = num ? `https://wa.me/${num}?text=${text}` : `https://wa.me/?text=${text}`;
  // window.open('_blank') does not reliably launch WhatsApp inside the
  // packaged Android WebView — location.href does, same as the SMS button.
  window.location.href = url;
}

// SMS-এর জন্যও একই সীমাবদ্ধতা: ফোনের Messages অ্যাপ নম্বর+টেক্সট ভরে খুলে যাবে,
// কিন্তু "Send"-এ শেষ ট্যাপটা ব্যবহারকারীকেই করতে হবে (অটোমেটিক পাঠানো ব্লক করা থাকে)।
function shareSms(){
  const numInput = document.getElementById('waNumber');
  const num = numInput.value.trim().replace(/[^0-9]/g,'');
  if(!num){
    toast('আগে নম্বর লিখুন');
    return;
  }
  APP_STATE.settings.lastWaNumber = num;
  persist();
  const text = encodeURIComponent(buildReportText());
  // iOS ও Android আলাদা সেপারেটর ব্যবহার করে; দুটোই কাজ করার জন্য দুইভাবেই চেষ্টা
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const url = isIOS ? `sms:${num}&body=${text}` : `sms:${num}?body=${text}`;
  window.location.href = url;
}
function buildPrintArea(){
  const eqs = APP_STATE.equipment;
  const area = document.getElementById('printArea');
  area.innerHTML = `
    <div style="font-family:sans-serif;padding:24px;">
      <p>${t('generatedOn')}: ${new Date().toLocaleString()}</p>
      <table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:12px;">
        <tr style="background:#5A1229;color:#fff;"><th>Equipment</th><th>Brand</th><th>Purchase Date</th><th>Price</th><th>Warranty Expiry</th><th>Next Service</th></tr>
        ${eqs.map(e=>`<tr><td>${escapeHtml(e.name||'')}</td><td>${escapeHtml(e.brand||'')}</td><td>${fmtDate(e.purchaseDate)}</td><td>${money(e.purchasePrice)}</td><td>${fmtDate(e.warrantyExpiry)}</td><td>${fmtDate(e.nextServiceDate)}</td></tr>`).join('')}
      </table>
    </div>`;
  area.classList.remove('hidden');
}

/* -------------------- SETTINGS: LICENSE -------------------- */
function refreshTrialStatus(){
  const s = APP_STATE.settings;
  const banner = document.getElementById('trialBanner');
  const statusEl = document.getElementById('licenseStatus');
  const daysEl = document.getElementById('licenseDays');
  const activateBtn = document.getElementById('btnActivate');

  if(s.licenseActive){
    statusEl.textContent = 'Licensed — Unlimited Access';
    daysEl.textContent = '';
    banner.textContent = '';
    activateBtn.classList.add('hidden');
    return;
  }
  activateBtn.classList.remove('hidden');
  const elapsed = Math.floor((new Date(todayISO()) - new Date(s.trialStart)) / 86400000);
  const remaining = Math.max(0, s.trialDays - elapsed);
  statusEl.textContent = t('trialVersion');
  daysEl.textContent = remaining>0 ? `${remaining} ${t('daysRemaining')}` : t('trialExpired');
  banner.textContent = remaining>0 && remaining<=5 ? `⏳ Trial: ${remaining} ${t('daysRemaining')}` : (remaining<=0 ? `⚠️ ${t('trialExpired')}` : '');
}
function submitLicenseKey(){
  const key = document.getElementById('licenseKeyInput').value.trim();
  // Demo validation: any key of 10+ alphanumeric characters is accepted.
  // In production this should be verified against a real license server.
  if(key.length>=10 && /^[A-Za-z0-9-]+$/.test(key)){
    APP_STATE.settings.licenseActive = true;
    APP_STATE.settings.licenseKey = key;
    persist();
    refreshTrialStatus();
    document.getElementById('activateBox').classList.add('hidden');
    toast(t('toastLicenseActive'));
  } else {
    toast(t('toastLicenseInvalid'));
  }
}

/* -------------------- SETTINGS: MISC -------------------- */
function updateLangButtons(){
  document.querySelectorAll('.lang-btn').forEach(b=>{
    b.classList.toggle('active', b.getAttribute('data-lang')===APP_STATE.settings.language);
  });
}
function updateSecurityToggles(){
  document.getElementById('togglePin').checked = !!APP_STATE.settings.pinEnabled;
  document.getElementById('toggleFingerprint').checked = !!APP_STATE.settings.fingerprintEnabled;
  document.getElementById('pinSetup').classList.toggle('hidden', !APP_STATE.settings.pinEnabled ? true : !!APP_STATE.settings.pin);
}
function updateAutoBackupToggle(){
  document.getElementById('toggleAutoBackup').checked = !!APP_STATE.settings.autoBackup;
}

function backupNow(){
  const blob = new Blob([JSON.stringify(APP_STATE,null,2)], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `equipment-backup-${todayISO()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  toast(t('toastBackupDone'));
}
function restoreBackup(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const data = JSON.parse(reader.result);
      if(!data.equipment || !data.categories) throw new Error('bad file');
      APP_STATE = data;
      window.APP_STATE = APP_STATE;
      persist();
      applyTranslations();
      renderCategorySelects(); updateLangButtons(); updateSecurityToggles(); updateAutoBackupToggle();
      renderHome();
      toast(t('toastRestored'));
    }catch(err){
      toast('Invalid backup file');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

/* -------------------- LOCK SCREEN -------------------- */
function showLockScreen(){
  document.getElementById('lockScreen').classList.remove('hidden');
  pinBuffer=''; updatePinDots();
}
function handlePinKey(key){
  if(key==='fp'){
    tryFingerprintUnlock();
    return;
  }
  if(key==='del'){ pinBuffer = pinBuffer.slice(0,-1); updatePinDots(); return; }
  if(pinBuffer.length>=4) return;
  pinBuffer += key;
  updatePinDots();
  if(pinBuffer.length===4){
    setTimeout(checkPin, 150);
  }
}
function updatePinDots(){
  const dots = document.querySelectorAll('#pinDots span');
  dots.forEach((d,i)=> d.classList.toggle('filled', i<pinBuffer.length));
}
function checkPin(){
  if(pinBuffer === APP_STATE.settings.pin){
    document.getElementById('lockScreen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('pinError').textContent = '';
  } else {
    document.getElementById('pinError').textContent = 'Incorrect PIN, try again';
    pinBuffer=''; updatePinDots();
  }
}
async function tryFingerprintUnlock(){
  if(!APP_STATE.settings.fingerprintEnabled){
    toast('Fingerprint unlock is off — enable it in Settings');
    return;
  }
  if(window.PublicKeyCredential){
    toast('Use your device fingerprint prompt to unlock');
    // Native fingerprint prompt is provided by the OS/WebView wrapper (Capacitor Biometric plugin) — see README.
  } else {
    toast('Fingerprint unlock not supported in this browser');
  }
}

/* -------------------- GLOBAL SEARCH -------------------- */
function openGlobalSearch(){
  document.getElementById('globalSearchInput').value='';
  document.getElementById('globalSearchResults').innerHTML='';
  openModal('searchModal');
  document.getElementById('globalSearchInput').focus();
}
function renderGlobalSearch(){
  const q = document.getElementById('globalSearchInput').value.trim().toLowerCase();
  const results = document.getElementById('globalSearchResults');
  if(!q){ results.innerHTML=''; return; }
  const matches = APP_STATE.equipment.filter(e=>{
    const hay = [e.name,e.brand,e.model,e.serial,e.barcode,e.qrcode].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });
  if(matches.length===0){ results.innerHTML = `<div class="empty-state">${t('noResults')}</div>`; return; }
  results.innerHTML = matches.map(eq=>{
    const cat = getCategory(eq.category);
    return `<div class="mini-item" data-open-eq="${eq.id}">
      <div class="mini-thumb">${eq.photo?`<img src="${eq.photo}">`:(cat?cat.icon:'⚙️')}</div>
      <div class="mini-info"><div class="mini-title">${escapeHtml(eq.name||'')}</div><div class="mini-sub">${escapeHtml(eq.brand||'')} ${eq.serial?('· '+escapeHtml(eq.serial)):''}</div></div>
    </div>`;
  }).join('');
  results.querySelectorAll('[data-open-eq]').forEach(el=>{
    el.addEventListener('click', ()=>{ closeModal('searchModal'); openEquipmentModal(el.getAttribute('data-open-eq')); });
  });
}

/* -------------------- CHARTS (lightweight canvas, no libs) -------------------- */
function renderCharts(){
  drawCategoryChart();
  drawMonthlyChart();
}
function drawCategoryChart(){
  const canvas = document.getElementById('chartCategory');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio||1;
  const w = canvas.clientWidth||300, h = 90;
  canvas.width = w*dpr; canvas.height = h*dpr; ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,w,h);

  const data = APP_STATE.categories.map(c=>({ label: catName(c).slice(0,8), count: APP_STATE.equipment.filter(e=>e.category===c.id).length }))
    .filter(d=>d.count>0);
  ctx.font='9px Manrope, sans-serif'; ctx.fillStyle='#6E5A5C';
  ctx.fillText('Equipment by Category', 4, 10);
  if(data.length===0){ ctx.fillText('No data yet', 4, 30); return; }
  const max = Math.max(...data.map(d=>d.count),1);
  const barW = Math.min(30, (w-20)/data.length - 8);
  let x = 12;
  data.forEach(d=>{
    const barH = (d.count/max) * 44;
    ctx.fillStyle = '#93233F';
    ctx.beginPath();
    roundRectPath(ctx, x, 72-barH, barW, barH, 4);
    ctx.fill();
    ctx.fillStyle='#2B1A1F'; ctx.font='8px Manrope, sans-serif'; ctx.textAlign='center';
    ctx.fillText(String(d.count), x+barW/2, 68-barH);
    ctx.fillText(d.label, x+barW/2, 84);
    x += barW+10;
  });
  ctx.textAlign='left';
}
function drawMonthlyChart(){
  const canvas = document.getElementById('chartMonthly');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio||1;
  const w = canvas.clientWidth||300, h = 90;
  canvas.width = w*dpr; canvas.height = h*dpr; ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,w,h);
  ctx.font='9px Manrope, sans-serif'; ctx.fillStyle='#6E5A5C';
  ctx.fillText('Monthly Purchase Cost (last 6 months)', 4, 10);

  const months = [];
  const now = new Date();
  for(let i=5;i>=0;i--){
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    months.push({ key: d.toISOString().slice(0,7), label: d.toLocaleDateString('en',{month:'short'}) });
  }
  const totals = months.map(m=> APP_STATE.equipment.filter(e=>e.purchaseDate && e.purchaseDate.startsWith(m.key)).reduce((s,e)=>s+(Number(e.purchasePrice)||0),0));
  const max = Math.max(...totals, 1);
  const barW = (w-30)/6 - 8;
  let x=12;
  totals.forEach((val,i)=>{
    const barH = (val/max)*44;
    ctx.fillStyle = '#C9962F';
    ctx.beginPath();
    roundRectPath(ctx, x, 72-barH, barW, barH, 4);
    ctx.fill();
    ctx.fillStyle='#2B1A1F'; ctx.font='8px Manrope, sans-serif'; ctx.textAlign='center';
    ctx.fillText(months[i].label, x+barW/2, 84);
    x += barW+8;
  });
  ctx.textAlign='left';
}
function roundRectPath(ctx,x,y,w,h,r){
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

/* -------------------- NOTIFICATIONS -------------------- */
// Uses the standard Web Notification API so reminders work out of the box
// in any browser/WebView. When wrapped with Capacitor, swap this for the
// @capacitor/local-notifications plugin to get real Android system
// notifications, badges, and scheduled (exact-time) alerts — see README.
function maybeNotify(){
  if(!('Notification' in window)) return;
  const urgent = buildReminderData().filter(r=>r.severity==='urgent');
  if(urgent.length===0) return;

  const fire = ()=>{
    try{
      new Notification('Equipment Manager', {
        body: `${urgent.length} item${urgent.length===1?'':'s'} need attention (warranty/service).`,
        icon: undefined,
      });
    }catch(e){ /* ignore in unsupported contexts */ }
  };
  if(Notification.permission === 'granted') fire();
  else if(Notification.permission !== 'denied'){
    Notification.requestPermission().then(p=>{ if(p==='granted') fire(); });
  }
}

/* -------------------- UTIL -------------------- */
function escapeHtml(str){
  if(str===undefined||str===null) return '';
  return String(str).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

