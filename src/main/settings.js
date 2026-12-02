const fs = require('fs');
const path = require('path');

const DEFAULT_SETTINGS = {
  timePeekIntervalMinutes: 20,
  waterIntervalMinutes: 45,
  sittingThresholdMinutes: 60,
  breakDurationMinutes: 5,
  idleResetMinutes: 3,
  soundEnabled: true,
  autoHideTimePeekSeconds: 9,
  autoHideWaterSeconds: 20,
};

/**
 * Clamp a numeric setting within safe bounds, falling back to default if invalid.
 */
function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

/**
 * Validate and normalize a partial or complete settings object.
 */
function normalizeSettings(raw = {}) {
  return {
    timePeekIntervalMinutes: clampNumber(
      raw.timePeekIntervalMinutes,
      1,
      240,
      DEFAULT_SETTINGS.timePeekIntervalMinutes
    ),
    waterIntervalMinutes: clampNumber(
      raw.waterIntervalMinutes,
      1,
      240,
      DEFAULT_SETTINGS.waterIntervalMinutes
    ),
    sittingThresholdMinutes: clampNumber(
      raw.sittingThresholdMinutes,
      1,
      300,
      DEFAULT_SETTINGS.sittingThresholdMinutes
    ),
    breakDurationMinutes: clampNumber(
      raw.breakDurationMinutes,
      1,
      60,
      DEFAULT_SETTINGS.breakDurationMinutes
    ),
    idleResetMinutes: clampNumber(
      raw.idleResetMinutes,
      1,
      30,
      DEFAULT_SETTINGS.idleResetMinutes
    ),
    soundEnabled:
      typeof raw.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    autoHideTimePeekSeconds: clampNumber(
      raw.autoHideTimePeekSeconds,
      4,
      60,
      DEFAULT_SETTINGS.autoHideTimePeekSeconds
    ),
    autoHideWaterSeconds: clampNumber(
      raw.autoHideWaterSeconds,
      5,
      120,
      DEFAULT_SETTINGS.autoHideWaterSeconds
    ),
  };
}

/**
 * Load persisted settings from disk, returning normalized defaults if missing or invalid.
 */
function loadSettings(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_SETTINGS };
    }
    const content = fs.readFileSync(filePath, 'utf8');
    return normalizeSettings(JSON.parse(content));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Save normalized settings to disk.
 */
function saveSettings(filePath, settings) {
  const normalized = normalizeSettings(settings);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(normalized, null, 2), 'utf8');
  return normalized;
}

module.exports = {
  DEFAULT_SETTINGS,
  normalizeSettings,
  loadSettings,
  saveSettings,
};

