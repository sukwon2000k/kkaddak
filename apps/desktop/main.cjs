const { app, BrowserWindow, dialog, globalShortcut, ipcMain, session, shell, Tray, Menu, screen, powerMonitor, systemPreferences, nativeImage } = require('electron');
const { spawn } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createInterface } = require('node:readline');
const { fitWindow } = require('./window-layout.cjs');
const { createOverlay } = require('./overlay.cjs');
const { serveLocal } = require('./local-site.cjs');
const config = require('./config.json');
const apiOrigin = process.env.KKADDAK_API_ORIGIN || config.apiOrigin;

let win;
let site;
let helper;
let armed = false;
let armRequest = 0;
let lastSignal = 0;
let lastFrame = 0;
let inputSuspended = true;
let overlay;
let tray;
let overlayActive = false;
let ready = null;
let lastZoom = 0;
const native = new Set(['move','dragStart','dragEnd','click','double','right','scroll','desktop','zoomIn','zoomOut']);

function allowed(event) {
  const frame = event.senderFrame;
  return win && !win.isDestroyed() && frame &&
    event.sender === win.webContents && frame === win.webContents.mainFrame &&
    URL.parse(frame.url)?.origin === site.origin;
}

function send(line) {
  if (!helper?.stdin.writable) return false;
  // 이동 요청이 쌓여 있어도 드래그 해제 명령은 보냅니다.
  if (line !== 'release' && helper.stdin.writableLength > 4096) return false;
  helper.stdin.write(line + '\n');
  return true;
}

function stop(notify = false) {
  // 입력 준비가 진행 중일 때도 중지 요청이 우선합니다.
  armRequest++;
  const wasArmed = armed;
  armed = false;
  inputSuspended = true;
  overlayActive = false;
  send('release');
  overlay?.update(null);
  overlay?.stopMedia();
  if (notify && wasArmed && win && !win.isDestroyed()) win.webContents.send('control:stopped');
}

/** OS 입력은 Windows의 고정 보조 프로세스에 넘기고, 준비 확인 전에 제어를 켜지 않습니다. */
function prepareInput() {
  if (!['win32', 'darwin'].includes(process.platform)) return Promise.resolve(false);
  if (process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(true)) return Promise.resolve(false);
  if (ready) return ready;
  const options = { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] };
  if (process.platform === 'darwin') {
    // 손쉬운 사용을 허용한 뒤에만 서명된 앱 번들 안의 입력 도구를 실행한다.
    helper = spawn(join(process.resourcesPath, 'mac-input'), [], options);
  } else {
    const source = readFileSync(join(__dirname, 'windows-input', 'input.ps1'), 'utf8');
    const encoded = Buffer.from(source, 'utf16le').toString('base64');
    helper = spawn('powershell.exe', ['-NoProfile','-NonInteractive','-EncodedCommand',encoded], options);
  }
  helper.stdin.on('error', () => stop(true));
  const processHandle = helper;
  ready = new Promise(resolve => {
    let lastPointerError = 0;
    const timeout = setTimeout(() => { processHandle.kill(); resolve(false); }, 8000);
    const messages = createInterface({ input: processHandle.stdout });
    messages.on('line', line => {
      if (line === 'ready') {
        clearTimeout(timeout);
        resolve(true);
      }
      if (armed && helper === processHandle) {
        if (line === 'click-sent') overlay?.showClickResult('sent');
        if (line === 'click-rejected') overlay?.showClickResult('rejected');
      }
      // 거부가 매 프레임 발생해도 오류 알림은 초당 한 번만 보냅니다.
      if (line === 'pointer-error' && armed && helper === processHandle &&
          Date.now() - lastPointerError >= 1000 && win && !win.isDestroyed()) {
        lastPointerError = Date.now();
        win.webContents.send('control:pointer-error');
      }
    });
    const closed = () => {
      clearTimeout(timeout);
      messages.close();
      if (helper === processHandle) { helper = null; ready = null; stop(true); }
      resolve(false);
    };
    processHandle.once('error',closed);
    processHandle.once('exit',closed);
  });
  return ready;
}

async function startApp() {
  const built = app.isPackaged ? join(process.resourcesPath,'web') : join(__dirname,'../../dist');
  site = await serveLocal(built, apiOrigin);
  // 스킬과 게스트 설정은 디스크에 보존하고, 인증 쿠키는 앱을 열 때 초기화합니다.
  const profile = session.fromPartition('persist:kkaddak-desktop');
  await profile.clearStorageData({ storages: ['cookies'] });
  profile.setPermissionCheckHandler((_contents, permission, origin) => permission === 'media' && origin === site.origin);
  profile.setPermissionRequestHandler((contents, permission, callback, details) => {
    const trusted = contents === win?.webContents && permission === 'media' &&
      new URL(details.requestingUrl).origin === site.origin && !details.mediaTypes?.includes('audio');
    if (trusted && process.platform === 'darwin') {
      systemPreferences.askForMediaAccess('camera').then(callback, () => callback(false));
    } else callback(trusted);
  });
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const initial = fitWindow({
    x: area.x + Math.floor((area.width - 1160) / 2),
    y: area.y + Math.floor((area.height - 780) / 2),
    width: 1160,
    height: 780,
  }, area);
  win = new BrowserWindow({
    ...initial,
    minWidth: Math.min(600, area.width),
    minHeight: Math.min(530, area.height),
    autoHideMenuBar: true,
    backgroundColor: '#f7f8fa',
    ...(process.platform === 'win32' ? {
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: '#ffffff', symbolColor: '#0f172a', height: 42 },
    } : {}),
    webPreferences: {
      session: profile,
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  win.webContents.on('will-navigate',(event,url) => {
    if (new URL(url).origin !== site.origin) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  win.webContents.on('render-process-gone', () => stop());
  win.webContents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (mainFrame && !inPlace) stop();
  });
  win.on('closed', () => {
    if (overlay) app.quit();
  });
  win.on('close', () => stop());

  if (['win32', 'darwin'].includes(process.platform)) {
    overlay = createOverlay(site.origin, profile, (id, reason) => {
      if (!win.isDestroyed()) win.webContents.send('control:media-done', id, reason);
    }, () => stop(true));
    const icon = app.isPackaged
      ? join(process.resourcesPath, 'kkaddak.ico')
      : join(__dirname, 'installer', 'kkaddak.ico');
    const trayIcon = process.platform === 'darwin'
      ? nativeImage.createFromPath(join(process.resourcesPath, 'tray.png')).resize({height: 18})
      : icon;
    tray = new Tray(trayIcon);
    tray.setToolTip('까딱 KKADDAK');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '까딱 열기', click: showWindow },
      { label: '제어 해제', click: () => stop(true) },
      { label: '종료', click: () => app.quit() },
    ]));
    tray.on('click', showWindow);
  }

  if (process.platform === 'darwin') {
    require('./mac-permissions.cjs').registerMacPermissions({ ipcMain, systemPreferences, shell, allowed });
  }
  ipcMain.handle('account:google', async (event, challenge) => {
    if (!allowed(event) || typeof challenge !== 'string' || !/^[a-f0-9]{64}$/.test(challenge)) return false;
    const url = new URL('/api/auth/google', apiOrigin);
    url.searchParams.set('desktop', challenge);
    await shell.openExternal(url.href);
    return true;
  });
  /** 권한과 세션을 검사해 입력을 준비하고 실패한 단계를 화면에 전달한다. */
  async function startControl(event, mode) {
    if (!allowed(event) || (mode !== 'guest' && mode !== 'account')) return false;
    // 첫 실행에서 권한 부족으로 실패한 비상 정지 단축키는 권한 승인 후 다시 등록한다.
    if (!emergency && process.platform === 'darwin') emergency = registerEmergency();
    if (!emergency) return 'shortcut';
    const request = ++armRequest;
    try {
      // 게스트는 같은 앱에서 Windows 입력을 직접 준비합니다. 계정 모드만 서버 인증을 확인합니다.
      if (mode === 'account') {
        const result = await profile.fetch(site.origin + '/api/auth/me', { credentials: 'include' }).catch(() => null);
        if (!result?.ok) return 'session';
        if (request !== armRequest || !allowed(event)) return false;
      }
      if (process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)) return 'accessibility';
      if (!(await prepareInput())) return 'helper';
      if (request !== armRequest || !allowed(event)) return false;
      armed = true;
      lastFrame = lastSignal = Date.now();
      inputSuspended = true;
      lastZoom = 0;
      return true;
    } catch { return false; }
  }
  // 구버전 렌더러가 실패 문자열을 성공으로 오인하지 않도록 기존 채널은 boolean을 유지한다.
  ipcMain.handle('control:arm', async (event, mode) => (await startControl(event, mode)) === true);
  if (process.platform === 'darwin') ipcMain.handle('mac:arm-result', startControl);
  ipcMain.on('control:stop', event => { if (allowed(event)) stop(); });
  // 네이티브 제목 표시줄의 버튼도 앱의 테마와 맞춥니다.
  ipcMain.on('window:theme', (event, dark) => {
    if (process.platform !== 'win32' || !allowed(event) || typeof dark !== 'boolean') return;
    win.setTitleBarOverlay({ color: dark ? '#0c1018' : '#ffffff', symbolColor: dark ? '#e5eaff' : '#0f172a', height: 42 });
  });
  ipcMain.on('control:minimize', event => {
    if (allowed(event)) win.minimize();
  });
  ipcMain.on('control:overlay', (event, state) => {
    if (!allowed(event) || !armed || !state || typeof state !== 'object') return;
    const active = state.active === true;
    if (active && !overlayActive && state.hide === true && tray) win.hide();
    overlayActive = active;
    const clean = (value, limit) => typeof value === 'string' ? value.slice(0, limit) : '';
    const labels = Array.isArray(state.labels) ? state.labels.slice(0, 6).map(label => clean(label, 40)) : [];
    const kind = ['opening', 'menu', 'skills', 'windows'].includes(state.kind) ? state.kind : '';
    overlay?.update({
      active,
      lost: state.lost === true,
      mode: clean(state.mode, 100),
      title: clean(state.title, 45),
      kind,
      labels,
      selected: Number.isInteger(state.selected) ? state.selected : -1,
      progress: Number.isFinite(state.progress) ? Math.max(0, Math.min(1, state.progress)) : 0,
    });
  });
  ipcMain.handle('control:media-play', (event, data) => {
    if (!allowed(event) || !armed || !data ||
        typeof data.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(data.id)) return false;
    const isMedia = value => value === null ||
      (typeof value === 'string' && value.startsWith('blob:' + site.origin + '/') && value.length < 200);
    if (!isMedia(data.video) || !isMedia(data.audio) || (!data.video && !data.audio) ||
        !Number.isFinite(data.start) || !Number.isFinite(data.end) ||
        data.start < 0 || data.end <= data.start || data.end - data.start > 3600) return false;
    return overlay?.play({
      id: data.id, video: data.video, audio: data.audio,
      start: data.start, end: data.end,
      displayMode: ['original', 'fullscreen', 'contain', 'corner', 'translucent'].includes(data.displayMode)
        ? data.displayMode : data.fullscreen === true ? 'fullscreen' : 'original',
      volume: Number.isFinite(data.volume) ? Math.max(0, Math.min(150, data.volume)) : 100,
    }) ?? false;
  });
  ipcMain.on('control:media-stop', event => {
    if (allowed(event)) overlay?.stopMedia();
  });
  ipcMain.on('overlay:ready', event => overlay?.ready(event));
  ipcMain.on('overlay:media-done', (event, id, result) => overlay?.complete(event, id, result));
  ipcMain.on('control:input', (event, data) => {
    if (!allowed(event) || !armed || !data || typeof data !== 'object') return;
    // 렌더러 생존과 유효한 손 추적은 별도 신호로 처리합니다.
    if (data.command === 'pulse') {
      lastSignal = Date.now();
      return;
    }
    if (data.command === 'heartbeat') {
      lastFrame = Date.now();
      inputSuspended = false;
      return;
    }
    if (!native.has(data.command)) return;
    const click = data.command === 'click' || data.command === 'double' || data.command === 'right';
    if (inputSuspended && data.command !== 'dragEnd') {
      if (click) overlay?.showClickResult('rejected');
      return;
    }
    if (data.command === 'move') {
      if (![data.x,data.y].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) return;
      send(`move ${data.x.toFixed(5)} ${data.y.toFixed(5)}`);
    } else if (data.command === 'scroll') {
      if (!Number.isFinite(data.value) || Math.abs(data.value) > 150) return;
      send(`scroll ${data.value.toFixed(2)}`);
    } else if (data.command === 'zoomIn' || data.command === 'zoomOut') {
      if (Date.now() - lastZoom >= 260) { send(data.command); lastZoom = Date.now(); }
    } else if (click) {
      if (!send(data.command)) overlay?.showClickResult('rejected');
    } else {
      send(data.command);
    }
  });
  const registerEmergency = () => globalShortcut.register('Control+Alt+F12', () => stop(true));
  let emergency = registerEmergency();
  const watchdog = setInterval(() => {
    if (!armed) return;
    if (Date.now() - lastSignal > 4000) {
      stop(true);
    } else if (!inputSuspended && Date.now() - lastFrame > 1000) {
      inputSuspended = true;
      send('release');
    }
  }, 400);
  // 덮개를 닫거나 화면을 잠그는 순간 드래그를 놓고 진행 중인 시작 요청도 취소한다.
  const pauseInput = () => stop(true);
  if (process.platform === 'darwin') {
    powerMonitor.on('suspend', pauseInput);
    powerMonitor.on('lock-screen', pauseInput);
  }
  app.once('before-quit', () => {
    if (process.platform === 'darwin') {
      powerMonitor.removeListener('suspend', pauseInput);
      powerMonitor.removeListener('lock-screen', pauseInput);
    }
    stop();
    clearInterval(watchdog);
    overlay?.close();
    globalShortcut.unregisterAll();
    tray?.destroy();
    if (helper?.stdin.writable) helper.stdin.end('quit\n');
    site.close();
  });
  if (process.platform === 'darwin') app.on('activate', showWindow);
  await win.loadURL(site.origin + '/#login');
}

function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  // 알림 영역에서 돌아올 때 해상도가 달라졌거나 창이 화면 밖에 있으면 복구합니다.
  if (!win.isMaximized() && !win.isFullScreen()) {
    const bounds = win.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    const fitted = fitWindow(bounds, area);
    win.setMinimumSize(Math.min(600, area.width), Math.min(530, area.height));
    if (Object.keys(fitted).some(key => fitted[key] !== bounds[key])) win.setBounds(fitted);
  }
  win.show();
  win.focus();
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', showWindow);
  app.whenReady().then(startApp).catch(error => {
    dialog.showErrorBox('까딱을 실행하지 못했어요', error.message);
    app.quit();
  });
} else {
  app.quit();
}

app.on('window-all-closed', () => app.quit());
