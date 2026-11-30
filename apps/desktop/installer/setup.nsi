Unicode true
SetCompressor zlib
Name "KKADDAK"
!ifndef KKADDAK_OUTPUT
  !define KKADDAK_OUTPUT "..\release\KKADDAK-Setup.exe"
!endif
OutFile "${KKADDAK_OUTPUT}"
Icon "kkaddak.ico"
UninstallIcon "kkaddak.ico"
InstallDir "$LOCALAPPDATA\Programs\KKADDAK"
InstallDirRegKey HKCU "Software\KKADDAK" "InstallDir"
RequestExecutionLevel user

!include "MUI2.nsh"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\KKADDAK.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"
!insertmacro MUI_LANGUAGE "English"

Section
  SetOutPath "$INSTDIR"
  ; 이번 리소스에 포함되지 않는 이전 홈페이지 녹화본을 덮어 설치할 때 정리합니다.
  Delete "$INSTDIR\resources\web\demos\cursor.webm"
  Delete "$INSTDIR\resources\web\demos\cursor.webp"
  Delete "$INSTDIR\resources\web\demos\click.webm"
  Delete "$INSTDIR\resources\web\demos\click.webp"
  Delete "$INSTDIR\resources\web\demos\skill.webm"
  Delete "$INSTDIR\resources\web\demos\skill.webp"
  RMDir "$INSTDIR\resources\web\demos"
  File /r "..\release\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\KKADDAK" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\KKADDAK" "DisplayName" "KKADDAK"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\KKADDAK" "UninstallString" "$\"$INSTDIR\Uninstall.exe$\""
  CreateDirectory "$SMPROGRAMS\KKADDAK"
  CreateShortcut "$SMPROGRAMS\KKADDAK\KKADDAK.lnk" "$INSTDIR\KKADDAK.exe" "" "$INSTDIR\resources\kkaddak.ico"
  CreateShortcut "$DESKTOP\KKADDAK.lnk" "$INSTDIR\KKADDAK.exe" "" "$INSTDIR\resources\kkaddak.ico"
SectionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\KKADDAK\KKADDAK.lnk"
  RMDir "$SMPROGRAMS\KKADDAK"
  Delete "$DESKTOP\KKADDAK.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\KKADDAK"
  DeleteRegKey HKCU "Software\KKADDAK"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\KKADDAK.exe"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\vk_swiftshader_icd.json"
  Delete "$INSTDIR\LICENSE.electron.txt"
  Delete "$INSTDIR\LICENSES.chromium.html"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  RMDir "$INSTDIR"
SectionEnd
