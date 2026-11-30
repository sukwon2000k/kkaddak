const { BrowserWindow, globalShortcut, screen } = require('electron');
const { join } = require('node:path');

/** 실제 커서가 있는 화면에 입력을 가로채지 않는 투명 창을 띄웁니다. */
function createOverlay(origin, profile, onMediaDone, onFailure) {
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    webPreferences: {
      session: profile,
      preload: join(__dirname, 'overlay-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  window.setIgnoreMouseEvents(true);
  if (process.platform === 'darwin') {
    window.setVisibleOnAllWorkspaces(true, {visibleOnFullScreen: true, skipTransformProcessType: true});
  }
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  let ready = false;
  let state = null;
  let media = null;
  let escapeRegistered = false;
  let timer;
  let clickResult = null;
  let clickTimer;

  function draw() {
    if (!ready || window.isDestroyed()) return;
    if (!state && !media) {
      window.hide();
      return;
    }
    const point = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(point);
    const bounds = media ? display.bounds : display.workArea;
    const current = window.getBounds();
    const boundsChanged = Object.keys(bounds).some(key => bounds[key] !== current[key]);
    if (boundsChanged) window.setBounds(bounds);
    window.webContents.send('overlay:draw', state ? {
      ...state,
      clickResult,
      x: point.x - bounds.x,
      y: point.y - bounds.y,
    } : null);
    const showing = !window.isVisible();
    if (showing) window.showInactive();
    // Windows의 팝업 최상단 레벨을 표시·화면 크기 변경 때만 적용합니다.
    // 창은 포커스를 받지 않고 마우스 입력은 아래 앱에 그대로 전달합니다.
    if (showing || boundsChanged) window.setAlwaysOnTop(true, 'pop-up-menu');
  }

  /** 까딱 창이 숨겨져 있어도 재생 중에만 Esc를 받습니다. */
  function releaseEscape() {
    if (!escapeRegistered) return;
    escapeRegistered = false;
    globalShortcut.unregister('Escape');
  }

  function finish(reason) {
    const current = media;
    if (!current) return;
    media = null;
    releaseEscape();
    clearTimeout(timer);
    if (!window.isDestroyed()) window.webContents.send('overlay:media-stop');
    onMediaDone(current.id, reason);
    draw();
  }

  window.webContents.on('render-process-gone', () => {
    ready = false;
    finish('error');
    window.hide();
    onFailure();
  });
  window.loadURL(origin + '/?desktop-overlay=1').catch(onFailure);

  return {
    ready(event) {
      if (!window.isDestroyed() && event.sender === window.webContents &&
          event.senderFrame === window.webContents.mainFrame) {
        ready = true;
        draw();
      }
    },
    update(next) {
      state = next;
      if (!next) {
        clearTimeout(clickTimer);
        clickResult = null;
      }
      draw();
    },
    showClickResult(result) {
      clickResult = result;
      clearTimeout(clickTimer);
      draw();
      clickTimer = setTimeout(() => {
        clickResult = null;
        draw();
      }, 1600);
    },
    play(next) {
      if (!ready || window.isDestroyed() || media) return false;
      media = next;
      escapeRegistered = globalShortcut.register('Escape', () => finish('cancelled'));
      draw();
      window.webContents.send('overlay:media-play', next);
      // 디코더가 멎어도 제어 화면이 계속 재생 중에 머무르지 않도록 합니다.
      timer = setTimeout(() => finish('error'), (Math.max(5, next.end - next.start) + 12) * 1000);
      return true;
    },
    complete(event, id, result) {
      if (!window.isDestroyed() && event.sender === window.webContents &&
          event.senderFrame === window.webContents.mainFrame && media?.id === id) {
        finish(result === 'complete' ? 'complete' : 'error');
      }
    },
    stopMedia: () => finish('cancelled'),
    close() {
      releaseEscape();
      clearTimeout(timer);
      clearTimeout(clickTimer);
      if (!window.isDestroyed()) window.destroy();
    },
  };
}

module.exports = { createOverlay };
