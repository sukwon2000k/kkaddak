import assert from 'node:assert/strict';
import test from 'node:test';
import { SkillTrigger } from '../src/skillTrigger.ts';

test('등록 자세를 연속으로 유지하면 한 번 발동하고 자세를 푼 뒤에만 재발동한다', () => {
  const trigger = new SkillTrigger(1000);
  assert.equal(trigger.push(900, 'v', true, false), null);
  for (const at of [1010, 1210, 1410, 1610, 1659]) {
    assert.equal(trigger.push(at, 'v', true, false), null);
  }
  assert.equal(trigger.push(1660, 'v', true, false), 'v');
  for (const at of [1710, 1900, 2100, 2300, 2500]) {
    assert.equal(trigger.push(at, 'v', true, false), null);
  }
  assert.equal(trigger.push(2510, null, true, false), null);
  assert.equal(trigger.push(2710, null, true, false), null);
  for (const at of [2720, 2920, 3120, 3320]) trigger.push(at, 'v', true, false);
  assert.equal(trigger.push(3370, 'v', true, false), 'v');
});

test('추적 끊김과 재생 중 관측으로 새 발동을 만들지 않는다', () => {
  const trigger = new SkillTrigger(1000);
  for (const at of [1010, 1210, 1410, 1610]) trigger.push(at, 'v', true, false);
  assert.equal(trigger.push(1660, 'v', true, false), 'v');
  assert.equal(trigger.push(1700, null, false, false), null);
  for (const at of [1800, 2000, 2200]) trigger.push(at, null, true, true);
  for (const at of [2400, 2600, 2800, 3000, 3200]) {
    assert.equal(trigger.push(at, 'v', true, false), null);
  }
});

test('동작을 바꾸거나 카메라 결과가 오래 끊기면 이전 유지 시간을 누적하지 않는다', () => {
  const trigger = new SkillTrigger(1000);
  for (const at of [1010, 1210, 1410]) trigger.push(at, 'v', true, false);
  assert.equal(trigger.push(1600, 'hook', true, false), null);
  assert.equal(trigger.push(1990, 'hook', true, false), null);
  for (const at of [2210, 2420]) assert.equal(trigger.push(at, 'hook', true, false), null);
  assert.equal(trigger.push(2640, 'hook', true, false), 'hook');
});

test('스킬 유지 시간을 바꾸면 지정된 시점에만 발동한다', () => {
  const trigger = new SkillTrigger(1000, 1100);
  for (const at of [1100, 1300, 1500, 1700, 1900, 2100, 2199]) {
    assert.equal(trigger.push(at, 'v', true, false), null);
  }
  assert.equal(trigger.push(2200, 'v', true, false), 'v');
});
