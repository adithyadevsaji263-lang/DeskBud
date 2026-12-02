const path = require('path');
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  nativeImage,
  powerMonitor,
  screen,
} = require('electron');
const { loadSettings, saveSettings } = require('./settings');
const { MODES, ReminderScheduler } = require('./scheduler');
const { createBloopTrayPngBuffer } = require('./trayIcon');

const OVERLAY_WIDTH = 400;
const OVERLAY_HEIGHT = 410;
const OVERLAY_MARGIN = 16;

let overlayWin = null;
let settingsWin = null;
let tray = null;
let scheduler = null;
let tickInterval = null;
let hideTimeout = null;
let settingsFilePath = null;

function getGotLock() {
  return app.requestSingleInstanceLock();
}

function positionOverlayWindow(win) {
  if (!win || win.isDestroyed()) return;
  const { workArea } = screen.getPrimaryDisplay();
  const x = Math.round(workArea.x + workArea.width - OVERLAY_WIDTH - OVERLAY_MARGIN);
  const y = Math.round(workArea.y + workArea.height - OVERLAY_HEIGHT - OVERLAY_MARGIN);
  win.setPosition(x, y);
}

function createOverlayWindow() {
  overlayWin = new BrowserWindow({
    width: OVERLAY_WIDTH,
    height: OVERLAY_HEIGHT,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  positionOverlayWindow(overlayWin);
  overlayWin.loadFile(path.join(__dirname, '../renderer/overlay.html'));

  overlayWin.on('closed', () => {
    overlayWin = null;
  });
}

function openSettingsWindow() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    if (settingsWin.isMinimized()) settingsWin.restore();
    settingsWin.show();
    settingsWin.focus();
    return;
  }

  settingsWin = new BrowserWindow({
    width: 560,
    height: 790,
    useContentSize: true,
    minWidth: 480,
    minHeight: 620,
    title: 'Bloop Desk Buddy — Controls & Settings',
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    icon: nativeImage.createFromBuffer(createBloopTrayPngBuffer()),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWin.loadFile(path.join(__dirname, '../renderer/settings.html'));

  settingsWin.on('closed', () => {
    settingsWin = null;
  });
}

function syncWindowsWithState(snapshot, modeChanged) {
  const payload = { ...snapshot, modeChanged };

  if (overlayWin && !overlayWin.isDestroyed()) {
    if (snapshot.mode === MODES.HIDDEN) {
      overlayWin.webContents.send('bloop:state-update', payload);
      if (modeChanged) {
        if (hideTimeout) clearTimeout(hideTimeout);
        hideTimeout = setTimeout(() => {
          if (
            overlayWin &&
            !overlayWin.isDestroyed() &&
            scheduler.getSnapshot().mode === MODES.HIDDEN
          ) {
            overlayWin.hide();
          }
        }, 480);
      }
    } else {
      if (hideTimeout) {
        clearTimeout(hideTimeout);
        hideTimeout = null;
      }
      positionOverlayWindow(overlayWin);
      if (!overlayWin.isVisible()) {
        overlayWin.showInactive();
      }
      overlayWin.webContents.send('bloop:state-update', payload);
    }
  }

  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.webContents.send('bloop:state-update', payload);
  }

  updateTrayTooltip(snapshot);
}

function formatShortTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function updateTrayTooltip(snapshot) {
  if (!tray || tray.isDestroyed()) return;
  if (snapshot.mode === MODES.ON_BREAK) {
    tray.setToolTip(`Bloop — On break (${formatShortTime(snapshot.breakRemainingSeconds)} left)`);
    return;
  }
  tray.setToolTip(
    `Bloop Desk Buddy\nSitting: ${formatShortTime(snapshot.activeSittingSeconds)} / ${snapshot.settings.sittingThresholdMinutes}m\nWater in: ${formatShortTime(snapshot.waterRemainingSeconds)}`
  );
}

function createTray() {
  const icon = nativeImage.createFromBuffer(createBloopTrayPngBuffer());
  tray = new Tray(icon);
  tray.setToolTip('Bloop Desk Buddy');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Controls & Settings',
      click: () => openSettingsWindow(),
    },
    { type: 'separator' },
    {
      label: 'Pop In: Show Current Time',
      click: () => scheduler.triggerDemo(MODES.TIME_PEEK),
    },
    {
      label: 'Pop In: Drink Water Animation',
      click: () => scheduler.triggerDemo(MODES.WATER_REMINDER),
    },
    {
      label: 'Pop In: Stand-Up & 5-Min Break',
      click: () => scheduler.triggerDemo(MODES.STAND_REMINDER),
    },
    {
      label: 'Start 5-Min Break Now',
      click: () => scheduler.startBreak(),
    },
    { type: 'separator' },
    {
      label: 'Reset Sitting Timer',
      click: () => {
        scheduler.activeSittingSeconds = 0;
        scheduler.snoozeRemainingSeconds = 0;
        syncWindowsWithState(scheduler.getSnapshot(), false);
      },
    },
    {
      label: 'Quit Bloop',
      click: () => app.quit(),
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => openSettingsWindow());
}

function registerIpcHandlers() {
  ipcMain.handle('bloop:get-state', () => scheduler.getSnapshot());
  ipcMain.handle('bloop:ack-water', () => scheduler.acknowledgeWater());
  ipcMain.handle('bloop:start-break', () => scheduler.startBreak());
  ipcMain.handle('bloop:toggle-pause-break', () => scheduler.togglePauseBreak());
  ipcMain.handle('bloop:finish-break-early', () => scheduler.finishBreakEarly());
  ipcMain.handle('bloop:snooze-stand', (_event, minutes) =>
    scheduler.snoozeStandReminder(minutes)
  );
  ipcMain.handle('bloop:dismiss', () => scheduler.dismiss());
  ipcMain.handle('bloop:trigger-demo', (_event, mode) => scheduler.triggerDemo(mode));
  ipcMain.handle('bloop:open-settings', () => {
    openSettingsWindow();
    return true;
  });
  ipcMain.handle('bloop:reset-sitting', () => {
    scheduler.activeSittingSeconds = 0;
    scheduler.snoozeRemainingSeconds = 0;
    const snap = scheduler.getSnapshot();
    syncWindowsWithState(snap, false);
    return snap;
  });
  ipcMain.handle('bloop:update-settings', (_event, nextSettings) => {
    const saved = saveSettings(settingsFilePath, {
      ...scheduler.getSnapshot().settings,
      ...nextSettings,
    });
    return scheduler.updateSettings(saved);
  });
}

if (!getGotLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    openSettingsWindow();
  });

  app.whenReady().then(() => {
    settingsFilePath = path.join(app.getPath('userData'), 'bloop-settings.json');
    const initialSettings = loadSettings(settingsFilePath);

    scheduler = new ReminderScheduler(initialSettings, (snapshot, modeChanged) => {
      syncWindowsWithState(snapshot, modeChanged);
    });

    registerIpcHandlers();
    createOverlayWindow();
    createTray();

    screen.on('display-metrics-changed', () => {
      positionOverlayWindow(overlayWin);
    });

    // Main 1-second activity + reminder tick loop.
    tickInterval = setInterval(() => {
      const idleSeconds = powerMonitor.getSystemIdleTime();
      scheduler.tick(idleSeconds);
    }, 1000);

    // Friendly greeting pop-in shortly after startup so user knows Bloop is alive!
    setTimeout(() => {
      if (scheduler.getSnapshot().mode === MODES.HIDDEN) {
        scheduler.triggerDemo(MODES.TIME_PEEK);
      }
    }, 1200);
  });

  app.on('window-all-closed', (event) => {
    // Keep Bloop running in the system tray even when settings window is closed.
    event.preventDefault();
  });

  app.on('before-quit', () => {
    if (tickInterval) clearInterval(tickInterval);
    if (hideTimeout) clearTimeout(hideTimeout);
  });
}

