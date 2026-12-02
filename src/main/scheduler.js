const { DEFAULT_SETTINGS, normalizeSettings } = require('./settings');

const ACTIVE_IDLE_CUTOFF_SECONDS = 60;
const BREAK_COMPLETE_DISPLAY_SECONDS = 6;

const MODES = {
  HIDDEN: 'hidden',
  TIME_PEEK: 'time_peek',
  WATER_REMINDER: 'water_reminder',
  STAND_REMINDER: 'stand_reminder',
  ON_BREAK: 'on_break',
  BREAK_COMPLETE: 'break_complete',
};

/**
 * Pure state machine that tracks active sitting time, hydration intervals,
 * periodic time check-ins, and 5-minute break countdowns.
 */
class ReminderScheduler {
  constructor(initialSettings = DEFAULT_SETTINGS, onChange = null) {
    this.settings = normalizeSettings(initialSettings);
    this.onChange = onChange;

    this.mode = MODES.HIDDEN;
    this.modeElapsedSeconds = 0;

    this.activeSittingSeconds = 0;
    this.waterElapsedSeconds = 0;
    this.timePeekElapsedSeconds = 0;
    this.snoozeRemainingSeconds = 0;

    this.breakTotalSeconds = this.settings.breakDurationMinutes * 60;
    this.breakRemainingSeconds = 0;
    this.breakPaused = false;
    this.lastIdleSeconds = 0;
  }

  /**
   * Advance the scheduler by 1 second given the current system idle time in seconds.
   */
  tick(idleSeconds = 0) {
    const safeIdle = Math.max(0, Math.floor(Number(idleSeconds) || 0));
    this.lastIdleSeconds = safeIdle;
    const prevMode = this.mode;

    if (this.mode === MODES.ON_BREAK) {
      this._tickBreak();
      this._emit(prevMode !== this.mode);
      return this.getSnapshot();
    }

    if (this.mode === MODES.BREAK_COMPLETE) {
      this.modeElapsedSeconds += 1;
      if (this.modeElapsedSeconds >= BREAK_COMPLETE_DISPLAY_SECONDS) {
        this._setMode(MODES.HIDDEN);
      }
      this._emit(prevMode !== this.mode);
      return this.getSnapshot();
    }

    // Reset prolonged sitting tracking if the user actually stepped away.
    const idleResetSeconds = this.settings.idleResetMinutes * 60;
    if (safeIdle >= idleResetSeconds) {
      this.activeSittingSeconds = 0;
      this.snoozeRemainingSeconds = 0;
      if (this.mode === MODES.STAND_REMINDER) {
        this._setMode(MODES.HIDDEN);
      }
      this._emit(prevMode !== this.mode);
      return this.getSnapshot();
    }

    const isActive = safeIdle < ACTIVE_IDLE_CUTOFF_SECONDS;
    if (isActive) {
      this.activeSittingSeconds += 1;
      this.waterElapsedSeconds += 1;
      if (this.mode === MODES.HIDDEN) {
        this.timePeekElapsedSeconds += 1;
      }
    }

    if (this.snoozeRemainingSeconds > 0) {
      this.snoozeRemainingSeconds -= 1;
    }

    // Handle auto-hide for non-blocking popups.
    if (this.mode === MODES.TIME_PEEK) {
      this.modeElapsedSeconds += 1;
      if (this.modeElapsedSeconds >= this.settings.autoHideTimePeekSeconds) {
        this._setMode(MODES.HIDDEN);
      }
    } else if (this.mode === MODES.WATER_REMINDER) {
      this.modeElapsedSeconds += 1;
      if (this.modeElapsedSeconds >= this.settings.autoHideWaterSeconds) {
        this.waterElapsedSeconds = 0;
        this._setMode(MODES.HIDDEN);
      }
    }

    // Priority 1: Prolonged sitting stand-up break reminder.
    const sittingThresholdSeconds = this.settings.sittingThresholdMinutes * 60;
    if (
      this.activeSittingSeconds >= sittingThresholdSeconds &&
      this.snoozeRemainingSeconds === 0 &&
      this.mode !== MODES.STAND_REMINDER
    ) {
      this._setMode(MODES.STAND_REMINDER);
      this._emit(true);
      return this.getSnapshot();
    }

    // Priority 2: Water reminder (only if not already showing stand reminder).
    const waterIntervalSeconds = this.settings.waterIntervalMinutes * 60;
    if (
      this.mode !== MODES.STAND_REMINDER &&
      this.mode !== MODES.WATER_REMINDER &&
      this.waterElapsedSeconds >= waterIntervalSeconds
    ) {
      this.waterElapsedSeconds = 0;
      this._setMode(MODES.WATER_REMINDER);
      this._emit(true);
      return this.getSnapshot();
    }

    // Priority 3: Periodic casual time display pop-in.
    const timePeekIntervalSeconds = this.settings.timePeekIntervalMinutes * 60;
    if (
      this.mode === MODES.HIDDEN &&
      this.timePeekElapsedSeconds >= timePeekIntervalSeconds
    ) {
      this.timePeekElapsedSeconds = 0;
      this._setMode(MODES.TIME_PEEK);
      this._emit(true);
      return this.getSnapshot();
    }

    this._emit(prevMode !== this.mode);
    return this.getSnapshot();
  }

  _tickBreak() {
    this.modeElapsedSeconds += 1;
    if (this.breakPaused) return;

    this.breakRemainingSeconds = Math.max(0, this.breakRemainingSeconds - 1);
    if (this.breakRemainingSeconds === 0) {
      this.activeSittingSeconds = 0;
      this.snoozeRemainingSeconds = 0;
      this.timePeekElapsedSeconds = 0;
      this._setMode(MODES.BREAK_COMPLETE);
    }
  }

  _setMode(nextMode) {
    this.mode = nextMode;
    this.modeElapsedSeconds = 0;
  }

  _emit(modeChanged) {
    if (typeof this.onChange === 'function') {
      this.onChange(this.getSnapshot(), modeChanged);
    }
  }

  /**
   * Manually trigger a pop-in mode for previewing or user check-in.
   */
  triggerDemo(targetMode) {
    if (
      targetMode !== MODES.TIME_PEEK &&
      targetMode !== MODES.WATER_REMINDER &&
      targetMode !== MODES.STAND_REMINDER
    ) {
      return this.getSnapshot();
    }
    this._setMode(targetMode);
    this._emit(true);
    return this.getSnapshot();
  }

  /**
   * User clicked "Drank it!" on the water reminder.
   */
  acknowledgeWater() {
    this.waterElapsedSeconds = 0;
    if (this.mode === MODES.WATER_REMINDER) {
      this._setMode(MODES.HIDDEN);
      this._emit(true);
    }
    return this.getSnapshot();
  }

  /**
   * User clicked "Start 5-Min Break" button.
   */
  startBreak() {
    this.breakTotalSeconds = this.settings.breakDurationMinutes * 60;
    this.breakRemainingSeconds = this.breakTotalSeconds;
    this.breakPaused = false;
    this._setMode(MODES.ON_BREAK);
    this._emit(true);
    return this.getSnapshot();
  }

  togglePauseBreak() {
    if (this.mode !== MODES.ON_BREAK) return this.getSnapshot();
    this.breakPaused = !this.breakPaused;
    this._emit(false);
    return this.getSnapshot();
  }

  finishBreakEarly() {
    if (this.mode !== MODES.ON_BREAK && this.mode !== MODES.BREAK_COMPLETE) {
      return this.getSnapshot();
    }
    this.activeSittingSeconds = 0;
    this.snoozeRemainingSeconds = 0;
    this.timePeekElapsedSeconds = 0;
    this._setMode(MODES.HIDDEN);
    this._emit(true);
    return this.getSnapshot();
  }

  snoozeStandReminder(minutes = 5) {
    const safeMinutes = Math.max(1, Math.min(60, Math.round(minutes)));
    this.snoozeRemainingSeconds = safeMinutes * 60;
    if (this.mode === MODES.STAND_REMINDER) {
      this._setMode(MODES.HIDDEN);
      this._emit(true);
    }
    return this.getSnapshot();
  }

  dismiss() {
    if (this.mode === MODES.TIME_PEEK) {
      this.timePeekElapsedSeconds = 0;
      this._setMode(MODES.HIDDEN);
      this._emit(true);
    } else if (this.mode === MODES.WATER_REMINDER) {
      this.waterElapsedSeconds = 0;
      this._setMode(MODES.HIDDEN);
      this._emit(true);
    } else if (this.mode === MODES.BREAK_COMPLETE) {
      this._setMode(MODES.HIDDEN);
      this._emit(true);
    } else if (this.mode === MODES.STAND_REMINDER) {
      this.snoozeStandReminder(5);
    }
    return this.getSnapshot();
  }

  updateSettings(nextSettings) {
    this.settings = normalizeSettings({ ...this.settings, ...nextSettings });
    if (this.mode !== MODES.ON_BREAK) {
      this.breakTotalSeconds = this.settings.breakDurationMinutes * 60;
    }
    this._emit(false);
    return this.getSnapshot();
  }

  getSnapshot() {
    const waterTotal = this.settings.waterIntervalMinutes * 60;
    const sittingTotal = this.settings.sittingThresholdMinutes * 60;
    const timePeekTotal = this.settings.timePeekIntervalMinutes * 60;

    return {
      mode: this.mode,
      modeElapsedSeconds: this.modeElapsedSeconds,
      activeSittingSeconds: this.activeSittingSeconds,
      sittingThresholdSeconds: sittingTotal,
      sittingRemainingSeconds: Math.max(0, sittingTotal - this.activeSittingSeconds),
      waterElapsedSeconds: this.waterElapsedSeconds,
      waterRemainingSeconds: Math.max(0, waterTotal - this.waterElapsedSeconds),
      timePeekRemainingSeconds: Math.max(0, timePeekTotal - this.timePeekElapsedSeconds),
      snoozeRemainingSeconds: this.snoozeRemainingSeconds,
      breakTotalSeconds: this.breakTotalSeconds,
      breakRemainingSeconds: this.breakRemainingSeconds,
      breakPaused: this.breakPaused,
      lastIdleSeconds: this.lastIdleSeconds,
      settings: { ...this.settings },
    };
  }
}

module.exports = {
  MODES,
  ACTIVE_IDLE_CUTOFF_SECONDS,
  BREAK_COMPLETE_DISPLAY_SECONDS,
  ReminderScheduler,
};

