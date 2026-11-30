#!/bin/bash
# 완성된 DMG를 열어 실제 설치에 포함될 앱과 보조 도구를 해당 CPU의 macOS에서 검사한다.
set -euo pipefail
case "${1:-}" in arm64) cpu=arm64 ;; x64) cpu=x86_64 ;; *) exit 2 ;; esac
[[ $(uname -s) == Darwin && $(uname -m) == "$cpu" ]] || { echo '해당 CPU의 macOS 실행기가 필요합니다.' >&2; exit 1; }
desktop=$(cd "$(dirname "$0")/.." && pwd)
dmg="$desktop/release/KKADDAK-mac-$1.dmg"
work=$(mktemp -d)
mount="$work/image"
mkdir "$mount"
app_pid=''
attached=0
cleanup() {
  if [[ -n "$app_pid" ]]; then kill "$app_pid" 2>/dev/null || true; wait "$app_pid" 2>/dev/null || true; fi
  if [[ $attached == 1 ]]; then hdiutil detach "$mount" || return; fi
  rm -rf "$work"
}
trap cleanup EXIT
hdiutil verify "$dmg"
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$dmg"
attached=1
bundle="$work/KKADDAK.app"
ditto "$mount/KKADDAK.app" "$bundle"
res="$bundle/Contents/Resources"
binary="$bundle/Contents/MacOS/KKADDAK"
codesign --verify --deep --strict "$bundle"
# -verify_arch 뒤의 인자는 모두 CPU 이름으로 해석되므로 검사할 파일을 먼저 지정한다.
lipo "$binary" -verify_arch "$cpu"
lipo "$res/mac-input" -verify_arch "$cpu"
test -x "$res/mac-input"
# 모델이 누락되면 로그인 화면은 정상처럼 보여도 손 인식은 실패한다.
for asset in index.html mediapipe/hand_landmarker.task mediapipe/vision-worker.js mediapipe/wasm/vision_wasm_internal.wasm gesture-image-model-multiview/hand-image.onnx; do
  test -s "$res/web/$asset" || { echo "웹 리소스 누락: $asset" >&2; exit 1; }
done
test -n "$(/usr/libexec/PlistBuddy -c 'Print NSCameraUsageDescription' "$bundle/Contents/Info.plist")"
codesign -d --entitlements - --xml "$bundle" >"$work/entitlements.plist"
test "$(/usr/libexec/PlistBuddy -c 'Print :com.apple.security.device.camera' "$work/entitlements.plist")" = true
cd "$desktop"
node - "$res/app.asar" <<'JS'
// 앱 내부에 저장된 주소와 필요한 권한 모듈을 확인한다.
const {extractFile} = require('@electron/asar');
const archive = process.argv[2];
const config = JSON.parse(extractFile(archive, 'config.json'));
if (config.apiOrigin !== process.env.KKADDAK_API_ORIGIN) throw Error('로그인 API 주소가 빌드 설정과 다릅니다.');
for (const file of ['main.cjs', 'preload.cjs', 'mac-permissions.cjs']) {
  if (!extractFile(archive, file).length) throw Error(file);
}
JS
# 다른 프로세스의 응답을 성공으로 오인하지 않게 하고 실제 까딱 프로세스에서 화면 파일을 요청한다.
if lsof -n -iTCP:47851 -sTCP:LISTEN >/dev/null; then echo '검증용 포트가 사용 중입니다.' >&2; exit 1; fi
"$binary" "--user-data-dir=$work/profile" >"$work/app.log" 2>&1 &
app_pid=$!
for ((attempt=1; attempt<=45; attempt++)); do
  if ! kill -0 "$app_pid" 2>/dev/null; then break; fi
  if curl -fsS --max-time 2 http://127.0.0.1:47851/ -o "$work/served.html" 2>/dev/null &&
     cmp -s "$res/web/index.html" "$work/served.html"; then
    sleep 3
    if kill -0 "$app_pid" 2>/dev/null; then echo 'DMG·서명·CPU·모델·앱 기동 검사 통과'; exit 0; fi
  fi
  sleep 1
done
cat "$work/app.log" >&2
exit 1
