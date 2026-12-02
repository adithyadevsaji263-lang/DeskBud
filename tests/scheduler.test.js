const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { MODES, ReminderScheduler } = require('../src/main/scheduler');
const { loadSettings, saveSettings, normalizeSettings } = require('../src/main/settings');
const { createBloopTrayPngBuffer } = require('../src/main/trayIcon');

function tickMany(scheduler, count, idleSeconds = 0) {
  let snap;
  for (let i = 0; i < count; i += 1) {
    snap = scheduler.tick(idleSeconds);
  }
  return snap;
}

test('settings normalize clamps invalid values and persists cleanly', () => {
  const normalized = normalizeSettings({
    timePeekIntervalMinutes: -10,
    waterIntervalMinutes: 999,
    sittingThresholdMinutes: 'abc',
    breakDurationMinutes: 5,
    soundEnabled: false,
  });

  assert.equal(normalized.timePeekIntervalMinutes, 1);
  assert.equal(normalized.waterIntervalMinutes, 240);
  assert.equal(normalized.sittingThresholdMinutes, 60);
  assert.equal(normalized.breakDurationMinutes, 5);
  assert.equal(normalized.soundEnabled, false);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bloop-test-'));
  const filePath = path.join(tmpDir, 'settings.json');
  saveSettings(filePath, normalized);
  const loaded = loadSettings(filePath);
  assert.deepEqual(loaded, normalized);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('time peek appears on schedule and auto-hides', () => {
  const scheduler = new ReminderScheduler({
    timePeekIntervalMinutes: 1, // 60s
    waterIntervalMinutes: 10,
    sittingThresholdMinutes: 20,
    autoHideTimePeekSeconds: 5,
  });

  tickMany(scheduler, 59, 0);
  assert.equal(scheduler.getSnapshot().mode, MODES.HIDDEN);

  scheduler.tick(0);
  assert.equal(scheduler.getSnapshot().mode, MODES.TIME_PEEK);

  tickMany(scheduler, 4, 0);
  assert.equal(scheduler.getSnapshot().mode, MODES.TIME_PEEK);

  scheduler.tick(0);
  assert.equal(scheduler.getSnapshot().mode, MODES.HIDDEN);
});

test('water reminder triggers and acknowledges cleanly', () => {
  const scheduler = new ReminderScheduler({
    timePeekIntervalMinutes: 10,
    waterIntervalMinutes: 1, // 60s
    sittingThresholdMinutes: 20,
  });

  tickMany(scheduler, 60, 0);
  assert.equal(scheduler.getSnapshot().mode, MODES.WATER_REMINDER);

  const afterAck = scheduler.acknowledgeWater();
  assert.equal(afterAck.mode, MODES.HIDDEN);
  assert.equal(afterAck.waterElapsedSeconds, 0);
});

test('prolonged sitting triggers stand reminder and resets on prolonged idle', () => {
  const scheduler = new ReminderScheduler({
    timePeekIntervalMinutes: 20,
    waterIntervalMinutes: 45,
    sittingThresholdMinutes: 1, // 60s
    idleResetMinutes: 3, // 180s
  });

  tickMany(scheduler, 60, 0);
  assert.equal(scheduler.getSnapshot().mode, MODES.STAND_REMINDER);

  // User snoozes for 5 minutes
  scheduler.snoozeStandReminder(5);
  assert.equal(scheduler.getSnapshot().mode, MODES.HIDDEN);

  // User steps away for >= 3 minutes -> sitting timer & snooze reset
  const afterWalk = scheduler.tick(180);
  assert.equal(afterWalk.activeSittingSeconds, 0);
  assert.equal(afterWalk.snoozeRemainingSeconds, 0);
});

test('5-minute break timer counts down, supports pause, and resets sitting timer on completion', () => {
  const scheduler = new ReminderScheduler({
    timePeekIntervalMinutes: 20,
    waterIntervalMinutes: 45,
    sittingThresholdMinutes: 1,
    breakDurationMinutes: 5,
  });

  tickMany(scheduler, 60, 0);
  assert.equal(scheduler.getSnapshot().mode, MODES.STAND_REMINDER);

  const started = scheduler.startBreak();
  assert.equal(started.mode, MODES.ON_BREAK);
  assert.equal(started.breakRemainingSeconds, 300);

  // Pause prevents countdown
  scheduler.togglePauseBreak();
  tickMany(scheduler, 10, 0);
  assert.equal(scheduler.getSnapshot().breakRemainingSeconds, 300);

  // Resume and finish break
  scheduler.togglePauseBreak();
  const completed = tickMany(scheduler, 300, 0);
  assert.equal(completed.mode, MODES.BREAK_COMPLETE);
  assert.equal(completed.breakRemainingSeconds, 0);
  assert.equal(completed.activeSittingSeconds, 0);

  // Auto-hides after completion celebration
  const hidden = tickMany(scheduler, 6, 0);
  assert.equal(hidden.mode, MODES.HIDDEN);
});

test('tray PNG generator returns valid PNG binary', () => {
  const buf = createBloopTrayPngBuffer();
  assert.ok(Buffer.isBuffer(buf));
  assert.deepEqual(
    buf.subarray(0, 8),
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  );
  assert.ok(buf.length > 100);
});

