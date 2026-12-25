import { expect, test } from 'bun:test'
import {
  createSim,
  inspectCctvFeed,
  orderPlatoonPosture,
  pickupHqCall,
  respondToHqCall,
  stepSim,
  switchCctvMonitor
} from './sim'

test('three independent cameras, swap invalidates both stamps while a new picture locks', () => {
  const g = createSim()
  expect(g.monitors.length).toBe(3)
  for (const m of g.monitors) inspectCctvFeed(g, m.index)
  const old = g.monitors.map((m) => m.sector)
  switchCctvMonitor(g, 2, old[0])
  expect(g.monitors.map((m) => m.sector)).toEqual([old[2], old[1], old[0]])
  expect(g.monitors[0].lastStampText).toBeNull()
  expect(g.monitors[0].lastStampAt).toBeNull()
  expect(g.monitors[1].lastStampAt).toBe(0)
  expect(g.monitors[2].staticRemaining).toBe(1.5)
  stepSim(g, 1.6)
  expect(g.monitors[2].staticRemaining).toBe(0)
})

test('a receiver left off-hook cannot block the rest of the shift', () => {
  const g = createSim()
  orderPlatoonPosture(g, 1, 'ANGLE')
  orderPlatoonPosture(g, 2, 'OPEN')
  orderPlatoonPosture(g, 3, 'OPEN')
  stepSim(g, 35)
  expect(pickupHqCall(g)).toBe(true)
  stepSim(g, 32)
  expect(g.activeHqCall).toBeNull()
  expect(g.hqDismissalRisk).toBeGreaterThan(20)
  stepSim(g, 30)
  expect(g.activeHqCall?.kind).toBe('SEAL_SIDE_STREET')
})

test('delaying the final order into the next shift must not grant a clean handover', () => {
  const g = createSim()
  for (const i of [1, 2, 3, 4] as const) orderPlatoonPosture(g, i, 'OPEN')
  for (let i = 0; i < 240 && g.outcome === 'ONGOING'; i++) {
    stepSim(g, 1)
    if (g.activeHqCall) respondToHqCall(g, 'DELAY_EXCUSE')
  }
  expect(g.waterCannon.active).toBe(true)
  expect(g.outcome).toBe('WIN_COSTLY')
  expect(g.outcomeReason).toContain('살수')
})

test('CCTV warning leaves enough time to hear the call and respond before the first critical injury', () => {
  const g = createSim()
  stepSim(g, 35)
  switchCctvMonitor(g, 0, 1)
  pickupHqCall(g)
  stepSim(g, 5)
  expect(g.sectors[1].criticalCasualties).toBe(0)
  expect(respondToHqCall(g, 'DEFER_WITH_PROOF').proofSucceeded).toBe(true)
  orderPlatoonPosture(g, 1, 'OPEN')
  stepSim(g, 6)
  expect(g.sectors[1].crushPressure).toBe(0)
  expect(g.outcome).toBe('ONGOING')
})

test('refusal pulls the reachable line back, without commanding a silent platoon', () => {
  const g = createSim()
  stepSim(g, 35)
  g.platoons[2].sector = 1
  g.platoons[2].radioBlackout = true
  const risk = g.hqDismissalRisk
  expect(g.platoons[1].posture).toBe('HOLD')
  respondToHqCall(g, 'REFUSE')
  expect(g.platoons[1].posture).toBe('OPEN')
  expect(g.platoons[2].posture).toBe('HOLD')
  expect(g.hqDismissalRisk).toBe(risk + 35)
})
