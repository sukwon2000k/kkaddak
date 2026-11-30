import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import DotGrid from "../vendor/DotGrid";
import "./home-backdrop.css";

/** 홈 전체에 한 겹의 점 격자를 깔고, 그 위에 커서가 지나갈 때만 조명을 이동합니다. */
export function HomeBackdrop({ vivid = false }: { vivid?: boolean }) {
  const glow = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const light = glow.current;
    if (!light || reduceMotion) return;

    let frame = 0;
    let mouseX = 0;
    let mouseY = 0;

    // 빠른 마우스 이벤트는 화면 갱신마다 한 번으로 모읍니다.
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      mouseX = event.clientX;
      mouseY = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        light.style.setProperty("--cy-pointer-x", `${mouseX}px`);
        light.style.setProperty("--cy-pointer-y", `${mouseY}px`);
        light.dataset.active = "true";
        frame = 0;
      });
    };

    const clear = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      delete light.dataset.active;
    };
    const leave = (event: PointerEvent) => {
      if (!event.relatedTarget) clear();
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerout", leave);
    window.addEventListener("blur", clear);

    return () => {
      clear();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", clear);
    };
  }, [reduceMotion]);

  return (
    <div className="cy-backdrop" aria-hidden="true">
      <div ref={glow} className="cy-backdrop-light" />
      {!reduceMotion && (
        <DotGrid
          className="cy-interactive-grid"
          dotSize={2.5}
          gap={24}
          baseColor="#345284"
          activeColor="#77aaff"
          proximity={170}
          strength={vivid ? 0.86 : 0.48}
          clickShock={vivid}
          shockRadius={255}
          shockStrength={3.2}
          opacity={0.69}
          glow={0.45}
          intro={false}
          dpr={1}
        />
      )}
    </div>
  );
}
