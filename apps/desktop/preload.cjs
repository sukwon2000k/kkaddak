const { contextBridge, ipcRenderer } = require('electron');

// 고정된 메시지만 노출합니다. 웹 화면이 Node나 임의 IPC를 호출할 수 없습니다.
contextBridge.exposeInMainWorld('kkaddakDesktop', {
  platform: process.platform,
  ...(process.platform === 'darwin' ? {
    macArmResult: mode => ipcRenderer.invoke('mac:arm-result', mode),
    macPermissions: () => ipcRenderer.invoke('mac:permissions'),
    macPermissionSettings: name => ipcRenderer.invoke('mac:permission-settings', name),
  } : {}),
  google: challenge => ipcRenderer.invoke('account:google', challenge),
  arm: mode => ipcRenderer.invoke('control:arm', mode),
  stop: () => ipcRenderer.send('control:stop'),
  input: event => ipcRenderer.send('control:input', event),
  setTheme: dark => ipcRenderer.send('window:theme', dark),
  minimize: () => ipcRenderer.send('control:minimize'),
  overlay: state => ipcRenderer.send('control:overlay', state),
  playMedia: state => ipcRenderer.invoke('control:media-play', state),
  stopMedia: () => ipcRenderer.send('control:media-stop'),
  onMediaDone: callback => {
    const listener = (_event, id, result) => callback(id, result);
    ipcRenderer.on('control:media-done', listener);
    return () => ipcRenderer.removeListener('control:media-done', listener);
  },
  onPointerError: callback => {
    const listener = () => callback();
    ipcRenderer.on('control:pointer-error', listener);
    return () => ipcRenderer.removeListener('control:pointer-error', listener);
  },
  onStopped: callback => {
    const listener = () => callback();
    ipcRenderer.on('control:stopped', listener);
    return () => ipcRenderer.removeListener('control:stopped', listener);
  },
});
