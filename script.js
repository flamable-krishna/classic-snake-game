/**
 * SNAKE — Retro Classic
 * A classic Nokia-inspired snake game built with Canvas.
 * Features: smooth grid movement, increasing difficulty, local high score,
 * pause/resume, keyboard + touch + swipe controls, and Web Audio sound effects.
 */
(() => {
  'use strict';

  // --------------------------------------------------
  // DOM
  // --------------------------------------------------
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const highScoreEl = document.getElementById('highScore');

  const startOverlay = document.getElementById('startOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');

  const startBtn = document.getElementById('startBtn');
  const resumeBtn = document.getElementById('resumeBtn');
  const restartBtn = document.getElementById('restartBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const pauseBtnIcon = document.getElementById('pauseBtnIcon');
  const pauseBtnLabel = document.getElementById('pauseBtnLabel');
  const restartTopBtn = document.getElementById('restartTopBtn');
  const soundBtn = document.getElementById('soundBtn');
  const soundIcon = document.getElementById('soundIcon');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const fullscreenIcon = document.getElementById('fullscreenIcon');
  const gameShell = document.querySelector('.game-shell');

  const finalScoreEl = document.getElementById('finalScore');
  const finalHighScoreEl = document.getElementById('finalHighScore');
  const newRecordBadge = document.getElementById('newRecordBadge');
  const gameOverMessage = document.getElementById('gameOverMessage');

  const statusLed = document.getElementById('statusLed');
  const statusText = document.getElementById('statusText');

  // D-pad buttons
  const dpad = {
    up: document.getElementById('btnUp'),
    down: document.getElementById('btnDown'),
    left: document.getElementById('btnLeft'),
    right: document.getElementById('btnRight'),
  };

  // --------------------------------------------------
  // CONFIG
  // --------------------------------------------------
  const GRID_SIZE = 24; // 24x24 cells
  const CELL = canvas.width / GRID_SIZE; // 20px per cell at 480px canvas
  const BASE_SPEED = 150; // ms per tick (level 1)
  const MIN_SPEED = 70;   // fastest speed cap
  const SPEED_STEP = 5;   // ms faster per level
  const POINTS_PER_FOOD = 10;
  const LEVEL_UP_EVERY = 5; // foods per level
  const HIGH_SCORE_KEY = 'snakeHighScore_v1';

  // Colors (match CSS palette)
  const COLORS = {
    bg: '#0a120a',
    grid: '#111c11',
    gridAlt: '#0f1a0f',
    snake: '#7ed957',
    snakeHead: '#b4ff72',
    snakeHeadInner: '#d7ffad',
    snakeEye: '#142610',
    snakeBodyDark: '#4fa335',
    food: '#ff4d4d',
    foodGlow: 'rgba(255, 77, 77, 0.35)',
    foodInner: '#ff8a80',
  };

  // --------------------------------------------------
  // STATE
  // --------------------------------------------------
  let snake = [];
  let direction = { x: 1, y: 0 };
  let nextDirection = { x: 1, y: 0 };
  let food = { x: 0, y: 0 };
  let score = 0;
  let highScore = loadHighScore();
  let level = 1;
  let foodsEaten = 0;
  let gameState = 'idle'; // 'idle' | 'running' | 'paused' | 'gameover'
  let tickTimer = null;
  let lastRenderTime = 0;
  let soundEnabled = true;
  let audioCtx = null;
  let newHighScoreAchieved = false;

  // --------------------------------------------------
  // UTILITIES
  // --------------------------------------------------
  function loadHighScore() {
    try {
      const raw = localStorage.getItem(HIGH_SCORE_KEY);
      const val = parseInt(raw, 10);
      return Number.isFinite(val) && val >= 0 ? val : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(value));
    } catch (e) {
      // localStorage may be unavailable (private mode, etc.) — fail silently
    }
  }

  function getSpeed() {
    return Math.max(MIN_SPEED, BASE_SPEED - (level - 1) * SPEED_STEP);
  }

  function randomInt(max) {
    return Math.floor(Math.random() * max);
  }

  function pointKey(p) {
    return p.x + ',' + p.y;
  }

  function isSameDirection(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function isOpposite(a, b) {
    return a.x === -b.x && a.y === -b.y;
  }

  // --------------------------------------------------
  // AUDIO (Web Audio API — no external files)
  // --------------------------------------------------
  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone({ freq = 440, duration = 0.1, type = 'square', volume = 0.12, slideTo = null, attack = 0.005, release = 0.04 }) {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + release);
  }

  function playEatSound() {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Two-note chirp
    const osc1 = audioCtx.createOscillator();
    const g1 = audioCtx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(440, now);
    osc1.frequency.setValueAtTime(660, now + 0.06);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc1.connect(g1);
    g1.connect(audioCtx.destination);
    osc1.start(now);
    osc1.stop(now + 0.16);

    const osc2 = audioCtx.createOscillator();
    const g2 = audioCtx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(880, now + 0.06);
    g2.gain.setValueAtTime(0.0001, now + 0.06);
    g2.gain.exponentialRampToValueAtTime(0.09, now + 0.07);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc2.connect(g2);
    g2.connect(audioCtx.destination);
    osc2.start(now + 0.06);
    osc2.stop(now + 0.18);
  }

  function playGameOverSound() {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const notes = [280, 220, 160, 110];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const start = now + i * 0.1;
      const dur = 0.16;
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.7), start + dur);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  function playStartSound() {
    playTone({ freq: 330, duration: 0.08, type: 'square', volume: 0.08 });
    setTimeout(() => playTone({ freq: 440, duration: 0.08, type: 'square', volume: 0.08 }), 70);
    setTimeout(() => playTone({ freq: 660, duration: 0.12, type: 'square', volume: 0.09 }), 140);
  }

  function playPauseSound() {
    playTone({ freq: 440, duration: 0.06, type: 'square', volume: 0.07 });
    setTimeout(() => playTone({ freq: 330, duration: 0.08, type: 'square', volume: 0.07 }), 60);
  }

  function playResumeSound() {
    playTone({ freq: 330, duration: 0.06, type: 'square', volume: 0.07 });
    setTimeout(() => playTone({ freq: 440, duration: 0.08, type: 'square', volume: 0.07 }), 60);
  }
  // --------------------------------------------------
  // GAME SETUP
  // --------------------------------------------------
  function createInitialSnake() {
    const startX = Math.floor(GRID_SIZE / 2) - 1;
    const startY = Math.floor(GRID_SIZE / 2);
    // Head is first element (index 0)
    return [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
    ];
  }

  function placeFood() {
    const occupied = new Set(snake.map(pointKey));
    const free = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const key = x + ',' + y;
        if (!occupied.has(key)) {
          free.push({ x, y });
        }
      }
    }
    if (free.length === 0) {
      // Board full — player wins! Treat as a win state by resetting food off-board
      // but in practice this is extremely rare. We'll just place at 0,0.
      food = { x: 0, y: 0 };
      return;
    }
    food = free[randomInt(free.length)];
  }

  function resetGameState() {
    snake = createInitialSnake();
    direction = { x: 1, y: 0 };
    nextDirection = { x: 1, y: 0 };
    score = 0;
    level = 1;
    foodsEaten = 0;
    newHighScoreAchieved = false;
    placeFood();
    updateScoreboard();
  }

  function updateScoreboard() {
    scoreEl.textContent = String(score);
    levelEl.textContent = String(level);
    highScoreEl.textContent = String(highScore);
  }

  function setStatus(text, ledClass) {
    statusText.textContent = text;
    statusLed.className = 'led ' + (ledClass || '');
  }

  function showOverlay(el) {
    [startOverlay, pauseOverlay, gameOverOverlay].forEach(o => {
      if (o === el) o.classList.remove('overlay-hidden');
      else o.classList.add('overlay-hidden');
    });
  }

  function hideAllOverlays() {
    [startOverlay, pauseOverlay, gameOverOverlay].forEach(o => o.classList.add('overlay-hidden'));
  }

  function updatePauseButton() {
    if (gameState === 'paused') {
      pauseBtnIcon.textContent = '▶';
      pauseBtnLabel.textContent = 'RESUME';
      pauseBtn.setAttribute('aria-label', 'Resume game');
    } else {
      pauseBtnIcon.textContent = '⏸';
      pauseBtnLabel.textContent = 'PAUSE';
      pauseBtn.setAttribute('aria-label', 'Pause game');
    }
  }

  function syncUI() {
    updatePauseButton();
    pauseBtn.disabled = !(gameState === 'running' || gameState === 'paused');

    if (gameState === 'idle') {
      setStatus('READY', '');
      showOverlay(startOverlay);
    } else if (gameState === 'running') {
      setStatus('PLAYING', 'on');
      hideAllOverlays();
    } else if (gameState === 'paused') {
      setStatus('PAUSED', 'paused');
      showOverlay(pauseOverlay);
    } else if (gameState === 'gameover') {
      setStatus('GAME OVER', 'dead');
      showOverlay(gameOverOverlay);
    }
  }

  // --------------------------------------------------
  // GAME LOOP
  // --------------------------------------------------
  function stopLoop() {
    if (tickTimer !== null) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function startLoop() {
    stopLoop();
    tickTimer = setInterval(tick, getSpeed());
  }

  function restartLoopWithNewSpeed() {
    if (gameState === 'running') {
      startLoop();
    }
  }

  function tick() {
    if (gameState !== 'running') return;

    // Apply buffered direction (prevents reversing into self within same tick)
    direction = { x: nextDirection.x, y: nextDirection.y };

    const head = snake[0];
    const newHead = {
      x: head.x + direction.x,
      y: head.y + direction.y,
    };

    // Wall collision
    if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
      endGame('You hit the wall!');
      return;
    }

    // Self collision (check against all segments; tail will move unless we eat)
    const willEat = newHead.x === food.x && newHead.y === food.y;
    const bodyToCheck = willEat ? snake : snake.slice(0, -1);
    for (let i = 0; i < bodyToCheck.length; i++) {
      if (bodyToCheck[i].x === newHead.x && bodyToCheck[i].y === newHead.y) {
        endGame('You ran into yourself!');
        return;
      }
    }

    // Move snake
    snake.unshift(newHead);

    if (willEat) {
      handleEat();
    } else {
      snake.pop();
    }

    draw();
  }

  function handleEat() {
    score += POINTS_PER_FOOD;
    foodsEaten += 1;

    // Level up every N foods
    const newLevel = Math.floor(foodsEaten / LEVEL_UP_EVERY) + 1;
    if (newLevel > level) {
      level = newLevel;
      restartLoopWithNewSpeed();
    }

    // High score
    if (score > highScore) {
      highScore = score;
      newHighScoreAchieved = true;
      saveHighScore(highScore);
    }

    updateScoreboard();
    placeFood();
    playEatSound();
  }

  function endGame(reason) {
    stopLoop();
    gameState = 'gameover';

    finalScoreEl.textContent = String(score);
    finalHighScoreEl.textContent = String(highScore);
    gameOverMessage.textContent = reason;

    if (newHighScoreAchieved && score > 0) {
      newRecordBadge.classList.add('show');
    } else {
      newRecordBadge.classList.remove('show');
    }

    playGameOverSound();
    draw();
    syncUI();
  }
  // --------------------------------------------------
  // CONTROLS / ACTIONS
  // --------------------------------------------------
  function startGame() {
    ensureAudio();
    resetGameState();
    gameState = 'running';
    syncUI();
    draw();
    startLoop();
    playStartSound();
  }

  function pauseGame() {
    if (gameState !== 'running') return;
    gameState = 'paused';
    stopLoop();
    syncUI();
    draw(); // draw dimmed frame
    playPauseSound();
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    ensureAudio();
    gameState = 'running';
    syncUI();
    draw();
    startLoop();
    playResumeSound();
  }

  function togglePause() {
    if (gameState === 'running') {
      pauseGame();
    } else if (gameState === 'paused') {
      resumeGame();
    }
  }

  function restartGame() {
    ensureAudio();
    stopLoop();
    resetGameState();
    gameState = 'running';
    syncUI();
    draw();
    startLoop();
    playStartSound();
  }

  function handleRestartAction() {
    // Works from any state
    if (gameState === 'idle') {
      startGame();
    } else {
      restartGame();
    }
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
    soundBtn.title = soundEnabled ? 'Mute sound' : 'Enable sound';
    soundBtn.setAttribute('aria-label', soundEnabled ? 'Mute sound' : 'Enable sound');
    if (soundEnabled) {
      ensureAudio();
      playTone({ freq: 660, duration: 0.06, type: 'square', volume: 0.06 });
    }
  }

  function isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
  }

  function updateFullscreenUI() {
    const active = getFullscreenElement() === gameShell;
    if (fullscreenIcon) fullscreenIcon.textContent = active ? '⤢' : '⛶';
    if (fullscreenBtn) {
      fullscreenBtn.setAttribute('aria-pressed', String(active));
      fullscreenBtn.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
      fullscreenBtn.title = active ? 'Exit fullscreen' : 'Enter fullscreen';
    }
  }

  function enterFullscreen() {
    const el = gameShell || document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (req) {
      const p = req.call(el);
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Fullscreen may be blocked by the browser; ignore gracefully.
        });
      }
    }
  }

  function exitFullscreen() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (exit) {
      const p = exit.call(document);
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
  }

  function toggleFullscreen() {
    if (getFullscreenElement() === gameShell) {
      exitFullscreen();
    } else if (isFullscreen() && getFullscreenElement() !== gameShell) {
      // Another element is fullscreen; exit first then enter ours.
      exitFullscreen();
      setTimeout(enterFullscreen, 50);
    } else {
      enterFullscreen();
    }
  }

  function setDirection(x, y) {
    if (gameState === 'idle') {
      // Allow starting with an arrow key / swipe
      if (x === 1 && y === 0) {
        // Default direction, just start
        startGame();
        return;
      }
      // Start the game and apply the direction if valid
      startGame();
      // After start, direction is reset to right; apply desired direction if not opposite
      const desired = { x, y };
      if (!isOpposite(desired, direction)) {
        nextDirection = desired;
      }
      return;
    }

    if (gameState === 'paused' || gameState === 'gameover') return;
    if (gameState !== 'running') return;

    const desired = { x, y };
    // Prevent reversing directly into the snake's neck
    if (isOpposite(desired, direction)) return;
    // Prevent redundant same-direction spam (harmless but noisy)
    nextDirection = desired;
  }

  // --------------------------------------------------
  // INPUT: KEYBOARD
  // --------------------------------------------------
  function handleKeyDown(e) {
    const key = e.key.toLowerCase();

    // Prevent page scrolling for game keys
    const navKeys = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'spacebar'];
    if (navKeys.includes(key) || ['w', 'a', 's', 'd', 'p', 'r', 'm'].includes(key)) {
      e.preventDefault();
    }

    switch (key) {
      case 'arrowup':
      case 'w':
        setDirection(0, -1);
        break;
      case 'arrowdown':
      case 's':
        setDirection(0, 1);
        break;
      case 'arrowleft':
      case 'a':
        setDirection(-1, 0);
        break;
      case 'arrowright':
      case 'd':
        setDirection(1, 0);
        break;
      case 'p':
      case ' ':
      case 'spacebar':
        if (gameState === 'idle') {
          startGame();
        } else if (gameState === 'gameover') {
          // Space on game over restarts
          restartGame();
        } else {
          togglePause();
        }
        break;
      case 'r':
        handleRestartAction();
        break;
      case 'm':
        toggleSound();
        break;
      case 'f':
        toggleFullscreen();
        break;
      case 'enter':
        if (gameState === 'idle') startGame();
        else if (gameState === 'gameover') restartGame();
        else if (gameState === 'paused') resumeGame();
        break;
      default:
        break;
    }
  }

  // --------------------------------------------------
  // INPUT: D-PAD BUTTONS (touch + mouse)
  // --------------------------------------------------
  function bindDpadButton(btn, x, y) {
    const press = (e) => {
      e.preventDefault();
      btn.classList.add('active');
      ensureAudio(); // unlock audio on mobile
      setDirection(x, y);
    };
    const release = (e) => {
      e.preventDefault();
      btn.classList.remove('active');
    };
    const leave = () => {
      btn.classList.remove('active');
    };

    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', leave);
    btn.addEventListener('pointerleave', leave);
    // Prevent context menu on long press
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // --------------------------------------------------
  // INPUT: SWIPE ON CANVAS
  // --------------------------------------------------
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let touchTracking = false;

  function handleTouchStart(e) {
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchStartTime = Date.now();
    touchTracking = true;
  }

  function handleTouchMove(e) {
    // Prevent page scrolling while swiping on the game area
    if (touchTracking) {
      e.preventDefault();
    }
  }

  function handleTouchEnd(e) {
    if (!touchTracking) return;
    if (!e.changedTouches || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    const elapsed = Date.now() - touchStartTime;
    touchTracking = false;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const minSwipe = 18; // px

    // Ignore tiny taps
    if (absX < minSwipe && absY < minSwipe) return;
    // Ignore very slow drags (likely scroll attempts that slipped through)
    if (elapsed > 1000) return;

    ensureAudio();

    if (absX > absY) {
      setDirection(dx > 0 ? 1 : -1, 0);
    } else {
      setDirection(0, dy > 0 ? 1 : -1);
    }
  }
  // --------------------------------------------------
  // RENDERING
  // --------------------------------------------------
  function clearCanvas() {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawGrid() {
    // Subtle checker/grid for retro screen feel
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        // Very subtle checkerboard
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(126, 217, 87, 0.018)';
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }
    }

    // Grid lines (very faint)
    ctx.strokeStyle = 'rgba(126, 217, 87, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= GRID_SIZE; i++) {
      const p = i * CELL + 0.5;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, canvas.height);
      ctx.moveTo(0, p);
      ctx.lineTo(canvas.width, p);
    }
    ctx.stroke();

    // Inner vignette
    const grad = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, canvas.width * 0.1,
      canvas.width / 2, canvas.height / 2, canvas.width * 0.75
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawCell(x, y, fill, inset = 2, radius = 4) {
    const px = x * CELL + inset;
    const py = y * CELL + inset;
    const size = CELL - inset * 2;
    drawRoundedRect(px, py, size, size, radius, fill);
  }

  function drawRoundedRect(x, y, w, h, r, fill) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function drawFood() {
    const cx = food.x * CELL + CELL / 2;
    const cy = food.y * CELL + CELL / 2;
    const pulse = 1 + Math.sin(Date.now() / 180) * 0.08;
    const r = (CELL / 2 - 3) * pulse;

    // Glow
    ctx.save();
    ctx.shadowColor = 'rgba(255, 77, 77, 0.8)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.food;
    ctx.fill();
    ctx.restore();

    // Core
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.food;
    ctx.fill();

    // Highlight
    ctx.beginPath();
    ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 180, 180, 0.8)';
    ctx.fill();

    // Little "stem" pixel for a retro apple/cherry feel
    ctx.fillStyle = '#7ed957';
    ctx.fillRect(Math.round(cx - 1.5), Math.round(cy - r - 3), 3, 4);
  }

  function drawSnake() {
    if (snake.length === 0) return;

    // Draw from tail to head so head sits on top
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const isHead = i === 0;

      if (isHead) {
        drawSnakeHead(seg);
      } else {
        // Body segments: slightly darker toward tail for depth
        const t = i / Math.max(1, snake.length - 1); // 0 near head, 1 near tail
        const alpha = 1 - t * 0.25;
        // Use a green that fades slightly toward tail
        const g = Math.round(217 - t * 60);
        const r = Math.round(126 - t * 40);
        const b = Math.round(87 - t * 35);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawCell(seg.x, seg.y, `rgb(${r}, ${g}, ${b})`, 2, 4);

        // Inner highlight for a "pixel" look
        const px = seg.x * CELL + 5;
        const py = seg.y * CELL + 5;
        const size = CELL - 10;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(px, py, size, Math.max(2, size * 0.35));
        ctx.restore();
      }
    }
  }

  function drawSnakeHead(seg) {
    const x = seg.x * CELL;
    const y = seg.y * CELL;

    // Glow
    ctx.save();
    ctx.shadowColor = 'rgba(166, 255, 106, 0.55)';
    ctx.shadowBlur = 10;
    drawRoundedRect(x + 1, y + 1, CELL - 2, CELL - 2, 5, COLORS.snakeHead);
    ctx.restore();

    // Main head
    drawRoundedRect(x + 1, y + 1, CELL - 2, CELL - 2, 5, COLORS.snakeHead);

    // Inner face
    drawRoundedRect(x + 4, y + 4, CELL - 8, CELL - 8, 3, '#9aef62');

    // Eyes based on direction
    drawEyes(x, y);
  }

  function drawEyes(x, y) {
    const eyeSize = 3;
    const pupilSize = 2;
    let e1, e2;

    // Position eyes based on direction
    if (direction.x === 1) { // right
      e1 = { x: x + CELL - 7, y: y + 6 };
      e2 = { x: x + CELL - 7, y: y + CELL - 9 };
    } else if (direction.x === -1) { // left
      e1 = { x: x + 5, y: y + 6 };
      e2 = { x: x + 5, y: y + CELL - 9 };
    } else if (direction.y === -1) { // up
      e1 = { x: x + 6, y: y + 5 };
      e2 = { x: x + CELL - 9, y: y + 5 };
    } else { // down
      e1 = { x: x + 6, y: y + CELL - 8 };
      e2 = { x: x + CELL - 9, y: y + CELL - 8 };
    }

    [e1, e2].forEach(e => {
      ctx.fillStyle = '#173012';
      ctx.fillRect(e.x, e.y, eyeSize, eyeSize);
      // tiny pupil glint
      ctx.fillStyle = '#d8ffd0';
      ctx.fillRect(e.x + (direction.x >= 0 ? 1 : 0), e.y, 1, 1);
    });
  }

  function drawIdleSnakePreview() {
    // Draw a decorative snake when idle so the board isn't empty behind overlay
    const preview = [
      { x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }, { x: 5, y: 12 }, { x: 4, y: 12 }
    ];
    const prevSnake = snake;
    const prevDir = direction;
    snake = preview;
    direction = { x: 1, y: 0 };
    drawSnake();
    snake = prevSnake;
    direction = prevDir;

    // Draw a preview food
    const prevFood = food;
    food = { x: 16, y: 12 };
    drawFood();
    food = prevFood;
  }

  function drawPausedTint() {
    ctx.fillStyle = 'rgba(6, 12, 6, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawGameOverTint() {
    ctx.fillStyle = 'rgba(20, 5, 5, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function draw() {
    clearCanvas();
    drawGrid();

    if (gameState === 'idle') {
      // Show a friendly preview behind the start overlay
      drawIdleSnakePreview();
    } else {
      drawFood();
      drawSnake();

      if (gameState === 'paused') {
        drawPausedTint();
      } else if (gameState === 'gameover') {
        drawGameOverTint();
      }
    }
  }

  // Animation loop for subtle pulsing food (re-draws while idle/paused/gameover too)
  let rafId = null;
  function renderLoop() {
    // Only continuously animate when not running the tick loop's own draw,
    // but it's cheap to just redraw for food pulse. Keep it simple.
    if (gameState !== 'running') {
      draw();
    }
    // When running, the tick handles draws; but we still want food pulse smoothness.
    // Redraw on RAF for smooth pulse regardless of game state.
    if (gameState === 'running') {
      draw();
    }
    rafId = requestAnimationFrame(renderLoop);
  }
  // --------------------------------------------------
  // WIRE UP EVENTS
  // --------------------------------------------------
  function bindEvents() {
    // Buttons
    startBtn.addEventListener('click', (e) => { e.preventDefault(); startGame(); });
    resumeBtn.addEventListener('click', (e) => { e.preventDefault(); resumeGame(); });
    restartBtn.addEventListener('click', (e) => { e.preventDefault(); restartGame(); });
    pauseBtn.addEventListener('click', (e) => { e.preventDefault(); togglePause(); });
    restartTopBtn.addEventListener('click', (e) => { e.preventDefault(); handleRestartAction(); });
    soundBtn.addEventListener('click', (e) => { e.preventDefault(); toggleSound(); });
    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', (e) => { e.preventDefault(); toggleFullscreen(); });
    }
    document.addEventListener('fullscreenchange', updateFullscreenUI);
    document.addEventListener('webkitfullscreenchange', updateFullscreenUI);

    // Keyboard
    window.addEventListener('keydown', handleKeyDown);

    // D-pad
    bindDpadButton(dpad.up, 0, -1);
    bindDpadButton(dpad.down, 0, 1);
    bindDpadButton(dpad.left, -1, 0);
    bindDpadButton(dpad.right, 1, 0);

    // Swipe on the canvas/screen area
    const screenInner = canvas.parentElement; // .screen-inner
    screenInner.addEventListener('touchstart', handleTouchStart, { passive: true });
    screenInner.addEventListener('touchmove', handleTouchMove, { passive: false });
    screenInner.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Prevent arrow keys from scrolling when focus is on buttons
    document.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
          // Let our global handler manage it; prevent default button behavior for arrows
          if (k.startsWith('arrow')) {
            e.preventDefault();
          }
        }
      });
    });

    // Pause when tab becomes hidden (nice UX, prevents death while away)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && gameState === 'running') {
        pauseGame();
      }
    });
  }

  // --------------------------------------------------
  // INIT
  // --------------------------------------------------
  function init() {
    highScore = loadHighScore();
    updateScoreboard();
    resetGameState();
    bindEvents();
    syncUI();
    updateFullscreenUI();
    draw();

    // Start render loop for smooth food pulse
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(renderLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();





