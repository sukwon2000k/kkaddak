import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** 조건부 클래스와 Tailwind의 상충하는 유틸리티를 합쳐 마지막 선택을 적용합니다. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
