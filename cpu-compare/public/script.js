// ─── App state ────────────────────────────────────────────────────────────────
// globalCPUs  — общий каталог из БД (одинаковый для всех)
// userCPUs    — личные CPU текущего пользователя
let globalCPUs  = [];
let userCPUs    = [];
let selectedCPUs = [];
let activeFilters = new Set();
let modalSlot   = null;
let currentUser = null;

// Объединённый список: сначала глобальные, потом личные
function allCPUs() { return [...globalCPUs, ...userCPUs]; }
function brandKey(b) { return b === 'Custom' ? 'custom' : b.toLowerCase(); }

// ─── Auth UI ──────────────────────────────────────────────────────────────────
function switchAuth(mode) {
  document.getElementById('auth-login').style.display    = mode === 'login'    ? '' : 'none';
  document.getElementById('auth-register').style.display = mode === 'register' ? '' : 'none';
}
function showAuthError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg; el.style.display = 'block';
}
function clearAuthError(id) { document.getElementById(id).style.display = 'none'; }

async function doLogin() {
  clearAuthError('login-error');
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const r = await fetch('/api/login', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ username, password })
  });
  const data = await r.json();
  if (!r.ok) { showAuthError('login-error', data.error); return; }
  await onLoggedIn(data.username);
}

async function doRegister() {
  clearAuthError('reg-error');
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  const r = await fetch('/api/register', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ username, password })
  });
  const data = await r.json();
  if (!r.ok) { showAuthError('reg-error', data.error); return; }
  await onLoggedIn(data.username);
}

async function doLogout() {
  await fetch('/api/logout', { method: 'POST' });
  currentUser = null;
  globalCPUs  = [];
  userCPUs    = [];
  selectedCPUs = [];
  activeFilters = new Set();
  document.getElementById('user-name-display').textContent = '';
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('auth-overlay').style.display = 'flex';
  switchAuth('login');
  renderSidebar();
  renderCompare();
}

async function onLoggedIn(username) {
  globalCPUs  = [];
  userCPUs    = [];
  selectedCPUs = [];
  currentUser  = username;
  document.getElementById('auth-overlay').style.display = 'none';
  document.getElementById('user-name-display').textContent = username;
  // Загружаем обе базы параллельно
  await Promise.all([loadGlobalCPUs(), loadUserCPUs()]);
  renderSidebar();
  renderCompare();
}

// Загрузить глобальный каталог (общий, только чтение)
async function loadGlobalCPUs() {
  const r = await fetch('/api/catalog');
  if (!r.ok) { globalCPUs = []; return; }
  const data = await r.json();
  globalCPUs = Array.isArray(data) ? data : [];
}

// Загрузить личные CPU текущего пользователя
async function loadUserCPUs() {
  const r = await fetch('/api/cpus');
  if (!r.ok) { userCPUs = []; return; }
  const data = await r.json();
  userCPUs = Array.isArray(data) ? data : [];
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function showTab(name, btn) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  if (btn) btn.classList.add('active');
  if (name === 'catalog') renderCatalog();
  if (name === 'compare') renderCompare();
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function renderSidebar() {
  const el = document.getElementById('slot-list');
  const colors = ['#6366f1','#22c55e','#f59e0b','#ef4444'];
  let html = '';
  for (let i = 0; i < 4; i++) {
    const cpu = selectedCPUs[i];
    if (cpu) {
      html += `<div class="slot-item">
        <div class="slot-dot" style="background:${colors[i]}"></div>
        <div class="slot-name">${cpu.name}</div>
        <button class="slot-remove" onclick="removeSlot(${i})" title="Убрать">✕</button>
      </div>`;
    } else {
      html += `<div class="slot-item empty" onclick="openModal(${i})">+ Добавить</div>`;
    }
  }
  el.innerHTML = html;
  document.getElementById('header-count').textContent =
    selectedCPUs.filter(Boolean).length + ' процессоров выбрано';
}

function removeSlot(i) {
  selectedCPUs.splice(i, 1);
  renderSidebar(); renderCompare();
}
function clearAll() {
  selectedCPUs = [];
  renderSidebar(); renderCompare();
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function openModal(slot) {
  modalSlot = slot;
  document.getElementById('modal-search').value = '';
  renderModal();
  document.getElementById('modal').classList.add('open');
}
function closeModal(e) {
  if (e.target === document.getElementById('modal'))
    document.getElementById('modal').classList.remove('open');
}
function renderModal() {
  const q = document.getElementById('modal-search').value.toLowerCase();
  const taken = selectedCPUs.filter(Boolean).map(c => c.id);
  const list = allCPUs().filter(c =>
    !taken.includes(c.id) &&
    (c.name.toLowerCase().includes(q) || c.brand.toLowerCase().includes(q))
  );
  document.getElementById('modal-grid').innerHTML =
    list.map(c => cpuCardHtml(c, false, true)).join('');
}
function pickCPU(id) {
  const cpu = allCPUs().find(c => c.id === id);
  if (!cpu || modalSlot === null) return;
  selectedCPUs[modalSlot] = cpu;
  document.getElementById('modal').classList.remove('open');
  renderSidebar(); renderCompare();
}

// ─── Catalog ──────────────────────────────────────────────────────────────────
function toggleFilter(brand, btn) {
  if (activeFilters.has(brand)) { activeFilters.delete(brand); btn.classList.remove('active'); }
  else { activeFilters.add(brand); btn.classList.add('active'); }
  renderCatalog();
}

function renderCatalog() {
  const q = (document.getElementById('search')?.value || '').toLowerCase();
  let list = allCPUs();
  if (activeFilters.size) list = list.filter(c => activeFilters.has(c.brand));
  if (q) list = list.filter(c =>
    c.name.toLowerCase().includes(q) || (c.socket||'').toLowerCase().includes(q)
  );
  const taken = selectedCPUs.filter(Boolean).map(c => c.id);
  document.getElementById('catalog-grid').innerHTML =
    list.map(c => cpuCardHtml(c, taken.includes(c.id), false)).join('');
}

// ─── CPU Card ─────────────────────────────────────────────────────────────────
function isUserCpu(c) {
  // Личный CPU — тот что есть в userCPUs массиве
  return userCPUs.some(u => u.id === c.id);
}

function cpuCardHtml(c, isSelected, isModal) {
  const bk = brandKey(c.brand);
  const personal = isUserCpu(c);
  const action = isModal
    ? `pickCPU('${c.id}')`
    : (isSelected ? `removeFromCompare('${c.id}')` : `addToCompare('${c.id}')`);

  // Кнопка удаления — только для личных CPU и только не в модалке
  const deleteBtn = personal && !isModal
    ? `<button class="cpu-card-delete" onclick="deleteUserCPU(event,'${c.id}')">🗑 Удалить</button>`
    : '';

  // Бейдж источника — показывает откуда CPU
  const sourceBadge = !isModal
    ? `<div class="cpu-source-badge ${personal ? 'source-personal' : 'source-global'}">
         ${personal ? '👤 Мой' : '🌐 Общий'}
       </div>`
    : '';

  return `<div class="cpu-card ${isSelected ? 'selected' : ''} ${personal ? 'brand-custom' : ''}" onclick="${action}">
    ${sourceBadge}
    <div class="cpu-card-brand brand-${bk}">${c.brand}</div>
    <div class="cpu-card-name">${c.name}</div>
    <div class="cpu-card-specs">
      <div class="cpu-spec"><span>Ядра/Потоки</span><span>${c.cores}C / ${c.threads}T</span></div>
      <div class="cpu-spec"><span>Частота</span><span>${c.base}–${c.boost} ГГц</span></div>
      ${c.cache ? `<div class="cpu-spec"><span>Кэш L3</span><span>${c.cache} МБ</span></div>` : ''}
      ${c.tdp   ? `<div class="cpu-spec"><span>TDP</span><span>${c.tdp} Вт</span></div>` : ''}
      ${c.price ? `<div class="cpu-spec"><span>Цена</span><span>$${c.price}</span></div>` : ''}
      ${c.year  ? `<div class="cpu-spec"><span>Год</span><span>${c.year}</span></div>` : ''}
    </div>
    <div class="cpu-card-badge">✓</div>
    ${deleteBtn}
  </div>`;
}

function addToCompare(id) {
  const cpu = allCPUs().find(c => c.id === id);
  if (!cpu) return;
  if (selectedCPUs.filter(Boolean).length >= 4) {
    alert('Можно сравнивать до 4 процессоров.'); return;
  }
  const empty = selectedCPUs.findIndex(c => !c);
  if (empty !== -1) selectedCPUs[empty] = cpu;
  else selectedCPUs.push(cpu);
  renderSidebar(); renderCatalog();
}

function removeFromCompare(id) {
  const i = selectedCPUs.findIndex(c => c && c.id === id);
  if (i !== -1) selectedCPUs.splice(i, 1);
  renderSidebar(); renderCatalog(); renderCompare();
}

async function deleteUserCPU(e, id) {
  e.stopPropagation();
  if (!confirm('Удалить этот процессор из вашей базы?')) return;
  const r = await fetch('/api/cpus/' + id, { method: 'DELETE' });
  if (!r.ok) { alert('Ошибка удаления'); return; }
  userCPUs = userCPUs.filter(c => c.id !== id);
  const i = selectedCPUs.findIndex(c => c && c.id === id);
  if (i !== -1) selectedCPUs.splice(i, 1);
  renderSidebar(); renderCatalog(); renderCompare();
}

// ─── Compare ──────────────────────────────────────────────────────────────────
const COLORS = ['#6366f1','#22c55e','#f59e0b','#ef4444'];

function renderCompare() {
  const cpus = selectedCPUs.filter(Boolean);
  const el = document.getElementById('compare-content');
  if (cpus.length < 2) {
    el.innerHTML = `<div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="2" y="3" width="7" height="18" rx="2"/><rect x="15" y="3" width="7" height="18" rx="2"/>
        <path d="M9 12h6"/>
      </svg>
      <h3>Выберите 2–4 процессора</h3>
      <p>Откройте каталог и нажмите на карточку, или используйте боковую панель.</p>
    </div>`;
    return;
  }

  let html = `<div class="score-cards">`;
  cpus.forEach((c, i) => {
    const tag = isUserCpu(c) ? '👤' : '🌐';
    html += `<div class="score-card">
      <div class="score-card-label" style="color:${COLORS[i]}">${tag} ${c.name}</div>
      <div class="score-card-value" style="color:${COLORS[i]}">${c.boost}</div>
      <div class="score-card-sub">ГГц буст</div>
    </div>`;
  });
  html += `</div>`;

  html += buildSection('Производительность', [
    {label:'Одноядерный (CB/GB)', key:'single'},
    {label:'Многоядерный (CB/GB)', key:'multi'},
    {label:'Игровой рейтинг',     key:'gaming'},
  ], cpus, true);

  html += buildSection('Архитектура', [
    {label:'Производитель', render: c => `<span class="tag tag-${brandKey(c.brand)}">${c.brand}</span>`},
    {label:'Источник',      render: c => isUserCpu(c) ? '<span style="color:var(--custom)">👤 Мой CPU</span>' : '<span style="color:var(--text2)">🌐 Общий каталог</span>'},
    {label:'Сокет',         render: c => c.socket || '—'},
    {label:'Техпроцесс',    render: c => c.node ? c.node+' нм' : '—', best: c => -(c.node||999)},
    {label:'Год выпуска',   render: c => c.year || '—', best: c => c.year||0},
  ], cpus, false);

  html += buildSection('Ядра и частоты', [
    {label:'Ядра',            render: c => c.cores   || '—', best: c => c.cores   || 0},
    {label:'Потоки',          render: c => c.threads || '—', best: c => c.threads || 0},
    {label:'Базовая частота', render: c => c.base  ? c.base  +' ГГц' : '—', best: c => c.base  ||0},
    {label:'Макс. частота',   render: c => c.boost ? c.boost +' ГГц' : '—', best: c => c.boost ||0},
    {label:'Кэш L3',          render: c => c.cache ? c.cache +' МБ'  : '—', best: c => c.cache ||0},
    {label:'TDP',             render: c => c.tdp   ? c.tdp   +' Вт'  : '—', best: c => -(c.tdp||999)},
  ], cpus, false);

  if (cpus.some(c => c.price)) {
    html += buildSection('Цена', [
      {label:'Рекомендованная цена', render: c => c.price ? '$'+c.price : 'Нет данных', best: c => c.price ? -c.price : -999999},
      {label:'Цена за балл (1T)',    render: c => (c.price&&c.single) ? '$'+(c.price/c.single*1000).toFixed(2) : '—', best: c => (c.price&&c.single) ? -(c.price/c.single) : -999},
    ], cpus, false);
  }

  el.innerHTML = html;
}

function buildSection(title, rows, cpus, withBars) {
  let html = `<div style="margin-bottom:24px">
  <h3 style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:var(--text3);margin-bottom:12px">${title}</h3>
  <div class="compare-table-wrap"><table class="compare-table">
  <thead><tr><th style="min-width:150px">Параметр</th>${cpus.map((c,i)=>`<th style="color:${COLORS[i]}">${c.name}</th>`).join('')}</tr></thead>
  <tbody>`;

  rows.forEach(row => {
    if (withBars && row.key) {
      const vals = cpus.map(c => c[row.key]||0);
      const maxVal = Math.max(...vals)||1;
      const best = Math.max(...vals), worst = Math.min(...vals);
      html += `<tr><td>${row.label}</td>`;
      cpus.forEach((c,i) => {
        const v = c[row.key]||0;
        const isBest  = v===best  && cpus.length>1;
        const isWorst = v===worst && cpus.length>1;
        const pct = Math.round(v/maxVal*100);
        html += `<td class="${isBest?'val-best':isWorst?'val-worst':''}">
          <div class="bar-cell">
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${COLORS[i]}"></div></div>
            <span class="bar-number">${v.toLocaleString()}</span>
          </div></td>`;
      });
      html += '</tr>';
    } else {
      const vals = row.best ? cpus.map(c => row.best(c)) : [];
      const maxV = vals.length ? Math.max(...vals) : null;
      const minV = vals.length ? Math.min(...vals) : null;
      html += `<tr><td>${row.label}</td>`;
      cpus.forEach((c,i) => {
        let cls = '';
        if (vals.length && cpus.length>1) {
          if (vals[i]===maxV) cls='val-best';
          else if (vals[i]===minV) cls='val-worst';
        }
        html += `<td class="${cls}">${row.render(c)}</td>`;
      });
      html += '</tr>';
    }
  });
  html += '</tbody></table></div></div>';
  return html;
}

// ─── Add user CPU ─────────────────────────────────────────────────────────────
async function addCustomCPU() {
  const name = document.getElementById('f-name').value.trim();
  if (!name) { showFormMsg('Введите название процессора', 'error'); return; }

  const body = {
    name,
    brand:   document.getElementById('f-brand').value,
    cores:   document.getElementById('f-cores').value,
    threads: document.getElementById('f-threads').value,
    base:    document.getElementById('f-base').value,
    boost:   document.getElementById('f-boost').value,
    cache:   document.getElementById('f-cache').value,
    tdp:     document.getElementById('f-tdp').value,
    single:  document.getElementById('f-single').value,
    multi:   document.getElementById('f-multi').value,
    gaming:  document.getElementById('f-gaming').value,
    price:   document.getElementById('f-price').value,
    year:    document.getElementById('f-year').value,
    socket:  document.getElementById('f-socket').value.trim(),
    node:    document.getElementById('f-node').value,
  };

  const r = await fetch('/api/cpus', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  const cpu = await r.json();
  if (!r.ok) { showFormMsg(cpu.error||'Ошибка', 'error'); return; }

  userCPUs.push(cpu);
  showFormMsg(`✓ Процессор "${name}" сохранён в вашу личную базу!`, 'success');
  clearForm();
}

function showFormMsg(text, type) {
  const el = document.getElementById('form-msg');
  el.textContent = text; el.className = 'form-msg '+type; el.style.display = 'block';
  setTimeout(() => { el.style.display = 'none'; }, 5000);
}

function clearForm() {
  ['f-name','f-cores','f-threads','f-base','f-boost','f-cache','f-tdp',
   'f-single','f-multi','f-gaming','f-price','f-year','f-socket','f-node']
    .forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('f-brand').value = 'Custom';
}

// ─── Init ─────────────────────────────────────────────────────────────────────
function initUI() {
  document.addEventListener('click', e => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { showTab(tabBtn.getAttribute('data-tab'), tabBtn); return; }

    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      const act = actionBtn.getAttribute('data-action');
      if (act === 'clear-all') clearAll();
      if (act === 'close-modal') document.getElementById('modal').classList.remove('open');
      return;
    }

    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) { toggleFilter(filterBtn.getAttribute('data-filter'), filterBtn); return; }
  });

  document.getElementById('search')?.addEventListener('input', renderCatalog);
  document.getElementById('modal-search')?.addEventListener('input', renderModal);
  document.getElementById('login-password').addEventListener('keydown', e => { if(e.key==='Enter') doLogin(); });
  document.getElementById('reg-password').addEventListener('keydown',   e => { if(e.key==='Enter') doRegister(); });
}

async function init() {
  initUI();
  renderSidebar();
  renderCompare();
  // Проверяем активную сессию
  const r = await fetch('/api/me');
  const data = await r.json();
  if (data.user) await onLoggedIn(data.user.username);
}

init();
