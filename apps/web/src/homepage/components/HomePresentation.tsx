import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Video, Image as ImageIcon } from "lucide-react";
import type { HomeMedia } from "../homepageContent";

/** 섹션이 처음 보일 때만 등장합니다. 움직임 줄이기 설정은 MotionConfig가 반영합니다. */
export function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55 }}
    >
      {children}
    </motion.div>
  );
}

/** 비어 있는 실제 자료는 대체 이미지 없이 표시합니다. 영상은 사용자가 눌러 재생합니다. */
export function MediaSlot({
  media,
  className = "",
}: {
  media: HomeMedia;
  className?: string;
}) {
  if (media.src)
    return (
      <figure className={`cy-media ${className}`}>
        {media.kind === "video" ? (
          <video
            src={media.src}
            controls
            playsInline
            preload="none"
            aria-label={media.label}
          />
        ) : (
          <img src={media.src} alt={media.label} loading="lazy" />
        )}
        <figcaption>{media.caption}</figcaption>
      </figure>
    );
  const Icon = media.kind === "video" ? Video : ImageIcon;
  return (
    <div
      className={`cy-media cy-media-empty ${className}`}
      role="img"
      aria-label={`${media.label} 자리, 자료 준비 중`}
    >
      <span className="cy-media-corner">
        KKADDAK / {media.kind === "video" ? "FILM" : "SCREEN"}
      </span>
      <div>
        <span className="cy-media-symbol">
          <Icon size={27} strokeWidth={1.3} />
        </span>
        <strong>{media.label}</strong>
        <p>{media.caption}</p>
        <small>자료 준비 중</small>
      </div>
    </div>
  );
}
