import { useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";

/** 반응 정도를 바꾸면 마우스를 따라오는 점의 스프링 반응이 달라지는 독립 데모입니다. */
export function ReactionPreview() {
  const [speed, setSpeed] = useState(45);
  const x = useMotionValue(50);
  const y = useMotionValue(50);
  const reduce = useReducedMotion();
  const followX = useSpring(x, { stiffness: 40 + speed * 5, damping: 28 });
  const followY = useSpring(y, { stiffness: 40 + speed * 5, damping: 28 });
  const left = useTransform(reduce ? x : followX, (value) => `${value}%`);
  const top = useTransform(reduce ? y : followY, (value) => `${value}%`);
  return (
    <div className="cy-reaction-demo">
      <div
        className="cy-reaction-field"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          x.set(
            Math.max(
              8,
              Math.min(92, ((event.clientX - rect.left) / rect.width) * 100),
            ),
          );
          y.set(
            Math.max(
              12,
              Math.min(88, ((event.clientY - rect.top) / rect.height) * 100),
            ),
          );
        }}
      >
        <span>마우스를 움직여보세요</span>
        <motion.i style={{ left, top }} />
      </div>
      <label htmlFor="cy-reaction">
        커서 반응{" "}
        <output>
          {speed < 35 ? "부드럽게" : speed > 70 ? "즉각적으로" : "균형 있게"}
        </output>
      </label>
      <input
        id="cy-reaction"
        type="range"
        min="0"
        max="100"
        value={speed}
        onChange={(event) => setSpeed(Number(event.target.value))}
      />
      <div className="cy-range-ends">
        <span>부드럽게</span>
        <span>즉각적으로</span>
      </div>
      <p>움직임을 설명하는 데모예요. 내 설정은 변경되지 않아요.</p>
    </div>
  );
}
