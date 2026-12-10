const defaultTemplates = {
  kettle: [
    { name: 'Махи (свинги)', weight: '16', sets: 4, reps: '15' },
    { name: 'Гоблет-приседания', weight: '16', sets: 4, reps: '12' },
    { name: 'Жим стоя одной рукой', weight: '16', sets: 4, reps: '8' },
    { name: 'Тяга в наклоне', weight: '16', sets: 4, reps: '12' },
    { name: 'Румынская тяга', weight: '16', sets: 3, reps: '12' }
  ],
  band: [
    { name: 'Тяга к поясу сидя', color: 'Чёрная', sets: 4, reps: '15' },
    { name: 'Жим от груди', color: 'Чёрная', sets: 4, reps: '12' },
    { name: 'Разведение рук на плечи', color: 'Красная', sets: 4, reps: '15' },
    { name: 'Приседания с лентой', color: 'Фиолетовая', sets: 4, reps: '15' },
    { name: 'Сгибание на бицепс', color: 'Красная', sets: 3, reps: '15' }
  ]
};

let data = JSON.parse(localStorage.getItem('my_workout_data')) || {
  workouts: {},
  dayNotes: {},
  templates: defaultTemplates,
  theme: 'light',
  updatedAt: 0
};
if (!data.templates) data.templates = defaultTemplates;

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
        if (!data.templates) data.templates = defaultTemplates;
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

function goToday() {
  dateInput.valueAsDate = new Date();
  onDateChange(true);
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
    hintEl.innerHTML = `📅 ${days.at(dow)} — по плану <b>🏋️ Силовая (Гиря / Эспандер)</b>`;
    if (autoSwitchMode && currentMode === 'run') setMode('kettle');
  } else {
    hintEl.innerHTML = `📅 ${days.at(dow)} — по плану <b>🌿 Отдых / Восстановление</b>`;
  }

  document.getElementById('dayNote').value = (data.dayNotes && data.dayNotes[dateInput.value]) || '';
  renderDaily();
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.getElementById('form-run').classList.toggle('hidden', mode !== 'run');
  document.getElementById('form-kettle').classList.toggle('hidden', mode !== 'kettle');
  document.getElementById('form-band').classList.toggle('hidden', mode !== 'band');
  const isStrength = mode !== 'run';
  document.getElementById('repeatBtn').style.display = isStrength ? 'inline-block' : 'none';
  document.getElementById('fillTplBtn').style.display = isStrength ? 'inline-block' : 'none';
}

function makeSetsArray(count) {
  const n = Math.max(1, Math.min(20, parseInt(count) || 4));
  const arr = new Array();
  for (let i = 0; i < n; i++) arr.push(false);
  return arr;
}

function addWorkoutItem() {
  const k = dateInput.value;
  if (!data.workouts[k]) data.workouts[k] = new Array();

  if (currentMode === 'run') {
    const dist = parseFloat(document.getElementById('runDist').value);
    const timeStr = document.getElementById('runTime').value.trim();
    const pulse = document.getElementById('runPulse').value.trim();
    const note = document.getElementById('runNote').value.trim();
    if (!dist && !note) return;

    const parts = timeStr.split(':').map(Number);
    let sec = 0;
    if (parts.length === 2 && !parts.some(isNaN)) sec = parts.at(0) * 60 + parts.at(1);
    const pace = (dist > 0 && sec > 0) ? formatPace(sec / dist) : '';

    const details = new Array();
    if (timeStr) details.push(`⏱ ${timeStr}`);
    if (pace) details.push(`⚡ ${pace}`);
    if (pulse) details.push(`❤️ ${pulse} уд/мин`);
    if (note) details.push(note);

    data.workouts[k].push({
      id: Date.now(), mode: 'run',
      title: dist ? `Пробежка ${dist} км` : 'Беговая тренировка',
      detail: details.join(' · '), dist: dist || 0, sec: sec || 0, done: true
    });
    document.getElementById('runDist').value = '';
    document.getElementById('runTime').value = '';
    document.getElementById('runPulse').value = '';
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
  }

  saveData();
  renderDaily();
}
function fillFromTemplate() {
  if (currentMode === 'run') return;
  const k = dateInput.value;
  const tpl = data.templates[currentMode] || new Array();
  if (!tpl.length) {
    alert('Шаблон пока пуст. Добавьте упражнения во вкладке «Шаблоны».');
    return;
  }
  if (!data.workouts[k]) data.workouts[k] = new Array();

  tpl.forEach((item, idx) => {
    const details = new Array();
    if (currentMode === 'kettle' && item.weight) details.push(`Гиря ${item.weight} кг`);
    if (currentMode === 'band' && item.color) details.push(item.color);
    if (item.sets && item.reps) details.push(`${item.sets} × ${item.reps}`);

    data.workouts[k].push({
      id: Date.now() + idx,
      mode: currentMode,
      title: item.name,
      detail: details.join(' · '),
      sets: makeSetsArray(item.sets),
      done: false
    });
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
        const resetSets = Array.isArray(item.sets) ? item.sets.map(() => false) : undefined;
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
  x.sets[setIdx] = !x.sets[setIdx];
  x.done = x.sets.every(Boolean);
  saveData();
  renderDaily();
}

function toggleItem(id) {
  const k = dateInput.value;
  const x = (data.workouts[k] || new Array()).find(i => i.id === id);
  if (!x) return;
  x.done = !x.done;
  if (Array.isArray(x.sets)) x.sets = x.sets.map(() => x.done);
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
    list.innerHTML = '<li style="color:var(--text-muted);text-align:center;padding:24px;">На этот день записей пока нет. Нажмите <b>«📋 Заполнить по шаблону»</b> или добавьте упражнение вручную.</li>';
    return;
  }

  const badges = {
    run: '<span class="badge-type bg-run">Бег</span>',
    kettle: '<span class="badge-type bg-kettle">Гиря</span>',
    band: '<span class="badge-type bg-band">Эспандер</span>'
  };

  items.forEach(x => {
    let setsHtml = '';
    if (Array.isArray(x.sets) && x.sets.length > 0) {
      const pills = x.sets.map((isDone, idx) =>
        `<span class="set-pill ${isDone ? 'done' : ''}" onclick="toggleSet(${x.id}, ${idx})">${isDone ? '✓' : (idx + 1)}</span>`
      ).join('');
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
function renderTemplates() {
  const kTpl = data.templates.kettle || new Array();
  const bTpl = data.templates.band || new Array();

  document.getElementById('kettleChips').innerHTML = kTpl.map(ex =>
    `<span class="chip" onclick="fillKettleForm('${escapeHtml(ex.name)}','${ex.weight || 16}',${ex.sets || 4},'${ex.reps || 12}')">${escapeHtml(ex.name)}</span>`
  ).join('');

  document.getElementById('bandChips').innerHTML = bTpl.map(ex =>
    `<span class="chip" onclick="fillBandForm('${escapeHtml(ex.name)}','${ex.color || 'Чёрная'}',${ex.sets || 4},'${ex.reps || 15}')">${escapeHtml(ex.name)}</span>`
  ).join('');

  document.getElementById('kettleTemplateList').innerHTML = kTpl.map((ex, i) =>
    `<li class="entry-item"><div class="entry-text"><b>${escapeHtml(ex.name)}</b> <span class="entry-meta">(${ex.weight} кг · ${ex.sets}×${ex.reps})</span></div><button class="icon-btn" onclick="removeTemplateItem('kettle',${i})">✕</button></li>`
  ).join('');

  document.getElementById('bandTemplateList').innerHTML = bTpl.map((ex, i) =>
    `<li class="entry-item"><div class="entry-text"><b>${escapeHtml(ex.name)}</b> <span class="entry-meta">(${ex.color} · ${ex.sets}×${ex.reps})</span></div><button class="icon-btn" onclick="removeTemplateItem('band',${i})">✕</button></li>`
  ).join('');
}

function fillKettleForm(name, w, s, r) {
  document.getElementById('kettleName').value = name;
  document.getElementById('kettleWeight').value = w;
  document.getElementById('kettleSetsCount').value = s;
  document.getElementById('kettleReps').value = r;
}

function fillBandForm(name, c, s, r) {
  document.getElementById('bandName').value = name;
  document.getElementById('bandColor').value = c;
  document.getElementById('bandSetsCount').value = s;
  document.getElementById('bandReps').value = r;
}

function addTemplateItem(type) {
  if (!data.templates[type]) data.templates[type] = new Array();
  if (type === 'kettle') {
    const name = document.getElementById('tplKettleName').value.trim();
    const weight = document.getElementById('tplKettleWeight').value.trim();
    const sets = parseInt(document.getElementById('tplKettleSets').value) || 4;
    const reps = document.getElementById('tplKettleReps').value.trim() || '12';
    if (!name) return;
    data.templates.kettle.push({ name, weight, sets, reps });
    document.getElementById('tplKettleName').value = '';
  } else {
    const name = document.getElementById('tplBandName').value.trim();
    const color = document.getElementById('tplBandColor').value;
    const sets = parseInt(document.getElementById('tplBandSets').value) || 4;
    const reps = document.getElementById('tplBandReps').value.trim() || '15';
    if (!name) return;
    data.templates.band.push({ name, color, sets, reps });
    document.getElementById('tplBandName').value = '';
  }
  saveData();
  renderTemplates();
}

function removeTemplateItem(type, idx) {
  data.templates[type].splice(idx, 1);
  saveData();
  renderTemplates();
}

function formatPace(secPerKm) {
  if (!secPerKm || !isFinite(secPerKm)) return '';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${s < 10 ? '0' : ''}${s} /км`;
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

function renderStats() {
  const cur = new Date(dateInput.value);
  const mk = dateInput.value.slice(0, 7);
  const mn = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  document.getElementById('statsMonthTitle').innerText = `${mn.at(cur.getMonth())} ${cur.getFullYear()}`;

  const day = cur.getDay();
  const diff = cur.getDate() - day + (day === 0 ? -6 : 1);
  const weekStart = new Date(cur.getFullYear(), cur.getMonth(), diff).toISOString().slice(0, 10);
  const weekEnd = new Date(cur.getFullYear(), cur.getMonth(), diff + 6).toISOString().slice(0, 10);

  let monthKm = 0, weekKm = 0, monthSec = 0, monthRunKmWithTime = 0, monthStrength = 0;
  let totalDays = 0, totalKm = 0, kettleDays = 0, bandDays = 0;

  Object.entries(data.workouts).forEach(([ds, items]) => {
    if (!items || !items.length) return;
    totalDays++;
    const hasKettle = items.some(x => x.mode === 'kettle');
    const hasBand = items.some(x => x.mode === 'band');
    if (hasKettle) kettleDays++;
    if (hasBand) bandDays++;
    if (ds.startsWith(mk) && (hasKettle || hasBand)) monthStrength++;

    items.forEach(x => {
      if (x.mode === 'run' && x.dist > 0) {
        totalKm += x.dist;
        if (ds.startsWith(mk)) {
          monthKm += x.dist;
          if (x.sec > 0) { monthSec += x.sec; monthRunKmWithTime += x.dist; }
        }
        if (ds >= weekStart && ds <= weekEnd) weekKm += x.dist;
      }
    });
  });

  document.getElementById('stMonthKm').innerText = `${monthKm.toFixed(1)} км`;
  document.getElementById('stWeekKm').innerText = `${weekKm.toFixed(1)} км`;
  document.getElementById('stAvgPace').innerText = monthRunKmWithTime > 0 ? formatPace(monthSec / monthRunKmWithTime) : '—';
  document.getElementById('stStrengthDays').innerText = monthStrength;
  document.getElementById('stTotalWorkouts').innerText = totalDays;
  document.getElementById('stTotalKm').innerText = `${totalKm.toFixed(1)} км`;
  document.getElementById('stKettleCount').innerText = kettleDays;
  document.getElementById('stBandCount').innerText = bandDays;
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
