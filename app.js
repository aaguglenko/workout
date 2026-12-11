let data = JSON.parse(localStorage.getItem('my_workout_data')) || {
  workouts: {},
  dayNotes: {},
  customTemplates: new Array(),
  theme: 'light',
  updatedAt: 0
};
if (!Array.isArray(data.customTemplates)) data.customTemplates = new Array();

const sbConfig = {
  url: 'https://' + 'viqdjiqivjgshukmwkbx' + '.supabase.co',
  key: 'sb_publishable_1t5JNEtZ7JuohIaGxdHLqQ_68nsylPT'
};

let currentMode = 'run';
let syncTimeout = null;
const dateInput = document.getElementById('currentDate');
dateInput.valueAsDate = new Date();
if (data.theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');

function setStatus(t, c = '') {
  const b = document.getElementById('syncStatus');
  b.innerText = t;
  b.className = 'sync-badge ' + c;
}

function saveData(silent = false) {
  data.updatedAt = Date.now();
  localStorage.setItem('my_workout_data', JSON.stringify(data));
  if (!silent) {
    setStatus('⚡ Сохранение...');
    clearTimeout(syncTimeout);
    syncTimeout = setTimeout(pushToCloud, 800);
  }
}

async function pushToCloud() {
  try {
    const r = await fetch(`${sbConfig.url}/rest/v1/workout_sync`, {
      method: 'POST',
      headers: {
        'apikey': sbConfig.key,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({ id: 1, data: data, updated_at: data.updatedAt })
    });
    if (!r.ok) throw new Error(await r.text());
    setStatus('⚡ Синхронизировано', 'ok');
  } catch (e) {
    setStatus('⚡ Ошибка', 'error');
    console.error(e);
  }
}

async function pullFromCloud(force = false) {
  setStatus('⚡ Загрузка...');
  try {
    const r = await fetch(`${sbConfig.url}/rest/v1/workout_sync?id=eq.1&select=data,updated_at`, {
      headers: { 'apikey': sbConfig.key },
      cache: 'no-store'
    });
    if (!r.ok) throw new Error(await r.text());
    const txt = await r.text();
    const rows = txt ? JSON.parse(txt) : new Array();
    if (rows.length && rows.at(0).data) {
      const rd = rows.at(0).data;
      if (force || (rd.updatedAt && rd.updatedAt > (data.updatedAt || 0))) {
        data = rd;
        if (!Array.isArray(data.customTemplates)) data.customTemplates = new Array();
        localStorage.setItem('my_workout_data', JSON.stringify(data));
        refreshUI();
      }
    } else if (force) {
      await pushToCloud();
    }
    setStatus('⚡ Синхронизировано', 'ok');
  } catch (e) {
    setStatus('⚡ Ошибка', 'error');
    console.error(e);
  }
}
function refreshUI() {
  if (data.theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  renderTemplates();
  onDateChange(false);
  renderCalendar();
  renderStats();
}

function toggleTheme() {
  data.theme = data.theme === 'light' ? 'dark' : 'light';
  refreshUI();
  saveData();
}

function switchTab(t, b) {
  document.querySelectorAll('.tab-content').forEach(e => e.classList.add('hidden'));
  document.querySelectorAll('.nav-tab').forEach(e => e.classList.remove('active'));
  document.getElementById('tab-' + t).classList.remove('hidden');
  b.classList.add('active');
  if (t === 'calendar') renderCalendar();
  if (t === 'stats') renderStats();
  if (t === 'programs') renderTemplates();
}

function changeDate(d) {
  const x = new Date(dateInput.value);
  x.setDate(x.getDate() + d);
  dateInput.valueAsDate = x;
  onDateChange(true);
}

function onDateChange(autoSwitchMode = true) {
  const d = new Date(dateInput.value);
  const dow = d.getDay();
  const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  const hintEl = document.getElementById('dayScheduleText');

  if ([1, 3, 5].includes(dow)) {
    hintEl.innerHTML = `📅 ${days.at(dow)} — по плану <b>🏃 Бег</b>`;
    if (autoSwitchMode) setMode('run');
  } else if ([2, 4].includes(dow)) {
    hintEl.innerHTML = `📅 ${days.at(dow)} — по плану <b>🏋️ Силовая (Гиря / Эспандер / Зал)</b>`;
    if (autoSwitchMode && currentMode === 'run') setMode('kettle');
  } else {
    hintEl.innerHTML = `📅 ${days.at(dow)} — по плану <b>🌿 Отдых / 🧘 Йога и МФР</b>`;
  }

  updateDailyTemplateSelector();
  document.getElementById('dayNote').value = (data.dayNotes && data.dayNotes[dateInput.value]) || '';
  renderDaily();
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.getElementById('form-run').classList.toggle('hidden', mode !== 'run');
  document.getElementById('form-kettle').classList.toggle('hidden', mode !== 'kettle');
  document.getElementById('form-band').classList.toggle('hidden', mode !== 'band');
  document.getElementById('form-gym').classList.toggle('hidden', mode !== 'gym');
  document.getElementById('form-yoga').classList.toggle('hidden', mode !== 'yoga');
  document.getElementById('tplControls').style.display = mode === 'yoga' ? 'none' : 'flex';
  document.getElementById('repeatBtn').style.display = (mode === 'run' || mode === 'yoga') ? 'none' : 'inline-block';
  updateDailyTemplateSelector();
}

function updateDailyTemplateSelector() {
  const sel = document.getElementById('dailyTplSelect');
  if (!sel) return;
  const matching = (data.customTemplates || new Array()).filter(t => t.mode === currentMode);
  if (!matching.length) {
    sel.innerHTML = '<option value="">— Нет шаблонов для этого типа —</option>';
  } else {
    sel.innerHTML = matching.map(t => `<option value="${t.id}">${escapeHtml(t.title)}</option>`).join('');
  }
}

function makeSetsArray(count) {
  const n = Math.max(1, Math.min(20, parseInt(count) || 4));
  const arr = new Array();
  for (let i = 0; i < n; i++) arr.push(false);
  return arr;
}

function makeGymSetsArray(count, weight, reps) {
  const n = Math.max(1, Math.min(20, parseInt(count) || 4));
  const arr = new Array();
  for (let i = 0; i < n; i++) {
    arr.push({ weight: weight || '50', reps: reps || '10', done: false });
  }
  return arr;
}

function parseTimeToHours(timeStr) {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 2) return (parts.at(0) * 60 + parts.at(1)) / 3600;
  if (parts.length === 3) return parts.at(0) + parts.at(1) / 60 + parts.at(2) / 3600;
  return 0;
}
function addWorkoutItem() {
  const k = dateInput.value;
  if (!data.workouts[k]) data.workouts[k] = new Array();

  if (currentMode === 'run') {
    const dist = parseFloat(document.getElementById('runDist').value);
    const timeStr = document.getElementById('runTime').value.trim();
    const pulse = document.getElementById('runPulse').value.trim();
    const cadence = document.getElementById('runCadence').value.trim();
    const note = document.getElementById('runNote').value.trim();
    if (!dist && !note) return;

    const hours = parseTimeToHours(timeStr);
    const sec = Math.round(hours * 3600);
    const speed = (dist > 0 && hours > 0) ? (dist / hours).toFixed(1) + ' км/ч' : '';

    const details = new Array();
    if (timeStr) details.push(`⏱ ${timeStr}`);
    if (speed) details.push(`⚡ ${speed}`);
    if (pulse) details.push(`❤️ ${pulse} уд/мин`);
    if (cadence) details.push(`👟 ${cadence} шаг/мин`);
    if (note) details.push(note);

    data.workouts[k].push({
      id: Date.now(), mode: 'run',
      title: dist ? `Пробежка ${dist} км` : 'Беговая тренировка',
      detail: details.join(' · '), dist: dist || 0, sec: sec || 0,
      cadence: cadence ? parseInt(cadence) : 0, done: true
    });
    document.getElementById('runDist').value = '';
    document.getElementById('runTime').value = '';
    document.getElementById('runPulse').value = '';
    document.getElementById('runCadence').value = '';
    document.getElementById('runNote').value = '';
  } else if (currentMode === 'kettle') {
    const name = document.getElementById('kettleName').value.trim();
    const weight = document.getElementById('kettleWeight').value.trim();
    const setsCnt = document.getElementById('kettleSetsCount').value;
    const reps = document.getElementById('kettleReps').value.trim();
    if (!name) return;

    const details = new Array();
    if (weight) details.push(`Гиря ${weight} кг`);
    if (setsCnt && reps) details.push(`${setsCnt} × ${reps}`);

    data.workouts[k].push({
      id: Date.now(), mode: 'kettle', title: name,
      detail: details.join(' · '), sets: makeSetsArray(setsCnt), done: false
    });
    document.getElementById('kettleName').value = '';
  } else if (currentMode === 'band') {
    const name = document.getElementById('bandName').value.trim();
    const color = document.getElementById('bandColor').value;
    const setsCnt = document.getElementById('bandSetsCount').value;
    const reps = document.getElementById('bandReps').value.trim();
    if (!name) return;

    const details = new Array(color);
    if (setsCnt && reps) details.push(`${setsCnt} × ${reps}`);

    data.workouts[k].push({
      id: Date.now(), mode: 'band', title: name,
      detail: details.join(' · '), sets: makeSetsArray(setsCnt), done: false
    });
    document.getElementById('bandName').value = '';
  } else if (currentMode === 'gym') {
    const name = document.getElementById('gymName').value.trim();
    const weight = document.getElementById('gymWeight').value.trim();
    const setsCnt = document.getElementById('gymSetsCount').value;
    const reps = document.getElementById('gymReps').value.trim();
    if (!name) return;

    data.workouts[k].push({
      id: Date.now(), mode: 'gym', title: name,
      detail: 'Нажмите ✎ на подходе, чтобы изменить вес/повторы',
      sets: makeGymSetsArray(setsCnt, weight, reps), done: false
    });
    document.getElementById('gymName').value = '';
  } else if (currentMode === 'yoga') {
    const yType = document.getElementById('yogaType').value;
    const mins = parseInt(document.getElementById('yogaMin').value) || 0;

    data.workouts[k].push({
      id: Date.now(), mode: 'yoga',
      title: yType,
      detail: mins > 0 ? `⏱ ${mins} мин` : '',
      mins: mins, done: true
    });
  }

  saveData();
  renderDaily();
}

function fillFromSelectedTemplate() {
  const tplId = parseInt(document.getElementById('dailyTplSelect').value);
  if (!tplId) {
    alert('Сначала создайте шаблон для этой активности во вкладке «📋 Шаблоны».');
    return;
  }
  const tpl = (data.customTemplates || new Array()).find(t => t.id === tplId);
  if (!tpl || !tpl.items || !tpl.items.length) {
    alert('Выбранный шаблон пока пуст. Добавьте в него упражнения во вкладке «📋 Шаблоны».');
    return;
  }

  const k = dateInput.value;
  if (!data.workouts[k]) data.workouts[k] = new Array();

  tpl.items.forEach((item, idx) => {
    if (tpl.mode === 'run') {
      const dist = parseFloat(item.dist) || 0;
      const hours = parseTimeToHours(item.time || '');
      const sec = Math.round(hours * 3600);
      const speed = (dist > 0 && hours > 0) ? (dist / hours).toFixed(1) + ' км/ч' : '';
      const details = new Array();
      if (item.time) details.push(`⏱ ${item.time}`);
      if (speed) details.push(`⚡ ${speed}`);
      if (item.note) details.push(item.note);

      data.workouts[k].push({
        id: Date.now() + idx, mode: 'run',
        title: dist ? `Пробежка ${dist} км` : (item.note || 'Бег по шаблону'),
        detail: details.join(' · '), dist: dist, sec: sec, cadence: 0, done: false
      });
    } else if (tpl.mode === 'gym') {
      data.workouts[k].push({
        id: Date.now() + idx, mode: 'gym', title: item.name,
        detail: 'Нажмите ✎ на подходе, чтобы изменить вес/повторы',
        sets: makeGymSetsArray(item.sets, item.weight, item.reps), done: false
      });
    } else {
      const details = new Array();
      if (tpl.mode === 'kettle' && item.weight) details.push(`Гиря ${item.weight} кг`);
      if (tpl.mode === 'band' && item.color) details.push(item.color);
      if (item.sets && item.reps) details.push(`${item.sets} × ${item.reps}`);

      data.workouts[k].push({
        id: Date.now() + idx, mode: tpl.mode, title: item.name,
        detail: details.join(' · '), sets: makeSetsArray(item.sets), done: false
      });
    }
  });

  saveData();
  renderDaily();
}

function repeatLastWorkout() {
  const k = dateInput.value;
  const dates = Object.keys(data.workouts).filter(d => d < k).sort().reverse();
  for (const d of dates) {
    const matching = (data.workouts[d] || new Array()).filter(x => x.mode === currentMode);
    if (matching.length) {
      if (!data.workouts[k]) data.workouts[k] = new Array();
      matching.forEach((item, idx) => {
        let resetSets;
        if (Array.isArray(item.sets)) {
          resetSets = item.sets.map(s => typeof s === 'object' ? { ...s, done: false } : false);
        }
        data.workouts[k].push({ ...item, id: Date.now() + idx, sets: resetSets, done: false });
      });
      saveData();
      renderDaily();
      return;
    }
  }
  alert('Предыдущих тренировок этого типа пока не найдено.');
}
function toggleSet(itemId, setIdx) {
  const k = dateInput.value;
  const x = (data.workouts[k] || new Array()).find(i => i.id === itemId);
  if (!x || !Array.isArray(x.sets)) return;

  if (typeof x.sets[setIdx] === 'object') {
    x.sets[setIdx].done = !x.sets[setIdx].done;
    x.done = x.sets.every(s => s.done);
  } else {
    x.sets[setIdx] = !x.sets[setIdx];
    x.done = x.sets.every(Boolean);
  }
  saveData();
  renderDaily();
}

function editGymSet(event, itemId, setIdx) {
  event.stopPropagation();
  const k = dateInput.value;
  const x = (data.workouts[k] || new Array()).find(i => i.id === itemId);
  if (!x || !Array.isArray(x.sets) || typeof x.sets[setIdx] !== 'object') return;

  const s = x.sets[setIdx];
  const newW = prompt(`Подход ${setIdx + 1} — введите вес (кг):`, s.weight);
  if (newW === null) return;
  const newR = prompt(`Подход ${setIdx + 1} — введите повторения:`, s.reps);
  if (newR === null) return;

  s.weight = newW.trim() || s.weight;
  s.reps = newR.trim() || s.reps;
  saveData();
  renderDaily();
}

function toggleItem(id) {
  const k = dateInput.value;
  const x = (data.workouts[k] || new Array()).find(i => i.id === id);
  if (!x) return;
  x.done = !x.done;
  if (Array.isArray(x.sets)) {
    x.sets = x.sets.map(s => typeof s === 'object' ? { ...s, done: x.done } : x.done);
  }
  saveData();
  renderDaily();
}

function deleteItem(id) {
  const k = dateInput.value;
  data.workouts[k] = (data.workouts[k] || new Array()).filter(i => i.id !== id);
  saveData();
  renderDaily();
}

function saveDayNote() {
  if (!data.dayNotes) data.dayNotes = {};
  data.dayNotes[dateInput.value] = document.getElementById('dayNote').value;
  saveData();
}

function renderDaily() {
  const k = dateInput.value;
  const list = document.getElementById('workoutList');
  const items = data.workouts[k] || new Array();
  list.innerHTML = '';

  if (!items.length) {
    list.innerHTML = '<li style="color:var(--text-muted);text-align:center;padding:24px;">На этот день записей пока нет. Выберите шаблон сверху или добавьте активность вручную.</li>';
    return;
  }

  const badges = {
    run: '<span class="badge-type bg-run">Бег</span>',
    kettle: '<span class="badge-type bg-kettle">Гиря</span>',
    band: '<span class="badge-type bg-band">Эспандер</span>',
    gym: '<span class="badge-type bg-gym">Зал</span>',
    yoga: '<span class="badge-type bg-yoga">Йога/МФР</span>'
  };

  items.forEach(x => {
    let setsHtml = '';
    if (Array.isArray(x.sets) && x.sets.length > 0) {
      const pills = x.sets.map((s, idx) => {
        if (typeof s === 'object') {
          return `<span class="set-pill ${s.done ? 'done' : ''}" onclick="toggleSet(${x.id}, ${idx})">
            <span>${s.done ? '✓' : (idx + 1) + ':'} ${escapeHtml(s.weight)}кг×${escapeHtml(s.reps)}</span>
            <span class="set-edit no-print" title="Изменить вес/повторы" onclick="editGymSet(event, ${x.id}, ${idx})">✎</span>
          </span>`;
        }
        return `<span class="set-pill ${s ? 'done' : ''}" onclick="toggleSet(${x.id}, ${idx})">${s ? '✓' : (idx + 1)}</span>`;
      }).join('');
      setsHtml = `<div class="sets-row">${pills}</div>`;
    }

    const li = document.createElement('li');
    li.className = `entry-item ${x.done ? 'done' : ''}`;
    li.innerHTML = `<div class="bullet-icon" onclick="toggleItem(${x.id})">${x.done ? '✓' : '•'}</div>
      <div class="entry-text">
        <div>${badges[x.mode] || ''}<b>${escapeHtml(x.title)}</b></div>
        ${x.detail ? `<div class="entry-meta">${escapeHtml(x.detail)}</div>` : ''}
        ${setsHtml}
      </div>
      <button class="icon-btn no-print" onclick="deleteItem(${x.id})">✕</button>`;
    list.appendChild(li);
  });
}
function createTemplate() {
  const mode = document.getElementById('newTplMode').value;
  const title = document.getElementById('newTplTitle').value.trim();
  if (!title) return;
  if (!Array.isArray(data.customTemplates)) data.customTemplates = new Array();
  data.customTemplates.push({ id: Date.now(), mode: mode, title: title, items: new Array() });
  document.getElementById('newTplTitle').value = '';
  saveData();
  renderTemplates();
  updateDailyTemplateSelector();
}

function deleteTemplate(tplId) {
  if (!confirm('Удалить этот шаблон целиком?')) return;
  data.customTemplates = data.customTemplates.filter(t => t.id !== tplId);
  saveData();
  renderTemplates();
  updateDailyTemplateSelector();
}

function addCustomTplItem(tplId) {
  const tpl = data.customTemplates.find(t => t.id === tplId);
  if (!tpl) return;

  if (tpl.mode === 'run') {
    const dist = document.getElementById('ti-dist-' + tplId).value.trim();
    const time = document.getElementById('ti-time-' + tplId).value.trim();
    const note = document.getElementById('ti-note-' + tplId).value.trim();
    if (!dist && !note) return;
    tpl.items.push({ dist, time, note });
    document.getElementById('ti-dist-' + tplId).value = '';
    document.getElementById('ti-time-' + tplId).value = '';
    document.getElementById('ti-note-' + tplId).value = '';
  } else {
    const name = document.getElementById('ti-name-' + tplId).value.trim();
    const sets = parseInt(document.getElementById('ti-sets-' + tplId).value) || 4;
    const reps = document.getElementById('ti-reps-' + tplId).value.trim() || '12';
    if (!name) return;

    if (tpl.mode === 'band') {
      const color = document.getElementById('ti-color-' + tplId).value;
      tpl.items.push({ name, color, sets, reps });
    } else {
      const weight = document.getElementById('ti-weight-' + tplId).value.trim();
      tpl.items.push({ name, weight, sets, reps });
    }
    document.getElementById('ti-name-' + tplId).value = '';
  }

  saveData();
  renderTemplates();
}

function removeCustomTplItem(tplId, idx) {
  const tpl = data.customTemplates.find(t => t.id === tplId);
  if (!tpl) return;
  tpl.items.splice(idx, 1);
  saveData();
  renderTemplates();
}

function renderTemplates() {
  const box = document.getElementById('customTemplatesGrid');
  if (!box) return;
  const tpls = data.customTemplates || new Array();

  const collectChips = (mode) => {
    const names = new Set();
    tpls.filter(t => t.mode === mode).forEach(t => t.items.forEach(it => { if (it.name) names.add(it.name); }));
    return Array.from(names);
  };
  document.getElementById('kettleChips').innerHTML = collectChips('kettle').map(n =>
    `<span class="chip" onclick="document.getElementById('kettleName').value='${escapeHtml(n)}'">${escapeHtml(n)}</span>`
  ).join('');
  document.getElementById('bandChips').innerHTML = collectChips('band').map(n =>
    `<span class="chip" onclick="document.getElementById('bandName').value='${escapeHtml(n)}'">${escapeHtml(n)}</span>`
  ).join('');
  document.getElementById('gymChips').innerHTML = collectChips('gym').map(n =>
    `<span class="chip" onclick="document.getElementById('gymName').value='${escapeHtml(n)}'">${escapeHtml(n)}</span>`
  ).join('');

  if (!tpls.length) {
    box.innerHTML = '<div class="card"><p style="color:var(--text-muted)">У вас пока нет ни одного шаблона. Создайте первый выше (например, «Зал: День А» или «Гиря: База»).</p></div>';
    return;
  }

  const badges = {
    run: '<span class="badge-type bg-run">Бег</span>',
    kettle: '<span class="badge-type bg-kettle">Гиря</span>',
    band: '<span class="badge-type bg-band">Эспандер</span>',
    gym: '<span class="badge-type bg-gym">Зал</span>'
  };

  box.innerHTML = tpls.map(t => {
    let addForm = '';
    if (t.mode === 'run') {
      addForm = `<div class="input-group" style="margin-bottom:10px">
        <input type="number" step="0.1" id="ti-dist-${t.id}" class="tiny-in" placeholder="Км">
        <input type="text" id="ti-time-${t.id}" class="tiny-in" placeholder="30:00">
        <input type="text" id="ti-note-${t.id}" class="grow" placeholder="Описание (Темповой, Интервалы)..." onkeypress="if(event.key==='Enter')addCustomTplItem(${t.id})">
        <button class="primary" onclick="addCustomTplItem(${t.id})">+</button>
      </div>`;
    } else if (t.mode === 'band') {
      addForm = `<div class="input-group" style="margin-bottom:10px">
        <input type="text" id="ti-name-${t.id}" class="grow" placeholder="Упражнение..." onkeypress="if(event.key==='Enter')addCustomTplItem(${t.id})">
        <select id="ti-color-${t.id}" style="padding:8px">
          <option value="Жёлтая">Жёлтая</option><option value="Красная">Красная</option>
          <option value="Чёрная" selected>Чёрная</option><option value="Фиолетовая">Фиолетовая</option><option value="Зелёная">Зелёная</option>
        </select>
        <input type="number" id="ti-sets-${t.id}" class="tiny-in" placeholder="Подх" value="4">
        <input type="text" id="ti-reps-${t.id}" class="tiny-in" placeholder="Повт" value="15">
        <button class="primary" onclick="addCustomTplItem(${t.id})">+</button>
      </div>`;
    } else {
      addForm = `<div class="input-group" style="margin-bottom:10px">
        <input type="text" id="ti-name-${t.id}" class="grow" placeholder="Упражнение..." onkeypress="if(event.key==='Enter')addCustomTplItem(${t.id})">
        <input type="number" step="0.5" id="ti-weight-${t.id}" class="tiny-in" placeholder="Кг">
        <input type="number" id="ti-sets-${t.id}" class="tiny-in" placeholder="Подх" value="4">
        <input type="text" id="ti-reps-${t.id}" class="tiny-in" placeholder="Повт" value="10">
        <button class="primary" onclick="addCustomTplItem(${t.id})">+</button>
      </div>`;
    }

    const listHtml = t.items.length ? t.items.map((it, idx) => {
      if (t.mode === 'run') {
        const info = [it.dist ? it.dist + ' км' : '', it.time || '', it.note || ''].filter(Boolean).join(' · ');
        return `<li class="entry-item" style="padding:7px 4px"><div class="entry-text">${escapeHtml(info)}</div><button class="icon-btn" onclick="removeCustomTplItem(${t.id},${idx})">✕</button></li>`;
      }
      const info = t.mode === 'band' ? `${it.color} · ${it.sets}×${it.reps}` : `${it.weight ? it.weight + ' кг · ' : ''}${it.sets}×${it.reps}`;
      return `<li class="entry-item" style="padding:7px 4px"><div class="entry-text"><b>${escapeHtml(it.name)}</b> <span class="entry-meta">(${escapeHtml(info)})</span></div><button class="icon-btn" onclick="removeCustomTplItem(${t.id},${idx})">✕</button></li>`;
    }).join('') : '<li style="color:var(--text-muted);font-size:.85rem;padding:8px 4px">Список упражнений пуст</li>';

    return `<div class="card" style="margin-bottom:0">
      <div class="section-title" style="margin-bottom:10px">
        <span>${badges[t.mode] || ''}${escapeHtml(t.title)}</span>
        <button class="icon-btn" onclick="deleteTemplate(${t.id})">🗑️</button>
      </div>
      ${addForm}
      <ul class="entry-list">${listHtml}</ul>
    </div>`;
  }).join('');
}
function renderCalendar() {
  const cur = new Date(dateInput.value);
  const y = cur.getFullYear(), m = cur.getMonth();
  const mn = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  document.getElementById('calMonthTitle').innerText = `${mn.at(m)} ${y}`;

  const firstDay = new Date(y, m, 1).getDay();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  const dim = new Date(y, m + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);

  let html = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d => `<div class="cal-head">${d}</div>`).join('');
  for (let i = 0; i < offset; i++) html += `<div class="cal-day empty"></div>`;

  for (let d = 1; d <= dim; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const items = data.workouts[ds] || new Array();
    const modes = Array.from(new Set(items.map(x => x.mode)));
    const dots = modes.map(md => `<span class="dot bg-${md}"></span>`).join('');
    html += `<div class="cal-day ${ds === todayStr ? 'today' : ''}" onclick="jumpToDate('${ds}')">
      <span>${d}</span>
      <div class="cal-dots">${dots}</div>
    </div>`;
  }
  document.getElementById('calGrid').innerHTML = html;
}

function jumpToDate(ds) {
  dateInput.value = ds;
  onDateChange(true);
  switchTab('daily', document.querySelector('.nav-tab'));
}

function applyReportPreset() {
  const preset = document.getElementById('repPreset').value;
  const now = new Date();
  const toStr = now.toISOString().slice(0, 10);
  let fromStr = '2020-01-01';

  if (preset === 'month') {
    fromStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  } else if (preset === 'week') {
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    fromStr = new Date(now.getFullYear(), now.getMonth(), diff).toISOString().slice(0, 10);
  } else if (preset === '30d') {
    const past = new Date(now);
    past.setDate(past.getDate() - 30);
    fromStr = past.toISOString().slice(0, 10);
  }

  if (preset !== 'custom') {
    document.getElementById('repFrom').value = fromStr;
    document.getElementById('repTo').value = toStr;
  }
  renderStats();
}

function getFilteredReportRows() {
  const from = document.getElementById('repFrom').value || '2000-01-01';
  const to = document.getElementById('repTo').value || '2099-12-31';
  const modeFilter = document.getElementById('repModeFilter').value;
  const rows = new Array();

  Object.keys(data.workouts).sort().forEach(ds => {
    if (ds < from || ds > to) return;
    const items = (data.workouts[ds] || new Array()).filter(x => modeFilter === 'all' || x.mode === modeFilter);
    if (items.length) rows.push({ date: ds, items });
  });
  return rows;
}
function renderStats() {
  if (!document.getElementById('repFrom').value) {
    applyReportPreset();
    return;
  }

  const rows = getFilteredReportRows();
  let totalKm = 0, totalSec = 0, kmWithTime = 0, cadSum = 0, cadCnt = 0;
  let totalTonnage = 0, doneSetsTotal = 0, yogaMins = 0;
  const exMap = {};

  rows.forEach(r => {
    r.items.forEach(x => {
      if (x.mode === 'run') {
        if (x.dist > 0) {
          totalKm += x.dist;
          if (x.sec > 0) { totalSec += x.sec; kmWithTime += x.dist; }
        }
        if (x.cadence > 0) { cadSum += x.cadence; cadCnt++; }
      } else if (x.mode === 'yoga') {
        if (x.mins > 0) yogaMins += x.mins;
      } else {
        const key = `${x.mode}|${x.title}`;
        if (!exMap[key]) exMap[key] = { mode: x.mode, title: x.title, setsDone: 0, maxWeight: 0, lastDetail: '' };

        if (Array.isArray(x.sets)) {
          x.sets.forEach(s => {
            if (typeof s === 'object') {
              if (s.done) {
                doneSetsTotal++;
                exMap[key].setsDone++;
                const w = parseFloat(s.weight) || 0;
                const reps = parseInt(s.reps) || 0;
                totalTonnage += w * reps;
                if (w > exMap[key].maxWeight) exMap[key].maxWeight = w;
              }
            } else if (s === true) {
              doneSetsTotal++;
              exMap[key].setsDone++;
              const wMatch = (x.detail || '').match(/(\d+(?:\.\d+)?)\s*кг/);
              const rMatch = (x.detail || '').match(/×\s*(\d+)/);
              if (wMatch) {
                const w = parseFloat(wMatch.at(1));
                if (w > exMap[key].maxWeight) exMap[key].maxWeight = w;
                if (rMatch) totalTonnage += w * parseInt(rMatch.at(1));
              }
            }
          });
        }
        exMap[key].lastDetail = x.detail || '';
      }
    });
  });

  document.getElementById('stDaysCount').innerText = rows.length;
  document.getElementById('stPeriodKm').innerText = `${totalKm.toFixed(1)} км`;
  const spd = totalSec > 0 ? (kmWithTime / (totalSec / 3600)).toFixed(1) + ' км/ч' : '—';
  const cad = cadCnt > 0 ? ` · ${Math.round(cadSum / cadCnt)} ш/м` : '';
  document.getElementById('stAvgSpeed').innerText = spd + cad;
  document.getElementById('stTonnage').innerText = `${Math.round(totalTonnage)} кг`;
  document.getElementById('stDoneSets').innerText = doneSetsTotal;
  document.getElementById('stYogaMin').innerText = `${yogaMins} мин`;

  const modeNames = { kettle: '🟠 Гиря', band: '🟢 Эспандер', gym: '🏋️ Зал' };
  const exValues = Object.values(exMap);
  const tbl = document.getElementById('repExerciseTable');
  if (!exValues.length) {
    tbl.innerHTML = '<tr><td style="color:var(--text-muted)">За выбранный период силовых упражнений нет.</td></tr>';
  } else {
    let tHtml = '<thead><tr><th>Тип</th><th>Упражнение</th><th>Закрыто подходов</th><th>Макс. вес / параметры</th></tr></thead><tbody>';
    exValues.forEach(e => {
      const best = e.maxWeight > 0 ? `${e.maxWeight} кг` : escapeHtml(e.lastDetail);
      tHtml += `<tr><td>${modeNames[e.mode]}</td><td><b>${escapeHtml(e.title)}</b></td><td>${e.setsDone}</td><td>${best}</td></tr>`;
    });
    tHtml += '</tbody>';
    tbl.innerHTML = tHtml;
  }

  const logBox = document.getElementById('repLogList');
  if (!rows.length) {
    logBox.innerHTML = '<p style="color:var(--text-muted)">Записей за выбранный период нет.</p>';
  } else {
    const badges = { run: '🏃 Бег', kettle: '🟠 Гиря', band: '🟢 Эспандер', gym: '🏋️ Зал', yoga: '🧘 Йога/МФР' };
    logBox.innerHTML = rows.slice().reverse().map(r => {
      const itemsHtml = r.items.map(x => {
        let extra = x.detail || '';
        if (x.mode === 'gym' && Array.isArray(x.sets)) {
          extra = x.sets.map((s, idx) => `${idx + 1}: ${s.weight}кг×${s.reps}${s.done ? '✓' : ''}`).join(', ');
        }
        return `<div class="rep-log-item">${badges[x.mode]} — <b>${escapeHtml(x.title)}</b> ${extra ? `(${escapeHtml(extra)})` : ''}</div>`;
      }).join('');
      const note = (data.dayNotes && data.dayNotes[r.date]) ? `<div class="rep-log-item" style="color:var(--text-muted);font-style:italic">💬 ${escapeHtml(data.dayNotes[r.date])}</div>` : '';
      return `<div class="rep-log-day"><div class="rep-log-date">📅 ${r.date}</div>${itemsHtml}${note}</div>`;
    }).join('');
  }
}

function exportReportCSV() {
  const rows = getFilteredReportRows();
  if (!rows.length) { alert('Нет данных за выбранный период для выгрузки.'); return; }
  const modeNames = { run: 'Бег', kettle: 'Гиря', band: 'Эспандер', gym: 'Зал', yoga: 'Йога / МФР' };
  let csv = '\uFEFFДата;Тип;Упражнение;Детали / Подходы;Статус\n';

  rows.forEach(r => {
    r.items.forEach(x => {
      let details = x.detail || '';
      if (x.mode === 'gym' && Array.isArray(x.sets)) {
        details = x.sets.map((s, idx) => `${idx + 1}: ${s.weight}кг x ${s.reps}`).join(' | ');
      }
      csv += `${r.date};${modeNames[x.mode]};"${x.title.replace(/"/g, '""')}";"${details.replace(/"/g, '""')}";${x.done ? 'Выполнено' : 'В процессе'}\n`;
    });
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `workout-report-${document.getElementById('repFrom').value}_${document.getElementById('repTo').value}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportBackup() {
  const b = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = `workout-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importBackup(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    try {
      const d = JSON.parse(ev.target.result);
      if (!d.workouts) throw new Error();
      if (confirm('Заменить текущие записи данными из архива?')) {
        data = d; saveData(); refreshUI(); alert('Архив восстановлен!');
      }
    } catch (err) { alert('Ошибка: неверный файл архива.'); }
    e.target.value = '';
  };
  r.readAsText(f);
}

function downloadIconPNG() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3d5a80';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#f7f5f0';
  ctx.beginPath(); ctx.roundRect(88, 236, 336, 40, 12); ctx.fill();
  ctx.fillStyle = '#e76f51';
  ctx.beginPath(); ctx.roundRect(116, 164, 44, 184, 16); ctx.fill();
  ctx.beginPath(); ctx.roundRect(352, 164, 44, 184, 16); ctx.fill();
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath(); ctx.roundRect(72, 192, 34, 128, 12); ctx.fill();
  ctx.beginPath(); ctx.roundRect(406, 192, 34, 128, 12); ctx.fill();
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = 'apple-touch-icon.png';
  a.click();
}

function escapeHtml(t) {
  const d = document.createElement('div');
  d.textContent = t;
  return d.innerHTML;
}

refreshUI();
pullFromCloud();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) pullFromCloud();
});
