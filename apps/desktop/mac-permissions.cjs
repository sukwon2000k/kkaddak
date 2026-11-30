// 시스템 설정 주소는 앱 내부에서만 선택하고 렌더러에서는 권한 이름만 받는다.
const panels = {
  camera: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera',
  accessibility: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
};

/** 제어 화면에 macOS의 현재 권한 상태를 반환하고 사용자가 선택한 설정만 연다. */
function registerMacPermissions({ ipcMain, systemPreferences, shell, allowed }) {
  ipcMain.handle('mac:permissions', event => {
    if (!allowed(event)) return null;
    return {
      camera: systemPreferences.getMediaAccessStatus('camera'),
      accessibility: systemPreferences.isTrustedAccessibilityClient(false),
    };
  });
  ipcMain.handle('mac:permission-settings', async (event, name) => {
    if (!allowed(event) || (name !== 'camera' && name !== 'accessibility')) return false;
    if (name === 'accessibility') {
      // 첫 요청 시 시스템 권한 목록에 앱을 등록한다. 이미 허용됐다면 설정을 열 필요가 없다.
      if (systemPreferences.isTrustedAccessibilityClient(true)) return true;
    } else if (systemPreferences.getMediaAccessStatus('camera') === 'granted') {
      return true;
    }
    await shell.openExternal(panels[name]);
    return true;
  });
}
module.exports = { registerMacPermissions };
