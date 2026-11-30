import { useRef, useState } from "react";
import { MotionConfig, useInView, useReducedMotion } from "motion/react";
import {
  BookOpen,
  Check,
  ChevronDown,
  Hand,
  Keyboard,
  Monitor,
  MousePointer2,
  Play,
  ScanLine,
  Settings2,
  Waves,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWindowsInstaller } from "./useWindowsInstaller";
import { InstallerAction } from "./InstallerAction";
import { MacDownloads } from "./MacDownloads";
import type { TestMode } from "../SitePages";
import SpotlightCard from "./vendor/SpotlightCard";
import Magnet from "./vendor/Magnet";
import ClickSpark from "./vendor/ClickSpark";
import { BorderBeam } from "./vendor/border-beam";
import { homeMedia } from "./homepageContent";
import { MediaSlot, Reveal } from "./components/HomePresentation";
import { ControlPreview } from "./components/ControlPreview";
import { ReactionPreview } from "./components/ReactionPreview";

/** 기존 진입 경로를 보존하는 홈입니다. 실제 자료는 homepageContent.ts에서 교체합니다. */
export function CyberHome({
  open,
  practice,
}: {
  open: (page: string) => void;
  practice: (mode: TestMode) => void;
}) {
  const installer = useWindowsInstaller();
  const reduce = useReducedMotion();
  const [ripple, setRipple] = useState(0);
  const downloadRef = useRef<HTMLDivElement>(null);
  const downloadVisible = useInView(downloadRef, { amount: 0.1 });
  return (
    <MotionConfig reducedMotion="user">
      <div className="cy-home">
        <ClickSpark
          className="cy-hero-frame"
          sparkColor={["#7eaaff", "#477cff", "#c6d9ff"]}
          sparkCount={12}
          sparkSize={11}
          sparkRadius={52}
          duration={520}
          shape="streak"
          glow={0.5}
          ring
          disabled={!!reduce}
        >
          <section className="cy-hero" aria-labelledby="cy-home-title">
            <div className="cy-hero-orbits" aria-hidden="true">
              {ripple > 0 && (
                <span
                  className="cy-hero-ripple"
                  key={ripple}
                  onAnimationEnd={() => setRipple(0)}
                />
              )}
            </div>
            <Reveal>
              <span className="cy-eyebrow">
                <Hand size={15} />
                손짓으로 여는 새로운 조작
              </span>
              <h1 id="cy-home-title">
                손가락 까딱,
                <br />
                <span>화면이 움직여요.</span>
              </h1>
              <p className="cy-hero-description">
                웹캠 하나로 커서부터 클릭, 나만의 스킬까지.
                <br />
                마우스를 잡기 번거로운 순간에, 더 편한 선택을 만나보세요.
              </p>
              <div className="cy-hero-actions">
                <Magnet
                  disabled={!!reduce || installer.status !== "ready"}
                  padding={22}
                  maxOffset={4}
                  magnetStrength={5}
                >
                  <InstallerAction installer={installer} className="cy-button cy-primary cy-hero-download" />
                </Magnet>
                <Button
                  className="cy-button cy-secondary"
                  onClick={() => practice("guide")}
                >
                  <Play size={17} />
                  웹에서 먼저 체험
                </Button>
              </div>
              <MacDownloads available={installer.mac} />
              <p className="cy-download-meta">
                게스트로 시작 가능
              </p>
            </Reveal>
            <div className="cy-hero-more">
              <a className="cy-explore-link" href="#cy-product" onClick={event => {
                event.preventDefault();
                const section = document.getElementById("cy-product");
                section?.focus({ preventScroll: true });
                section?.scrollIntoView({ behavior: reduce ? "instant" : "smooth" });
              }}>
                까딱 살펴보기
                <ChevronDown size={16} />
              </a>
              {!reduce && (
                <button
                  type="button"
                  className="cy-ripple-button"
                  onClick={() => setRipple((current) => current + 1)}
                >
                  <Waves size={16} aria-hidden="true" />
                  배경에 파동 만들기
                </button>
              )}
            </div>
          </section>
        </ClickSpark>
        <div id="cy-product" tabIndex={-1}>
          <ControlPreview />
        </div>
        <div className="cy-trust-strip">
          <span>
            <ScanLine size={17} />
            일반 웹캠으로 시작
          </span>
          <span>
            <ShieldCheck size={17} />손 인식은 내 기기에서
          </span>
          <span>
            <Settings2 size={17} />내 손에 맞춘 반응
          </span>
          <span>
            <Keyboard size={17} />
            Ctrl + Alt + F12 비상 정지
          </span>
        </div>

        <section
          className="cy-section cy-story-section"
          aria-labelledby="cy-story-title"
        >
          <Reveal className="cy-section-heading">
            <span className="cy-kicker">A DIFFERENT WAY TO CONTROL</span>
            <h2 id="cy-story-title">
              마우스를 잡지 않아도,
              <br />
              <span>하던 흐름은 그대로.</span>
            </h2>
            <p>
              간식을 먹다가 손에 묻었을 때, 잠시 손짓이 더 편할 때.
              <br />
              까딱은 익숙한 컴퓨터에 또 하나의 입력 방법을 더해요.
            </p>
          </Reveal>
          <Reveal className="cy-editorial-grid">
            <div className="cy-editorial-copy">
              <Hand size={28} />
              <h3>익숙한 동작으로 시작하세요.</h3>
              <p>
                손바닥을 펴서 이동하고, 주먹으로 멈춰요. 클릭 목록에서 클릭
                종류를 고르고, 엄지와 검지를 집어 드래그하세요.
              </p>
              <button
                type="button"
                className="cy-text-link"
                onClick={() => open("guide")}
              >
                <BookOpen size={16} />
                기본 조작 설명서
              </button>
            </div>
            <MediaSlot media={homeMedia.walkthrough} />
          </Reveal>
        </section>

        <section className="cy-section" aria-labelledby="cy-personal-title">
          <Reveal className="cy-section-heading cy-heading-row">
            <div>
              <span className="cy-kicker">YOUR HANDS. YOUR RULES.</span>
              <h2 id="cy-personal-title">나에게 맞는 조작을 만드세요.</h2>
            </div>
            <p>
              사용할 손부터 반응 속도까지.
              <br />
              손에 편한 방식으로 하나씩 맞춰보세요.
            </p>
          </Reveal>
          <div className="cy-bento">
            <Reveal>
              <SpotlightCard
                className="cy-bento-card"
                spotlightColor="#5c8efe"
                intensity={0.08}
              >
                <span className="cy-feature-icon">
                  <MousePointer2 size={21} />
                </span>
                <h3>반응은 내 손에 맞게.</h3>
                <p>
                  부드러운 움직임과 빠른 반응 사이,
                  <br />
                  편안한 지점을 찾아보세요.
                </p>
                <ReactionPreview />
              </SpotlightCard>
            </Reveal>
            <Reveal>
              <SpotlightCard
                className="cy-bento-card"
                spotlightColor="#5c8efe"
                intensity={0.08}
              >
                <span className="cy-feature-icon">
                  <Settings2 size={21} />
                </span>
                <h3>기능과 손동작을 연결하세요.</h3>
                <p>
                  원하는 기능에 손동작을 연결하고,
                  <br />
                  겹치는 조건은 저장 전에 확인해요.
                </p>
                <MediaSlot
                  media={homeMedia.settings}
                  className="cy-settings-media"
                />
                <button
                  type="button"
                  className="cy-text-link"
                  onClick={() => open("settings")}
                >
                  내 설정 열기
                </button>
              </SpotlightCard>
            </Reveal>
          </div>
        </section>

        <section
          className="cy-section cy-skill-section"
          aria-labelledby="cy-skill-title"
        >
          <Reveal className="cy-skill-layout">
            <div className="cy-skill-copy">
              <span className="cy-kicker">A LITTLE MORE YOU</span>
              <h2 id="cy-skill-title">
                손짓 하나에,
                <br />
                <span>나만의 장면을.</span>
              </h2>
              <p>
                좋아하는 영상과 효과음을 스킬로 등록하세요. 정해둔 손동작으로
                나만의 연출을 불러올 수 있어요.
              </p>
              <ul>
                <li>
                  <Check size={16} />
                  영상과 음향을 함께 연결
                </li>
                <li>
                  <Check size={16} />
                  재생할 구간과 표시 방식 설정
                </li>
                <li>
                  <Check size={16} />
                  스킬 메뉴 안에서 발동 동작 선택
                </li>
              </ul>
              <Button
                className="cy-button cy-secondary"
                onClick={() => open("skills")}
              >
                <Sparkles size={17} />내 스킬 만들기
              </Button>
            </div>
            <div className="cy-skill-frame">
              <div className="cy-frame-header">
                <Sparkles size={15} />
                <span>YOUR SKILL, ON SCREEN</span>
                <Volume2 size={15} />
              </div>
              <MediaSlot media={homeMedia.skills} />
            </div>
          </Reveal>
        </section>

        <section
          className="cy-section cy-start-section"
          aria-labelledby="cy-start-title"
        >
          <Reveal className="cy-section-heading">
            <span className="cy-kicker">READY WHEN YOU ARE</span>
            <h2 id="cy-start-title">처음이라면, 웹에서 가볍게.</h2>
            <p>손 인식을 확인한 뒤 Windows 앱에서 실제 화면을 조작하세요.</p>
          </Reveal>
          <div className="cy-start-grid">
            {[
              {
                icon: ScanLine,
                title: "먼저 손 인식 확인",
                text: "카메라를 연결하고 안내를 따라 기본 손동작을 연습해요.",
                label: "처음 사용자 가이드",
                action: () => practice("guide"),
              },
              {
                icon: Settings2,
                title: "익숙해지면 자유롭게",
                text: "이미 사용해봤다면 바꾼 손동작과 반응을 자유롭게 확인해요.",
                label: "기능 테스트",
                action: () => practice("custom"),
              },
              {
                icon: Monitor,
                title: "Windows에서 일상으로",
                text: "앱을 설치하고 카메라를 연결해요. 게스트로도 시작할 수 있어요.",
                label: "설치 안내",
                action: () => open("download"),
              },
            ].map(({ icon: Icon, title, text, label, action }) => (
              <Reveal key={title}>
                <article className="cy-start-item">
                  <Icon size={23} />
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <button
                    type="button"
                    className="cy-text-link"
                    onClick={action}
                  >
                    {label}
                  </button>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <div ref={downloadRef}>
          <Reveal className="cy-download-banner">
            <div>
              <span className="cy-kicker">MAKE YOUR NEXT MOVE</span>
              <h2>이제, 손가락만 까딱.</h2>
              <p>Windows PC와 웹캠이 있다면 시작할 수 있어요.</p>
            </div>
            <div className="cy-banner-action">
              <InstallerAction installer={installer} className="cy-button cy-primary" />
              <button
                type="button"
                className="cy-text-link"
                onClick={() => open("guide")}
              >
                <BookOpen size={16} />
                설명서 먼저 읽기
              </button>
            </div>
            {!reduce && downloadVisible && (
              <BorderBeam
                colorFrom="#5a83ff"
                colorTo="#9bc0ff"
                duration={10}
                size={180}
              />
            )}
          </Reveal>
        </div>
      </div>
    </MotionConfig>
  );
}
