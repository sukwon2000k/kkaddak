import { useCallback, useEffect, useRef, useState } from 'react';
import type { MacPermissionState } from '../desktopBridge';

/** 연결 상태가 바뀌거나 설정에서 돌아오면 실제 권한을 다시 읽는다. 조회만으로 시스템 창을 열지는 않는다. */
export function useMacPermissions(cameraStatus: string) {
  const bridge = window.kkaddakDesktop;
  const [permissions, setPermissions] = useState<MacPermissionState | null>(null);
  const [help, setHelp] = useState('');
  const [opening, setOpening] = useState(false);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    if (!bridge?.macPermissions) return;
    const id = ++version.current;
    try {
      const value = await bridge.macPermissions();
      if (id === version.current) setPermissions(value);
    } catch {
      // 구버전 브리지나 종료 중인 창에서는 기존 카메라·제어 버튼을 유지한다.
      if (id === version.current) setPermissions(null);
    }
  }, [bridge]);
  useEffect(() => {
    void refresh();
    const onFocus = () => { if (!document.hidden) void refresh(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      ++version.current;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refresh, cameraStatus]);

  /** 설정 이동이 막힌 경우에도 사용자가 해당 메뉴에 직접 갈 수 있게 안내한다. */
  async function openSettings(name: 'camera' | 'accessibility') {
    if (!bridge?.macPermissionSettings || opening) return;
    setOpening(true);
    setHelp('');
    try {
      if (!await bridge.macPermissionSettings(name)) throw Error();
    } catch {
      const panel = name === 'camera' ? '카메라' : '손쉬운 사용';
      setHelp(`시스템 설정 → 개인정보 보호 및 보안 → ${panel}에서 까딱을 허용해 주세요.`);
    } finally {
      setOpening(false);
      void refresh();
    }
  }
  return { permissions, openSettings, opening, help };
}
