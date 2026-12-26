import { expect, test } from 'bun:test';
import { actionForKey, Controls } from './input';
import {
  createDefaultInput,
  createSim,
  spawnFallenPerson,
  startGame,
  stepSim,
  STORY_DURATION_SEC,
  triggerMinsuBuckle,
  triggerTaejunWindup,
} from './sim';

const tick = 1 / 60;

test('arrows take over from mouse aim and a pause clears held and buffered actions', () => {
  const controls = new Controls();
  controls.aim(0, 0);
  expect(controls.sample()).toMatchObject({ aimX: -1, aimY: 1 });
  controls.press('ArrowRight', actionForKey('ArrowRight')!);
  expect(controls.sample()).toMatchObject({ aimX: .8, aimY: 0 });
  controls.release('ArrowRight');
  expect(controls.sample()).toEqual(createDefaultInput());
  controls.press('KeyE', 'rescue');
  controls.press('KeyF', 'wipe');
  controls.reset();
  expect(controls.sample()).toEqual(createDefaultInput());
});

test('taps between updates register once and releasing a mouse button keeps Space held', () => {
  const controls = new Controls();
  controls.press('KeyS', 'backpedal');
  controls.release('KeyS');
  expect(controls.sample().backpedal).toBeTrue();
  expect(controls.sample().backpedal).toBeFalse();
  controls.press('Space', 'brace');
  controls.press('p1', 'brace');
  controls.release('p1');
  expect(controls.sample().brace).toBeTrue();
  controls.release('Space');
  expect(controls.sample().brace).toBeFalse();
});

test('holding A, D and E before an incident cannot automatically solve it', () => {
  const story = createSim({ autoStart: true, directorEnabled: false });
  const keys = { ...createDefaultInput(), gripLeft: true, gripRight: true, rescue: true };
  stepSim(story, tick, keys);
  triggerTaejunWindup(story);
  triggerMinsuBuckle(story);
  spawnFallenPerson(story);
  for (let i = 0; i < 70; i++) stepSim(story, tick, keys);
  expect(story.taejun.restrainProgress).toBe(0);
  expect(story.minsu.braceProgress).toBe(0);
  expect(story.fallen?.rescueProgress).toBe(0);
  stepSim(story, tick, createDefaultInput());
  for (let i = 0; i < 70; i++) stepSim(story, tick, keys);
  expect(story.taejun.savedCount).toBe(1);
  expect(story.minsu.savedCount).toBe(1);
  expect(story.stats.rescuedCount).toBe(1);
  expect(story.callout?.text).toContain('인계 완료');
});

test('the default story collapses when idle and restart clears the ending and incidents', () => {
  const story = createSim();
  const idle = createDefaultInput();
  stepSim(story, tick, idle);
  expect(story.time).toBe(0);
  startGame(story);
  for (let i = 0; i < STORY_DURATION_SEC * 60 && story.phase === 'playing'; i++) {
    stepSim(story, tick, idle);
  }
  expect(story.ending?.outcome).toBe('line_collapsed');
  expect(story.time).toBeLessThan(STORY_DURATION_SEC);
  expect(story.posture).toBe(0);
  startGame(story);
  expect(story).toEqual(createSim({ autoStart: true }));
});

test('normal keyboard reactions can save the whole line across all 180 seconds', () => {
  const story = createSim({ autoStart: true });
  const controls = new Controls();
  function key(code: string, down: boolean) {
    if (down) controls.press(code, actionForKey(code)!);
    else controls.release(code);
  }
  for (let i = 0; i < STORY_DURATION_SEC * 60; i++) {
    const threat = story.threats.slice().sort((a, b) => a.z / a.speed - b.z / b.speed)[0];
    const eta = threat ? threat.z / threat.speed : Infinity;
    const direction = eta < .98 ? threat?.direction : null;
    key('ArrowLeft', direction === 'left');
    key('ArrowRight', direction === 'right');
    key('ArrowUp', direction === 'high');
    key('Space', direction === 'center' && eta < .65);
    key('KeyA', story.taejun.state === 'winding_up' && story.taejun.maxTimer - story.taejun.timer > .48);
    key('KeyD', story.minsu.state === 'buckling' && story.minsu.maxTimer - story.minsu.timer > .48);
    key('KeyE', !!story.fallen && eta > 1.1);
    key('KeyS', story.whistle.phase === 'window' && story.whistle.timer < .75);
    key('KeyF', !story.fallen && !story.wipeTimer && story.fog > 54 && eta > 1);
    stepSim(story, tick, controls.sample());
  }
  expect(story.ending).toMatchObject({
    outcome: 'survived_bus', newspaperKind: 'heroic_rescue', survivedSeconds: STORY_DURATION_SEC,
    rescuedCount: 4, failedRescueCount: 0, taejunStrikes: 0, minsuSeparated: false, retreatSteps: 5,
  });
  expect(story.callout).toMatchObject({ speaker: '소대장', voice: 'home', text: '방석모 벗어.' });
  expect(story.minsu.savedCount).toBeGreaterThan(1);
  expect(story.taejun.savedCount).toBeGreaterThan(1);
  expect(story.stats.flatHitCount).toBe(0);
  expect(story.stats.flashesBlinded).toBe(0);
  expect(story.stats.wipesCount).toBeGreaterThan(0);
  expect(story.threats).toHaveLength(0);
});
