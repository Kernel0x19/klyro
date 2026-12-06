import { getICDefinition } from '@/lib/icLibrary'
import type { SavedBoardState } from '@/lib/boardStateSerializer'

const chip = 'ic-chip-1'
const input = 'main-input-clock-panel'
const output = 'main-output-panel'
type Link = [string, string, string, string]
const feed = (handle: string, pin: number): Link => [input, handle, chip, `pin-${pin}`]
const rail = (pin: number): Link => [output, 'pin-VCC', chip, `pin-${pin}`]
const out = (pin: number, channel: number): Link => [chip, `pin-${pin}`, output, `pin-${channel}`]

export const sequentialLabs = {
  d: { label: 'D flip-flop', part: '74LS74', switches: {},
    links: [feed('input-0', 2), feed('clock-1', 3), rail(1), rail(4), out(5, 0)],
    guide: 'Set IN-0 high and pulse. OUT-0 should rise with CLK-1. Set IN-0 low. OUT-0 holds high until the next rising edge.' },
  jk: { label: 'JK flip-flop', part: '74LS76', switches: { 0: true, 1: true },
    links: [feed('input-0', 4), feed('input-1', 16), feed('clock-1', 1), rail(2), rail(3), out(15, 0)],
    guide: 'Start with J and K high. OUT-0 alternates 0 → 1 → 0 on successive falling edges. Set both inputs low to hold the last value.' },
  counter: { label: 'Ripple counter', part: '74LS93', switches: {},
    links: [feed('clock-1', 14), feed('input-0', 2), feed('input-0', 3), [chip, 'pin-12', chip, 'pin-1'] as Link,
      out(12, 0), out(9, 1), out(8, 2), out(11, 3)],
    guide: 'Pulse CLK-1. OUT-3 through OUT-0 count 0000, 0001, 0010, 0011. Toggle IN-0 high to clear the counter, then turn it off to resume.' },
  shift: { label: 'Shift register', part: '74LS194', switches: { 0: true },
    links: [rail(1), rail(9), feed('input-gnd', 10), feed('input-0', 2), feed('clock-1', 11),
      out(15, 0), out(14, 1), out(13, 2), out(12, 3)],
    guide: 'Pulse once with IN-0 high. Turn IN-0 off, then pulse three more times. The high bit moves from OUT-0 through OUT-3.' },
}

export type SequentialLabId = keyof typeof sequentialLabs

export function resolveSequentialLab(value: unknown): SequentialLabId | undefined {
  return typeof value === 'string' && Object.hasOwn(sequentialLabs, value) ? value as SequentialLabId : undefined
}

export function makeSequentialLab(id: SequentialLabId): SavedBoardState {
  const lab = sequentialLabs[id]
  const ic = getICDefinition(lab.part)!
  const links = [rail(ic.vcc), feed('input-gnd', ic.gnd), ...lab.links]
  return {
    version: '0.1.0',
    icSlots: [{ slotId: 'slot-1', icDefinition: { ...ic, partNumber: ic.part } }],
    edges: links.map(([source, sourceHandle, target, targetHandle], index) => ({
      id: `lab-${id}-${index}`, source, target, sourceHandle, targetHandle,
    })),
    inputStates: lab.switches,
    isPowerOn: true,
  }
}
