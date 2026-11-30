import { WebSegmentedControl as SegmentedControl, WebSlider as Slider, WebSwitch as Switch } from './ui/WebUI';
import { WebSelect } from './ui/WebUI';
import { WebButton } from './ui/WebUI';
import type {CSSProperties, ReactNode} from 'react';
import {DEFAULTS, type Settings} from '../../../packages/core/src/controller';

import { GESTURE_TIMING, holdLabel, holdTime, type GestureTimingKey } from '../../../packages/core/src/gestureTiming';

type RangeKey = 'smoothing' | 'sensitivity' | 'scrollSpeed' | 'handConfidence' | 'edgeMargin' | 'menuHold';
type MenuTimeKey = 'menuHold' | 'selectHold';
type TimeKey = MenuTimeKey | GestureTimingKey;
const presets = [
  ['정밀', .26, 1.05, .75, 0],
  ['기본', DEFAULTS.smoothing, DEFAULTS.sensitivity, .6, 0],
  ['빠르게', .53, 1.6, .6, .06],
  ['편안하게', .30, 1.45, .6, .12],
] as const;

/** 손과 반응 설정을 쓰는 목적별로 모으고 각 설정에 기본값을 표시합니다. */
export function ReactionSettings({settings, save, children}: {
  settings: Settings;
  save: (next: Settings) => string | null;
  children: ReactNode;
}) {
  const desktop = Boolean(window.kkaddakDesktop);

  function range(key: RangeKey, title: string, min: number, max: number, step: number,
                 left: string, right: string, hint: string, unit = '') {
    const percent = key === 'handConfidence' || key === 'edgeMargin';
    const baseline = DEFAULTS[key] ?? (key === 'handConfidence' ? .6 : 0);
    const value = settings[key] ?? baseline;
    const format = (number: number) => key === 'menuHold' ? holdLabel(number)
      : percent ? Math.round(number * 100) + '%' : number + unit;
    if (desktop) return <div className="reaction-slider-row">
      <div><b>{title}</b><small>{hint}</small></div>
      <div className="reaction-slider-control">
        <input aria-label={title} type="range" min={min} max={max} step={step}
          style={{'--slider-fill': `${(value - min) / (max - min) * 100}%`} as CSSProperties}
          value={value} onChange={event => save({...settings, [key]: event.target.valueAsNumber})} />
        <div><span>{left}</span><span>{right}</span></div>
      </div>
      <output>{format(value)}</output>
    </div>;
    return <div className="reaction-field">
      <div className="web-range-heading"><b>{title}</b><small>기본값 {format(baseline)}</small></div>
      <Slider thumbLabel={title} min={min} max={max} step={step}
        value={value} label={format}
        onChange={next => save({ ...settings, [key]: next })} />
      <div className="reaction-range-labels"><span>{left}</span><output>{format(value)}</output><span>{right}</span></div>
      <p>{hint}</p>
    </div>;
  }

  function time(key: TimeKey, title: string, options: number[], hint: string) {
    const menuTime = key === 'menuHold' || key === 'selectHold';
    const baseline = menuTime ? DEFAULTS[key] : GESTURE_TIMING[key].initial;
    const current = menuTime ? settings[key] : holdTime(settings, key);
    const choices = [...new Set([...options, current, baseline])].sort((a, b) => a - b);
    return (
      <div className="reaction-field reaction-time">
        <label>
          <span><b>{title}</b><small>기본값 {holdLabel(baseline)}</small></span>
          <WebSelect value={current} aria-label={title} onChange={event => save({
            ...settings,
            [key]: Number(event.target.value),
          })}>
            {choices.map(value => <option key={value} value={value}>{holdLabel(value)}</option>)}
          </WebSelect>
        </label>
        <p>{hint}</p>
      </div>
    );
  }

  return <section aria-label="반응·손 설정" className="reaction-settings">
    <div className="reaction-groups">
      {desktop && <section className="reaction-group reaction-presets"><h3>프리셋</h3>
        <div>{presets.map(([label, smoothing, sensitivity, handConfidence, edgeMargin]) => (
          <WebButton key={label} type="button" className="button secondary"
            aria-pressed={settings.smoothing === smoothing && settings.sensitivity === sensitivity &&
              (settings.handConfidence ?? .6) === handConfidence && (settings.edgeMargin ?? 0) === edgeMargin}
            onClick={() => save({ ...settings, smoothing, sensitivity, handConfidence, edgeMargin })}>{label}</WebButton>
        ))}</div>
        <p>‘편안하게’는 손이 움직이는 범위를 줄여 화면 가장자리에 닿기 쉽게 해요.</p>
      </section>}
      <section className="reaction-group reaction-hand"><h3>사용할 손</h3>
        {desktop ? <div className="desktop-segment reaction-hand-picker" role="group" aria-label="제어 손">
          {(['Left', 'Right'] as const).map(side => <WebButton key={side} type="button"
            aria-pressed={settings.side === side} onClick={() => save({...settings, side})}>
            {side === 'Left' ? '왼손' : '오른손'}
          </WebButton>)}
        </div> : <div className="reaction-field">
          <SegmentedControl aria-label="제어 손" fullWidth value={settings.side}
            data={[{ value: 'Left', label: '왼손' }, { value: 'Right', label: '오른손' }]}
            onChange={side => save({ ...settings, side: side as Settings['side'] })} />
          <p>커서와 한 손 제스처를 조작할 손을 고르세요.</p>
        </div>}
        <div className="reaction-field">
          {desktop ? <label className="reaction-switch"><input type="checkbox" checked={settings.flipLabels}
            onChange={event => save({ ...settings, flipLabels: event.target.checked })} /><span><b>좌우 손 판정 반전</b></span></label>
            : <Switch label="좌우 손 판정 반전" checked={settings.flipLabels}
                onChange={checked => save({ ...settings, flipLabels: checked })} />}
          <p>오른손을 들었는데 왼손으로 잡힐 때 켜보세요.</p>
        </div>
      </section>
      <section className="reaction-group reaction-movement"><h3>커서 움직임</h3>
        {range('smoothing','커서 반응',.1,.85,.01,'잔잔하게','민감하게','낮출수록 손의 작은 움직임에 커서가 덜 반응해요.')}
        {range('sensitivity','커서 이동 범위',.8,2,.05,'짧게','멀리','같은 거리만큼 손을 움직였을 때 커서가 얼마나 멀리 가는지 정해요.','×')}
        {desktop && range('menuHold', '클릭 목록 열기', 250, 1800, 50, '0.25초', '1.8초',
          '목록을 여는 자세를 유지할 시간이에요.')}
        {desktop && range('handConfidence', '손 분류 신뢰도', .5, .95, .01, '관대하게', '엄격하게',
          '낮출수록 좌우 손 분류가 불확실한 프레임도 받아들여요.')}
        {desktop && range('edgeMargin', '화면 가장자리 여유', 0, .3, .01, '없음', '넓게',
          '높일수록 손을 덜 움직여도 화면 가장자리에 닿기 쉬워져요.')}
      </section>
    </div>
    <details className="reaction-advanced" open={desktop ? undefined : true}>
      <summary>추가 반응 설정</summary>
      <div className="reaction-groups">
      <section className="reaction-group"><h3>제스처 유지 시간</h3>
        {time('startHold', '제어 시작', [1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000], '시작 자세를 유지하면 마우스 제어가 시작돼요.')}
        {time('releaseHold', '제어 해제', [1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000], '해제 자세를 유지하면 제어가 꺼져요.')}
        {time('skillHold', '스킬 발동', [300, 450, 650, 800, 1000, 1250, 1500, 1750, 2000], '스킬 목록을 연 뒤 등록한 자세를 이 시간만큼 유지하면 효과가 재생돼요.')}
      </section>
      <section className="reaction-group"><h3>메뉴 선택 시간</h3>
        {!desktop && time('menuHold','클릭 목록 열기',[250,350,500,700,1000,1400],'클릭 목록을 여는 자세를 얼마나 유지할지 정해요.')}
        {time('selectHold','내 목록·창 목록 선택',[300,450,650],'내 목록과 창 목록에서 한 방향을 얼마나 유지할지 정해요.')}
      </section>
      <section className="reaction-group"><h3>스크롤·양손 조작</h3>
        {range('scrollSpeed','스크롤 속도',100,1200,50,'느리게','빠르게','스크롤 자세를 유지하는 동안 페이지가 움직이는 속도예요.','px/s')}
        <div className="reaction-field">
          {desktop ? <label className="reaction-switch"><input type="checkbox" checked={settings.motion}
            onChange={event => save({...settings, motion: event.target.checked})}/><span><b>양손 확대·축소 및 창 메뉴</b><small>기본값 켜짐</small></span></label>
            : <Switch label="양손 확대·축소 및 창 메뉴" checked={settings.motion}
                onChange={checked => save({...settings, motion: checked})} />}
          <p>두 손을 벌리거나 모아 배율을 바꾸고, 양옆에서 두 손을 들면 창 메뉴를 열어요.</p>
        </div>
      </section>
      </div>
    </details>
    <div className="reaction-footer">{children}</div>
  </section>;
}
