const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bloopApi', {
  getState: () => ipcRenderer.invoke('bloop:get-state'),
  acknowledgeWater: () => ipcRenderer.invoke('bloop:ack-water'),
  startBreak: () => ipcRenderer.invoke('bloop:start-break'),
  togglePauseBreak: () => ipcRenderer.invoke('bloop:toggle-pause-break'),
  finishBreakEarly: () => ipcRenderer.invoke('bloop:finish-break-early'),
  snoozeStand: (minutes) => ipcRenderer.invoke('bloop:snooze-stand', minutes),
  dismiss: () => ipcRenderer.invoke('bloop:dismiss'),
  triggerDemo: (mode) => ipcRenderer.invoke('bloop:trigger-demo', mode),
  updateSettings: (settings) => ipcRenderer.invoke('bloop:update-settings', settings),
  openSettings: () => ipcRenderer.invoke('bloop:open-settings'),
  resetSittingTimer: () => ipcRenderer.invoke('bloop:reset-sitting'),
  onStateUpdate: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('bloop:state-update', listener);
    return () => ipcRenderer.removeListener('bloop:state-update', listener);
  },
});

