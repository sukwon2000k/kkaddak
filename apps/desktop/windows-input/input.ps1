# 고정 명령과 숫자만 받아 Windows 마우스 입력으로 변환합니다.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class KKInput {
    private const uint MoveFlag = 0x0001;
    private const uint VirtualDesktopFlag = 0x4000;
    private const uint AbsoluteFlag = 0x8000;

    [StructLayout(LayoutKind.Sequential)]
    private struct MouseInput {
        public int X;
        public int Y;
        public uint Data;
        public uint Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct Input {
        public uint Type;
        // MOUSEINPUT는 INPUT 공용체에서 가장 큰 멤버입니다. 포인터 정렬은 런타임에 맡깁니다.
        public MouseInput Mouse;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint count, [In] Input[] inputs, int size);
    [DllImport("user32.dll")] private static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
    private static readonly int InputSize = Marshal.SizeOf(typeof(Input));

    private static Input MouseEvent(uint flags, int x = 0, int y = 0, int data = 0) {
        return new Input {
            Type = 0,
            Mouse = new MouseInput { X = x, Y = y, Flags = flags, Data = unchecked((uint)data) }
        };
    }

    private static uint Inject(Input[] events) {
        return SendInput((uint)events.Length, events, InputSize);
    }

    // Windows 입력 스트림에 실제 이동 이벤트를 넣습니다. 정규화 좌표는 전체 모니터에 대응합니다.
    public static bool Move(double x, double y) {
        const int max = 65535;
        return Inject(new[] { MouseEvent(MoveFlag | VirtualDesktopFlag | AbsoluteFlag,
            (int)Math.Round(x * max), (int)Math.Round(y * max)) }) == 1;
    }

    public static bool Mouse(uint flag, int data = 0) {
        return Inject(new[] { MouseEvent(flag, data: data) }) == 1;
    }

    // 클릭을 한 번에 보내 다른 입력이 누르기와 떼기 사이에 끼어들지 않게 합니다.
    public static bool Click(uint press, uint release) {
        uint count = Inject(new[] { MouseEvent(press), MouseEvent(release) });
        if (count == 1) Mouse(release);
        return count == 2;
    }
    public static void Key(byte key, bool up) {
        keybd_event(key, 0, up ? 2u : 0u, UIntPtr.Zero);
    }
}
'@
$wheel = 0.0
$holding = $false
$lastMoveX = [double]::NaN
$lastMoveY = [double]::NaN

# 실패를 창에 알릴 수 있도록 고정 메시지만 반환합니다.
function Report-PointerFailure {
    [Console]::WriteLine('pointer-error')
}
[Console]::WriteLine('ready')
try {
    while ($null -ne ($line = [Console]::ReadLine())) {
        $parts = $line.Split(' ')
        $command = $parts[0]
        if ($command -ne 'move') {
            $lastMoveX = [double]::NaN
            $lastMoveY = [double]::NaN
        }
        switch ($command) {
            'move' {
                $x = [double]::Parse($parts[1], [Globalization.CultureInfo]::InvariantCulture)
                $y = [double]::Parse($parts[2], [Globalization.CultureInfo]::InvariantCulture)
                # 손이 멈춘 동안 같은 좌표를 매 프레임 보내지 않습니다.
                if ($x -eq $lastMoveX -and $y -eq $lastMoveY) { break }
                if ([KKInput]::Move($x, $y)) {
                    $lastMoveX = $x
                    $lastMoveY = $y
                } else { Report-PointerFailure }
            }
            'dragStart' {
                if (!$holding) {
                    $holding = [KKInput]::Mouse(2)
                    if (!$holding) { Report-PointerFailure }
                }
            }
            'dragEnd' {
                if ($holding) {
                    $holding = ![KKInput]::Mouse(4)
                    if ($holding) { Report-PointerFailure }
                }
            }
            'click' {
                if ([KKInput]::Click(2, 4)) { [Console]::WriteLine('click-sent') }
                else { [Console]::WriteLine('click-rejected') }
            }
            'double' {
                if (![KKInput]::Click(2, 4)) { [Console]::WriteLine('click-rejected'); break }
                Start-Sleep -Milliseconds 80
                if ([KKInput]::Click(2, 4)) { [Console]::WriteLine('click-sent') }
                else { [Console]::WriteLine('click-rejected') }
            }
            'right' {
                if ([KKInput]::Click(8, 16)) { [Console]::WriteLine('click-sent') }
                else { [Console]::WriteLine('click-rejected') }
            }
            'scroll' {
                $wheel -= [double]::Parse($parts[1], [Globalization.CultureInfo]::InvariantCulture) * 6
                $ticks = [int][Math]::Truncate($wheel / 120)
                if ($ticks) {
                    $wheel -= $ticks * 120
                    if (![KKInput]::Mouse(2048, $ticks * 120)) { Report-PointerFailure }
                }
            }
            'desktop' {
                [KKInput]::Key(91, $false)
                try { [KKInput]::Key(68, $false); [KKInput]::Key(68, $true) }
                finally { [KKInput]::Key(91, $true) }
            }
            'zoomIn' {
                [KKInput]::Key(17, $false)
                try { [KKInput]::Key(187, $false); [KKInput]::Key(187, $true) }
                finally { [KKInput]::Key(17, $true) }
            }
            'zoomOut' {
                [KKInput]::Key(17, $false)
                try { [KKInput]::Key(189, $false); [KKInput]::Key(189, $true) }
                finally { [KKInput]::Key(17, $true) }
            }
            'release' {
                if ($holding) { $holding = ![KKInput]::Mouse(4) }
                $wheel = 0
            }
            'quit' { return }
        }
    }
} finally {
    if ($holding) { [void][KKInput]::Mouse(4) }
}
