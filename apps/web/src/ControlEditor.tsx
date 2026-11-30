import { WebInput, WebButton } from './ui/WebUI';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowDown, ArrowUp, ChevronDown, List, MousePointer2, Plus, Sparkles} from 'lucide-react';
import {
  BINDING_NAMES, CONTROL_BINDINGS, controlPoses,
  type ExtraBinding, type Settings,
} from '../../../packages/core/src/controller';
import {
  ACTION_OPTIONS, CLICK_NAMES, CUSTOM_OPENERS, DEFAULT_CLICK_ITEMS, DEFAULT_SKILL_OPENER, orderedSkills,
  type ClickAction, type CustomMenu, type MenuSettings, type SkillOpener,
} from '../../../packages/core/src/controlMenus';
import {GesturePicker, BINDING_GESTURE_CARDS, SPARE_GESTURE_CARDS} from './GesturePicker';
import {FUNCTIONS} from '../../../packages/core/src/catalog';
import {DirectionalMenu} from './DirectionalMenu';
import {SKILL_POSE_NAMES, type Skill} from './skillStorage';

export type ControlEditorPanel = 'custom' | 'skills' | 'click';

type Draft = Omit<CustomMenu, 'gesture'> & {gesture: CustomMenu['gesture'] | ''};
const openerCards = BINDING_GESTURE_CARDS.filter(card => CUSTOM_OPENERS.some(item => item.id === card.id));
const skillOpenerCards = [
  ...SPARE_GESTURE_CARDS.filter(card => card.id === DEFAULT_SKILL_OPENER).map(card => ({...card, id: 'F01' as const})),
  ...openerCards,
];
const actionGroups = [...new Set(ACTION_OPTIONS.map(option => option.group))];
const actionNames = new Map(ACTION_OPTIONS.map(action => [action.id, action.name]));

/** 선택한 칸의 기능 이름을 메뉴에도 같은 순서로 표시합니다. */
function namesFor(items: readonly string[]) {
  return items.map(id => actionNames.get(id) ?? '');
}

/** 원형 메뉴에서 고른 칸에 배정할 기능을 검색하거나 바로 고릅니다. */
function ActionPicker({options, value, onChange, filter = false}: {
  options: readonly {id: string; name: string; group?: string; shortcut?: string}[];
  value: string;
  onChange: (id: string) => void;
  filter?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.kkaddakDesktop) return;
    // 방향을 고른 뒤 검색 또는 현재 기능에서 바로 편집을 이어갑니다.
    const panel = panelRef.current;
    const target = panel?.querySelector<HTMLElement>('input') ??
      panel?.querySelector<HTMLElement>('button[aria-pressed="true"]') ??
      panel?.querySelector<HTMLElement>('button');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, []);
  const [query, setQuery] = useState('');
  const [grouped, setGrouped] = useState(false);
  const [group, setGroup] = useState(actionGroups[0]);
  const text = query.trim().toLowerCase();
  const shown = options.filter(option => (!grouped || option.group === group) &&
    `${option.name} ${option.shortcut ?? ''}`.toLowerCase().includes(text));
  return <div ref={panelRef} className="control-slot-actions" role="group" aria-label="이 칸에 넣을 기능">
    {filter && <>
      <div className="control-picker-filters" role="group" aria-label="기능 보기 방식">
        <WebButton type="button" aria-pressed={!grouped} onClick={() => setGrouped(false)}>전체 보기</WebButton>
        <WebButton type="button" aria-pressed={grouped} onClick={() => setGrouped(true)}>분류별 보기</WebButton>
      </div>
      {grouped && <div className="control-picker-filters" role="group" aria-label="기능 분류">
        {actionGroups.map(name => <WebButton type="button" key={name} aria-pressed={group === name}
          onClick={() => setGroup(name)}>{name}</WebButton>)}
      </div>}
      <WebInput value={query} onChange={event => setQuery(event.target.value)} placeholder="기능 이름 또는 단축키 검색" aria-label="기능 이름 또는 단축키 검색"/>
    </>}
    <div className="control-slot-options">
      {filter && <WebButton type="button" aria-pressed={!value} onClick={() => onChange('')}>비워두기</WebButton>}
      {shown.map(option => <WebButton type="button" key={option.id} aria-pressed={value === option.id}
        onClick={() => onChange(option.id)}>{option.name}</WebButton>)}
      {shown.length === 0 && <span>검색 결과가 없어요.</span>}
    </div>
  </div>;
}

/** 각 목록과 기본 제스처를 편집하고, 앱의 실행 설정과 같은 저장 경로를 사용합니다. */
export function ControlEditor({settings, extras, skills, save, openSkills, initialPanel = 'custom'}: {
  settings: Settings;
  extras: readonly ExtraBinding[];
  skills: Skill[];
  save: (value: Settings) => string | null;
  openSkills: () => void;
  initialPanel?: ControlEditorPanel;
}) {
  const desktop = Boolean(window.kkaddakDesktop);
  const [panel, setPanel] = useState<ControlEditorPanel>(initialPanel);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slot, setSlot] = useState<{owner: 'custom' | 'click'; index: number} | null>(null);
  const [status, setStatus] = useState<{text: string; error: boolean} | null>(null);
  const menus = settings.menus;
  const custom = menus?.custom ?? [];
  const clickItems = menus?.clickItems ?? DEFAULT_CLICK_ITEMS;
  const skillOpener = menus?.skillOpener ?? DEFAULT_SKILL_OPENER;
  const skillList = orderedSkills(skills, {skillOrder: menus?.skillOrder});

  /** 저장 실패 시 편집 중인 값은 남기고 이유를 화면에 표시합니다. */
  function apply(next: Settings) {
    const error = save(next);
    setStatus({text: error ?? '설정에 적용했어요.', error: Boolean(error)});
    return !error;
  }

  /** 바뀐 목록만 교체하고 나머지 조작 설정은 보존합니다. */
  function applyMenus(patch: MenuSettings) {
    return apply({...settings, menus: {...menus, ...patch}});
  }

  function moveSkill(index: number, offset: -1 | 1) {
    const ids = skillList.map(skill => skill.id);
    const target = index + offset;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    applyMenus({skillOrder: ids});
  }

  function swapClick(index: number, item: ClickAction) {
    const next = [...clickItems] as typeof clickItems;
    const previous = next.indexOf(item);
    [next[index], next[previous]] = [next[previous], next[index]];
    applyMenus({clickItems: next});
  }

  // 내 목록과 동일한 손·조작 상태에서 실행되는 연결만 충돌로 표시합니다.
  const configured = controlPoses(settings);
  type Usage = {label: string; content: ReactNode};
  const occupied: Partial<Record<CustomMenu['gesture'], Usage>> = {};
  const skillOccupied: Partial<Record<SkillOpener, Usage>> = {};
  for (const card of openerCards) {
    const pose = [...CONTROL_BINDINGS, 'scroll' as const].find(key => configured[key] === card.id);
    const menu = custom.find(item => item.gesture === card.id);
    const binding = extras.find(item => item.side === settings.side && item.gesture === card.id);
    const feature = binding && FUNCTIONS.find(item => item.id === binding.functionId);
    const shared = pose ? {
      label: pose === 'scroll' ? '방향 스크롤' : BINDING_NAMES[pose],
      content: <p>기본 조작 제스처로 설정되어 있어요.</p>,
    } : feature ? {
      label: `기능 연결 · ${feature.name}`,
      content: <p>{settings.side === 'Right' ? '오른손' : '왼손'} · <kbd>{feature.shortcut}</kbd> · {feature.target}</p>,
    } : undefined;
    const menuUsage = menu && {
      label: `내 목록 · ${menu.name}`,
      content: <DirectionalMenu label={`${menu.name} 설정 미리보기`} names={namesFor(menu.items)}/>,
    };
    occupied[card.id] = shared ?? (menu?.id !== draft?.id ? menuUsage : undefined);
    skillOccupied[card.id] = shared ?? menuUsage;
    if (skillOpener === card.id) {
      occupied[card.id] = {label: '스킬 목록 열기', content: <p>스킬 목록을 여는 동작으로 사용 중이에요.</p>};
    }
  }

  /** 새 목록은 사용자가 진입 제스처와 첫 기능을 직접 고릅니다. */
  function createMenu() {
    setStatus(null);
    setSlot(null);
    setDraft({id: crypto.randomUUID(), name: '', gesture: '', items: ['', '', '']});
  }

  return <section className="control-editor panel" aria-label="조작 편집">
    {desktop && <div className="desktop-work-tabs" role="group" aria-label="편집할 조작 목록">
      <WebButton type="button" aria-pressed={panel === 'custom'} onClick={() => setPanel('custom')}><List size={16} /> 내 목록</WebButton>
      <WebButton type="button" aria-pressed={panel === 'skills'} onClick={() => setPanel('skills')}><Sparkles size={16} /> 스킬 목록</WebButton>
      <WebButton type="button" aria-pressed={panel === 'click'} onClick={() => setPanel('click')}><MousePointer2 size={16} /> 클릭 목록</WebButton>
    </div>}
    <div className="control-editor-body">
      <div className="control-list-stack">
        <section hidden={desktop && panel !== 'custom'} aria-label="내 목록">
        <header className="control-list-heading">
          <div><h2>내 목록</h2><p>열기 제스처와 원형 메뉴에 넣을 기능을 정하세요.</p></div>
          <WebButton type="button" className="button secondary" onClick={createMenu}><Plus size={16} /> 목록 추가</WebButton>
        </header>
        {!custom.length && !draft && <p className="control-list-empty">아직 만든 목록이 없어요.</p>}
        {custom.length > 0 && <ul className="control-items custom-menu-list">{custom.map(menu => <li key={menu.id}>
          <details className="custom-menu-summary">
            <summary><span><b>{menu.name}</b><small>{CUSTOM_OPENERS.find(item => item.id === menu.gesture)?.name}</small></span><ChevronDown size={16}/></summary>
            <DirectionalMenu label={`${menu.name} 설정 미리보기`} names={namesFor(menu.items)}/>
          </details>
          <WebButton type="button" className="button secondary" aria-label={`${menu.name} 편집`} onClick={() => {setDraft(menu);setSlot(null);setStatus(null);}}>편집</WebButton>
        </li>)}</ul>}
        {draft && <form className="custom-menu-form" onSubmit={event => {
          event.preventDefault();
          const name = draft.name.trim();
          const gesture = draft.gesture;
          if (!name || !gesture || !draft.items.some(Boolean) || occupied[gesture]) {
            setStatus({text:'목록 이름, 사용 가능한 제스처, 기능을 하나 이상 지정해주세요.', error:true});
            return;
          }
          const next = {...draft, name, gesture};
          if (applyMenus({custom: custom.some(menu => menu.id === draft.id)
            ? custom.map(menu => menu.id === next.id ? next : menu)
            : [...custom, next]})) {setDraft(null);setSlot(null);}
        }}>
          <label>목록 이름<WebInput value={draft.name} required maxLength={32} onChange={event => setDraft({...draft, name: event.target.value})}/></label>
          <GesturePicker key={draft.id} label="목록 열기 제스처" value={draft.gesture} options={openerCards}
            occupied={occupied} desktopGrid onChange={gesture => setDraft({...draft, gesture})}/>
          <div className="control-direction-workspace">
          <DirectionalMenu label="내 목록 원형 배치" names={namesFor(draft.items)} highlighted={slot?.owner === 'custom' ? slot.index : undefined}
            editable={index => setSlot({owner:'custom', index})}/>
          {desktop && <div className="desktop-slot-heading">
            <b>{slot?.owner === 'custom' ? `${['위','오른쪽','왼쪽'][slot.index]} 칸의 기능` : '원형 메뉴 배치'}</b>
            <p>{slot?.owner === 'custom' ? '연결할 기능을 고르세요.' : '바꿀 칸을 누르세요. 아래 칸은 취소로 고정돼요.'}</p>
          </div>}
          {slot?.owner === 'custom' && <ActionPicker key={slot.index} filter options={ACTION_OPTIONS} value={draft.items[slot.index]}
            onChange={id => {
              const items = [...draft.items] as CustomMenu['items'];
              items[slot.index] = id;
              setDraft({...draft, items});
              setSlot(null);
            }}/>}
          </div>
          <div className="control-actions">
            <WebButton type="submit" className="button primary">목록 저장</WebButton>
            <WebButton type="button" className="button secondary" onClick={() => {setDraft(null);setSlot(null);setStatus(null);}}>편집 닫기</WebButton>
            {custom.some(menu => menu.id === draft.id) && <WebButton type="button" className="button danger"
              onClick={() => {
                if (window.confirm(`‘${draft.name}’ 목록을 삭제할까요?`) &&
                    applyMenus({custom: custom.filter(menu => menu.id !== draft.id)})) {setDraft(null);setSlot(null);}
              }}>목록 삭제</WebButton>}
          </div>
        </form>}
        </section>
        <section hidden={desktop && panel !== 'skills'} aria-label="스킬 목록">
        <header className="control-list-heading">
          <div><h2>스킬 목록</h2><p>열기 제스처와 스킬을 표시할 순서를 정하세요.</p></div>
          <WebButton type="button" className="button secondary" onClick={openSkills}>내 스킬 열기</WebButton>
        </header>
        <GesturePicker label="스킬 목록 여는 제스처" value={skillOpener} options={skillOpenerCards}
          occupied={skillOccupied} desktopGrid onChange={gesture => applyMenus({skillOpener: gesture})}/>
        <p>기본값은 합장이에요. 목록을 연 다음 여는 자세를 풀고, 등록한 스킬 제스처를 취하세요.</p>
        {skillList.length > 0 && <ul className="control-items">{skillList.map((skill, index) => {
          const isShown = !menus?.hiddenSkills?.includes(skill.id);
          return <li key={skill.id}>
            <div><b>{skill.name}</b><small>{SKILL_POSE_NAMES[skill.gesture]}</small></div>
            <WebButton type="button" className="icon-button" aria-label={`${skill.name} 위로`} disabled={index === 0} onClick={() => moveSkill(index, -1)}><ArrowUp size={16}/></WebButton>
            <WebButton type="button" className="icon-button" aria-label={`${skill.name} 아래로`} disabled={index === skillList.length - 1} onClick={() => moveSkill(index, 1)}><ArrowDown size={16}/></WebButton>
            <label className="control-toggle"><WebInput type="checkbox" checked={isShown} aria-label={`${skill.name} 목록에 표시`}
              onChange={() => {
                const hidden = menus?.hiddenSkills ?? [];
                applyMenus({hiddenSkills: isShown ? [...hidden, skill.id] : hidden.filter(id => id !== skill.id)});
              }}/>표시</label>
          </li>;
        })}</ul>}
        {!skillList.length && <p className="control-list-empty">등록된 스킬이 없어요.</p>}
        </section>
        <section hidden={desktop && panel !== 'click'} id="click-menu-settings" aria-label="클릭 목록" tabIndex={-1}>
          <header className="control-list-heading"><div>
            <h2>클릭 목록</h2>
            <p>방향을 선택해 클릭을 배치하세요. 이미 배치한 클릭을 고르면 두 방향을 맞바꿔요.</p>
          </div></header>
          <div className="control-direction-workspace">
          <DirectionalMenu label="클릭 목록 원형 배치" names={namesFor(clickItems)} highlighted={slot?.owner === 'click' ? slot.index : undefined}
            editable={index => setSlot({owner:'click', index})}/>
          {desktop && <div className="desktop-slot-heading">
            <b>{slot?.owner === 'click' ? `${['위','오른쪽','왼쪽'][slot.index]} 칸의 기능` : '원형 메뉴 배치'}</b>
            <p>{slot?.owner === 'click' ? '연결할 기능을 고르세요.' : '바꿀 칸을 누르세요. 아래 칸은 취소로 고정돼요.'}</p>
          </div>}
          {slot?.owner === 'click' && <ActionPicker key={slot.index} options={DEFAULT_CLICK_ITEMS.map(id => ({id,name:CLICK_NAMES[id]}))}
            value={clickItems[slot.index]} onChange={id => {swapClick(slot.index, id as ClickAction);setSlot(null);}}/>}
          </div>
        </section>
      </div>
      {status && <p className={status.error ? 'error-box' : 'control-saved'}
        role={status.error ? 'alert' : 'status'}>{status.text}</p>}
    </div>
  </section>;
}
