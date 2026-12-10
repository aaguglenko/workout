let data = JSON.parse(localStorage.getItem('my_workout_data')) || {
  workouts: {},
  dayNotes: {},
  presets: {
    kettle: ['Махи (свинги)', 'Гоблет-приседания', 'Жим стоя одной рукой', 'Тяга в наклоне', 'Румынская тяга', 'Турецкий подъём'],
    band: ['Тяга к поясу сидя', 'Жим от груди', 'Разведение рук на плечи', 'Приседания с лентой', 'Сгибание на бицепс', 'Разгибание на трицепс']
  },
  theme: 'light',
  updatedAt: 0
};

const sbConfig = {
  url: 'https://viqdjiqivjgshukmwkbx.supabase.co',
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
    const rows = txt ? JSON.parse(txt) : [];
    if (rows.length && rows[0].data) {
      const rd = rows[0].data;
      if (force || (rd.updatedAt && rd.updatedAt > (data.updatedAt || 0))) {
        data = rd;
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
  renderPresets();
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
  if (t === 'programs') renderPresets();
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
    hintEl.innerHTML = `📅 ${days[dow]} — по плану <b>🏃 Бег</b>`;
    if (autoSwitchMode) setMode('run');
  } else if ([2, 4].includes(dow)) {
    hintEl.innerHTML = `📅 ${days[dow]} — по плану <b>🏋️ Силовая (Гиря / Эспандер)</b>`;
    if (autoSwitchMode && currentMode === 'run') setMode('kettle');
  } else {
    hintEl.innerHTML = `📅 ${days[dow]} — по плану <b>🌿 Отдых / Восстановление</b>`;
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
  document.getElementById('repeatBtn').style.display = mode === 'run' ? 'none' : 'inline-block';
}

function parseTimeToSec(str) {
  if (!str) return 0;
  const parts = str.trim().split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function formatPace(secPerKm) {
  if (!secPerKm || !isFinite(secPerKm)) return '';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${s < 10 ? '0' : ''}${s} /км`;
}
function addWorkoutItem() {
  const k = dateInput.value;
  if (!data.workouts[k]) data.workouts[k] = [];

  if (currentMode === 'run') {
    const dist = parseFloat(document.getElementById('runDist').value);
    const timeStr = document.getElementById('runTime').value.trim();
    const pulse = document.getElementById('runPulse').value.trim();
    const note = document.getElementById('runNote').value.trim();
    if (!dist && !note) return;

    const sec = parseTimeToSec(timeStr);
    const pace = (dist > 0 && sec > 0) ? formatPace(sec / dist) : '';
    let details = [];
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
    const sets = document.getElementById('kettleSets').value.trim();
    if (!name) return;

    let details = [];
    if (weight) details.push(`Гиря ${weight} кг`);
    if (sets) details.push(sets);

    data.workouts[k].push({
      id: Date.now(), mode: 'kettle', title: name, detail: details.join(' · '), done: false
    });
    document.getElementById('kettleName').value = '';
  } else if (currentMode === 'band') {
    const name = document.getElementById('bandName').value.trim();
    const color = document.getElementById('bandColor').value;
    const sets = document.getElementById('bandSets').value.trim();
    if (!name) return;

    let details = [color];
    if (sets) details.push(sets);

    data.workouts[k].push({
      id: Date.now(), mode: 'band', title: name, detail: details.join(' · '), done: false
    });
    document.getElementById('bandName').value = '';
  }

  saveData();
  renderDaily();
}

function repeatLastWorkout() {
  const k = dateInput.value;
  const dates = Object.keys(data.workouts).filter(d => d < k).sort().reverse();
  for (const d of dates) {
    const matching = (data.workouts[d] || []).filter(x => x.mode === currentMode);
    if (matching.length) {
      if (!data.workouts[k]) data.workouts[k] = [];
      matching.forEach((item, idx) => {
        data.workouts[k].push({ ...item, id: Date.now() + idx, done: false });
      });
      saveData();
      renderDaily();
      return;
    }
  }
  alert('Предыдущих тренировок этого типа пока не найдено.');
}

function toggleItem(id) {
  const k = dateInput.value;
  const x = (data.workouts[k] || []).find(i => i.id === id);
  if (x) { x.done = !x.done; saveData(); renderDaily(); }
}

function deleteItem(id) {
  const k = dateInput.value;
  data.workouts[k] = (data.workouts[k] || []).filter(i => i.id !== id);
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
  const items = data.workouts[k] || [];
  list.innerHTML = '';

  if (!items.length) {
    list.innerHTML = '<li style="color:var(--text-muted);text-align:center;padding:20px;">На этот день записей пока нет.</li>';
    return;
  }

  const badges = {
    run: '<span class="badge-type bg-run">Бег</span>',
    kettle: '<span class="badge-type bg-kettle">Гиря</span>',
    band: '<span class="badge-type bg-band">Эспандер</span>'
  };

  items.forEach(x => {
    const li = document.createElement('li');
    li.className = `entry-item ${x.done ? 'done' : ''}`;
    li.innerHTML = `<div class="bullet-icon" onclick="toggleItem(${x.id})">${x.done ? '✓' : '•'}</div>
      <div class="entry-text">
        <div>${badges[x.mode] || ''}<b>${escapeHtml(x.title)}</b></div>
        ${x.detail ? `<div class="entry-meta">${escapeHtml(x.detail)}</div>` : ''}
      </div>
      <button class="icon-btn no-print" onclick="deleteItem(${x.id})">✕</button>`;
    list.appendChild(li);
  });
}
function renderPresets() {
  const kChips = document.getElementById('kettleChips');
  const bChips = document.getElementById('bandChips');
  const kList = document.getElementById('kettlePresetList');
  const bList = document.getElementById('bandPresetList');

  kChips.innerHTML = (data.presets.kettle || []).map(ex =>
    `<span class="chip" onclick="document.getElementById('kettleName').value='${escapeHtml(ex)}'">${escapeHtml(ex)}</span>`
  ).join('');

  bChips.innerHTML = (data.presets.band || []).map(ex =>
    `<span class="chip" onclick="document.getElementById('bandName').value='${escapeHtml(ex)}'">${escapeHtml(ex)}</span>`
  ).join('');

  kList.innerHTML = (data.presets.kettle || []).map((ex, i) =>
    `<li class="entry-item"><div class="entry-text">${escapeHtml(ex)}</div><button class="icon-btn" onclick="removePreset('kettle',${i})">✕</button></li>`
  ).join('');

  bList.innerHTML = (data.presets.band || []).map((ex, i) =>
    `<li class="entry-item"><div class="entry-text">${escapeHtml(ex)}</div><button class="icon-btn" onclick="removePreset('band',${i})">✕</button></li>`
  ).join('');
}

function addPreset(type) {
  const inp = document.getElementById(type === 'kettle' ? 'newKettleEx' : 'newBandEx');
  const val = inp.value.trim();
  if (!val) return;
  if (!data.presets[type]) data.presets[type] = [];
  if (!data.presets[type].includes(val)) data.presets[type].push(val);
  inp.value = '';
  saveData();
  renderPresets();
}

function removePreset(type, idx) {
  data.presets[type].splice(idx, 1);
  saveData();
  renderPresets();
}

function renderCalendar() {
  const cur = new Date(dateInput.value);
  const y = cur.getFullYear(), m = cur.getMonth();
  const mn = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  document.getElementById('calMonthTitle').innerText = `${mn[m]} ${y}`;

  const firstDay = new Date(y, m, 1).getDay();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  const dim = new Date(y, m + 1, 0).getDate();
  const todayStr = new Date().toISOString().split('T')[0];

  let html = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d => `<div class="cal-head">${d}</div>`).join('');
  for (let i = 0; i < offset; i++) html += `<div class="cal-day empty"></div>`;

  for (let d = 1; d <= dim; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const items = data.workouts[ds] || [];
    const modes = [...new Set(items.map(x => x.mode))];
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
  switchTab('daily', document.querySelectorAll('.nav-tab')[0]);
}

function renderStats() {
  const cur = new Date(dateInput.value);
  const mk = dateInput.value.slice(0, 7);
  const mn = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  document.getElementById('statsMonthTitle').innerText = `${mn[cur.getMonth()]} ${cur.getFullYear()}`;

  const day = cur.getDay();
  const diff = cur.getDate() - day + (day === 0 ? -6 : 1);
  const weekStart = new Date(cur.getFullYear(), cur.getMonth(), diff).toISOString().split('T')[0];
  const weekEnd = new Date(cur.getFullYear(), cur.getMonth(), diff + 6).toISOString().split('T')[0];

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
  const f = e.target.files[0];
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
