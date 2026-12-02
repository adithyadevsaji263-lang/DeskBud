const statusPill = document.getElementById('statusPill');
const sittingStat = document.getElementById('sittingStat');
const waterStat = document.getElementById('waterStat');
const peekStat = document.getElementById('peekStat');

const timePeekInput = document.getElementById('timePeekInput');
const waterInput = document.getElementById('waterInput');
const sittingInput = document.getElementById('sittingInput');
const breakInput = document.getElementById('breakInput');
const idleResetInput = document.getElementById('idleResetInput');
const soundInput = document.getElementById('soundInput');
const settingsForm = document.getElementById('settingsForm');
const saveToast = document.getElementById('saveToast');

let formPopulated = false;

function formatMMSS(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function populateForm(settings) {
  timePeekInput.value = settings.timePeekIntervalMinutes;
  waterInput.value = settings.waterIntervalMinutes;
  sittingInput.value = settings.sittingThresholdMinutes;
  breakInput.value = settings.breakDurationMinutes;
  idleResetInput.value = settings.idleResetMinutes;
  soundInput.checked = Boolean(settings.soundEnabled);
}

function renderLiveStats(snapshot) {
  statusPill.textContent = snapshot.mode.replace('_', ' ').toUpperCase();
  sittingStat.textContent = `${formatMMSS(snapshot.activeSittingSeconds)} / ${snapshot.settings.sittingThresholdMinutes}m`;
  waterStat.textContent = formatMMSS(snapshot.waterRemainingSeconds);
  peekStat.textContent =
    snapshot.mode === 'on_break'
      ? `Break ${formatMMSS(snapshot.breakRemainingSeconds)}`
      : formatMMSS(snapshot.timePeekRemainingSeconds);

  if (!formPopulated) {
    populateForm(snapshot.settings);
    formPopulated = true;
  }
}

document.getElementById('demoTimeBtn').addEventListener('click', () => {
  window.bloopApi.triggerDemo('time_peek');
});

document.getElementById('demoWaterBtn').addEventListener('click', () => {
  window.bloopApi.triggerDemo('water_reminder');
});

document.getElementById('demoStandBtn').addEventListener('click', () => {
  window.bloopApi.triggerDemo('stand_reminder');
});

document.getElementById('demoStartBreakBtn').addEventListener('click', () => {
  window.bloopApi.startBreak();
});

document.getElementById('resetSittingBtn').addEventListener('click', async () => {
  const snap = await window.bloopApi.resetSittingTimer();
  renderLiveStats(snap);
  saveToast.textContent = 'Sitting timer reset!';
  setTimeout(() => {
    saveToast.textContent = '';
  }, 2000);
});

settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const updated = await window.bloopApi.updateSettings({
    timePeekIntervalMinutes: Number(timePeekInput.value),
    waterIntervalMinutes: Number(waterInput.value),
    sittingThresholdMinutes: Number(sittingInput.value),
    breakDurationMinutes: Number(breakInput.value),
    idleResetMinutes: Number(idleResetInput.value),
    soundEnabled: soundInput.checked,
  });
  populateForm(updated.settings);
  renderLiveStats(updated);
  saveToast.textContent = 'Settings saved!';
  setTimeout(() => {
    saveToast.textContent = '';
  }, 2400);
});

window.bloopApi.onStateUpdate((snapshot) => {
  renderLiveStats(snapshot);
});

window.bloopApi.getState().then((snapshot) => {
  renderLiveStats(snapshot);
});

