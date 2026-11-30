import type { ReactNode } from "react";
import { motion } from "motion/react";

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

/** 사용자가 따라 할 수 있도록 실행 중인 UI에서 캡처한 이미지를 표시합니다. */
export function MediaSlot({media,className=''}:{media:HomeMedia;className?:string}) {
  return <figure className={`cy-media ${className}`}><img src={media.src} alt={media.label} loading="lazy"/>
    <figcaption>{media.caption}</figcaption></figure>;
}
