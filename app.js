// ================================================================
// INTENTS FESTIVAL 2026 - App Logic
// ================================================================

const STORAGE_KEY = 'intents2026_selected';

let currentDay = 'friday';
let currentView = 'stages';
let planFilterDay = 'all';
let selected = loadSelected();

// ── Unique ID per act ─────────────────────────────────────────
function actId(day, stageId, actIndex) {
  return `${day}_${stageId}_${actIndex}`;
}

// ── Time helpers ──────────────────────────────────────────────
function timeToMin(t) {
  const [h, m] = t.split(':').map(Number);
  return (h === 0 ? 24 : h) * 60 + m;
}

function overlaps(a, b) {
  const as = timeToMin(a.start), ae = timeToMin(a.end);
  const bs = timeToMin(b.start), be = timeToMin(b.end);
  return as < be && ae > bs;
}

// ── Persistence ───────────────────────────────────────────────
function loadSelected() {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY)) || []); }
  catch { return new Set(); }
}

function saveSelected() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...selected]));
}

// ── State ─────────────────────────────────────────────────────
function toggleAct(id) {
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  saveSelected();
  updateBadge();
  render();
}

function updateBadge() {
  document.getElementById('planBadge').textContent = selected.size;
}

// ── Render dispatcher ─────────────────────────────────────────
function render() {
  const content = document.getElementById('appContent');
  if (currentView === 'stages')   content.innerHTML = renderStages();
  if (currentView === 'schedule') content.innerHTML = renderSchedule();
  if (currentView === 'myplan')   content.innerHTML = renderPlan();
  attachListeners();
}

// ── STAGES VIEW ───────────────────────────────────────────────
function renderStages() {
  const day = FESTIVAL_DATA[currentDay];
  return day.stages.map(stage => {
    const color = STAGE_COLORS[stage.id] || '#888';
    const acts = stage.acts.map((act, i) => {
      const id = actId(currentDay, stage.id, i);
      const sel = selected.has(id);
      return `
        <div class="act-item${sel ? ' selected' : ''}" data-id="${id}">
          <div class="act-time">
            ${act.start}<span>→ ${act.end}</span>
          </div>
          <div class="act-name">${act.name}</div>
          <div class="act-check">${sel ? '✓' : ''}</div>
        </div>`;
    }).join('');

    return `
      <div class="stage-card" data-stage="${stage.id}">
        <div class="stage-header" data-toggle="${stage.id}">
          <div class="stage-num" style="background:${color}">${stage.id}</div>
          <div class="stage-title">
            <h3>${stage.name}</h3>
            ${stage.host ? `<div class="stage-host">${stage.host}</div>` : ''}
          </div>
          <div class="stage-chevron">▼</div>
        </div>
        <div class="stage-acts">${acts}</div>
      </div>`;
  }).join('');
}

// ── SCHEDULE VIEW ─────────────────────────────────────────────
function renderSchedule() {
  const day = FESTIVAL_DATA[currentDay];
  const allActs = [];

  day.stages.forEach(stage => {
    stage.acts.forEach((act, i) => {
      allActs.push({
        id: actId(currentDay, stage.id, i),
        stageId: stage.id,
        stageName: stage.name,
        ...act,
      });
    });
  });

  allActs.sort((a, b) => timeToMin(a.start) - timeToMin(b.start));

  const groups = {};
  allActs.forEach(act => {
    const m = timeToMin(act.start);
    const slotMin = Math.floor(m / 30) * 30;
    const h = Math.floor(slotMin / 60) % 24;
    const mm = slotMin % 60;
    const label = `${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
    if (!groups[label]) groups[label] = [];
    groups[label].push(act);
  });

  return Object.entries(groups).map(([slot, acts]) => {
    const items = acts.map(act => {
      const color = STAGE_COLORS[act.stageId] || '#888';
      const sel = selected.has(act.id);
      return `
        <div class="sched-act${sel ? ' selected' : ''}" data-id="${act.id}">
          <div class="sched-dot" style="background:${color}"></div>
          <div class="sched-info">
            <div class="sched-name">${act.name}</div>
            <div class="sched-meta" style="color:${color}">${act.stageId}. ${act.stageName}</div>
          </div>
          <div class="sched-time">${act.start}<br><span style="opacity:.5">→ ${act.end}</span></div>
          <div class="sched-check">${sel ? '✓' : ''}</div>
        </div>`;
    }).join('');
    return `<div class="sched-slot-label">${slot}</div>${items}`;
  }).join('');
}

// ── MY PLAN VIEW ──────────────────────────────────────────────

function renderPlan() {
  const dayOrder = ['friday', 'saturday', 'sunday'];
  const dayLabels = { friday: 'VIE 05/06', saturday: 'SAB 06/06', sunday: 'DOM 07/06' };

  const filterTabs = `
    <div class="plan-day-filter">
      ${['all', 'friday', 'saturday', 'sunday'].map(d =>
        `<button class="plan-day-btn${planFilterDay === d ? ' active' : ''}" data-planday="${d}">${d === 'all' ? 'Todos' : dayLabels[d]}</button>`
      ).join('')}
    </div>`;

  if (selected.size === 0) {
    return filterTabs + `
      <div class="plan-empty">
        <div class="plan-empty-icon">🎵</div>
        <p>Tu plan esta vacio.<br>Ve a <strong>Escenarios</strong> u <strong>Horario</strong><br>y toca los actos que quieres ver.</p>
      </div>`;
  }

  // Collect all selected acts
  const allPlanActs = [];
  Object.entries(FESTIVAL_DATA).forEach(([dayKey, dayData]) => {
    dayData.stages.forEach(stage => {
      stage.acts.forEach((act, i) => {
        const id = actId(dayKey, stage.id, i);
        if (selected.has(id)) {
          allPlanActs.push({
            id, dayKey, dayLabel: dayData.label,
            stageId: stage.id, stageName: stage.name,
            ...act,
          });
        }
      });
    });
  });

  const planActs = planFilterDay === 'all'
    ? allPlanActs
    : allPlanActs.filter(a => a.dayKey === planFilterDay);

  planActs.sort((a, b) => {
    const di = dayOrder.indexOf(a.dayKey) - dayOrder.indexOf(b.dayKey);
    if (di !== 0) return di;
    return timeToMin(a.start) - timeToMin(b.start);
  });

  if (planActs.length === 0) {
    return filterTabs + `
      <div class="plan-empty">
        <div class="plan-empty-icon">📅</div>
        <p>No tienes actos seleccionados<br>para este dia.</p>
      </div>`;
  }

  // Build direct conflict map: id -> [acts it directly overlaps]
  const conflictMap = new Map();
  allPlanActs.forEach(a => conflictMap.set(a.id, []));
  for (let i = 0; i < allPlanActs.length; i++) {
    for (let j = i + 1; j < allPlanActs.length; j++) {
      if (allPlanActs[i].dayKey === allPlanActs[j].dayKey && overlaps(allPlanActs[i], allPlanActs[j])) {
        conflictMap.get(allPlanActs[i].id).push(allPlanActs[j]);
        conflictMap.get(allPlanActs[j].id).push(allPlanActs[i]);
      }
    }
  }

  const conflicts = planActs.filter(a => conflictMap.get(a.id).length > 0).length;

  const toolbar = `
    <div class="plan-toolbar">
      <div class="plan-summary">
        ${planActs.length} acto${planActs.length !== 1 ? 's' : ''}
        ${conflicts > 0 ? `<span class="toolbar-conflict-count">· ${conflicts} con conflicto</span>` : ''}
      </div>
      <button class="btn-clear" id="clearAll">Borrar todo</button>
    </div>`;

  let html = '';
  const days = planFilterDay === 'all' ? dayOrder : [planFilterDay];

  days.forEach(dayKey => {
    const dayActs = planActs.filter(a => a.dayKey === dayKey);
    if (!dayActs.length) return;

    if (planFilterDay === 'all') {
      html += `<div class="plan-day-header">${dayLabels[dayKey]}</div>`;
    }

    let lastHour = null;

    dayActs.forEach(act => {
      const hour = act.start.split(':')[0];
      if (hour !== lastHour) {
        lastHour = hour;
        html += `<div class="plan-hour-label">${hour}:00</div>`;
      }

      const color = STAGE_COLORS[act.stageId] || '#888';
      const actConflicts = conflictMap.get(act.id) || [];
      const hasConflict = actConflicts.length > 0;

      const conflictLines = actConflicts.map(c => {
        const cColor = STAGE_COLORS[c.stageId] || '#888';
        return `<div class="plan-conflict-with">
          <span class="pcw-dot" style="background:${cColor}"></span>
          <span>${c.name} · ${c.stageName} (${c.start}–${c.end})</span>
        </div>`;
      }).join('');

      html += `
        <div class="plan-act${hasConflict ? ' has-conflict' : ''}" style="border-left-color:${hasConflict ? '#ff7832' : color}">
          <div class="plan-act-time">${act.start}<br><span>→ ${act.end}</span></div>
          <div class="plan-act-body">
            <div class="plan-act-name">${act.name}</div>
            <div class="plan-act-stage" style="color:${color}">${act.stageId}. ${act.stageName}</div>
            ${hasConflict ? `<div class="plan-conflict-block"><span class="pcw-label">⚠ Coincide con:</span>${conflictLines}</div>` : ''}
          </div>
          <button class="plan-act-remove" data-id="${act.id}">✕</button>
        </div>`;
    });
  });

  return filterTabs + toolbar + html;
}

// ── Event delegation ──────────────────────────────────────────
function attachListeners() {
  const content = document.getElementById('appContent');

  content.querySelectorAll('[data-toggle]').forEach(el => {
    el.addEventListener('click', () => {
      el.closest('.stage-card').classList.toggle('collapsed');
    });
  });

  content.querySelectorAll('[data-id].act-item, [data-id].sched-act').forEach(el => {
    el.addEventListener('click', () => toggleAct(el.dataset.id));
  });

  content.querySelectorAll('.plan-act-remove').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleAct(btn.dataset.id);
    });
  });

  content.querySelectorAll('[data-planday]').forEach(btn => {
    btn.addEventListener('click', () => {
      planFilterDay = btn.dataset.planday;
      render();
    });
  });

  const clearBtn = document.getElementById('clearAll');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (confirm('Borrar todos los actos del plan?')) {
        selected.clear();
        saveSelected();
        updateBadge();
        render();
      }
    });
  }
}

// ── Day tab listeners ─────────────────────────────────────────
document.getElementById('dayTabs').addEventListener('click', e => {
  const tab = e.target.closest('[data-day]');
  if (!tab) return;
  currentDay = tab.dataset.day;
  document.querySelectorAll('.day-tab').forEach(t => t.classList.toggle('active', t === tab));
  render();
});

// ── View tab listeners ────────────────────────────────────────
document.getElementById('viewNav').addEventListener('click', e => {
  const tab = e.target.closest('[data-view]');
  if (!tab) return;
  currentView = tab.dataset.view;
  document.querySelectorAll('.view-tab').forEach(t => t.classList.toggle('active', t === tab));
  render();
});

// ── Init ──────────────────────────────────────────────────────
updateBadge();
render();
