// 카메라 권한 없이도 손 추적 방식을 보여주는 정적인 관절 예시입니다.
const fingers = [
  '144,256 109,233 81,211 60,193 42,173',
  '144,256 108,150 98,105 89,70 83,45',
  '144,256 134,140 128,96 149,70 158,48',
  '144,256 160,145 164,107 183,82 203,66',
  '144,256 181,156 186,129 206,115 225,103',
];
const joints = [...new Set(fingers.flatMap(finger => finger.split(' ')))];

/** 로그인과 홈 미리보기에서 동일한 정적 관절선을 그립니다. */
export function HandLandmarks() {
  return (
      <svg viewBox="0 0 270 285" aria-hidden="true">
        {fingers.map(points => <polyline key={points} points={points} />)}
        <polyline points="108,150 134,140 160,145 181,156" />
        {joints.map(joint => {
          const [x, y] = joint.split(',');
          return <circle key={joint} cx={x} cy={y} r="3.4" />;
        })}
        {fingers.map(points => {
          const [x, y] = points.split(' ').at(-1)!.split(',');
          return <circle className="fingertip" key={points} cx={x} cy={y} r="5" />;
        })}
      </svg>
  );
}

export function DesktopLoginArt() {
  return (
    <div className="desktop-login-art">
      <HandLandmarks />
      <div><h2>손가락 까딱,<br />Windows가 움직여요.</h2>
        <p>웹캠으로 커서, 클릭, 드래그를 조작하세요.</p></div>
    </div>
  );
}
