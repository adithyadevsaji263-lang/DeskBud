const stage = document.getElementById('stage');
const modeBadge = document.getElementById('modeBadge');
const clockTime = document.getElementById('clockTime');
const clockDate = document.getElementById('clockDate');
const messageEl = document.getElementById('message');
const subMetaEl = document.getElementById('subMeta');
const actionsEl = document.getElementById('actions');
const ringProgress = document.getElementById('ringProgress');
const ringText = document.getElementById('ringText');
const breakTipEl = document.getElementById('breakTip');
const settingsBtn = document.getElementById('settingsBtn');
const closeBtn = document.getElementById('closeBtn');

const RING_CIRCUMFERENCE = 2 * Math.PI * 26;

const TIME_QUIPS = [
  'Just waddling by with a time check! Blink if you are still hydrated.',
  'Pop-in time check! Keep your shoulders relaxed, superstar.',
  'Quick reality check from Bloop! Remember to unclench your jaw.',
  'Boop! Time flies when you are staring at pixels.',
];

const WATER_QUIPS = [
  'HYDRATION CHECK! Drink some water before I shrivel into a raisin!',
  'Glug glug! Your brain is ~75% water — top off the tank!',
  'Water break! Take 3 big sips right now, I am watching you.',
  'Emergency H2O mission! Hydrate your awesome self!',
];

const BREAK_TIPS = [
  'Stand up, reach both arms to the ceiling, and breathe deeply!',
  'Walk around for a minute and look at something 20 feet away.',
  'Roll your shoulders backward 10 times and stretch your neck.',
  'Shake out your wrists and grab a fresh glass of water!',
];

let lastMode = 'hidden';
let currentQuipIndex = 0;

function formatClock(now = new Date()) {
  const timeStr = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  const dateStr = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return { timeStr, dateStr };
}

function formatMMSS(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function makeButton(label, className, onClick) {
  const btn = document.createElement('button');
  btn.className = `btn ${className}`;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function playSoundForMode(mode, soundEnabled) {
  if (!soundEnabled || !window.BloopSounds) return;
  if (mode === 'time_peek') {
    window.BloopSounds.playPop();
  } else if (mode === 'water_reminder') {
    window.BloopSounds.playWaterGlug();
  } else if (mode === 'stand_reminder') {
    window.BloopSounds.playStandAlert();
  } else if (mode === 'break_complete') {
    window.BloopSounds.playBreakDone();
  }
}

function renderState(snapshot) {
  const { mode } = snapshot;
  const modeJustChanged = mode !== lastMode;

  if (modeJustChanged && mode !== 'hidden') {
    currentQuipIndex = (currentQuipIndex + 1) % 4;
    playSoundForMode(mode, snapshot.settings?.soundEnabled);
  }

  lastMode = mode;
  stage.dataset.mode = mode;

  if (mode === 'hidden') {
    stage.classList.remove('visible');
    return;
  }

  requestAnimationFrame(() => {
    stage.classList.add('visible');
  });

  const { timeStr, dateStr } = formatClock();
  clockTime.textContent = timeStr;
  clockDate.textContent = dateStr;

  if (mode === 'time_peek') {
    modeBadge.textContent = 'TIME CHECK';
    if (modeJustChanged) {
      messageEl.textContent = TIME_QUIPS[currentQuipIndex];
    }
    const sittingMins = Math.floor(snapshot.activeSittingSeconds / 60);
    subMetaEl.textContent = `Active at desk: ${sittingMins}m • Next break at ${snapshot.settings.sittingThresholdMinutes}m`;
    if (modeJustChanged) {
      actionsEl.replaceChildren();
    }
    closeBtn.style.display = 'flex';
  } else if (mode === 'water_reminder') {
    modeBadge.textContent = 'DRINK WATER';
    if (modeJustChanged) {
      messageEl.textContent = WATER_QUIPS[currentQuipIndex];
    }
    subMetaEl.textContent = `It's ${timeStr} — time for a quick sip!`;
    if (modeJustChanged) {
      actionsEl.replaceChildren(
        makeButton('I Drank Water! 💧', 'btn-water', () => window.bloopApi.acknowledgeWater()),
        makeButton('Later', 'btn-secondary', () => window.bloopApi.dismiss())
      );
    }
    closeBtn.style.display = 'flex';
  } else if (mode === 'stand_reminder') {
    modeBadge.textContent = 'STAND UP BREAK';
    const sittingMins = Math.max(
      1,
      Math.floor(snapshot.activeSittingSeconds / 60)
    );
    messageEl.textContent = `Whoa! You've been sitting for ${sittingMins}m. Stand up and take a ${snapshot.settings.breakDurationMinutes}-min break!`;
    subMetaEl.textContent = `Current time: ${timeStr} • Your spine will thank you!`;
    if (modeJustChanged) {
      actionsEl.replaceChildren(
        makeButton(
          `⏱ Start ${snapshot.settings.breakDurationMinutes}-Min Break`,
          'btn-break',
          () => window.bloopApi.startBreak()
        ),
        makeButton('Snooze 5m', 'btn-secondary', () => window.bloopApi.snoozeStand(5))
      );
    }
    closeBtn.style.display = 'flex';
  } else if (mode === 'on_break') {
    modeBadge.textContent = snapshot.breakPaused ? 'BREAK PAUSED' : 'BREAK IN PROGRESS';
    messageEl.textContent = snapshot.breakPaused
      ? 'Timer paused. Ready when you are!'
      : 'Step back from the desk & recharge!';
    subMetaEl.textContent = `Current time: ${timeStr}`;

    const total = Math.max(1, snapshot.breakTotalSeconds);
    const remaining = Math.max(0, snapshot.breakRemainingSeconds);
    const ratio = remaining / total;
    ringProgress.setAttribute('stroke-dasharray', String(RING_CIRCUMFERENCE));
    ringProgress.setAttribute(
      'stroke-dashoffset',
      String(RING_CIRCUMFERENCE * (1 - ratio))
    );
    ringText.textContent = formatMMSS(remaining);

    const tipIndex = Math.floor((total - remaining) / 20) % BREAK_TIPS.length;
    breakTipEl.textContent = BREAK_TIPS[tipIndex];

    actionsEl.replaceChildren(
      makeButton(
        snapshot.breakPaused ? '▶ Resume' : '⏸ Pause',
        'btn-secondary',
        () => window.bloopApi.togglePauseBreak()
      ),
      makeButton('Done Early ✓', 'btn-emerald', () =>
        window.bloopApi.finishBreakEarly()
      )
    );
    closeBtn.style.display = 'none';
  } else if (mode === 'break_complete') {
    modeBadge.textContent = 'BREAK COMPLETE';
    messageEl.textContent = `Awesome job! ${snapshot.settings.breakDurationMinutes}-minute stretch done — active sitting timer reset!`;
    subMetaEl.textContent = `Back in action at ${timeStr} ✨`;
    if (modeJustChanged) {
      actionsEl.replaceChildren(
        makeButton('Back to Work! 🚀', 'btn-emerald', () =>
          window.bloopApi.dismiss()
        )
      );
    }
    closeBtn.style.display = 'flex';
  }
}

settingsBtn.addEventListener('click', () => {
  window.bloopApi.openSettings();
});

closeBtn.addEventListener('click', () => {
  window.bloopApi.dismiss();
});

window.bloopApi.onStateUpdate((snapshot) => {
  renderState(snapshot);
});

window.bloopApi.getState().then((snapshot) => {
  renderState(snapshot);
});
