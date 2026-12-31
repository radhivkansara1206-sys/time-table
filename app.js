/* ============================================================
   SEM 6 IT TIMETABLE — SPIDER-VERSE EDITION
   Interactive Logic, Live Widget Engine, PWA & Character Filter
   ============================================================ */

(() => {
  const STORAGE_KEY = 'sem6_spiderverse_prefs_v4';

  const DEFAULT_PREFS = {
    batch: '1D08',
    pe: 'DMBI',
    peBatch: '1A08',
    oeName: 'Supply Chain Management',
    oeRoom: 'Batch A',
    hasOELab: false,
    hasIOT: true,
    notifEnabled: false,
    notifLead: 10,
    sfx: true,
    setupDone: false
  };

  let prefs = loadPrefs();
  let activeView = 'week';
  let activeDay = getTodayName();
  let activeHeroFilter = null;
  let previewOverride = null; // { day: 'Monday', minutes: 675 }
  let deferredInstallPrompt = null;
  let dailyQuoteOffset = 0;
  let pendingImport = null;

  // Keep snapshot of the built-in Sem 6 IT Div A timetable so users can revert anytime
  const DEFAULT_DATA = {
    meta: { ...META },
    days: [...DAYS],
    timeSlots: [...TIME_SLOTS],
    subjects: { ...SUBJECTS },
    faculty: { ...FACULTY },
    schedule: { ...SCHEDULE }
  };

  function applyTimetableDataset(ds) {
    const src = ds || DEFAULT_DATA;
    DAYS.length = 0;
    DAYS.push(...(src.days || DEFAULT_DATA.days));
    TIME_SLOTS.length = 0;
    TIME_SLOTS.push(...(src.timeSlots || DEFAULT_DATA.timeSlots));
    Object.keys(SUBJECTS).forEach((k) => delete SUBJECTS[k]);
    Object.assign(SUBJECTS, src.subjects || DEFAULT_DATA.subjects);
    Object.keys(FACULTY).forEach((k) => delete FACULTY[k]);
    Object.assign(FACULTY, src.faculty || DEFAULT_DATA.faculty);
    Object.keys(SCHEDULE).forEach((k) => delete SCHEDULE[k]);
    Object.assign(SCHEDULE, src.schedule || DEFAULT_DATA.schedule);
    Object.assign(META, src.meta || DEFAULT_DATA.meta);
  }

  if (window.PDFTimetableImporter) {
    const savedTT = window.PDFTimetableImporter.loadSavedImport();
    if (savedTT && savedTT.schedule && savedTT.timeSlots) {
      applyTimetableDataset(savedTT);
    }
  }

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...DEFAULT_PREFS, ...saved };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  }

  function getNow() {
    if (previewOverride) {
      return {
        day: previewOverride.day,
        minutes: previewOverride.minutes,
        isPreview: true
      };
    }
    const d = new Date();
    const jsDay = d.getDay(); // 0=Sun..6=Sat
    const dayMap = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return {
      day: dayMap[jsDay],
      minutes: d.getHours() * 60 + d.getMinutes(),
      isPreview: false
    };
  }

  function getTodayName() {
    const jsDay = new Date().getDay();
    const dayMap = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const name = dayMap[jsDay];
    return DAYS.includes(name) ? name : 'Monday';
  }

  function formatMinutes(totalMin) {
    const h24 = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function shortOE(name) {
    if (!name) return 'OE';
    const lower = name.toLowerCase();
    if (lower.includes('supply chain')) return 'SCM';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
    return words.map(w => w[0]).join('').slice(0, 5).toUpperCase();
  }

  // Resolve a schedule entry into a display object for the user's current batch & PE
  function resolveEntry(entry) {
    // Hide optional Friday OE lab when student's OE has lectures only (e.g. Supply Chain Management)
    if (entry.optionalOELab && !prefs.hasOELab) return null;

    const startSlot = TIME_SLOTS[entry.slotStart];
    const endSlot = TIME_SLOTS[entry.slotEnd];
    const timeRange = `${startSlot.label.split('–')[0].trim()} – ${endSlot.label.split('–')[1].trim()}`;

    let subjKey = entry.subject;
    let room = entry.room || '';
    let faculty = entry.faculty || '';
    let isLab = entry.kind === 'lab' || entry.kind === 'peLab' || entry.kind === 'electiveLab' || entry.kind === 'importedLab' || entry.subject === 'OE_LAB' || entry.subject === 'MINOR_LAB';
    let extraNote = entry.note || '';

    if (entry.kind === 'elective') {
      const pick = entry.elective[prefs.pe];
      if (!pick) return null;
      subjKey = pick.subject;
      room = pick.room;
      faculty = pick.faculty;
    } else if (entry.kind === 'lab') {
      const pick = entry.batches[prefs.batch];
      if (!pick) return null;
      subjKey = pick.subject;
      room = pick.room;
      faculty = pick.faculty;
      extraNote = `Core Batch ${prefs.batch}`;
    } else if (entry.kind === 'peLab') {
      const pick = (entry.peLabs || []).find(
        (item) => item.pe === prefs.pe && item.batch === prefs.peBatch
      );
      if (!pick) return null;
      subjKey = pick.subject;
      room = pick.room;
      faculty = pick.faculty;
      extraNote = `PE Batch ${pick.batch}`;
    } else if (entry.kind === 'electiveLab') {
      const pick = entry.electiveLabs[prefs.pe];
      if (!pick) return null;
      subjKey = pick.subject;
      room = pick.room;
      faculty = pick.faculty;
      extraNote = `Batch ${pick.batch} · PE Lab`;
    }

    // Hide Internet of Things lectures & labs when student opted for NPTEL instead
    if (!prefs.hasIOT && subjKey === 'IOT') return null;

    const base = SUBJECTS[subjKey];
    if (!base) return null;

    const isOE = subjKey === 'OE' || subjKey === 'OE_LAB';
    const displayName = subjKey === 'OE'
      ? (prefs.oeName || base.name)
      : subjKey === 'OE_LAB'
        ? `${shortOE(prefs.oeName)} Lab`
        : base.name;

    const displayShort = subjKey === 'OE'
      ? `${shortOE(prefs.oeName)} (OE)`
      : subjKey === 'OE_LAB'
        ? `${shortOE(prefs.oeName)} LAB`
        : base.short;

    if (isOE && prefs.oeRoom) {
      room = subjKey === 'OE' ? prefs.oeRoom : room;
    }

    return {
      ...entry,
      subjKey,
      code: base.code,
      name: displayName,
      short: displayShort,
      ltpc: base.ltpc,
      credits: base.credits,
      type: base.type,
      theme: base.theme,
      hero: base.hero,
      isLab,
      room: room || base.defaultRoom,
      faculty,
      facultyFull: faculty ? (FACULTY[faculty] || faculty) : 'As Announced',
      startMin: startSlot.startMin,
      endMin: endSlot.endMin,
      timeRange,
      extraNote
    };
  }

  function getResolvedDay(day) {
    if (!SCHEDULE[day]) return [];
    return SCHEDULE[day].map(resolveEntry).filter(Boolean).sort((a, b) => a.startMin - b.startMin);
  }

  // Visual Comic SFX Pop
  function popSFX(text, color, clientX, clientY) {
    if (!prefs.sfx) return;
    const layer = document.getElementById('sfxLayer');
    const el = document.createElement('div');
    el.className = 'sfx-pop';
    el.textContent = text;
    el.style.setProperty('--sfx-color', color || '#e23636');
    const x = clientX || window.innerWidth * 0.5;
    const y = clientY || window.innerHeight * 0.35;
    el.style.left = `${Math.max(80, Math.min(window.innerWidth - 80, x))}px`;
    el.style.top = `${Math.max(80, Math.min(window.innerHeight - 80, y))}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  // Render subtle floating embers/sparks
  function initEmbers() {
    const container = document.getElementById('bgEmbers');
    const colors = ['#e23636', '#38bdf8', '#f59e0b', '#10b981'];
    for (let i = 0; i < 18; i++) {
      const dot = document.createElement('span');
      dot.className = 'ember';
      const size = 2 + Math.random() * 4;
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.left = `${Math.random() * 100}%`;
      dot.style.background = colors[i % colors.length];
      dot.style.boxShadow = `0 0 8px ${colors[i % colors.length]}`;
      dot.style.animationDuration = `${11 + Math.random() * 14}s`;
      dot.style.animationDelay = `${Math.random() * -20}s`;
      container.appendChild(dot);
    }
  }

  // Parallax mouse drift for desktop backdrop
  function initParallax() {
    const bgArt = document.getElementById('bgArt');
    if (window.matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        const dx = ((e.clientX / window.innerWidth) - 0.5) * -14;
        const dy = ((e.clientY / window.innerHeight) - 0.5) * -10;
        bgArt.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.06)`;
      }, { passive: true });
    }
  }

  // Render Header Pills
  function renderHeaderPills() {
    document.getElementById('pillBatch').textContent = prefs.batch;
    document.getElementById('pillPE').textContent = prefs.pe;
    document.getElementById('pillOE').textContent = shortOE(prefs.oeName);
  }

  // Render Character Side Rail
  function renderHeroRail() {
    const container = document.getElementById('heroCards');
    const clearBtn = document.getElementById('btnClearHero');
    container.innerHTML = '';

    Object.values(HERO_CHARACTERS).forEach((hero) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hero-card${activeHeroFilter === hero.id ? ' active' : ''}`;
      btn.style.setProperty('--hero-color', hero.color);
      btn.innerHTML = `
        <img src="${hero.img}" alt="${hero.name}" loading="lazy" />
        <div class="hero-card-info">
          <div class="hero-name">${hero.name}</div>
          <div class="hero-sub">${hero.tagline}</div>
        </div>
      `;
      btn.addEventListener('click', (e) => {
        if (activeHeroFilter === hero.id) {
          activeHeroFilter = null;
        } else {
          activeHeroFilter = hero.id;
          popSFX(hero.sfx, hero.color, e.clientX, e.clientY);
        }
        renderHeroRail();
        renderWeeklyGrid();
        renderDayTimeline();
      });
      container.appendChild(btn);
    });

    clearBtn.hidden = !activeHeroFilter;
  }

  // Render Weekly Matrix Grid
  function renderWeeklyGrid() {
    const grid = document.getElementById('ttGrid');
    grid.innerHTML = '';
    const now = getNow();

    // Top-left corner
    const corner = document.createElement('div');
    corner.className = 'tt-corner';
    corner.textContent = 'TIME';
    grid.appendChild(corner);

    // Day Headers
    DAYS.forEach((day) => {
      const dh = document.createElement('div');
      dh.className = `tt-day-head${now.day === day ? ' is-today' : ''}`;
      dh.textContent = DAY_SHORT[day];
      grid.appendChild(dh);
    });

    // Track occupied cells per day
    const occupied = {};
    DAYS.forEach((d) => { occupied[d] = new Set(); });
    const resolvedByDay = {};
    DAYS.forEach((d) => { resolvedByDay[d] = getResolvedDay(d); });

    let cardAnimIdx = 0;

    TIME_SLOTS.forEach((slot, rowIdx) => {
      const gridRow = rowIdx + 2; // row 1 is headers

      // Time cell
      const tc = document.createElement('div');
      tc.className = 'tt-time-cell';
      tc.style.gridColumn = '1';
      tc.style.gridRow = String(gridRow);
      const [sPart, ePart] = slot.label.split('–').map(s => s.trim());
      tc.innerHTML = `<div>${sPart.replace(' AM', '').replace(' PM', '')}</div><div class="t-sub">${ePart}</div>`;
      grid.appendChild(tc);

      // Break row spans across all days
      if (slot.isBreak) {
        const br = document.createElement('div');
        br.className = 'tt-break-row';
        br.style.gridRow = String(gridRow);
        br.innerHTML = '🍕 LUNCH &amp; RECHARGE BREAK · 12:40 – 1:25 PM';
        grid.appendChild(br);
        return;
      }

      DAYS.forEach((day, dayIdx) => {
        if (occupied[day].has(rowIdx)) return;

        const entry = resolvedByDay[day].find(e => e.slotStart === rowIdx);
        const col = dayIdx + 2;

        if (!entry) {
          const empty = document.createElement('div');
          empty.className = 'tt-empty';
          empty.style.gridColumn = String(col);
          empty.style.gridRow = String(gridRow);
          grid.appendChild(empty);
          return;
        }

        const span = entry.slotEnd - entry.slotStart + 1;
        for (let r = entry.slotStart; r <= entry.slotEnd; r++) {
          occupied[day].add(r);
        }

        const isLive = now.day === day && now.minutes >= entry.startMin && now.minutes < entry.endMin;
        const hero = HERO_CHARACTERS[entry.hero];
        const filteredOut = activeHeroFilter && entry.hero !== activeHeroFilter;
        const highlighted = activeHeroFilter && entry.hero === activeHeroFilter;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = `tt-card theme-${entry.theme}${isLive ? ' is-live' : ''}${filteredOut ? ' dimmed' : ''}${highlighted ? ' highlighted' : ''}`;
        card.style.gridColumn = String(col);
        card.style.gridRow = `${gridRow} / span ${span}`;
        card.style.animationDelay = `${Math.min(cardAnimIdx * 24, 380)}ms`;
        cardAnimIdx++;

        card.innerHTML = `
          <div class="card-top">
            <span class="card-kind${entry.isLab ? ' is-lab' : ''}">${entry.isLab ? 'LAB' : 'LECT'}</span>
            ${isLive ? '<span class="live-chip">LIVE</span>' : ''}
            <img class="card-hero-dot" src="${hero.img}" alt="${hero.name}" />
          </div>
          <div class="card-title">${entry.short}</div>
          <div class="card-meta">
            <span>${entry.faculty || entry.type}</span>
            <span class="card-room">${entry.room}</span>
          </div>
        `;
        card.addEventListener('click', (e) => {
          popSFX(hero.sfx, hero.color, e.clientX, e.clientY);
          openDetailModal(entry, day);
        });
        grid.appendChild(card);
      });
    });
  }

  // Render Day Tabs & Agenda Timeline
  function renderDayTabs() {
    const tabs = document.getElementById('dayTabs');
    tabs.innerHTML = '';
    const today = getNow().day;

    DAYS.forEach((day) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `day-tab${activeDay === day ? ' active' : ''}${today === day ? ' is-today' : ''}`;
      btn.textContent = DAY_SHORT[day];
      btn.addEventListener('click', () => {
        activeDay = day;
        renderDayTabs();
        renderDayTimeline();
      });
      tabs.appendChild(btn);
    });
  }

  function renderDayTimeline() {
    const wrap = document.getElementById('dayTimeline');
    wrap.innerHTML = '';
    const items = getResolvedDay(activeDay);
    const now = getNow();

    if (!items.length) {
      wrap.innerHTML = '<div class="agenda-break">No classes scheduled! Time to recharge.</div>';
      return;
    }

    let breakInserted = false;
    items.forEach((entry, idx) => {
      if (!breakInserted && entry.startMin >= 805) {
        const br = document.createElement('div');
        br.className = 'agenda-break';
        br.textContent = '🍕 BREAK · 12:40 PM – 1:25 PM';
        wrap.appendChild(br);
        breakInserted = true;
      }

      const hero = HERO_CHARACTERS[entry.hero];
      const isLive = now.day === activeDay && now.minutes >= entry.startMin && now.minutes < entry.endMin;
      const filteredOut = activeHeroFilter && entry.hero !== activeHeroFilter;

      const card = document.createElement('div');
      card.className = `agenda-card theme-${entry.theme}${isLive ? ' is-live' : ''}`;
      card.style.animationDelay = `${idx * 45}ms`;
      if (filteredOut) {
        card.style.opacity = '0.28';
        card.style.filter = 'grayscale(0.7)';
      }

      card.innerHTML = `
        <div class="agenda-time">
          ${formatMinutes(entry.startMin)}
          <span>to ${formatMinutes(entry.endMin)}</span>
        </div>
        <div class="agenda-body">
          <h4>${entry.name} ${isLive ? '<span style="font-size:0.68rem;background:#fff;color:#b91c1c;padding:2px 6px;border-radius:4px;margin-left:6px;">LIVE</span>' : ''}</h4>
          <p>${entry.isLab ? 'LAB' : 'Lecture'} · Room <strong>${entry.room}</strong> · ${entry.facultyFull}</p>
        </div>
        <img class="agenda-avatar" src="${hero.img}" alt="${hero.name}" />
      `;
      card.addEventListener('click', (e) => {
        popSFX(hero.sfx, hero.color, e.clientX, e.clientY);
        openDetailModal(entry, activeDay);
      });
      wrap.appendChild(card);
    });
  }

  // Live Status Engine + Compact Phone Widget Renderer
  function updateLiveStatus() {
    const now = getNow();
    const todayClasses = getResolvedDay(now.day);
    const clockEl = document.getElementById('liveClock');
    clockEl.textContent = `${now.day.slice(0, 3).toUpperCase()} · ${formatMinutes(now.minutes)}${now.isPreview ? ' (PREVIEW)' : ''}`;

    const badge = document.getElementById('liveStatusBadge');
    const statusText = document.getElementById('liveStatusText');
    const liveSubj = document.getElementById('liveSubject');
    const liveMeta = document.getElementById('liveSubmeta');
    const liveHeroImg = document.getElementById('liveHeroImg');
    const progressWrap = document.getElementById('liveProgressWrap');
    const progressBar = document.getElementById('liveProgressBar');

    const nextTitle = document.getElementById('nextTitle');
    const nextMeta = document.getElementById('nextMeta');

    // Widget elements
    document.getElementById('wBatch').textContent = prefs.batch;
    document.getElementById('wDayChip').textContent = now.day === 'Sunday' ? 'SUN' : DAY_SHORT[now.day];
    document.getElementById('wElectiveSummary').textContent = `PE: ${prefs.pe} · OE: ${shortOE(prefs.oeName)}`;
    const wNowLabel = document.getElementById('wNowLabel');
    const wNowTitle = document.getElementById('wNowTitle');
    const wNowMeta = document.getElementById('wNowMeta');
    const wProgTrack = document.getElementById('wProgressTrack');
    const wProgFill = document.getElementById('wProgressFill');
    const wBg = document.getElementById('widgetHeroBg');
    const wList = document.getElementById('wMissionList');

    const current = todayClasses.find(c => now.minutes >= c.startMin && now.minutes < c.endMin);
    const isBreakNow = now.day !== 'Sunday' && now.minutes >= 760 && now.minutes < 805;
    const upcoming = todayClasses.filter(c => c.startMin > now.minutes);
    const next = upcoming[0] || null;

    if (current) {
      const hero = HERO_CHARACTERS[current.hero];
      const elapsed = now.minutes - current.startMin;
      const total = current.endMin - current.startMin;
      const pct = Math.max(4, Math.min(100, Math.round((elapsed / total) * 100)));
      const minsLeft = current.endMin - now.minutes;

      badge.className = 'status-badge';
      statusText.textContent = `LIVE NOW · ${minsLeft}m LEFT`;
      liveSubj.textContent = current.name;
      liveMeta.innerHTML = `<span>${current.isLab ? 'LAB' : 'LECTURE'}</span> · <span>Room <strong>${current.room}</strong></span> · <span>${current.facultyFull}</span>`;
      liveHeroImg.src = hero.img;
      progressWrap.hidden = false;
      progressBar.style.width = `${pct}%`;

      wNowLabel.textContent = `LIVE NOW · ${minsLeft} MIN LEFT`;
      wNowTitle.textContent = current.short;
      wNowMeta.textContent = `${current.room} · ${current.facultyFull} · ${current.timeRange}`;
      wProgTrack.hidden = false;
      wProgFill.style.width = `${pct}%`;
      wBg.style.backgroundImage = `url('${hero.img}')`;
    } else if (isBreakNow) {
      badge.className = 'status-badge is-break';
      statusText.textContent = `BREAK · ${805 - now.minutes}m LEFT`;
      liveSubj.textContent = 'Lunch & Recharge Break';
      liveMeta.textContent = '12:40 PM – 1:25 PM · Refuel for afternoon labs!';
      liveHeroImg.src = HERO_CHARACTERS.spiderman.img;
      progressWrap.hidden = false;
      progressBar.style.width = `${Math.round(((now.minutes - 760) / 45) * 100)}%`;

      wNowLabel.textContent = `BREAK · ${805 - now.minutes}m LEFT`;
      wNowTitle.textContent = 'LUNCH BREAK';
      wNowMeta.textContent = '12:40 – 1:25 PM';
      wProgTrack.hidden = false;
      wProgFill.style.width = `${Math.round(((now.minutes - 760) / 45) * 100)}%`;
      wBg.style.backgroundImage = `url('${HERO_CHARACTERS.spiderman.img}')`;
    } else if (now.day === 'Sunday') {
      badge.className = 'status-badge is-idle';
      statusText.textContent = 'WEEKEND';
      liveSubj.textContent = 'No Classes Today';
      liveMeta.textContent = 'Sunday rest day — check Monday preview to gear up!';
      liveHeroImg.src = HERO_CHARACTERS.ironman.img;
      progressWrap.hidden = true;

      wNowLabel.textContent = 'SUNDAY OFF';
      wNowTitle.textContent = 'NO CLASSES';
      wNowMeta.textContent = 'Next mission begins Monday 10:55 AM';
      wProgTrack.hidden = true;
      wBg.style.backgroundImage = `url('${HERO_CHARACTERS.ironman.img}')`;
    } else if (next) {
      const hero = HERO_CHARACTERS[next.hero];
      const wait = next.startMin - now.minutes;
      badge.className = 'status-badge is-idle';
      statusText.textContent = `FREE · NEXT IN ${wait >= 60 ? `${Math.floor(wait / 60)}h ${wait % 60}m` : `${wait}m`}`;
      liveSubj.textContent = `Up Next: ${next.name}`;
      liveMeta.innerHTML = `<span>${formatMinutes(next.startMin)}</span> · <span>Room <strong>${next.room}</strong></span> · <span>${next.facultyFull}</span>`;
      liveHeroImg.src = hero.img;
      progressWrap.hidden = true;

      wNowLabel.textContent = `UP NEXT IN ${wait >= 60 ? `${Math.floor(wait / 60)}h ${wait % 60}m` : `${wait}m`}`;
      wNowTitle.textContent = next.short;
      wNowMeta.textContent = `${formatMinutes(next.startMin)} · Room ${next.room}`;
      wProgTrack.hidden = true;
      wBg.style.backgroundImage = `url('${hero.img}')`;
    } else {
      badge.className = 'status-badge is-idle';
      statusText.textContent = 'DONE FOR TODAY';
      liveSubj.textContent = 'All Classes Completed!';
      liveMeta.textContent = 'Great work today. See you next session!';
      liveHeroImg.src = HERO_CHARACTERS.doom.img;
      progressWrap.hidden = true;

      wNowLabel.textContent = 'MISSION COMPLETE';
      wNowTitle.textContent = 'ALL DONE!';
      wNowMeta.textContent = `Batch ${prefs.batch} wrapped up for ${now.day}`;
      wProgTrack.hidden = true;
      wBg.style.backgroundImage = `url('${HERO_CHARACTERS.doom.img}')`;
    }

    // Next-up sidebar box
    if (current && next) {
      nextTitle.textContent = `${next.short} (${next.room})`;
      nextMeta.textContent = `${formatMinutes(next.startMin)} · ${next.faculty || next.type}`;
    } else if (!current && upcoming.length > 1) {
      const after = upcoming[1];
      nextTitle.textContent = `${after.short} (${after.room})`;
      nextMeta.textContent = `${formatMinutes(after.startMin)} · ${after.faculty || after.type}`;
    } else if (now.day === 'Sunday') {
      const monFirst = getResolvedDay('Monday')[0];
      nextTitle.textContent = monFirst ? `MON: ${monFirst.short}` : '—';
      nextMeta.textContent = monFirst ? `${formatMinutes(monFirst.startMin)} · ${monFirst.room}` : '';
    } else {
      nextTitle.textContent = 'Rest & Recharge';
      nextMeta.textContent = 'No more classes today';
    }

    // Render Widget Mission List
    wList.innerHTML = '';
    const listDay = now.day === 'Sunday' ? 'Monday' : now.day;
    const listItems = getResolvedDay(listDay);
    if (now.day === 'Sunday') {
      const note = document.createElement('div');
      note.style.cssText = 'font-size:0.7rem;color:#94a3b8;margin-bottom:2px;';
      note.textContent = 'Monday Preview:';
      wList.appendChild(note);
    }
    listItems.forEach((item) => {
      const isPast = now.day !== 'Sunday' && now.minutes >= item.endMin;
      const isNow = now.day !== 'Sunday' && now.minutes >= item.startMin && now.minutes < item.endMin;
      const hero = HERO_CHARACTERS[item.hero];
      const row = document.createElement('div');
      row.className = `w-row${isPast ? ' is-past' : ''}${isNow ? ' is-now' : ''}`;
      row.style.borderLeftColor = isNow ? '#fde047' : hero.color;
      row.innerHTML = `
        <div class="w-row-left">
          <strong>${item.short} ${item.isLab ? '· LAB' : ''}</strong>
          <span>${item.room} · ${item.faculty || item.type}</span>
        </div>
        <div class="w-row-time">${formatMinutes(item.startMin)}</div>
      `;
      wList.appendChild(row);
    });
  }

  // Render Subject & Faculty Roster
  function renderDirectory() {
    const subWrap = document.getElementById('subjectCards');
    const facWrap = document.getElementById('facultyGrid');
    subWrap.innerHTML = '';
    facWrap.innerHTML = '';

    const keys = ['INS', 'ML', 'IOT', 'MPR', prefs.pe, 'OE'];
    keys.forEach((key) => {
      const s = SUBJECTS[key];
      if (!s) return;
      const hero = HERO_CHARACTERS[s.hero];
      const isSelected = key === prefs.pe || key === 'OE';
      const el = document.createElement('div');
      el.className = `sub-pill${isSelected ? ' is-selected' : ''}`;
      el.style.borderLeftColor = hero.color;
      const displayName = key === 'OE' ? prefs.oeName : s.name;
      const isIOTOmitted = key === 'IOT' && !prefs.hasIOT;
      if (isIOTOmitted) el.style.opacity = '0.5';
      const typeLabel = isIOTOmitted
        ? 'NPTEL (OMITTED)'
        : s.type === 'Prof. Elective'
          ? '★ YOUR PE'
          : key === 'OE'
            ? '★ YOUR OE'
            : s.type;
      el.innerHTML = `
        <div class="sub-pill-code">
          <span>${s.code}</span>
          <span>${typeLabel}</span>
        </div>
        <div class="sub-pill-name">${displayName}</div>
        <div class="sub-pill-meta">L-T-P-C: ${s.ltpc} · Hero: ${hero.name}</div>
      `;
      subWrap.appendChild(el);
    });

    const excludedFaculty = new Set();
    if (prefs.pe !== 'AWD') excludedFaculty.add('VP');
    if (prefs.pe !== 'CVIP') excludedFaculty.add('KR');
    if (prefs.pe !== 'DMBI') excludedFaculty.add('SB');

    Object.entries(FACULTY)
      .filter(([abbr]) => !excludedFaculty.has(abbr))
      .forEach(([abbr, full]) => {
        const row = document.createElement('div');
        row.className = 'fac-row';
        row.innerHTML = `<strong>${abbr}</strong> ${full}`;
        facWrap.appendChild(row);
      });
  }

  // View Switcher
  function setView(view) {
    activeView = view;
    document.querySelectorAll('.view-btn').forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.getElementById('viewWeek').classList.toggle('active', view === 'week');
    document.getElementById('viewDay').classList.toggle('active', view === 'day');
    document.getElementById('viewWidget').classList.toggle('active', view === 'widget');

    if (view === 'day') {
      renderDayTabs();
      renderDayTimeline();
    } else if (view === 'widget') {
      updateLiveStatus();
    }
  }

  // Modals
  function openDetailModal(entry, day) {
    const hero = HERO_CHARACTERS[entry.hero];
    document.getElementById('detailHeroImg').src = hero.img;
    document.getElementById('detailType').textContent = `${entry.isLab ? 'LAB SESSION' : 'LECTURE'} · ${day.toUpperCase()}`;
    document.getElementById('detailType').style.background = hero.color;
    document.getElementById('detailTitle').textContent = entry.name;

    const rows = [
      ['Subject Code', entry.code],
      ['Time Slot', entry.timeRange],
      ['Room / Lab', entry.room],
      ['Faculty', entry.facultyFull],
      ['Batch / Group', entry.kind === 'lab' ? prefs.batch : entry.kind === 'elective' ? `PE (${prefs.pe})` : entry.extraNote || 'All Div A'],
      ['L-T-P-C Credits', entry.ltpc || '—'],
      ['Assigned Hero', `${hero.name} ("${hero.quote}")`]
    ];
    if (entry.extraNote) rows.push(['Note', entry.extraNote]);

    document.getElementById('detailBody').innerHTML = rows
      .map(([k, v]) => `<div class="detail-row"><span>${k}</span><strong>${v}</strong></div>`)
      .join('');
    document.getElementById('detailModal').hidden = false;
  }

  function openSettingsModal(isFirstVisit = false) {
    document.getElementById('settingsTag').textContent = isFirstVisit ? 'STEP 1 · SETUP' : 'PERSONALIZE';
    document.querySelectorAll('#batchChoices .choice-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.batch === prefs.batch);
    });
    document.querySelectorAll('#peChoices .choice-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pe === prefs.pe);
    });
    document.querySelectorAll('#peBatchChoices .choice-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pebatch === prefs.peBatch);
    });
    document.querySelectorAll('#iotChoices .choice-btn').forEach(b => {
      b.classList.toggle('active', (b.dataset.iot === 'true') === Boolean(prefs.hasIOT));
    });
    document.getElementById('inputOE').value = prefs.oeName;
    document.getElementById('inputOERoom').value = prefs.oeRoom;
    document.getElementById('toggleOELab').checked = Boolean(prefs.hasOELab);
    document.getElementById('toggleSFX').checked = prefs.sfx;
    document.querySelectorAll('#oeQuickChips .oe-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.oe.toLowerCase() === (prefs.oeName || '').toLowerCase());
    });
    document.getElementById('settingsModal').hidden = false;
  }

  function openInstallModal() {
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    switchInstallTab(isIOS ? 'ios' : 'android');
    document.getElementById('nativeInstallWrap').hidden = !deferredInstallPrompt;
    document.getElementById('installModal').hidden = false;
  }

  function switchInstallTab(os) {
    document.querySelectorAll('.inst-tab').forEach(t => t.classList.toggle('active', t.dataset.os === os));
    document.getElementById('stepsAndroid').hidden = os !== 'android';
    document.getElementById('stepsIOS').hidden = os !== 'ios';
  }

  function renderAll() {
    renderHeaderPills();
    renderHeroRail();
    renderWeeklyGrid();
    renderDayTabs();
    renderDayTimeline();
    renderDirectory();
    updateLiveStatus();
  }

  // Event Wiring
  function bindEvents() {
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    document.getElementById('btnClearHero').addEventListener('click', () => {
      activeHeroFilter = null;
      renderHeroRail();
      renderWeeklyGrid();
      renderDayTimeline();
    });

    const quoteBar = document.getElementById('dailyQuoteBar');
    if (quoteBar) {
      const nextQuote = () => {
        dailyQuoteOffset += 1;
        renderDailyQuote();
      };
      quoteBar.addEventListener('click', nextQuote);
      quoteBar.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          nextQuote();
        }
      });
    }

    // Settings triggers
    ['btnSettings', 'btnOpenSettingsBatch', 'btnOpenSettingsPE', 'btnOpenSettingsOE'].forEach((id) => {
      document.getElementById(id).addEventListener('click', () => openSettingsModal(false));
    });

    // Choice buttons inside settings modal
    document.querySelectorAll('#batchChoices .choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#batchChoices .choice-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    document.querySelectorAll('#peChoices .choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#peChoices .choice-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    document.querySelectorAll('#peBatchChoices .choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#peBatchChoices .choice-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    document.querySelectorAll('#iotChoices .choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#iotChoices .choice-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    document.querySelectorAll('#oeQuickChips .oe-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#oeQuickChips .oe-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        document.getElementById('inputOE').value = chip.dataset.oe;
        document.getElementById('inputOERoom').value = chip.dataset.oeroom;
        document.getElementById('toggleOELab').checked = chip.dataset.oelab === 'true';
      });
    });

    document.getElementById('btnSaveSettings').addEventListener('click', () => {
      const b = document.querySelector('#batchChoices .choice-btn.active');
      const p = document.querySelector('#peChoices .choice-btn.active');
      const pb = document.querySelector('#peBatchChoices .choice-btn.active');
      const iotBtn = document.querySelector('#iotChoices .choice-btn.active');
      prefs.batch = b ? b.dataset.batch : '1D08';
      prefs.pe = p ? p.dataset.pe : 'DMBI';
      prefs.peBatch = pb ? pb.dataset.pebatch : '1A08';
      prefs.hasIOT = iotBtn ? iotBtn.dataset.iot === 'true' : true;
      prefs.oeName = document.getElementById('inputOE').value.trim() || 'Supply Chain Management';
      prefs.oeRoom = document.getElementById('inputOERoom').value.trim() || 'Batch A';
      prefs.hasOELab = document.getElementById('toggleOELab').checked;
      prefs.sfx = document.getElementById('toggleSFX').checked;
      prefs.setupDone = true;
      savePrefs();
      document.getElementById('settingsModal').hidden = true;
      popSFX('SAVED!', '#10b981', window.innerWidth * 0.5, window.innerHeight * 0.3);
      renderAll();
    });

    document.getElementById('btnResetDefaults').addEventListener('click', () => {
      prefs = { ...DEFAULT_PREFS };
      savePrefs();
      openSettingsModal(true);
      renderAll();
    });

    // Install modal triggers
    document.getElementById('btnInstall').addEventListener('click', openInstallModal);
    document.getElementById('btnWidgetShare').addEventListener('click', openInstallModal);
    document.querySelectorAll('.inst-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchInstallTab(tab.dataset.os));
    });
    document.getElementById('btnTriggerNativeInstall').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      document.getElementById('nativeInstallWrap').hidden = true;
    });

    // Close modals
    document.getElementById('btnCloseDetail').addEventListener('click', () => {
      document.getElementById('detailModal').hidden = true;
    });
    document.getElementById('btnCloseSettings').addEventListener('click', () => {
      document.getElementById('settingsModal').hidden = true;
    });
    document.getElementById('btnCloseInstall').addEventListener('click', () => {
      document.getElementById('installModal').hidden = true;
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.hidden = true;
      });
    });

    // Time-Travel Preview
    const previewBar = document.getElementById('previewBar');
    const previewBtn = document.getElementById('btnTimePreview');
    previewBtn.addEventListener('click', () => {
      previewBar.hidden = !previewBar.hidden;
      previewBtn.classList.toggle('active', !previewBar.hidden);
    });
    document.getElementById('btnApplyPreview').addEventListener('click', () => {
      const day = document.getElementById('previewDay').value;
      const [h, m] = (document.getElementById('previewTime').value || '11:15').split(':').map(Number);
      previewOverride = { day, minutes: h * 60 + m };
      activeDay = day;
      popSFX('TIME JUMP!', '#f59e0b', window.innerWidth * 0.5, 160);
      renderWeeklyGrid();
      renderDayTabs();
      renderDayTimeline();
      updateLiveStatus();
    });
    document.getElementById('btnResetPreview').addEventListener('click', () => {
      previewOverride = null;
      previewBar.hidden = true;
      previewBtn.classList.remove('active');
      activeDay = getTodayName();
      renderWeeklyGrid();
      renderDayTabs();
      renderDayTimeline();
      updateLiveStatus();
    });

    // ESC key closes modals
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach(bd => { bd.hidden = true; });
      }
    });

    // Notification Modal triggers
    const btnNotif = document.getElementById('btnNotif');
    if (btnNotif) {
      btnNotif.addEventListener('click', openNotifModal);
    }
    const btnCloseNotif = document.getElementById('btnCloseNotif');
    if (btnCloseNotif) {
      btnCloseNotif.addEventListener('click', () => {
        document.getElementById('notifModal').hidden = true;
      });
    }
    const toggleNotif = document.getElementById('toggleNotif');
    if (toggleNotif) {
      toggleNotif.addEventListener('change', async () => {
        if (toggleNotif.checked) {
          if (!('Notification' in window)) {
            toggleNotif.checked = false;
            showToast('Browser alerts not supported here — use Calendar (.ics) below!');
            return;
          }
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') {
            toggleNotif.checked = false;
            prefs.notifEnabled = false;
            savePrefs();
            updateNotifUI();
            showToast('Permission blocked — allow notifications or use Calendar (.ics).');
            return;
          }
          prefs.notifEnabled = true;
          savePrefs();
          updateNotifUI();
          showToast(`Alerts ON (${prefs.notifLead} min before class)`);
          checkClassNotifications();
        } else {
          prefs.notifEnabled = false;
          savePrefs();
          updateNotifUI();
          showToast('Browser alerts turned off');
        }
      });
    }
    document.querySelectorAll('#notifLeadChoices .choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#notifLeadChoices .choice-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        prefs.notifLead = Number(btn.dataset.lead) || 10;
        savePrefs();
        showToast(`Reminder set to ${prefs.notifLead} min before class`);
      });
    });
    const btnTestNotif = document.getElementById('btnTestNotif');
    if (btnTestNotif) {
      btnTestNotif.addEventListener('click', async () => {
        if ('Notification' in window && Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        await fireBrowserNotification(
          'Sem 6 IT · Test Alert',
          `Reminders are active! You'll be alerted ${prefs.notifLead} min before your next class.`
        );
        updateNotifUI();
      });
    }
    const btnExportICS = document.getElementById('btnExportICS');
    if (btnExportICS) {
      btnExportICS.addEventListener('click', exportICS);
    }

    // PDF Importer Modal triggers
    const btnOpenImportPDF = document.getElementById('btnOpenImportPDF');
    const importModal = document.getElementById('importModal');
    const importStatus = document.getElementById('importStatus');
    const importPreviewCard = document.getElementById('importPreviewCard');
    const pdfFileInput = document.getElementById('pdfFileInput');
    const pdfDropzone = document.getElementById('pdfDropzone');
    const resetImportedWrap = document.getElementById('resetImportedWrap');

    function showImportStatus(msg, isError = false) {
      if (!importStatus) return;
      importStatus.textContent = msg;
      importStatus.hidden = false;
      importStatus.classList.toggle('is-error', isError);
    }

    async function handlePdfFile(file) {
      if (!file || !window.PDFTimetableImporter) return;
      importPreviewCard.hidden = true;
      showImportStatus('Reading PDF timetable on your device...');
      try {
        const parsed = await window.PDFTimetableImporter.parsePdfFile(file);
        pendingImport = parsed;
        document.getElementById('impPrevTitle').textContent =
          `${parsed.meta.program} ${parsed.meta.semester} ${parsed.meta.division}`.trim() || 'Imported Timetable';
        document.getElementById('impPrevStats').textContent =
          `Found ${parsed.days.length} days, ${parsed.timeSlots.length} time slots, ${parsed.totalClasses} classes, and ${Object.keys(parsed.subjects).length} subjects.`;
        importPreviewCard.hidden = false;
        showImportStatus('PDF parsed successfully! Review above and tap "Use This Timetable".');
      } catch (err) {
        pendingImport = null;
        showImportStatus(err.message || 'Could not parse this PDF.', true);
      }
    }

    if (btnOpenImportPDF && importModal) {
      btnOpenImportPDF.addEventListener('click', () => {
        document.getElementById('settingsModal').hidden = true;
        importStatus.hidden = true;
        importPreviewCard.hidden = true;
        if (resetImportedWrap && window.PDFTimetableImporter) {
          resetImportedWrap.hidden = !window.PDFTimetableImporter.loadSavedImport();
        }
        importModal.hidden = false;
      });
    }
    const btnCloseImport = document.getElementById('btnCloseImport');
    if (btnCloseImport && importModal) {
      btnCloseImport.addEventListener('click', () => { importModal.hidden = true; });
    }
    if (pdfFileInput) {
      pdfFileInput.addEventListener('change', (e) => handlePdfFile(e.target.files[0]));
    }
    if (pdfDropzone) {
      ['dragenter', 'dragover'].forEach((ev) => {
        pdfDropzone.addEventListener(ev, (e) => { e.preventDefault(); pdfDropzone.classList.add('is-drag'); });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        pdfDropzone.addEventListener(ev, (e) => { e.preventDefault(); pdfDropzone.classList.remove('is-drag'); });
      });
      pdfDropzone.addEventListener('drop', (e) => {
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        handlePdfFile(f);
      });
    }
    const btnApplyImportedTT = document.getElementById('btnApplyImportedTT');
    if (btnApplyImportedTT) {
      btnApplyImportedTT.addEventListener('click', () => {
        if (!pendingImport || !window.PDFTimetableImporter) return;
        window.PDFTimetableImporter.saveImport(pendingImport);
        applyTimetableDataset(pendingImport);
        activeDay = DAYS.includes(getTodayName()) ? getTodayName() : DAYS[0];
        importModal.hidden = true;
        renderAll();
        showToast('Imported PDF timetable is now active!');
      });
    }
    const btnDownloadImportedJSON = document.getElementById('btnDownloadImportedJSON');
    if (btnDownloadImportedJSON) {
      btnDownloadImportedJSON.addEventListener('click', () => {
        if (!pendingImport) return;
        const blob = new Blob([JSON.stringify(pendingImport, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'timetable-imported.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Exported timetable-imported.json');
      });
    }
    const btnRevertDefaultTT = document.getElementById('btnRevertDefaultTT');
    if (btnRevertDefaultTT) {
      btnRevertDefaultTT.addEventListener('click', () => {
        if (window.PDFTimetableImporter) window.PDFTimetableImporter.clearImport();
        applyTimetableDataset(DEFAULT_DATA);
        activeDay = getTodayName();
        importModal.hidden = true;
        renderAll();
        showToast('Switched back to Sem 6 IT (Div A)');
      });
    }

    // PWA install prompt event
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      document.getElementById('nativeInstallWrap').hidden = false;
    });
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('notifToast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function updateNotifUI() {
    const btn = document.getElementById('btnNotif');
    if (btn) btn.classList.toggle('btn-notif-on', Boolean(prefs.notifEnabled));
    const status = document.getElementById('notifPermStatus');
    if (!status) return;
    if (!('Notification' in window)) {
      status.textContent = 'Not supported in this browser — use Calendar (.ics)';
    } else if (Notification.permission === 'denied') {
      status.textContent = 'Blocked in browser settings — use Calendar (.ics)';
    } else if (prefs.notifEnabled && Notification.permission === 'granted') {
      status.textContent = `Active — reminding ${prefs.notifLead} min before class`;
    } else {
      status.textContent = 'Alerts work while app/tab is open or active';
    }
  }

  function openNotifModal() {
    const toggle = document.getElementById('toggleNotif');
    if (toggle) toggle.checked = Boolean(prefs.notifEnabled && 'Notification' in window && Notification.permission === 'granted');
    document.querySelectorAll('#notifLeadChoices .choice-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.lead) === Number(prefs.notifLead || 10));
    });
    updateNotifUI();
    document.getElementById('notifModal').hidden = false;
  }

  async function fireBrowserNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && reg.showNotification) {
            await reg.showNotification(title, {
              body,
              icon: './assets/icon-192.png',
              badge: './assets/icon-192.png',
              tag: 'sem6-class-alert',
              renotify: true
            });
            showToast(body);
            return;
          }
        }
        new Notification(title, { body, icon: './assets/icon-192.png' });
        showToast(body);
        return;
      } catch {}
    }
    showToast(`${title}: ${body}`);
  }

  function checkClassNotifications() {
    if (!prefs.notifEnabled || previewOverride) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = getNow();
    const todayClasses = getResolvedDay(now.day);
    const lead = Number(prefs.notifLead || 10);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const sentKey = 'sem6_last_notif_key';

    for (const c of todayClasses) {
      const diff = c.startMin - now.minutes;
      if (diff > 0 && diff <= lead) {
        const key = `${dateStamp}|${c.subjKey}|${c.startMin}`;
        if (localStorage.getItem(sentKey) === key) return;
        localStorage.setItem(sentKey, key);
        fireBrowserNotification(
          `${c.short} in ${diff} min`,
          `${c.isLab ? 'LAB' : 'Lecture'} · Room ${c.room} · ${c.facultyFull}`
        );
        return;
      }
    }
  }

  function exportICS() {
    // First occurrence per weekday on or after 2027-01-01 (Friday)
    const firstDates = {
      Monday: '20270104',
      Tuesday: '20270105',
      Wednesday: '20270106',
      Thursday: '20270107',
      Friday: '20270101',
      Saturday: '20270102'
    };
    const rruleDay = {
      Monday: 'MO', Tuesday: 'TU', Wednesday: 'WE',
      Thursday: 'TH', Friday: 'FR', Saturday: 'SA'
    };
    const pad2 = (n) => String(n).padStart(2, '0');
    const toHHMMSS = (m) => `${pad2(Math.floor(m / 60))}${pad2(m % 60)}00`;
    const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');
    const lead = Number(prefs.notifLead || 10);

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//GCET//Sem6 IT Spider-Verse Timetable//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Sem 6 IT Timetable',
      'X-WR-TIMEZONE:Asia/Kolkata'
    ];

    DAYS.forEach((day) => {
      const classes = getResolvedDay(day);
      classes.forEach((c, idx) => {
        const dtStart = `${firstDates[day]}T${toHHMMSS(c.startMin)}`;
        const dtEnd = `${firstDates[day]}T${toHHMMSS(c.endMin)}`;
        lines.push(
          'BEGIN:VEVENT',
          `UID:sem6-${day.toLowerCase()}-${idx}-${c.subjKey}@gcet-timetable`,
          `DTSTART;TZID=Asia/Kolkata:${dtStart}`,
          `DTEND;TZID=Asia/Kolkata:${dtEnd}`,
          `RRULE:FREQ=WEEKLY;BYDAY=${rruleDay[day]}`,
          `SUMMARY:${esc(`${c.short}${c.isLab ? ' (Lab)' : ''}`)}`,
          `LOCATION:${esc(c.room)}`,
          `DESCRIPTION:${esc(`${c.name} | Faculty: ${c.facultyFull}`)}`,
          'BEGIN:VALARM',
          `TRIGGER:-PT${lead}M`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${esc(`${c.short} starts in ${lead} min — Room ${c.room}`)}`,
          'END:VALARM',
          'END:VEVENT'
        );
      });
    });

    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sem6-it-${prefs.batch}-${prefs.pe.toLowerCase()}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Calendar downloaded (${lead} min reminders)! Open to import.`);
  }

  // Register Service Worker for offline GitHub Pages PWA
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // Init
  initEmbers();
  initParallax();
  bindEvents();

  // Check URL query parameter (?view=widget or ?view=day) for home-screen shortcuts
  const params = new URLSearchParams(window.location.search);
  const startView = params.get('view');
  renderAll();
  updateNotifUI();
  if (['week', 'day', 'widget'].includes(startView)) {
    setView(startView);
  } else if (window.innerWidth <= 640) {
    // On small phones, start on the crisp Today agenda view for immediate usability
    setView('day');
  }

  // On first visit (before pinning/installing), ask student for their batch, PE & OE
  if (!prefs.setupDone && startView !== 'widget') {
    setTimeout(() => openSettingsModal(true), 250);
  }

  registerSW();
  checkClassNotifications();
  setInterval(updateLiveStatus, 15000);
  setInterval(checkClassNotifications, 30000);
})();
