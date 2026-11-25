import {FUNCTIONS, SPARES} from './catalog';
import type {BindableGesture} from './spareGestures';

export type ClickAction = 'click' | 'double' | 'right';
export type MenuItems = [string, string, string];
export const CLICK_NAMES = {click: '일반 클릭', double: '더블클릭', right: '우클릭'};
export const DEFAULT_CLICK_ITEMS: [ClickAction, ClickAction, ClickAction] = ['click', 'double', 'right'];
export const ACTION_OPTIONS = [
  ...DEFAULT_CLICK_ITEMS.map(id => ({id, name: CLICK_NAMES[id], group: '클릭', shortcut: ''})),
  ...FUNCTIONS.filter(item => item.status === 'available').map(item => ({id: item.id, name: item.name, group: item.group, shortcut: item.shortcut})),
];
export const CUSTOM_OPENERS = SPARES.filter(item => item.kind === 'hold');
export const DEFAULT_SKILL_OPENER = 'F01';
export type SkillOpener = typeof DEFAULT_SKILL_OPENER | BindableGesture;
export const SKILL_OPENERS = [{id: DEFAULT_SKILL_OPENER, name: '합장'}, ...CUSTOM_OPENERS] as const;
export type CustomMenu = {id: string; name: string; gesture: BindableGesture; items: MenuItems};
export type MenuSettings = {
  clickItems?: [ClickAction, ClickAction, ClickAction];
  custom?: CustomMenu[];
  skillOpener?: SkillOpener;
  skillOrder?: string[];
  hiddenSkills?: string[];
};
/** 저장된 스킬 중 표시할 항목만 사용자가 정한 순서대로 돌려줍니다. */
export function orderedSkills<T extends {id: string}>(skills: readonly T[], menus?: MenuSettings): T[] {
  const available = skills.filter(item => !menus?.hiddenSkills?.includes(item.id));
  const order = menus?.skillOrder ?? [];
  const rank = (id: string) => {const index = order.indexOf(id); return index < 0 ? order.length : index;};
  return available.sort((a, b) => rank(a.id) - rank(b.id));
}

/** 설정 파일을 직접 불러올 때도 미지원 명령과 중복 진입 동작을 차단합니다. */
export function validMenus(menus: MenuSettings | undefined): boolean {
  if (menus === undefined) return true;
  if (!menus || typeof menus !== 'object' || Array.isArray(menus)) return false;
  const {clickItems, custom, skillOpener, skillOrder, hiddenSkills} = menus;
  if (clickItems !== undefined && (!Array.isArray(clickItems) || clickItems.length !== 3 ||
      new Set(clickItems).size !== 3 || clickItems.some(id => !DEFAULT_CLICK_ITEMS.includes(id)))) return false;
  if ([skillOrder, hiddenSkills].some(list => list !== undefined &&
      (!Array.isArray(list) || list.some(id => typeof id !== 'string')))) return false;
  if (skillOpener !== undefined && !SKILL_OPENERS.some(item => item.id === skillOpener)) return false;
  if (custom === undefined) return true;
  if (!Array.isArray(custom) || custom.length > CUSTOM_OPENERS.length) return false;
  return custom.every(menu => menu && typeof menu.id === 'string' && typeof menu.name === 'string' &&
    menu.name.trim().length > 0 && menu.name.length <= 32 && CUSTOM_OPENERS.some(item => item.id === menu.gesture) &&
    Array.isArray(menu.items) && menu.items.length === 3 && menu.items.some(Boolean) &&
    menu.items.every(id => id === '' || ACTION_OPTIONS.some(action => action.id === id))) &&
    new Set(custom.map(menu => menu.id)).size === custom.length &&
    new Set(custom.map(menu => menu.gesture)).size === custom.length;
}
