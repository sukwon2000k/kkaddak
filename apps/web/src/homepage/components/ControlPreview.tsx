import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import {
  Check,
  Hand,
  Layers,
  Monitor,
  MousePointer2,
  Move,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import SpotlightCard from "../vendor/SpotlightCard";
import { Reveal } from "./HomePresentation";

const modes = [
  {
    name: "커서 이동",
    pose: "손바닥 펴기",
    image: "palm.png",
    icon: Hand,
    tip: "화면 안에서 마우스를 움직여보세요. 커서가 부드럽게 따라와요.",
  },
  {
    name: "클릭 목록",
    pose: "주먹으로 정지 후 검지만 펴기",
    image: "point.png",
    icon: MousePointer2,
    tip: "목록 열기를 누르고 원형 메뉴에서 클릭 종류를 골라보세요.",
  },
  {
    name: "드래그",
    pose: "엄지·검지 집기",
    image: "pinch.png",
    icon: Move,
    tip: "작은 창을 잡아서 옮겨보세요. 실제 조작에서는 손가락을 집고 움직여요.",
  },
] as const;

/** 마우스로 조작하는 설명 전용 데모입니다. OS 입력이나 카메라 추론을 실행하지 않습니다. */
export function ControlPreview() {
  const [mode, setMode] = useState(0);
  const [menu, setMenu] = useState(false);
  const [result, setResult] = useState("화면 안에서 움직여보세요");
  const [selected, setSelected] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const x = useMotionValue(50);
  const y = useMotionValue(48);
  const reduce = useReducedMotion();
  const springX = useSpring(x, { stiffness: 160, damping: 25 });
  const springY = useSpring(y, { stiffness: 160, damping: 25 });
  const left = useTransform(reduce ? x : springX, (value) => `${value}%`);
  const top = useTransform(reduce ? y : springY, (value) => `${value}%`);
  const current = modes[mode];
  const choose = (name: string) => {
    setSelected(name);
    setResult(`${name} 선택 완료`);
    setMenu(false);
  };
  return (
    <Reveal className="cy-preview-wrap">
      <SpotlightCard
        className="cy-preview"
        spotlightColor="#5c8efe"
        intensity={0.1}
        ambient={false}
      >
        <div className="cy-preview-toolbar">
          <span className="cy-window-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>까딱 인터랙티브 미리보기</span>
          <span className="cy-preview-label">
            마우스로 체험하는 설명용 데모
          </span>
        </div>
        <div className="cy-demo-layout">
          <div
            className="cy-demo-stage"
            ref={stage}
            onPointerMove={(event) => {
              if (mode !== 0 || event.pointerType === "touch") return;
              const rect = event.currentTarget.getBoundingClientRect();
              x.set(
                Math.max(
                  5,
                  Math.min(
                    94,
                    ((event.clientX - rect.left) / rect.width) * 100,
                  ),
                ),
              );
              y.set(
                Math.max(
                  10,
                  Math.min(
                    90,
                    ((event.clientY - rect.top) / rect.height) * 100,
                  ),
                ),
              );
            }}
          >
            <div className="cy-demo-wallpaper" aria-hidden="true">
              <div />
              <div />
            </div>
            <div className="cy-desktop-tag">
              <Monitor size={15} /> WINDOWS CONTROL
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                className="cy-demo-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {mode === 0 && (
                  <div className="cy-demo-greeting">
                    <span>손이 가는 대로.</span>
                    <strong>화면도, 자연스럽게.</strong>
                    <p>마우스를 움직여 반응을 확인하세요.</p>
                  </div>
                )}
                {mode === 1 && (
                  <div className="cy-click-demo">
                    {menu ? (
                      <div
                        className="cy-demo-wheel"
                        aria-label="클릭 종류 선택"
                      >
                        {["일반 클릭", "우클릭", "더블클릭", "취소"].map(
                          (name, index) => (
                            <button
                              type="button"
                              key={name}
                              className={`cy-wheel-item cy-wheel-${index}`}
                              onClick={() =>
                                name === "취소" ? setMenu(false) : choose(name)
                              }
                            >
                              {name}
                            </button>
                          ),
                        )}
                        <MousePointer2 className="cy-wheel-center" size={24} />
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="cy-open-wheel"
                          onClick={() => setMenu(true)}
                        >
                          <MousePointer2 size={24} />
                          <span>클릭 목록 열기</span>
                          <small>눌러서 메뉴를 확인하세요</small>
                        </button>
                        <p role="status">
                          {selected
                            ? `${selected}을 선택했어요`
                            : "커서를 멈춘 위치에서 선택해요"}
                        </p>
                      </>
                    )}
                  </div>
                )}
                {mode === 2 && (
                  <motion.div
                    className="cy-draggable"
                    drag
                    dragConstraints={stage}
                    dragElastic={0.08}
                    dragMomentum={false}
                    onDragStart={() => setResult("드래그 중")}
                    onDragEnd={() => setResult("원하는 위치에 놓았어요")}
                    tabIndex={0}
                    role="group"
                    aria-label="마우스로 드래그할 수 있는 예시 창"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ")
                        setResult("마우스로 창을 잡아 옮기는 설명용 데모예요");
                    }}
                  >
                    <div className="cy-draggable-title">
                      <span className="cy-window-dots">
                        <i />
                        <i />
                        <i />
                      </span>
                      <Move size={15} />
                    </div>
                    <div>
                      <Layers size={30} />
                      <strong>잡아서 옮겨보세요</strong>
                      <p>집으면 드래그, 펼치면 놓기</p>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>
            {mode === 0 && (
              <motion.div
                className="cy-demo-cursor"
                style={{ left, top }}
                aria-hidden="true"
              >
                <MousePointer2 size={29} fill="currentColor" />
                <span>내 손의 움직임</span>
              </motion.div>
            )}
            <div className="cy-demo-taskbar" aria-hidden="true">
              <span />
              <Monitor size={18} />
              <Layers size={18} />
              <Settings2 size={18} />
              <Sparkles size={18} />
            </div>
          </div>
          <aside className="cy-demo-sidebar">
            <span className="cy-kicker">TRY THE MOVEMENT</span>
            <h2>손짓이 조작이 되는 순간.</h2>
            <div
              role="tablist"
              aria-label="조작 미리보기"
              className="cy-demo-tabs"
            >
              {modes.map(({ name, icon: Icon }, index) => (
                <button
                  key={name}
                  role="tab"
                  id={`cy-tab-${index}`}
                  aria-controls="cy-demo-panel"
                  aria-selected={mode === index}
                  type="button"
                  onClick={() => {
                    setMode(index);
                    setMenu(false);
                    setSelected("");
                    setResult("동작을 선택했어요");
                  }}
                >
                  <Icon size={18} />
                  <span>{name}</span>
                  {mode === index && <motion.i layoutId="cy-tab-active" />}
                </button>
              ))}
            </div>
            <div
              className="cy-demo-pose"
              id="cy-demo-panel"
              role="tabpanel"
              aria-labelledby={`cy-tab-${mode}`}
            >
              <img src={`/gestures/${current.image}`} alt={current.pose} />
              <div>
                <small>기본 손동작</small>
                <strong>{current.pose}</strong>
              </div>
            </div>
            <p className="cy-demo-tip">{current.tip}</p>
            <p className="cy-demo-status" role="status">
              <Check size={14} />
              {result}
            </p>
          </aside>
        </div>
      </SpotlightCard>
      <p className="cy-preview-footnote">
        <ShieldCheck size={14} /> 이 미리보기는 카메라를 사용하지 않아요. 실제
        손 인식은 웹 체험에서 확인하세요.
      </p>
    </Reveal>
  );
}
