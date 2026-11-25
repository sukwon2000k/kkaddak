const { contextBridge, ipcRenderer } = require('electron');

/** 오버레이는 화면 데이터 수신과 재생 결과 보고만 할 수 있습니다. */
function subscribe(channel, callback) {
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('kkaddakOverlay', {
  ready: () => ipcRenderer.send('overlay:ready'),
  onDraw: callback => subscribe('overlay:draw', callback),
  onPlay: callback => subscribe('overlay:media-play', callback),
  onStop: callback => subscribe('overlay:media-stop', callback),
  complete: (id, result) => ipcRenderer.send('overlay:media-done', id, result),
});
