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
  url: 'https://supabase.co',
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
