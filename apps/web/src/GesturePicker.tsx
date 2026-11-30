import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { WebButton } from './ui/WebUI';
import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {Check, ChevronLeft, ChevronRight, Lock, Maximize2, X} from 'lucide-react';
import {SPARE_GESTURES, type SpareGesture} from '../../../packages/core/src/spareGestures';

type GestureCard<Id extends string> = {
  id: Id;
  name: string;
  guide: string;
  image: string;
};

/** 설명과 동작 ID를 기존 제스처 목록에서 가져옵니다. */
export const SPARE_GESTURE_CARDS: GestureCard<SpareGesture>[] = SPARE_GESTURES.map(([id, code, name, guide]) => ({
  id, name, guide, image: `spares/${code || id}.webp`,
}));
export const BINDING_GESTURE_CARDS = SPARE_GESTURE_CARDS.filter(
  (option): option is GestureCard<Exclude<typeof option.id, 'F01'>> => option.id !== 'F01',
);

type OccupiedGesture = {label: string; content: ReactNode; status?: string};

type Props<Id extends string> = {
  label?: string;
  desktopGrid?: boolean;
  uses?: Partial<Record<Id, string>>;
  value: Id | '';
  options: readonly GestureCard<Id>[];
  onChange: (id: Id) => void;
  occupied?: Partial<Record<Id, OccupiedGesture>>;
};

/** 동작을 그림으로 고릅니다. 전체 보기와 가로 목록은 같은 선택값을 사용합니다. */
export function GesturePicker<Id extends string>({label = '여분 제스처', value, options, onChange, occupied, desktopGrid, uses}: Props<Id>) {
  const [expandedView, setExpandedView] = useState(false);
  const desktop = Boolean(window.kkaddakDesktop);
  const [insideNativeDialog, setInsideNativeDialog] = useState(false);
  const nativeOverview = desktop || insideNativeDialog;
  const grid = Boolean(desktopGrid && window.kkaddakDesktop);
  const labelId = useId();
  const titleId = useId();
  const overview = useRef<HTMLDialogElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const usagePanel = useRef<HTMLElement>(null);
  const usageId = useId();
  const [inspection, setInspection] = useState<{id: Id; expanded: boolean} | null>(null);

  useEffect(() => {
    if (inspection) usagePanel.current?.scrollIntoView({block:'nearest',inline:'nearest'});
  }, [inspection]);

  /** 이미 배정된 동작은 선택 상태를 바꾸지 않고 이 자리에서 사용처를 보여줍니다. */
  function details(expanded: boolean) {
    if (!inspection || inspection.expanded !== expanded) return null;
    const entry = occupied?.[inspection.id];
    const card = options.find(option => option.id === inspection.id);
    if (!entry || !card) return null;
    return <section className="gesture-usage" aria-label="제스처 사용처" ref={usagePanel} id={usageId}>
      <div className="gesture-usage-heading">
        <b>{card.name} · {entry.label}</b>
        <WebButton type="button" className="icon-button" aria-label="사용처 닫기" onClick={() => setInspection(null)}><X size={15}/></WebButton>
      </div>
      {entry.content}
    </section>;
  }

  useEffect(() => {
    // 저장해 둔 동작이나 전체 보기에서 고른 동작이 가로 목록에도 나타나게 합니다.
    const list = rail.current;
    const selected = list?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!list || !selected) return;
    const viewport = list.getBoundingClientRect();
    const card = selected.getBoundingClientRect();
    if (card.left < viewport.left || card.right > viewport.right) {
      list.scrollBy({left: card.left - viewport.left - 4});
    }
  }, [value]);

  // 기본 동작을 바꾸는 창은 브라우저 최상위 레이어에 있습니다.
  // 그 안에서 연 전체 보기도 같은 레이어에 올려 선택창이 가려지지 않게 합니다.
  useEffect(() => {
    if (expandedView && nativeOverview && !overview.current?.open) {
      overview.current?.showModal();
    }
  }, [expandedView, nativeOverview]);

  /** 선택 또는 닫기 이후에 전체 보기와 카드 상세 상태를 함께 정리합니다. */
  function closeOverview() {
    setExpandedView(false);
    setInspection(current => current?.expanded ? null : current);
    overview.current?.close();
  }

  function openOverview() {
    setInsideNativeDialog(Boolean(rail.current?.closest('dialog[open]')));
    setExpandedView(true);
  }

  /** 가로 목록을 현재 보이는 폭만큼 옮깁니다. */
  function move(direction: -1 | 1) {
    const list = rail.current;
    if (list) list.scrollBy({left: direction * Math.max(112, list.clientWidth - 112)});
  }

  /** 같은 카드에 전체 보기에서만 동작 설명을 덧붙입니다. */
  function cards(expanded: boolean) {
    return options.map(({id, name, guide, image}) => {
      const usage = occupied?.[id];
      const status = usage?.status ?? '사용 중';
      const inspected = inspection?.id === id && inspection.expanded === expanded;
      return <WebButton
        type="button"
        className={`gesture-picker-card${usage ? ' is-occupied' : ''}`}
        key={id}
        aria-label={usage ? `${name} · ${status} · 설정 보기` : undefined}
        aria-pressed={usage ? undefined : value === id}
        aria-expanded={usage ? inspected : undefined}
        aria-controls={inspected ? usageId : undefined}
        title={guide}
        onClick={() => {
          if (usage) {
            setInspection(inspected ? null : {id, expanded});
            return;
          }
          setInspection(null);
          onChange(id);
          if (expanded) closeOverview();
        }}
      >
        <img
          className="gesture-picker-image"
          src={`${import.meta.env.BASE_URL}gestures/${image}`}
          alt=""
          decoding="async"
        />
        {value === id && !usage && <span className="gesture-picker-check" aria-hidden="true"><Check size={13}/></span>}
        <strong>{name}</strong>
        {usage && <span className="gesture-card-status"><Lock size={11} aria-hidden="true"/> {status} · 설정 보기</span>}
        {!usage && uses?.[id] && <span className="gesture-card-usage">{uses[id]} 사용 중</span>}
        {expanded && <span className="gesture-picker-guide">{guide}</span>}
      </WebButton>;
    });
  }

  return (
    <div className={`gesture-picker${grid ? ' desktop-gesture-grid' : ''}`} role="group" aria-labelledby={labelId}>
      <div className="gesture-picker-bar">
        <span id={labelId}>{label}</span>
        <div className="gesture-picker-actions">
          {!grid && <><WebButton type="button" aria-label="제스처 목록 왼쪽으로" onClick={() => move(-1)}><ChevronLeft size={16}/></WebButton>
          <WebButton type="button" aria-label="제스처 목록 오른쪽으로" onClick={() => move(1)}><ChevronRight size={16}/></WebButton></>}
          <WebButton type="button" onClick={openOverview} aria-haspopup="dialog"><Maximize2 size={13}/>전체 보기</WebButton>
        </div>
      </div>
      <div className="gesture-picker-rail" ref={rail}>
        {cards(false)}
      </div>
      {details(false)}
      {nativeOverview ? <dialog onClose={closeOverview} className="gesture-picker-dialog" ref={overview} aria-labelledby={titleId}>
        <div className="gesture-picker-dialog-header">
          <h3 id={titleId}>{label} 전체 보기</h3>
          <WebButton type="button" aria-label="전체 보기 닫기" onClick={closeOverview}><X size={19}/></WebButton>
        </div>
        {details(true)}
        <div className="gesture-picker-grid">{cards(true)}</div>
      </dialog> : (
        <Dialog open={expandedView} onOpenChange={open => { if (!open) closeOverview(); }}>
          <DialogContent className="web-gesture-modal max-h-[85dvh] overflow-y-auto rounded-2xl sm:max-w-4xl" data-web-portal>
            <DialogHeader>
              <DialogTitle>{label} 전체 보기</DialogTitle>
              <DialogDescription>손 모양과 설명을 확인하고 사용할 제스처를 선택하세요.</DialogDescription>
            </DialogHeader>
            {details(true)}
            <div className="gesture-picker-grid">{cards(true)}</div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
