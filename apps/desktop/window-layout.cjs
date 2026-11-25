/** 창을 작업 영역 안에 맞춥니다. 보조 모니터의 음수 좌표도 그대로 지원합니다. */
function fitWindow(bounds, area) {
  const width = Math.min(bounds.width, area.width);
  const height = Math.min(bounds.height, area.height);
  return {
    x: Math.min(Math.max(bounds.x, area.x), area.x + area.width - width),
    y: Math.min(Math.max(bounds.y, area.y), area.y + area.height - height),
    width,
    height,
  };
}

module.exports = { fitWindow };
