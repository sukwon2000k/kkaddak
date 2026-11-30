#!/bin/bash
# 프로젝트 루트에서 실행하면 현재 소스로 Mac 설치 이미지를 다시 만든다.
set -euo pipefail
root=$(cd "$(dirname "$0")/../../.." && pwd)
desktop="$root/apps/desktop"
if [[ $(uname -s) != Darwin ]]; then echo 'macOS에서 실행하세요.' >&2; exit 1; fi
arch=${1:-arm64}
case "$arch" in arm64) cpu=arm64 ;; x64) cpu=x86_64 ;; *) echo 'arm64 또는 x64를 지정하세요.' >&2; exit 1 ;; esac
export KKADDAK_API_ORIGIN=${KKADDAK_API_ORIGIN:-https://3.34.124.189}
cd "$root"
npm ci
npm run build
cd "$desktop"
npm ci
# 저장소의 개발용 config.json은 유지하고 임시 프로젝트에서 운영 설정을 주입한다.
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/installer"
cp ./*.cjs package.json "$stage/"
cp installer/kkaddak.icns installer/tray.png "$stage/installer/"
node -e 'const u=new URL(process.env.KKADDAK_API_ORIGIN); if(u.protocol!=="https:" || u.origin!==process.env.KKADDAK_API_ORIGIN) throw Error("HTTPS 운영 주소를 확인하세요."); process.stdout.write(JSON.stringify({apiOrigin:u.origin}))' > "$stage/config.json"
# 동일한 제스처 명령을 선택한 CPU에 맞는 Quartz 실행 파일로 변환한다.
xcrun clang -arch "$cpu" -mmacosx-version-min=13.0 -O2 macos-input/input.c -framework CoreGraphics -framework CoreFoundation -o "$stage/mac-input"
cp -R "$root/dist" "$stage/web"
cp "$root/THIRD_PARTY_NOTICES.txt" "$stage/" 
cat > "$stage/builder.yml" <<'YAML'
appId: com.kkaddak.desktop
productName: KKADDAK
artifactName: KKADDAK-mac-${arch}.${ext}
electronVersion: 45.4.1
files:
  - "*.cjs"
  - config.json
extraResources:
  - mac-input
  - from: installer/tray.png
    to: tray.png
  - web
  - THIRD_PARTY_NOTICES.txt
mac:
  target: dmg
  icon: installer/kkaddak.icns
  binaries:
    - Contents/Resources/mac-input
  extendInfo:
    NSCameraUsageDescription: 까딱은 손동작을 인식하기 위해 카메라를 사용합니다.
YAML
"$desktop/node_modules/.bin/electron-builder" --projectDir "$stage" --config "$stage/builder.yml" --mac dmg "--$arch"
mkdir -p "$desktop/release"
cp "$stage/dist/KKADDAK-mac-$arch.dmg" "$desktop/release/"
