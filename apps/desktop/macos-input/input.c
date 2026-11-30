/* 까딱이 허용한 제스처 명령만 Quartz 이벤트로 변환한다. 카메라 영상은 받지 않는다. */
#include <CoreGraphics/CoreGraphics.h>
#include <math.h>
#include <stdbool.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

static bool dragging;
static double scroll_rest;

/* Quartz 전역 좌표에서 마우스 위치를 가져온다. 실패하면 입력을 전송하지 않는다. */
static bool position(CGPoint *point) {
    CGEventRef event = CGEventCreate(NULL);
    if (!event) return false;
    *point = CGEventGetLocation(event);
    CFRelease(event);
    return true;
}

static bool mouse(CGEventType type, CGPoint point, CGMouseButton button, int count) {
    CGEventRef event = CGEventCreateMouseEvent(NULL, type, point, button);
    if (!event) return false;
    if (count) CGEventSetIntegerValueField(event, kCGMouseEventClickState, count);
    CGEventPost(kCGHIDEventTap, event);
    CFRelease(event);
    return true;
}

/* 두 번째 클릭의 clickState를 2로 보내 Finder와 일반 앱이 더블 클릭으로 처리한다. */
static bool click(CGPoint point, bool right, int count) {
    CGMouseButton button = right ? kCGMouseButtonRight : kCGMouseButtonLeft;
    return mouse(right ? kCGEventRightMouseDown : kCGEventLeftMouseDown, point, button, count)
        && mouse(right ? kCGEventRightMouseUp : kCGEventLeftMouseUp, point, button, count);
}

static void key(CGKeyCode code, CGEventFlags flags) {
    for (int down = 1; down >= 0; --down) {
        CGEventRef event = CGEventCreateKeyboardEvent(NULL, code, down);
        if (!event) return;
        CGEventSetFlags(event, flags);
        CGEventPost(kCGHIDEventTap, event);
        CFRelease(event);
    }
}

static void release_input(void) {
    CGPoint point;
    if (dragging && position(&point)) mouse(kCGEventLeftMouseUp, point, kCGMouseButtonLeft, 1);
    dragging = false;
    scroll_rest = 0;
}

int main(void) {
    char line[128];
    setvbuf(stdout, NULL, _IOLBF, 0);
    if (!CGPreflightPostEventAccess() && !CGRequestPostEventAccess()) return 1;
    puts("ready");
    while (fgets(line, sizeof line, stdin)) {
        line[strcspn(line, "\r\n")] = 0;
        if (!strcmp(line, "quit")) break;
        if (!strcmp(line, "release")) { release_input(); continue; }
        CGPoint point;
        if (!position(&point)) { puts("pointer-error"); continue; }
        double x, y;
        if (sscanf(line, "move %lf %lf", &x, &y) == 2) {
            if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) continue;
            CGDirectDisplayID display = CGMainDisplayID(), found;
            uint32_t count = 0;
            if (CGGetDisplaysWithPoint(point, 1, &found, &count) == kCGErrorSuccess && count) display = found;
            CGRect bounds = CGDisplayBounds(display);
            point = CGPointMake(bounds.origin.x + x * (bounds.size.width - 1),
                                bounds.origin.y + y * (bounds.size.height - 1));
            mouse(dragging ? kCGEventLeftMouseDragged : kCGEventMouseMoved, point, kCGMouseButtonLeft, 0);
        } else if (!strcmp(line, "dragStart") && !dragging) {
            dragging = mouse(kCGEventLeftMouseDown, point, kCGMouseButtonLeft, 1);
        } else if (!strcmp(line, "dragEnd")) {
            release_input();
        } else if (!strcmp(line, "click") || !strcmp(line, "right") || !strcmp(line, "double")) {
            bool ok = click(point, !strcmp(line, "right"), 1);
            if (ok && !strcmp(line, "double")) { usleep(70000); ok = click(point, false, 2); }
            puts(ok ? "click-sent" : "click-rejected");
        } else if (sscanf(line, "scroll %lf", &x) == 1 && isfinite(x) && fabs(x) <= 150) {
            scroll_rest -= x;
            int delta = (int)scroll_rest;
            scroll_rest -= delta;
            if (delta) {
                CGEventRef event = CGEventCreateScrollWheelEvent(NULL, kCGScrollEventUnitPixel, 1, delta);
                if (event) { CGEventPost(kCGHIDEventTap, event); CFRelease(event); }
            }
        } else if (!strcmp(line, "zoomIn")) key(24, kCGEventFlagMaskCommand);
        else if (!strcmp(line, "zoomOut")) key(27, kCGEventFlagMaskCommand);
        else if (!strcmp(line, "desktop")) key(103, 0); /* F11: 데스크탑 보기 기본 단축키 */
    }
    release_input();
    return 0;
}
