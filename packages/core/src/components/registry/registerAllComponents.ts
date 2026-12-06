import { componentRegistry } from './ComponentRegistry'
import { DATASHEET_URLS, getICGateGroups, IC_LIBRARY } from '../ttl/icLibrary'
import type { ComponentCategory } from '../../contracts/Component'

const categories: Record<string, ComponentCategory> = {
  'Basic Gates': 'basic-gate',
  'Flip-Flops': 'flip-flop',
  Counters: 'counter',
  Registers: 'register',
  'Programmable Logic': 'programmable-logic',
  '74LS83': 'adder',
  '74LS85': 'comparator',
  '74LS138': 'decoder',
  '74LS139': 'decoder',
  '74LS151': 'multiplexer',
  '74LS153': 'multiplexer',
}

export function registerAllComponents(): void {
  for (const { category, ics } of IC_LIBRARY) {
    for (const ic of ics) {
      const datasheetUrl = ic.datasheetUrl ?? DATASHEET_URLS[ic.part]
      const internalGates = ic.gateType ? getICGateGroups(ic).map((group, index) => ({
        unitId: index + 1, type: ic.gateType!, inputPins: group.inputs, outputPin: group.output,
      })) : []
      componentRegistry.register({
        partNumber: ic.part, name: ic.name, category: categories[ic.part] ?? categories[category] ?? 'combinational',
        packageType: ic.packageType, totalPins: ic.pins.length, vccPin: ic.vcc, gndPin: ic.gnd,
        propagationDelay: ic.delay, logicFamily: ic.family === 'Klyro' ? 'educational' : ic.family,
        pins: ic.pins, internalGates, starred: false, ...(datasheetUrl ? { datasheetUrl } : {}),
      })
    }
  }
}
