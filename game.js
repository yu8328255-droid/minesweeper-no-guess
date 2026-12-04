(function () {
  'use strict';

  const Solver = window.MinesweeperSolver;
  const FX = window.MinesweeperFX;

  const PRESETS = {
    beginner:     { rows: 9,  cols: 9,  mines: 10, label: '初级' },
    intermediate: { rows: 16, cols: 16, mines: 40, label: '中级' },
    expert:       { rows: 16, cols: 30, mines: 99, label: '高级' }
  };

  const RULE_LABELS = {
    trivial: '基础推理',
    subset: '差集推理',
    tank: '组合推理',
    'global-tank': '剩余雷数联立推理',
    global: '全局雷数推理',
    fallback: '近似无猜'
  };

  const STORAGE_KEYS = {
    theme: 'ng_ms_theme',
    bg: 'ng_ms_bg',
    bgPhoto: 'ng_ms_bg_photo',
    lastDiff: 'ng_ms_last_diff',
    stats: 'ng_ms_stats',
    muted: 'ng_ms_muted',
    cellSize: 'ng_ms_cell_size'
  };

  // Start Screen Elements
  const startScreenEl = document.getElementById('start-screen');
  const gameScreenEl = document.getElementById('game-screen');
  const customBgLayerEl = document.getElementById('custom-bg-layer');
  const startDiffCards = document.querySelectorAll('.start-diff-card');
  const startCustomBox = document.getElementById('start-custom-box');
  const startCustomRows = document.getElementById('start-custom-rows');
  const startCustomCols = document.getElementById('start-custom-cols');
  const startCustomMines = document.getElementById('start-custom-mines');
  const startCustomDensity = document.getElementById('start-custom-density');
  const startCustomSpec = document.getElementById('start-custom-spec');
  const bgCards = document.querySelectorAll('.bg-card');
  const bgOptions = document.querySelectorAll('.bg-option');
  const bgFileInput = document.getElementById('bg-file-input');
  const previewPhotoEl = document.getElementById('preview-photo');
  const startThemePills = document.querySelectorAll('.start-theme-pill');
  const btnStartPlay = document.getElementById('btn-start-play');
  const btnResumeGame = document.getElementById('btn-resume-game');
  const btnHome = document.getElementById('btn-home');
  const startBtnSound = document.getElementById('start-btn-sound');
  const startSoundIcon = document.getElementById('start-sound-icon');
  const startBtnStats = document.getElementById('start-btn-stats');
  const startBestEls = {
    beginner: document.getElementById('start-best-beginner'),
    intermediate: document.getElementById('start-best-intermediate'),
    expert: document.getElementById('start-best-expert')
  };

  // DOM Elements
  const boardScrollEl = document.querySelector('.board-scroll');
  const boardWrapperEl = document.getElementById('board-wrapper');
  const boardEl = document.getElementById('board');
  const modeToastEl = document.getElementById('mode-toast');
  const minesLeftEl = document.getElementById('mines-left');
  const timerEl = document.getElementById('timer-display');
  const faceBtn = document.getElementById('btn-reset');
  const faceEmoji = document.getElementById('face-emoji');
  const verifyStatusEl = document.getElementById('verify-status');
  const generatingOverlay = document.getElementById('generating-overlay');

  const progressFillEl = document.getElementById('progress-fill');
  const progressTextEl = document.getElementById('progress-text');
  const bbbvBadgeEl = document.getElementById('bbbv-badge');
  const seedPillEl = document.getElementById('seed-pill');

  const hintBanner = document.getElementById('hint-banner');
  const hintText = document.getElementById('hint-text');
  const btnApplyHint = document.getElementById('btn-apply-hint');
  const hintClose = document.getElementById('hint-close');

  const diffTabs = document.querySelectorAll('.diff-tab');
  const customPanel = document.getElementById('custom-panel');
  const customRowsInput = document.getElementById('custom-rows');
  const customColsInput = document.getElementById('custom-cols');
  const customMinesInput = document.getElementById('custom-mines');
  const customDensityEl = document.getElementById('custom-density');
  const customApplyBtn = document.getElementById('btn-custom-apply');

  const btnUndo = document.getElementById('btn-undo');
  const btnHint = document.getElementById('btn-hint');
  const btnFlagMode = document.getElementById('btn-flag-mode');
  const btnQuestionMode = document.getElementById('btn-question-mode');
  const btnReplay = document.getElementById('btn-replay');
  const btnZoomOut = document.getElementById('btn-zoom-out');
  const btnZoomIn = document.getElementById('btn-zoom-in');
  const zoomValueEl = document.getElementById('zoom-value');
  const btnTheme = document.getElementById('btn-theme');
  const themeLabel = document.getElementById('theme-label');
  const themeMenu = document.getElementById('theme-menu');
  const themeOptions = document.querySelectorAll('.theme-option');
  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  const btnStats = document.getElementById('btn-stats');
  const btnSeed = document.getElementById('btn-seed');

  const THEME_META = {
    light:   '晴空浅色',
    dark:    '深邃暗夜',
    classic: '经典复古',
    forest:  '森林抹茶',
    cyber:   '赛博霓虹',
    sepia:   '暖阳纸感'
  };

  const statsModal = document.getElementById('stats-modal');
  const statsBody = document.getElementById('stats-body');
  const statsClose = document.getElementById('stats-close');
  const statsOk = document.getElementById('stats-ok');
  const btnResetStats = document.getElementById('btn-reset-stats');

  const seedModal = document.getElementById('seed-modal');
  const seedInput = document.getElementById('seed-input');
  const seedCurrentInfo = document.getElementById('seed-current-info');
  const seedClose = document.getElementById('seed-close');
  const btnSeedRandom = document.getElementById('btn-seed-random');
  const btnSeedClear = document.getElementById('btn-seed-clear');
  const btnSeedApply = document.getElementById('btn-seed-apply');

  // Game State
  let currentDiff = 'beginner';
  let rows = 9;
  let cols = 9;
  let totalMines = 10;
  let neighbors = [];

  let mines = null;        // Uint8Array
  let nums = null;         // Int8Array
  let state = null;        // Uint8Array: 0=closed, 1=revealed, 2=flagged
  let cellEls = [];

  let status = 'idle';     // 'idle' | 'generating' | 'playing' | 'won' | 'lost'
  let revealedCount = 0;
  let flaggedCount = 0;
  let clickCount = 0;
  let actionMode = 'dig';  // 'dig' | 'flag' | 'question'
  let flagMode = false;
  let hoveredIdx = -1;
  let pressedCells = [];
  let hintCells = [];
  let focusedNumberIdx = -1;
  let focusedUnknownCells = [];
  let pendingHintAction = null; // { type: 'safe'|'mine'|'unflag', idx: number }
  let lastGenInfo = null;
  let customFixedSeed = '';
  let userCellSize = null; // null = auto, or number in [24, 56]
  let currentCellSize = 36;
  let firstClickIdx = -1;
  let usedHintInGame = false;
  let usedUndoInGame = false;
  let lossRecordedForRun = false;
  let undoStack = [];
  const MAX_UNDO_STEPS = 30;
  let chordPrimed = false;

  // Touch long-press, double-tap & downward-swipe state
  const DOUBLE_TAP_MS = 340;
  const SWIPE_DOWN_MIN_DY = 38;
  const SWIPE_MAX_MS = 520;
  let touchTimer = null;
  let touchHandledLongPress = false;
  let lastRevTapIdx = -1;
  let lastRevTapTime = 0;
  let lastRevTapWasBlank = false;
  let lastOutsideBlankTapTime = 0;
  let modeToastTimer = null;
  let suppressMouseUntil = 0;

  let swipeTouchActive = false;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeStartTime = 0;
  let swipeStartScroll = 0;

  let mouseDragActive = false;
  let mouseDragStartX = 0;
  let mouseDragStartY = 0;
  let mouseDragStartTime = 0;

  let timerId = null;
  let startTimeMs = 0;
  let pauseStartedAt = 0;
  let elapsedSec = 0;
  let selectedStartDiff = 'beginner';
  let currentBg = 'aurora';

  const VALID_BGS = ['aurora', 'pure', 'starry', 'sunset', 'ocean', 'grid', 'photo'];

  // --- Theme, Background & Sound ---
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = (saved && THEME_META[saved]) ? saved : (prefersDark ? 'dark' : 'light');
    applyTheme(initial);
  }

  function applyTheme(theme) {
    const valid = THEME_META[theme] ? theme : 'light';
    document.documentElement.setAttribute('data-theme', valid);
    if (themeLabel) themeLabel.textContent = THEME_META[valid];
    themeOptions.forEach((opt) => {
      opt.classList.toggle('active', opt.dataset.theme === valid);
    });
    startThemePills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.theme === valid);
    });
    localStorage.setItem(STORAGE_KEYS.theme, valid);
  }

  function initBackground() {
    const savedBg = localStorage.getItem(STORAGE_KEYS.bg);
    const savedPhoto = localStorage.getItem(STORAGE_KEYS.bgPhoto);
    if (savedPhoto && previewPhotoEl) {
      previewPhotoEl.style.backgroundImage = `url(${savedPhoto})`;
      previewPhotoEl.textContent = '';
    }
    const initialBg = (savedBg && VALID_BGS.includes(savedBg)) ? savedBg : 'aurora';
    if (initialBg === 'photo' && !savedPhoto) {
      applyBackground('aurora');
    } else {
      applyBackground(initialBg);
    }
  }

  function applyBackground(bgChoice) {
    const valid = VALID_BGS.includes(bgChoice) ? bgChoice : 'aurora';
    currentBg = valid;
    document.body.setAttribute('data-bg', valid);

    if (valid === 'photo') {
      const savedPhoto = localStorage.getItem(STORAGE_KEYS.bgPhoto);
      if (savedPhoto && customBgLayerEl) {
        customBgLayerEl.style.backgroundImage = `url(${savedPhoto})`;
        customBgLayerEl.classList.remove('hidden');
      }
    } else if (customBgLayerEl) {
      customBgLayerEl.classList.add('hidden');
    }

    bgCards.forEach((card) => {
      card.classList.toggle('active', card.dataset.bgChoice === valid);
    });
    bgOptions.forEach((opt) => {
      opt.classList.toggle('active', opt.dataset.bgChoice === valid);
    });
    localStorage.setItem(STORAGE_KEYS.bg, valid);
  }

  function handleCustomPhotoFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        try {
          localStorage.setItem(STORAGE_KEYS.bgPhoto, dataUrl);
        } catch (_) {}
        if (previewPhotoEl) {
          previewPhotoEl.style.backgroundImage = `url(${dataUrl})`;
          previewPhotoEl.textContent = '';
        }
        if (customBgLayerEl) {
          customBgLayerEl.style.backgroundImage = `url(${dataUrl})`;
        }
        applyBackground('photo');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function closeThemeMenu() {
    themeMenu.classList.add('hidden');
    btnTheme.setAttribute('aria-expanded', 'false');
  }

  function initSound() {
    const muted = localStorage.getItem(STORAGE_KEYS.muted) === '1';
    applySound(muted);
  }

  function applySound(muted) {
    if (FX) FX.setMuted(muted);
    const icon = muted ? '🔇' : '🔊';
    soundIcon.textContent = icon;
    if (startSoundIcon) startSoundIcon.textContent = icon;
    localStorage.setItem(STORAGE_KEYS.muted, muted ? '1' : '0');
  }

  // --- Stats ---
  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.stats);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      beginner:     { played: 0, won: 0, best: null, best3bvs: null },
      intermediate: { played: 0, won: 0, best: null, best3bvs: null },
      expert:       { played: 0, won: 0, best: null, best3bvs: null }
    };
  }

  function saveStats(stats) {
    try {
      localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
    } catch (_) {}
  }

  function recordGameResult(won, bbbvPerSec) {
    if (!PRESETS[currentDiff]) return;
    const stats = loadStats();
    const entry = stats[currentDiff] || { played: 0, won: 0, best: null, best3bvs: null };
    entry.played++;
    if (won) {
      entry.won++;
      if (!usedHintInGame && !usedUndoInGame) {
        if (entry.best === null || elapsedSec < entry.best) {
          entry.best = elapsedSec;
        }
        if (bbbvPerSec > 0 && (entry.best3bvs === null || bbbvPerSec > entry.best3bvs)) {
          entry.best3bvs = Math.round(bbbvPerSec * 100) / 100;
        }
      }
    } else {
      lossRecordedForRun = true;
    }
    stats[currentDiff] = entry;
    saveStats(stats);
  }

  function rollbackRecordedLoss() {
    if (!lossRecordedForRun || !PRESETS[currentDiff]) return;
    lossRecordedForRun = false;
    const stats = loadStats();
    const entry = stats[currentDiff];
    if (entry && entry.played > 0) {
      entry.played--;
      saveStats(stats);
    }
  }

  function renderStatsModal() {
    const stats = loadStats();
    statsBody.innerHTML = '';
    for (const key of ['beginner', 'intermediate', 'expert']) {
      const entry = stats[key] || { played: 0, won: 0, best: null, best3bvs: null };
      const rate = entry.played > 0 ? Math.round((entry.won / entry.played) * 100) + '%' : '-';
      const best = entry.best !== null ? entry.best + 's' : '-';
      const b3 = entry.best3bvs != null ? entry.best3bvs.toFixed(2) : '-';
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.innerHTML = `
        <div class="stat-row-title">${PRESETS[key].label}</div>
        <div class="stat-metric"><strong>${entry.won}/${entry.played}</strong><span>胜/总</span></div>
        <div class="stat-metric"><strong>${rate}</strong><span>胜率</span></div>
        <div class="stat-metric"><strong>${best}</strong><span>最快</span></div>
        <div class="stat-metric"><strong>${b3}</strong><span>最高3BV/s</span></div>
      `;
      statsBody.appendChild(row);
    }
  }

  // --- Helpers ---
  function pad3(n) {
    if (n < 0) return '-' + String(Math.min(99, Math.abs(n))).padStart(2, '0');
    return String(Math.min(999, n)).padStart(3, '0');
  }

  function updateHUD() {
    minesLeftEl.textContent = pad3(totalMines - flaggedCount);
    timerEl.textContent = pad3(elapsedSec);
    const targetSafe = Math.max(1, rows * cols - totalMines);
    const pct = Math.round((revealedCount / targetSafe) * 100);
    progressFillEl.style.width = pct + '%';
    progressTextEl.textContent = `进度 ${pct}%`;
  }

  function startTimer() {
    stopTimer();
    elapsedSec = 0;
    pauseStartedAt = 0;
    startTimeMs = performance.now();
    updateHUD();
    timerId = setInterval(() => {
      elapsedSec++;
      timerEl.textContent = pad3(elapsedSec);
    }, 1000);
  }

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    pauseStartedAt = 0;
  }

  function pauseTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
      pauseStartedAt = performance.now();
    }
  }

  function resumeTimer() {
    if (status === 'playing' && timerId === null) {
      if (pauseStartedAt > 0) {
        startTimeMs += (performance.now() - pauseStartedAt);
        pauseStartedAt = 0;
      }
      timerId = setInterval(() => {
        elapsedSec++;
        timerEl.textContent = pad3(elapsedSec);
      }, 1000);
    }
  }

  function showBanner(msg, type = 'info', action = null) {
    hintText.textContent = msg;
    hintBanner.className = 'hint-banner' + (type !== 'info' ? ' ' + type : '');
    pendingHintAction = action;
    if (action) {
      btnApplyHint.textContent = action.type === 'undo' ? '↩️ 撤回一步' : '执行此步';
      btnApplyHint.classList.remove('hidden');
    } else {
      btnApplyHint.classList.add('hidden');
    }
  }

  function hideBanner() {
    hintBanner.classList.add('hidden');
    pendingHintAction = null;
    btnApplyHint.classList.add('hidden');
  }

  function clearHints() {
    for (let i = 0; i < hintCells.length; i++) {
      cellEls[hintCells[i]].classList.remove('hint-safe', 'hint-mine', 'hint-source');
    }
    hintCells = [];
    pendingHintAction = null;
    btnApplyHint.classList.add('hidden');
  }

  function clearNumberFocus() {
    if (focusedNumberIdx >= 0 && cellEls[focusedNumberIdx]) {
      cellEls[focusedNumberIdx].classList.remove('focus-number');
    }
    for (let i = 0; i < focusedUnknownCells.length; i++) {
      if (cellEls[focusedUnknownCells[i]]) {
        cellEls[focusedUnknownCells[i]].classList.remove('focus-unknown');
      }
    }
    focusedNumberIdx = -1;
    focusedUnknownCells = [];
  }

  function focusNumberScope(idx, allowToggleOff = true) {
    if (status !== 'playing' || state[idx] !== 1 || nums[idx] <= 0) {
      clearNumberFocus();
      return;
    }
    if (allowToggleOff && focusedNumberIdx === idx) {
      clearNumberFocus();
      return;
    }

    clearNumberFocus();
    const nb = neighbors[idx];
    const unknowns = [];
    for (let j = 0; j < nb.length; j++) {
      if (state[nb[j]] === 0 || state[nb[j]] === 3) unknowns.push(nb[j]);
    }
    if (unknowns.length === 0) return;

    focusedNumberIdx = idx;
    focusedUnknownCells = unknowns;
    cellEls[idx].classList.add('focus-number');
    for (let j = 0; j < unknowns.length; j++) {
      cellEls[unknowns[j]].classList.add('focus-unknown');
    }
  }

  function refreshNumberFocus() {
    if (focusedNumberIdx < 0) return;
    const idx = focusedNumberIdx;
    focusNumberScope(idx, false);
  }

  function clearPressed() {
    for (let i = 0; i < pressedCells.length; i++) {
      cellEls[pressedCells[i]].classList.remove('pressed');
    }
    pressedCells = [];
    if (status === 'playing' || status === 'idle') {
      faceEmoji.textContent = '🙂';
    }
  }

  function initCellSize() {
    const saved = parseInt(localStorage.getItem(STORAGE_KEYS.cellSize), 10);
    if (!isNaN(saved) && saved >= 24 && saved <= 56) {
      userCellSize = saved;
    }
  }

  function computeAutoCellSize() {
    const isMobile = window.innerWidth <= 768;
    if (isMobile) {
      const availW = Math.max(260, window.innerWidth - 36);
      if (cols <= 10) {
        const fit = Math.floor((availW - 12 - (cols - 1) * 2) / cols);
        return Math.max(36, Math.min(44, fit));
      }
      // For Intermediate (16 cols) & Expert (30 cols), keep large thumb-friendly cells with smooth panning
      return 38;
    }
    const maxW = Math.min(window.innerWidth - 52, 1040);
    let size = 36;
    if (cols >= 24) size = 30;
    else if (cols >= 16) size = 32;
    const fit = Math.floor((maxW - 16 - (cols - 1) * 2) / cols);
    return Math.max(26, Math.min(size, fit));
  }

  function computeCellSize() {
    const size = userCellSize !== null ? userCellSize : computeAutoCellSize();
    currentCellSize = size;
    document.documentElement.style.setProperty('--cell-size', size + 'px');
    if (zoomValueEl) {
      zoomValueEl.textContent = size + 'px';
    }
  }

  function adjustZoom(delta) {
    const next = Math.max(24, Math.min(56, currentCellSize + delta));
    userCellSize = next;
    localStorage.setItem(STORAGE_KEYS.cellSize, String(next));
    computeCellSize();
  }

  function resetZoom() {
    userCellSize = null;
    localStorage.removeItem(STORAGE_KEYS.cellSize);
    computeCellSize();
  }

  // --- Game Setup ---
  function initGame(diffKey, customCfg) {
    stopTimer();
    currentDiff = diffKey;
    if (diffKey === 'custom' && customCfg) {
      rows = customCfg.rows;
      cols = customCfg.cols;
      totalMines = customCfg.mines;
    } else if (PRESETS[diffKey]) {
      rows = PRESETS[diffKey].rows;
      cols = PRESETS[diffKey].cols;
      totalMines = PRESETS[diffKey].mines;
    }

    neighbors = Solver.buildNeighbors(rows, cols);
    mines = null;
    nums = null;
    state = new Uint8Array(rows * cols);
    status = 'idle';
    revealedCount = 0;
    flaggedCount = 0;
    clickCount = 0;
    elapsedSec = 0;
    firstClickIdx = -1;
    lastGenInfo = null;
    usedHintInGame = false;
    usedUndoInGame = false;
    lossRecordedForRun = false;
    undoStack = [];
    lastRevTapIdx = -1;
    lastRevTapTime = 0;
    lastRevTapWasBlank = false;
    if (actionMode !== 'dig') {
      setActionMode('dig', false);
    }
    btnReplay.disabled = true;
    updateUndoButton();

    bbbvBadgeEl.classList.add('hidden');
    if (customFixedSeed) {
      seedPillEl.textContent = `固定种子 ${customFixedSeed}`;
      seedPillEl.classList.remove('hidden');
    } else {
      seedPillEl.classList.add('hidden');
    }

    faceEmoji.textContent = '🙂';
    verifyStatusEl.textContent = customFixedSeed
      ? `✓ 无猜模式已就绪 · 已锁定种子 ${customFixedSeed}，点击任意格开局`
      : '✓ 无猜模式已就绪 · 点击任意格子安全开局';
    verifyStatusEl.className = 'verify-status';
    hideBanner();
    clearNumberFocus();
    computeCellSize();
    buildBoardDOM();
    updateHUD();
  }

  function replayCurrentBoard() {
    if (!mines || firstClickIdx < 0) return;
    stopTimer();
    state = new Uint8Array(rows * cols);
    status = 'playing';
    revealedCount = 0;
    flaggedCount = 0;
    clickCount = 1;
    elapsedSec = 0;
    usedHintInGame = false;
    usedUndoInGame = false;
    lossRecordedForRun = false;
    undoStack = [];
    faceEmoji.textContent = '🙂';
    hideBanner();
    clearHints();
    clearNumberFocus();

    for (let i = 0; i < cellEls.length; i++) {
      cellEls[i].className = 'cell closed';
      cellEls[i].textContent = '';
    }
    revealCell(firstClickIdx, false, false);
    startTimer();
    updateHUD();
    updateUndoButton();
  }

  // --- Undo Snapshot & Revival ---
  function updateUndoButton() {
    if (!btnUndo) return;
    const canUndo = undoStack.length > 0 && (status === 'playing' || status === 'lost');
    btnUndo.disabled = !canUndo;
    btnUndo.classList.toggle('rescue-pulse', canUndo && status === 'lost');
  }

  function pushUndoSnapshot() {
    if (undoStack.length >= MAX_UNDO_STEPS) {
      undoStack.shift();
    }
    undoStack.push({
      state: new Uint8Array(state),
      revealedCount,
      flaggedCount,
      clickCount
    });
    updateUndoButton();
  }

  function showCustomToast(text, styleClass = 'flag-off') {
    if (!modeToastEl) return;
    if (modeToastTimer) clearTimeout(modeToastTimer);
    modeToastEl.textContent = text;
    modeToastEl.className = 'mode-toast ' + styleClass;
    modeToastTimer = setTimeout(() => {
      modeToastEl.classList.add('hidden');
    }, 950);
  }

  function undoLastStep() {
    if (undoStack.length === 0 || (status !== 'playing' && status !== 'lost')) return;

    const wasLost = (status === 'lost');
    const snap = undoStack.pop();

    state = snap.state;
    revealedCount = snap.revealedCount;
    flaggedCount = snap.flaggedCount;
    clickCount = snap.clickCount;
    status = 'playing';
    usedUndoInGame = true;

    for (let i = 0; i < state.length; i++) {
      const el = cellEls[i];
      const s = state[i];
      if (s === 0) {
        el.className = 'cell closed';
        el.textContent = '';
      } else if (s === 2) {
        el.className = 'cell closed flagged';
        el.textContent = '🚩';
      } else if (s === 3) {
        el.className = 'cell closed question';
        el.textContent = '❓';
      } else if (s === 1) {
        const val = nums[i];
        el.className = 'cell revealed' + (val > 0 ? ` has-number n${val}` : '');
        el.textContent = val > 0 ? String(val) : '';
      }
    }

    clearHints();
    clearNumberFocus();
    faceEmoji.textContent = '🙂';

    if (wasLost) {
      rollbackRecordedLoss();
      hideBanner();
      resumeTimer();
    }

    updateHUD();
    updateUndoButton();
    showCustomToast(wasLost ? '↩️ 已撤回踩雷，继续对局' : '↩️ 已撤回上一步');
    if (FX) FX.playUnflag();
    if (navigator.vibrate) navigator.vibrate(18);
  }

  function buildBoardDOM() {
    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = `repeat(${cols}, var(--cell-size))`;
    cellEls = new Array(rows * cols);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < rows * cols; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell closed';
      cell.dataset.idx = i;
      cell.setAttribute('role', 'gridcell');
      cellEls[i] = cell;
      frag.appendChild(cell);
    }
    boardEl.appendChild(frag);
  }

  // --- First Click & No-Guess Board Generation ---
  function handleFirstClick(idx) {
    if (status !== 'idle') return;
    status = 'generating';
    firstClickIdx = idx;
    clickCount = 1;
    const startR = Math.floor(idx / cols);
    const startC = idx % cols;

    const showOverlay = rows * cols >= 256;
    if (showOverlay) generatingOverlay.classList.remove('hidden');

    setTimeout(() => {
      const gen = Solver.generateNoGuessBoard(rows, cols, totalMines, startR, startC, {
        seed: customFixedSeed || undefined,
        maxAttempts: rows * cols >= 400 ? 600 : 350,
        maxRepairsPerAttempt: 24
      });

      if (showOverlay) generatingOverlay.classList.add('hidden');

      mines = gen.mines;
      nums = gen.nums;
      lastGenInfo = gen;
      status = 'playing';
      btnReplay.disabled = false;

      bbbvBadgeEl.textContent = `3BV ${gen.bbbv}`;
      bbbvBadgeEl.classList.remove('hidden');
      seedPillEl.textContent = `种子 ${gen.seed}`;
      seedPillEl.classList.remove('hidden');

      if (gen.guaranteed) {
        const ruleName = RULE_LABELS[gen.maxRule] || gen.maxRule;
        verifyStatusEl.textContent =
          `✓ 已通过 100% 无猜逻辑验证 · 耗时 ${gen.timeMs} ms (${gen.attempts} 次校验) · 最高推理: ${ruleName}`;
        verifyStatusEl.className = 'verify-status';
      } else {
        verifyStatusEl.textContent =
          `⚠ 当前自定义密度极高，已选用最优可解棋盘 (${gen.timeMs} ms)`;
        verifyStatusEl.className = 'verify-status warn';
      }

      revealCell(idx, true, false);
      startTimer();
      updateHUD();
      updateUndoButton();
    }, showOverlay ? 20 : 0);
  }

  // --- Core Gameplay Actions ---
  function revealCell(idx, playAudio = true, recordUndo = false) {
    if (status !== 'playing') return;
    if (state[idx] !== 0 && state[idx] !== 3) return;

    if (recordUndo) {
      pushUndoSnapshot();
      clickCount++;
    }

    clearHints();

    if (mines[idx]) {
      triggerLoss(idx);
      return;
    }

    let openedThisMove = 0;
    const queue = [idx];
    while (queue.length > 0) {
      const cur = queue.pop();
      if (state[cur] !== 0 && state[cur] !== 3) continue;
      state[cur] = 1;
      revealedCount++;
      openedThisMove++;

      const val = nums[cur];
      const el = cellEls[cur];
      el.className = 'cell revealed just-revealed' + (val > 0 ? ` has-number n${val}` : '');
      el.textContent = val > 0 ? String(val) : '';

      if (val === 0) {
        const nb = neighbors[cur];
        for (let j = 0; j < nb.length; j++) {
          if (state[nb[j]] === 0 || state[nb[j]] === 3) queue.push(nb[j]);
        }
      }
    }

    updateHUD();
    refreshNumberFocus();
    const won = checkWin();
    if (!won && playAudio && FX) {
      if (openedThisMove >= 6) FX.playCascade();
      else FX.playReveal();
    }
  }

  function toggleFlag(idx, recordUndo = false) {
    if (status !== 'playing') return;
    if (state[idx] === 1) return;

    if (recordUndo) {
      pushUndoSnapshot();
      clickCount++;
    }

    clearHints();
    const el = cellEls[idx];
    if (state[idx] === 2) {
      state[idx] = 0;
      flaggedCount--;
      el.className = 'cell closed';
      el.textContent = '';
      if (FX) FX.playUnflag();
    } else {
      state[idx] = 2;
      flaggedCount++;
      el.className = 'cell closed flagged';
      el.textContent = '🚩';
      if (FX) FX.playFlag();
    }
    updateHUD();
    refreshNumberFocus();
  }

  function toggleQuestion(idx, recordUndo = false) {
    if (status !== 'playing') return;
    if (state[idx] === 1) return;

    if (recordUndo) {
      pushUndoSnapshot();
      clickCount++;
    }

    clearHints();
    const el = cellEls[idx];
    if (state[idx] === 3) {
      state[idx] = 0;
      el.className = 'cell closed';
      el.textContent = '';
      if (FX) FX.playUnflag();
    } else {
      if (state[idx] === 2) flaggedCount--;
      state[idx] = 3;
      el.className = 'cell closed question';
      el.textContent = '❓';
      if (FX) FX.playFlag();
    }
    updateHUD();
    refreshNumberFocus();
  }

  function cycleRightClickMark(idx) {
    if (status !== 'playing' || state[idx] === 1) return;
    pushUndoSnapshot();
    clickCount++;
    clearHints();
    const el = cellEls[idx];
    if (state[idx] === 0) {
      state[idx] = 2;
      flaggedCount++;
      el.className = 'cell closed flagged';
      el.textContent = '🚩';
      if (FX) FX.playFlag();
    } else if (state[idx] === 2) {
      flaggedCount--;
      state[idx] = 3;
      el.className = 'cell closed question';
      el.textContent = '❓';
      if (FX) FX.playFlag();
    } else if (state[idx] === 3) {
      state[idx] = 0;
      el.className = 'cell closed';
      el.textContent = '';
      if (FX) FX.playUnflag();
    }
    updateHUD();
    refreshNumberFocus();
  }

  function chordCell(idx) {
    if (status !== 'playing') return false;
    if (state[idx] !== 1) return false;
    const val = nums[idx];
    if (val <= 0) return false;

    const nb = neighbors[idx];
    let adjFlags = 0;
    const closedNb = [];
    for (let j = 0; j < nb.length; j++) {
      const ni = nb[j];
      if (state[ni] === 2) adjFlags++;
      else if (state[ni] === 0 || state[ni] === 3) closedNb.push(ni);
    }

    if (adjFlags !== val || closedNb.length === 0) return false;

    pushUndoSnapshot();
    clearNumberFocus();
    clickCount++;
    const beforeRev = revealedCount;
    for (let j = 0; j < closedNb.length; j++) {
      if (status !== 'playing') break;
      revealCell(closedNb[j], false, false);
    }
    if (status === 'playing' && FX) {
      const delta = revealedCount - beforeRev;
      if (delta >= 6) FX.playCascade();
      else if (delta > 0) FX.playReveal();
    }
    return true;
  }

  function checkWin() {
    const targetSafe = rows * cols - totalMines;
    if (revealedCount === targetSafe) {
      status = 'won';
      stopTimer();
      faceEmoji.textContent = '😎';
      clearHints();
      clearNumberFocus();
      updateUndoButton();

      for (let i = 0; i < mines.length; i++) {
        if (mines[i] && state[i] !== 2) {
          state[i] = 2;
          flaggedCount++;
          cellEls[i].className = 'cell closed flagged';
          cellEls[i].textContent = '🚩';
        }
      }
      updateHUD();

      const preciseSec = Math.max(0.1, (performance.now() - startTimeMs) / 1000);
      const bbbv = lastGenInfo ? lastGenInfo.bbbv : 0;
      const bbbvPerSec = bbbv > 0 ? (bbbv / preciseSec) : 0;
      const efficiency = clickCount > 0 && bbbv > 0 ? Math.min(100, Math.round((bbbv / clickCount) * 100)) : 100;

      recordGameResult(true, bbbvPerSec);
      if (FX) {
        FX.playWin();
        FX.launchConfetti();
      }

      const assistList = [];
      if (usedHintInGame) assistList.push('提示');
      if (usedUndoInGame) assistList.push('撤回');
      const hintNote = assistList.length > 0 ? `（使用过${assistList.join('/')}）` : '（纯独立推理）';
      showBanner(
        `🎉 恭喜通关！用时 ${preciseSec.toFixed(1)}s · 3BV ${bbbv} · 速度 ${bbbvPerSec.toFixed(2)} 3BV/s · 效率 ${efficiency}% ${hintNote}`,
        'win'
      );
      return true;
    }
    return false;
  }

  function triggerLoss(explodedIdx) {
    status = 'lost';
    pauseTimer();
    faceEmoji.textContent = '😵';
    clearHints();
    clearNumberFocus();

    for (let i = 0; i < mines.length; i++) {
      const el = cellEls[i];
      if (i === explodedIdx) {
        el.className = 'cell mine-exploded';
        el.textContent = '💥';
      } else if (mines[i] && state[i] !== 2) {
        el.className = 'cell mine-revealed';
        el.textContent = '💣';
      } else if (!mines[i] && state[i] === 2) {
        el.className = 'cell wrong-flag';
        el.textContent = '🚩';
      }
    }

    if (FX) FX.playLose();
    recordGameResult(false, 0);
    updateUndoButton();
    showBanner(
      '💥 不小心踩到雷了！点击右侧「撤回一步」可立即回到踩雷前继续推理。',
      'lose',
      undoStack.length > 0 ? { type: 'undo' } : null
    );
  }

  // --- Logical Hint with Visual Clue Attribution ---
  function requestHint() {
    if (status === 'idle') {
      showBanner('💡 点击棋盘上的任意格子即可安全开局（保证首击翻开一片安全区）。', 'info');
      return;
    }
    if (status !== 'playing') return;

    clearHints();

    // Check for misplaced flags first
    const wrongFlags = [];
    for (let i = 0; i < state.length; i++) {
      if (state[i] === 2 && !mines[i]) wrongFlags.push(i);
    }
    if (wrongFlags.length > 0) {
      usedHintInGame = true;
      const badIdx = wrongFlags[0];
      cellEls[badIdx].classList.add('hint-mine');
      hintCells.push(badIdx);
      if (FX) FX.playHint();
      showBanner(
        `⚠️ 发现 ${wrongFlags.length} 处标错的旗子！已高亮其中一格，请先取消误标。`,
        'warn',
        { type: 'unflag', idx: badIdx }
      );
      return;
    }

    const visibleNums = new Int8Array(rows * cols).fill(-1);
    const solverState = new Uint8Array(state.length);
    for (let i = 0; i < state.length; i++) {
      if (state[i] === 1) visibleNums[i] = nums[i];
      solverState[i] = state[i] === 3 ? 0 : state[i];
    }

    const ded = Solver.findDeduction(rows, cols, totalMines, visibleNums, solverState, neighbors, 24);
    if (!ded) {
      showBanner('🤔 当前未找到直接提示，请检查是否有遗漏的数字约束。', 'warn');
      return;
    }

    usedHintInGame = true;
    if (FX) FX.playHint();

    // Highlight clue source cells in blue
    if (ded.sources && ded.sources.length > 0) {
      for (let i = 0; i < ded.sources.length; i++) {
        const sIdx = ded.sources[i];
        cellEls[sIdx].classList.add('hint-source');
        hintCells.push(sIdx);
      }
    }

    if (ded.safe.length > 0) {
      const target = ded.safe[0];
      cellEls[target].classList.add('hint-safe');
      hintCells.push(target);
      const r = Math.floor(target / cols) + 1;
      const c = (target % cols) + 1;
      showBanner(
        `💡 绿色格 (${r}行,${c}列) 100% 安全！依据：${ded.reason}`,
        'info',
        { type: 'safe', idx: target }
      );
    } else if (ded.mines.length > 0) {
      const target = ded.mines[0];
      cellEls[target].classList.add('hint-mine');
      hintCells.push(target);
      const r = Math.floor(target / cols) + 1;
      const c = (target % cols) + 1;
      showBanner(
        `💡 橙色格 (${r}行,${c}列) 100% 是雷！依据：${ded.reason}`,
        'warn',
        { type: 'mine', idx: target }
      );
    }
  }

  function applyPendingHint() {
    if (!pendingHintAction) return;
    if (pendingHintAction.type === 'undo') {
      undoLastStep();
      return;
    }
    if (status !== 'playing') return;
    const { type, idx } = pendingHintAction;
    clearHints();
    hideBanner();
    if (type === 'safe') {
      revealCell(idx, true, true);
    } else if (type === 'mine' && (state[idx] === 0 || state[idx] === 3)) {
      toggleFlag(idx, true);
    } else if (type === 'unflag' && state[idx] === 2) {
      toggleFlag(idx, true);
    }
  }

  // --- Mouse & Touch Events on Board ---
  boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

  function previewChord(idx) {
    faceEmoji.textContent = '😮';
    const nb = neighbors[idx];
    for (let j = 0; j < nb.length; j++) {
      if (state[nb[j]] === 0 || state[nb[j]] === 3) {
        cellEls[nb[j]].classList.add('pressed');
        pressedCells.push(nb[j]);
      }
    }
  }

  boardEl.addEventListener('mousedown', (e) => {
    if (performance.now() < suppressMouseUntil) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    if (status !== 'idle' && status !== 'playing') return;

    const idx = Number(cell.dataset.idx);
    clearPressed();

    // Classic left+right simultaneous chord
    if (e.buttons === 3) {
      chordPrimed = true;
      if (state[idx] === 1 && nums[idx] > 0) previewChord(idx);
      return;
    }

    if (e.button === 0) {
      if (state[idx] === 0 && actionMode === 'dig') {
        faceEmoji.textContent = '😮';
        cell.classList.add('pressed');
        pressedCells.push(idx);
      } else if (state[idx] === 1 && nums[idx] > 0) {
        previewChord(idx);
      }
    } else if (e.button === 1 && state[idx] === 1 && nums[idx] > 0) {
      e.preventDefault();
      previewChord(idx);
    } else if (e.button === 2) {
      if (status === 'playing') {
        cycleRightClickMark(idx);
      }
    }
  });

  window.addEventListener('mouseup', () => {
    clearPressed();
  });

  boardEl.addEventListener('mouseup', (e) => {
    clearPressed();
    if (performance.now() < suppressMouseUntil) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    if (status !== 'idle' && status !== 'playing') return;

    const idx = Number(cell.dataset.idx);

    if (chordPrimed) {
      chordPrimed = false;
      if (status === 'playing' && state[idx] === 1) chordCell(idx);
      return;
    }

    if (e.button === 0) {
      if (status === 'idle') {
        lastRevTapIdx = -1;
        lastRevTapTime = 0;
        lastRevTapWasBlank = false;
        handleFirstClick(idx);
        return;
      }
      if (state[idx] === 1) {
        const now = performance.now();
        const isBlankCell = nums[idx] === 0;
        const isDoubleTap = isBlankCell
          ? (lastRevTapWasBlank && (now - lastRevTapTime) <= DOUBLE_TAP_MS)
          : (lastRevTapIdx === idx && (now - lastRevTapTime) <= DOUBLE_TAP_MS);

        if (isDoubleTap) {
          lastRevTapIdx = -1;
          lastRevTapTime = 0;
          lastRevTapWasBlank = false;
          toggleFlagMode(true);
          if (!isBlankCell && flagMode) {
            focusNumberScope(idx, false);
          }
          return;
        }

        lastRevTapIdx = idx;
        lastRevTapTime = now;
        lastRevTapWasBlank = isBlankCell;

        if (!isBlankCell) {
          const chorded = chordCell(idx);
          if (!chorded) {
            focusNumberScope(idx, true);
          }
        } else {
          clearNumberFocus();
        }
      } else {
        lastRevTapIdx = -1;
        lastRevTapTime = 0;
        lastRevTapWasBlank = false;
        if (actionMode === 'flag') {
          toggleFlag(idx, true);
        } else if (actionMode === 'question') {
          toggleQuestion(idx, true);
        } else if (state[idx] === 3) {
          // Semi-protected: first tap in Dig Mode removes '?' back to normal closed cell
          toggleQuestion(idx, true);
        } else {
          revealCell(idx, true, true);
        }
      }
    } else if (e.button === 1) {
      if (status === 'playing' && state[idx] === 1) {
        const chorded = chordCell(idx);
        if (!chorded) focusNumberScope(idx, true);
      }
    }
  });

  // Mobile long-press to flag
  boardEl.addEventListener('touchstart', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell || status !== 'playing') return;
    if (e.touches && e.touches.length > 1) return;
    const idx = Number(cell.dataset.idx);
    touchHandledLongPress = false;
    touchTimer = setTimeout(() => {
      touchHandledLongPress = true;
      if (state[idx] !== 1) {
        toggleFlag(idx, true);
        if (navigator.vibrate) navigator.vibrate(25);
      }
    }, 380);
  }, { passive: true });

  boardEl.addEventListener('touchmove', () => {
    if (touchTimer) { clearTimeout(touchTimer); touchTimer = null; }
  }, { passive: true });

  boardEl.addEventListener('touchend', (e) => {
    if (touchTimer) { clearTimeout(touchTimer); touchTimer = null; }
    if (touchHandledLongPress) {
      e.preventDefault();
      touchHandledLongPress = false;
    }
  });

  // Downward swipe gesture on Game Screen (Touch + Desktop Mouse Drag) -> Toggle Question Mode
  if (gameScreenEl) {
    gameScreenEl.addEventListener('touchstart', (e) => {
      if (status !== 'playing' && status !== 'idle') return;
      if (e.touches.length !== 1) {
        swipeTouchActive = false;
        return;
      }
      if (e.target.closest('input, .theme-menu, .modal')) {
        swipeTouchActive = false;
        return;
      }
      const t = e.touches[0];
      swipeTouchActive = true;
      swipeStartX = t.clientX;
      swipeStartY = t.clientY;
      swipeStartTime = performance.now();
      swipeStartScroll = (boardScrollEl ? boardScrollEl.scrollTop : 0) + window.scrollY;
    }, { passive: true });

    gameScreenEl.addEventListener('touchmove', (e) => {
      if (!swipeTouchActive || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - swipeStartX;
      const dy = t.clientY - swipeStartY;
      if (Math.hypot(dx, dy) > 12 && touchTimer) {
        clearTimeout(touchTimer);
        touchTimer = null;
      }
    }, { passive: true });

    gameScreenEl.addEventListener('touchend', (e) => {
      if (!swipeTouchActive) return;
      swipeTouchActive = false;
      if (!e.changedTouches || e.changedTouches.length === 0) return;

      const t = e.changedTouches[0];
      const dx = t.clientX - swipeStartX;
      const dy = t.clientY - swipeStartY;
      const dt = performance.now() - swipeStartTime;
      const endScroll = (boardScrollEl ? boardScrollEl.scrollTop : 0) + window.scrollY;

      if (
        dy >= SWIPE_DOWN_MIN_DY &&
        Math.abs(dy) > Math.abs(dx) * 1.4 &&
        dt <= SWIPE_MAX_MS &&
        Math.abs(endScroll - swipeStartScroll) < 16
      ) {
        suppressMouseUntil = performance.now() + 450;
        clearPressed();
        if (e.cancelable) e.preventDefault();
        toggleQuestionMode(true);
      }
    });

    // Desktop mouse downward drag support
    gameScreenEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (status !== 'playing' && status !== 'idle') return;
      if (e.target.closest('input, .theme-menu, .modal')) return;
      mouseDragActive = true;
      mouseDragStartX = e.clientX;
      mouseDragStartY = e.clientY;
      mouseDragStartTime = performance.now();
    });

    window.addEventListener('mouseup', (e) => {
      if (!mouseDragActive) return;
      mouseDragActive = false;
      if (e.button !== 0) return;
      const dx = e.clientX - mouseDragStartX;
      const dy = e.clientY - mouseDragStartY;
      const dt = performance.now() - mouseDragStartTime;
      if (
        dy >= SWIPE_DOWN_MIN_DY &&
        Math.abs(dy) > Math.abs(dx) * 1.4 &&
        dt <= SWIPE_MAX_MS
      ) {
        suppressMouseUntil = performance.now() + 250;
        clearPressed();
        toggleQuestionMode(true);
      }
    }, true);
  }

  boardEl.addEventListener('mousemove', (e) => {
    const cell = e.target.closest('.cell');
    hoveredIdx = cell ? Number(cell.dataset.idx) : -1;
  });

  boardEl.addEventListener('mouseleave', () => {
    hoveredIdx = -1;
    clearPressed();
  });

  // --- Keyboard Shortcuts ---
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (!statsModal.classList.contains('hidden')) {
      if (e.key === 'Escape') statsModal.classList.add('hidden');
      return;
    }
    if (!seedModal.classList.contains('hidden')) {
      if (e.key === 'Escape') seedModal.classList.add('hidden');
      return;
    }

    if (e.key === 'Escape') {
      closeThemeMenu();
      clearNumberFocus();
      return;
    }

    // Ignore in-game hotkeys while on the Start Screen
    if (startScreenEl && !startScreenEl.classList.contains('hidden')) {
      return;
    }

    if (e.key === 'z' || e.key === 'Z') {
      e.preventDefault();
      undoLastStep();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      initGame(currentDiff, currentDiff === 'custom' ? { rows, cols, mines: totalMines } : null);
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      requestHint();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFlagMode(true);
    } else if (e.key === 'q' || e.key === 'Q') {
      e.preventDefault();
      toggleQuestionMode(true);
    } else if (e.code === 'Space' && hoveredIdx >= 0 && status === 'playing') {
      e.preventDefault();
      if (state[hoveredIdx] === 1) {
        chordCell(hoveredIdx);
      } else {
        toggleFlag(hoveredIdx, true);
      }
    }
  });

  // --- Controls Wiring ---
  function setActionMode(nextMode, showFeedback = true) {
    const valid = ['dig', 'flag', 'question'].includes(nextMode) ? nextMode : 'dig';
    actionMode = valid;
    flagMode = (valid === 'flag');

    if (btnFlagMode) {
      btnFlagMode.textContent = valid === 'flag' ? '🚩 插旗: 开' : '🚩 插旗: 关';
      btnFlagMode.setAttribute('aria-pressed', String(valid === 'flag'));
      btnFlagMode.classList.toggle('active-mode', valid === 'flag');
    }
    if (btnQuestionMode) {
      btnQuestionMode.textContent = valid === 'question' ? '❓ 问号: 开' : '❓ 问号: 关';
      btnQuestionMode.setAttribute('aria-pressed', String(valid === 'question'));
      btnQuestionMode.classList.toggle('active-question', valid === 'question');
    }
    if (boardWrapperEl) {
      boardWrapperEl.classList.toggle('flag-mode-on', valid === 'flag');
      boardWrapperEl.classList.toggle('question-mode-on', valid === 'question');
    }

    if (showFeedback) {
      if (valid === 'flag') {
        showCustomToast('🚩 插旗模式：已开启', 'flag-on');
        if (FX) FX.playFlag();
      } else if (valid === 'question') {
        showCustomToast('❓ 问号模式：已开启', 'question-on');
        if (FX) FX.playHint();
      } else {
        showCustomToast('⛏️ 翻开模式：已开启', 'flag-off');
        if (FX) FX.playUnflag();
      }
      if (navigator.vibrate) navigator.vibrate(20);
    }
  }

  function toggleFlagMode(showFeedback = true) {
    setActionMode(actionMode === 'flag' ? 'dig' : 'flag', showFeedback);
  }

  function toggleQuestionMode(showFeedback = true) {
    setActionMode(actionMode === 'question' ? 'dig' : 'question', showFeedback);
  }

  // Double-tap / double-click on empty area outside controls & cells to toggle Flag Mode
  if (gameScreenEl) {
    gameScreenEl.addEventListener('click', (e) => {
      if (performance.now() < suppressMouseUntil) return;
      if (status !== 'playing' && status !== 'idle') return;
      if (e.target.closest('button, input, label, a, .cell, .theme-menu, .modal, .hint-banner, .zoom-group')) {
        return;
      }
      const now = performance.now();
      if ((now - lastOutsideBlankTapTime) <= DOUBLE_TAP_MS) {
        lastOutsideBlankTapTime = 0;
        toggleFlagMode(true);
      } else {
        lastOutsideBlankTapTime = now;
      }
    });
  }

  diffTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const diff = tab.dataset.diff;
      diffTabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      if (diff === 'custom') {
        customPanel.classList.remove('hidden');
        updateCustomDensity();
      } else {
        customPanel.classList.add('hidden');
        initGame(diff);
      }
    });
  });

  function updateCustomDensity() {
    const r = Math.max(6, Math.min(24, parseInt(customRowsInput.value, 10) || 12));
    const c = Math.max(6, Math.min(36, parseInt(customColsInput.value, 10) || 16));
    const maxRecommended = Math.max(1, Math.floor(r * c * 0.25));
    const maxHard = Math.max(1, r * c - 9);
    customMinesInput.max = String(maxHard);
    let m = parseInt(customMinesInput.value, 10) || 1;
    if (m > maxHard) m = maxHard;
    const density = ((m / (r * c)) * 100).toFixed(1);
    customDensityEl.textContent = `密度: ${density}%`;
    customDensityEl.classList.toggle('warn', m > maxRecommended);
  }

  customRowsInput.addEventListener('input', updateCustomDensity);
  customColsInput.addEventListener('input', updateCustomDensity);
  customMinesInput.addEventListener('input', updateCustomDensity);

  customApplyBtn.addEventListener('click', () => {
    const r = Math.max(6, Math.min(24, parseInt(customRowsInput.value, 10) || 12));
    const c = Math.max(6, Math.min(36, parseInt(customColsInput.value, 10) || 16));
    const maxHard = Math.max(1, r * c - 9);
    const m = Math.max(1, Math.min(maxHard, parseInt(customMinesInput.value, 10) || 10));
    customRowsInput.value = String(r);
    customColsInput.value = String(c);
    customMinesInput.value = String(m);
    updateCustomDensity();
    initGame('custom', { rows: r, cols: c, mines: m });
  });

  faceBtn.addEventListener('click', () => {
    initGame(currentDiff, currentDiff === 'custom' ? { rows, cols, mines: totalMines } : null);
  });

  if (btnUndo) btnUndo.addEventListener('click', undoLastStep);
  btnHint.addEventListener('click', requestHint);
  btnApplyHint.addEventListener('click', applyPendingHint);
  btnFlagMode.addEventListener('click', () => toggleFlagMode(true));
  if (btnQuestionMode) btnQuestionMode.addEventListener('click', () => toggleQuestionMode(true));
  btnReplay.addEventListener('click', replayCurrentBoard);
  if (btnZoomIn) btnZoomIn.addEventListener('click', () => adjustZoom(4));
  if (btnZoomOut) btnZoomOut.addEventListener('click', () => adjustZoom(-4));
  if (zoomValueEl) zoomValueEl.addEventListener('click', resetZoom);
  hintClose.addEventListener('click', () => { clearHints(); hideBanner(); });

  btnTheme.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = themeMenu.classList.toggle('hidden');
    btnTheme.setAttribute('aria-expanded', String(!isHidden));
  });

  themeOptions.forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      applyTheme(opt.dataset.theme);
      closeThemeMenu();
    });
  });

  bgOptions.forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      applyBackground(opt.dataset.bgChoice);
      closeThemeMenu();
    });
  });

  document.addEventListener('click', (e) => {
    if (!themeMenu.classList.contains('hidden') && !e.target.closest('.theme-picker-wrap')) {
      closeThemeMenu();
    }
  });

  function handleToggleSound() {
    const muted = FX ? !FX.isMuted() : true;
    applySound(muted);
    if (!muted && FX) FX.playReveal();
  }

  btnSound.addEventListener('click', handleToggleSound);
  if (startBtnSound) startBtnSound.addEventListener('click', handleToggleSound);

  // Seed pill copy
  seedPillEl.addEventListener('click', () => {
    const code = (lastGenInfo && lastGenInfo.seed) || customFixedSeed;
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => {
        const orig = seedPillEl.textContent;
        seedPillEl.textContent = '✓ 已复制';
        setTimeout(() => { seedPillEl.textContent = orig; }, 1200);
      }).catch(() => {});
    }
  });

  // Seed modal
  function openSeedModal() {
    seedInput.value = customFixedSeed || (lastGenInfo ? lastGenInfo.seed : '');
    seedCurrentInfo.textContent = lastGenInfo
      ? `当前棋盘种子：${lastGenInfo.seed}（3BV: ${lastGenInfo.bbbv}）`
      : '尚未开局，可输入种子码锁定下一局棋盘。';
    seedModal.classList.remove('hidden');
    seedInput.focus();
  }

  btnSeed.addEventListener('click', openSeedModal);
  seedClose.addEventListener('click', () => seedModal.classList.add('hidden'));
  seedModal.addEventListener('click', (e) => {
    if (e.target === seedModal) seedModal.classList.add('hidden');
  });
  btnSeedRandom.addEventListener('click', () => {
    seedInput.value = Solver.randomSeedCode(6);
  });
  btnSeedClear.addEventListener('click', () => {
    customFixedSeed = '';
    seedInput.value = '';
    seedModal.classList.add('hidden');
    initGame(currentDiff, currentDiff === 'custom' ? { rows, cols, mines: totalMines } : null);
  });
  btnSeedApply.addEventListener('click', () => {
    const val = seedInput.value.trim().toUpperCase();
    customFixedSeed = val;
    seedModal.classList.add('hidden');
    initGame(currentDiff, currentDiff === 'custom' ? { rows, cols, mines: totalMines } : null);
  });

  // Stats modal
  function openStatsModal() {
    renderStatsModal();
    statsModal.classList.remove('hidden');
  }

  btnStats.addEventListener('click', openStatsModal);
  if (startBtnStats) startBtnStats.addEventListener('click', openStatsModal);
  statsClose.addEventListener('click', () => statsModal.classList.add('hidden'));
  statsOk.addEventListener('click', () => statsModal.classList.add('hidden'));
  statsModal.addEventListener('click', (e) => {
    if (e.target === statsModal) statsModal.classList.add('hidden');
  });
  btnResetStats.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.stats);
    renderStatsModal();
    refreshStartBestBadges();
  });

  // --- Start Screen Wiring ---
  function refreshStartBestBadges() {
    const stats = loadStats();
    for (const key of ['beginner', 'intermediate', 'expert']) {
      const el = startBestEls[key];
      if (!el) continue;
      const entry = stats[key];
      el.textContent = (entry && entry.best !== null) ? `最快 ${entry.best}s` : '最快 --';
    }
  }

  function updateStartCustomDensity() {
    const r = Math.max(6, Math.min(24, parseInt(startCustomRows.value, 10) || 12));
    const c = Math.max(6, Math.min(36, parseInt(startCustomCols.value, 10) || 16));
    const maxRecommended = Math.max(1, Math.floor(r * c * 0.25));
    const maxHard = Math.max(1, r * c - 9);
    startCustomMines.max = String(maxHard);
    let m = parseInt(startCustomMines.value, 10) || 1;
    if (m > maxHard) m = maxHard;
    const density = ((m / (r * c)) * 100).toFixed(1);
    startCustomDensity.textContent = `密度: ${density}%`;
    startCustomDensity.classList.toggle('warn', m > maxRecommended);
    if (startCustomSpec) {
      startCustomSpec.textContent = `${r} × ${c} · ${m} 雷`;
    }
  }

  function selectStartDifficulty(diff) {
    const valid = ['beginner', 'intermediate', 'expert', 'custom'].includes(diff) ? diff : 'beginner';
    selectedStartDiff = valid;
    startDiffCards.forEach((card) => {
      card.classList.toggle('active', card.dataset.startDiff === valid);
    });
    if (startCustomBox) {
      startCustomBox.classList.toggle('hidden', valid !== 'custom');
    }
    if (valid === 'custom') {
      updateStartCustomDensity();
    }
    localStorage.setItem(STORAGE_KEYS.lastDiff, valid);
  }

  function openStartScreen() {
    pauseTimer();
    closeThemeMenu();
    refreshStartBestBadges();
    if (btnResumeGame) {
      btnResumeGame.classList.toggle('hidden', status !== 'playing');
    }
    gameScreenEl.classList.add('hidden');
    startScreenEl.classList.remove('hidden');
  }

  function startNewGameFromMenu() {
    const diff = selectedStartDiff;
    startScreenEl.classList.add('hidden');
    gameScreenEl.classList.remove('hidden');

    // Sync in-game difficulty tabs
    diffTabs.forEach((tab) => {
      const active = tab.dataset.diff === diff;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    if (diff === 'custom') {
      const r = Math.max(6, Math.min(24, parseInt(startCustomRows.value, 10) || 12));
      const c = Math.max(6, Math.min(36, parseInt(startCustomCols.value, 10) || 16));
      const maxHard = Math.max(1, r * c - 9);
      const m = Math.max(1, Math.min(maxHard, parseInt(startCustomMines.value, 10) || 10));
      customRowsInput.value = String(r);
      customColsInput.value = String(c);
      customMinesInput.value = String(m);
      customPanel.classList.remove('hidden');
      updateCustomDensity();
      initGame('custom', { rows: r, cols: c, mines: m });
    } else {
      customPanel.classList.add('hidden');
      initGame(diff);
    }
    if (FX) FX.playReveal();
  }

  function resumeExistingGame() {
    startScreenEl.classList.add('hidden');
    gameScreenEl.classList.remove('hidden');
    computeCellSize();
    resumeTimer();
  }

  startDiffCards.forEach((card) => {
    card.addEventListener('click', () => {
      selectStartDifficulty(card.dataset.startDiff);
    });
  });

  if (startCustomRows) startCustomRows.addEventListener('input', updateStartCustomDensity);
  if (startCustomCols) startCustomCols.addEventListener('input', updateStartCustomDensity);
  if (startCustomMines) startCustomMines.addEventListener('input', updateStartCustomDensity);

  bgCards.forEach((card) => {
    card.addEventListener('click', () => {
      const choice = card.dataset.bgChoice;
      if (choice === 'photo') {
        bgFileInput.click();
      } else {
        applyBackground(choice);
      }
    });
  });

  if (bgFileInput) {
    bgFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleCustomPhotoFile(file);
      bgFileInput.value = '';
    });
  }

  startThemePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      applyTheme(pill.dataset.theme);
    });
  });

  if (btnStartPlay) btnStartPlay.addEventListener('click', startNewGameFromMenu);
  if (btnResumeGame) btnResumeGame.addEventListener('click', resumeExistingGame);
  if (btnHome) btnHome.addEventListener('click', openStartScreen);

  window.addEventListener('resize', () => {
    if (!gameScreenEl.classList.contains('hidden')) {
      computeCellSize();
    }
  });

  // Boot onto Start Screen
  initTheme();
  initBackground();
  initSound();
  initCellSize();
  const savedDiff = localStorage.getItem(STORAGE_KEYS.lastDiff);
  selectStartDifficulty(savedDiff || 'beginner');
  refreshStartBestBadges();
})();
