import type {CSSProperties, ReactNode} from 'react';

const slots = [
  {className: 'up', direction: '위', arrow: '↑'},
  {className: 'right', direction: '오른쪽', arrow: '→'},
  {className: 'left', direction: '왼쪽', arrow: '←'},
] as const;

type Props = {
  label: string;
  names: readonly string[];
  highlighted?: number;
  editable?: (index: number) => void;
  style?: CSSProperties;
  children?: ReactNode;
};

/** 실험실의 메뉴와 설정 미리보기는 동일한 방향 순서와 칸을 사용합니다. */
export function DirectionalMenu({label, names, highlighted, editable, style, children}: Props) {
  return <div className={`radial-menu${style ? '' : ' radial-preview'}`} role="group" aria-label={label} style={style}>
    {slots.map(({className, direction, arrow}, index) => {
      const name = names[index];
      const css = `radial-item ${className}${highlighted === index ? ' chosen' : ''}`;
      const content = <><span aria-hidden="true">{arrow}</span> {name || (editable ? '기능 선택' : '비어 있음')}</>;
      return editable
        ? <button key={className} type="button" className={css} aria-label={`${direction} 칸 · ${name || '기능 선택'}`}
            aria-pressed={highlighted === index} onClick={() => editable(index)}>{content}</button>
        : <div key={className} data-empty={!name} className={css}>{content}</div>;
    })}
    <div className={`radial-item down${highlighted === 3 ? ' chosen' : ''}`}>↓ 취소</div>
    {children}
  </div>;
}
