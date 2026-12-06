// ─── Pin & IC types ──────────────────────────────────────────────────────────

export type PinFunction = 'input' | 'output' | 'clock' | 'vcc' | 'gnd' | 'nc'

export interface ICPin {
  number: number
  label: string
  function: PinFunction
}

export type GateType = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR'

export interface ICEntry {
  part: string
  name: string
  packageType: 'DIP14' | 'DIP16' | 'DIP20'
  family: 'LSTTL' | 'HCMOS' | 'Klyro'
  delay: number
  vcc: number
  gnd: number
  advanced: boolean
  datasheetUrl?: string
  pins: ICPin[]
  gateType?: GateType
  gateGroups?: { inputs: number[]; output: number }[]
}

export interface ICCategory {
  category: string
  ics: ICEntry[]
}

export const DATASHEET_URLS: Record<string, string> = {
  // Basic Gates
  '74LS00': 'https://www.ti.com/lit/ds/symlink/sn74ls00.pdf',
  '74LS02': 'https://www.ti.com/lit/ds/symlink/sn74ls02.pdf',
  '74LS03': 'https://www.ti.com/lit/ds/symlink/sn74ls03.pdf',
  '74LS04': 'https://www.ti.com/lit/ds/symlink/sn74ls04.pdf',
  '74LS05': 'https://www.ti.com/lit/ds/symlink/sn74ls05.pdf',
  '74LS08': 'https://www.ti.com/lit/ds/symlink/sn74ls08.pdf',
  '74LS10': 'https://www.ti.com/lit/ds/symlink/sn74ls10.pdf',
  '74LS11': 'https://www.ti.com/lit/ds/symlink/sn74ls11.pdf',
  '74LS14': 'https://www.ti.com/lit/ds/symlink/sn74ls14.pdf',
  '74LS20': 'https://www.ti.com/lit/ds/symlink/sn74ls20.pdf',
  '74LS21': 'https://www.ti.com/lit/ds/symlink/sn74ls21.pdf',
  '74LS27': 'https://www.ti.com/lit/ds/symlink/sn74ls27.pdf',
  '74LS30': 'https://www.ti.com/lit/ds/symlink/sn74ls30.pdf',
  '74LS32': 'https://www.ti.com/lit/ds/symlink/sn74ls32.pdf',
  '74LS38': 'https://www.ti.com/lit/ds/symlink/sn74ls38.pdf',
  '74LS86': 'https://www.ti.com/lit/ds/symlink/sn74ls86a.pdf',
  '74LS132': 'https://www.ti.com/lit/ds/symlink/sn74ls132.pdf',

  // Flip-Flops
  '74LS74': 'https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf',
  '74LS76': 'https://www.ti.com/lit/ds/symlink/sdls121.pdf',

  // Counters
  '74LS90': 'https://www.ti.com/lit/ds/symlink/sn74ls90.pdf',
  '74LS93': 'https://www.ti.com/lit/ds/symlink/sn74ls93.pdf',
  '74HC191': 'https://www.ti.com/lit/ds/symlink/sn74hc191.pdf',
  '74LS191': 'https://www.ti.com/lit/ds/symlink/sn74ls191.pdf',

  // Registers
  '74HC194': 'https://www.ti.com/lit/ds/symlink/cd74hc194.pdf',
  '74LS194': 'https://www.ti.com/lit/ds/symlink/sn74ls194a.pdf',

  // Combinational
  '74LS83': 'https://www.ti.com/lit/ds/symlink/sdls119.pdf',
  '74LS85': 'https://www.ti.com/lit/ds/symlink/sn74ls85.pdf',
  '74LS138': 'https://www.ti.com/lit/ds/symlink/sn74ls138.pdf',
  '74LS139': 'https://www.ti.com/lit/ds/symlink/sn74ls139a.pdf',
  '74LS151': 'https://www.ti.com/lit/ds/symlink/sn74ls151.pdf',
  '74LS153': 'https://www.ti.com/lit/ds/symlink/sn74ls153.pdf',
}

export function getICDefinition(partNumber: string): ICEntry | undefined {
  return icCatalog.get(partNumber)
}

// ─── Library ──────────────────────────────────────────────────────────────────

export const IC_LIBRARY: ICCategory[] = [
  {
    category: 'Basic Gates',
    ics: [
      {
        // ── 74LS00  Quad 2-Input NAND  DIP14 ──────────────────────────────
        // Datasheet: TI SN74LS00
        // Gates: A(1A/1B→1Y) A(2A/2B→2Y) A(3A/3B→3Y) A(4A/4B→4Y)
        part: '74LS00',
        gateType: 'NAND',
        name: 'Quad 2-Input NAND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS02  Quad 2-Input NOR  DIP14 ──────────────────────────────
        // Note: output is pin 1, inputs are 2&3 — reversed from 74LS00!
        part: '74LS02',
        gateType: 'NOR',
        name: 'Quad 2-Input NOR',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 10,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1Y', function: 'output' },
          { number: 2, label: '1A', function: 'input' },
          { number: 3, label: '1B', function: 'input' },
          { number: 4, label: '2Y', function: 'output' },
          { number: 5, label: '2A', function: 'input' },
          { number: 6, label: '2B', function: 'input' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3A', function: 'input' },
          { number: 9, label: '3B', function: 'input' },
          { number: 10, label: '3Y', function: 'output' },
          { number: 11, label: '4A', function: 'input' },
          { number: 12, label: '4B', function: 'input' },
          { number: 13, label: '4Y', function: 'output' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS03  Quad 2-Input NAND OC  DIP14 ──────────────────────────
        // Same pinout as 74LS00 — open-collector outputs
        part: '74LS03',
        gateType: 'NAND',
        name: 'Quad 2-Input NAND OC',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS04  Hex Inverter  DIP14 ───────────────────────────────────
        part: '74LS04',
        gateType: 'NOT',
        name: 'Hex Inverter',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1Y', function: 'output' },
          { number: 3, label: '2A', function: 'input' },
          { number: 4, label: '2Y', function: 'output' },
          { number: 5, label: '3A', function: 'input' },
          { number: 6, label: '3Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '4Y', function: 'output' },
          { number: 9, label: '4A', function: 'input' },
          { number: 10, label: '5Y', function: 'output' },
          { number: 11, label: '5A', function: 'input' },
          { number: 12, label: '6Y', function: 'output' },
          { number: 13, label: '6A', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS05  Hex Inverter OC  DIP14 ────────────────────────────────
        // Same pinout as 74LS04
        part: '74LS05',
        gateType: 'NOT',
        name: 'Hex Inverter OC',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1Y', function: 'output' },
          { number: 3, label: '2A', function: 'input' },
          { number: 4, label: '2Y', function: 'output' },
          { number: 5, label: '3A', function: 'input' },
          { number: 6, label: '3Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '4Y', function: 'output' },
          { number: 9, label: '4A', function: 'input' },
          { number: 10, label: '5Y', function: 'output' },
          { number: 11, label: '5A', function: 'input' },
          { number: 12, label: '6Y', function: 'output' },
          { number: 13, label: '6A', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS08  Quad 2-Input AND  DIP14 ───────────────────────────────
        // Same pinout as 74LS00
        part: '74LS08',
        gateType: 'AND',
        name: 'Quad 2-Input AND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS10  Triple 3-Input NAND  DIP14 ────────────────────────────
        part: '74LS10',
        gateType: 'NAND',
        name: 'Triple 3-Input NAND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '2A', function: 'input' },
          { number: 4, label: '2B', function: 'input' },
          { number: 5, label: '2C', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '3C', function: 'input' },
          { number: 12, label: '1Y', function: 'output' },
          { number: 13, label: '1C', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS11  Triple 3-Input AND  DIP14 ─────────────────────────────
        // Same pinout as 74LS10
        part: '74LS11',
        gateType: 'AND',
        name: 'Triple 3-Input AND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '2A', function: 'input' },
          { number: 4, label: '2B', function: 'input' },
          { number: 5, label: '2C', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '3C', function: 'input' },
          { number: 12, label: '1Y', function: 'output' },
          { number: 13, label: '1C', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS14  Hex Schmitt Inverter  DIP14 ───────────────────────────
        // Same pinout as 74LS04
        part: '74LS14',
        gateType: 'NOT',
        name: 'Hex Schmitt Inverter',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 15,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1Y', function: 'output' },
          { number: 3, label: '2A', function: 'input' },
          { number: 4, label: '2Y', function: 'output' },
          { number: 5, label: '3A', function: 'input' },
          { number: 6, label: '3Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '4Y', function: 'output' },
          { number: 9, label: '4A', function: 'input' },
          { number: 10, label: '5Y', function: 'output' },
          { number: 11, label: '5A', function: 'input' },
          { number: 12, label: '6Y', function: 'output' },
          { number: 13, label: '6A', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS20  Dual 4-Input NAND  DIP14 ──────────────────────────────
        part: '74LS20',
        gateType: 'NAND',
        name: 'Dual 4-Input NAND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: 'NC', function: 'nc' },
          { number: 4, label: '1C', function: 'input' },
          { number: 5, label: '1D', function: 'input' },
          { number: 6, label: '1Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '2Y', function: 'output' },
          { number: 9, label: '2A', function: 'input' },
          { number: 10, label: '2B', function: 'input' },
          { number: 11, label: 'NC', function: 'nc' },
          { number: 12, label: '2C', function: 'input' },
          { number: 13, label: '2D', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS21  Dual 4-Input AND  DIP14 ───────────────────────────────
        // Same pinout as 74LS20
        part: '74LS21',
        gateType: 'AND',
        name: 'Dual 4-Input AND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: 'NC', function: 'nc' },
          { number: 4, label: '1C', function: 'input' },
          { number: 5, label: '1D', function: 'input' },
          { number: 6, label: '1Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '2Y', function: 'output' },
          { number: 9, label: '2A', function: 'input' },
          { number: 10, label: '2B', function: 'input' },
          { number: 11, label: 'NC', function: 'nc' },
          { number: 12, label: '2C', function: 'input' },
          { number: 13, label: '2D', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS27  Triple 3-Input NOR  DIP14 ─────────────────────────────
        // Note: output-first ordering like 74LS02
        part: '74LS27',
        gateType: 'NOR',
        name: 'Triple 3-Input NOR',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 10,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '2A', function: 'input' },
          { number: 4, label: '2B', function: 'input' },
          { number: 5, label: '2C', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '3C', function: 'input' },
          { number: 12, label: '1Y', function: 'output' },
          { number: 13, label: '1C', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS30  8-Input NAND  DIP14 ───────────────────────────────────
        part: '74LS30',
        gateType: 'NAND',
        gateGroups: [{ inputs: [1, 2, 3, 4, 5, 6, 11, 12], output: 8 }],
        name: '8-Input NAND',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: 'A', function: 'input' },
          { number: 2, label: 'B', function: 'input' },
          { number: 3, label: 'C', function: 'input' },
          { number: 4, label: 'D', function: 'input' },
          { number: 5, label: 'E', function: 'input' },
          { number: 6, label: 'F', function: 'input' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: 'Y', function: 'output' },
          { number: 9, label: 'NC', function: 'nc' },
          { number: 10, label: 'NC', function: 'nc' },
          { number: 11, label: 'G', function: 'input' },
          { number: 12, label: 'H', function: 'input' },
          { number: 13, label: 'NC', function: 'nc' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS32  Quad 2-Input OR  DIP14 ────────────────────────────────
        // Same pinout as 74LS00
        part: '74LS32',
        gateType: 'OR',
        name: 'Quad 2-Input OR',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 14,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS38  Quad 2-Input NAND OC  DIP14 ───────────────────────────
        // Same pinout as 74LS00
        part: '74LS38',
        gateType: 'NAND',
        name: 'Quad 2-Input NAND OC',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 9,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS86  Quad 2-Input XOR  DIP14 ───────────────────────────────
        // Same pinout as 74LS00
        part: '74LS86',
        gateType: 'XOR',
        name: 'Quad 2-Input XOR',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 10,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS132  Quad NAND Schmitt  DIP14 ─────────────────────────────
        // Same pinout as 74LS00
        part: '74LS132',
        gateType: 'NAND',
        name: 'Quad NAND Schmitt',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 15,
        vcc: 14,
        gnd: 7,
        advanced: true,
        pins: [
          { number: 1, label: '1A', function: 'input' },
          { number: 2, label: '1B', function: 'input' },
          { number: 3, label: '1Y', function: 'output' },
          { number: 4, label: '2A', function: 'input' },
          { number: 5, label: '2B', function: 'input' },
          { number: 6, label: '2Y', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '3Y', function: 'output' },
          { number: 9, label: '3A', function: 'input' },
          { number: 10, label: '3B', function: 'input' },
          { number: 11, label: '4Y', function: 'output' },
          { number: 12, label: '4A', function: 'input' },
          { number: 13, label: '4B', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
    ],
  },

  {
    category: 'Flip-Flops',
    ics: [
      {
        // ── 74LS74  Dual D Flip-Flop  DIP14 ───────────────────────────────
        // Pins: /CLR, D, CLK, /PRE, Q, /Q per FF × 2
        part: '74LS74',
        name: 'Dual D Flip-Flop',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 25,
        vcc: 14,
        gnd: 7,
        advanced: false,
        pins: [
          { number: 1, label: '1/CLR', function: 'input' },
          { number: 2, label: '1D', function: 'input' },
          { number: 3, label: '1CLK', function: 'clock' },
          { number: 4, label: '1/PRE', function: 'input' },
          { number: 5, label: '1Q', function: 'output' },
          { number: 6, label: '1/Q', function: 'output' },
          { number: 7, label: 'GND', function: 'gnd' },
          { number: 8, label: '2/Q', function: 'output' },
          { number: 9, label: '2Q', function: 'output' },
          { number: 10, label: '2/PRE', function: 'input' },
          { number: 11, label: '2CLK', function: 'clock' },
          { number: 12, label: '2D', function: 'input' },
          { number: 13, label: '2/CLR', function: 'input' },
          { number: 14, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS76  Dual JK Flip-Flop  DIP16 ─────────────────────────────
        // /CLK, K, J, /PRE, /CLR, Q, /Q per FF × 2
        part: '74LS76',
        name: 'Dual JK Flip-Flop',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 20,
        vcc: 5,
        gnd: 13,
        advanced: false,
        pins: [
          { number: 1, label: '1CLK', function: 'clock' },
          { number: 2, label: '1/PRE', function: 'input' },
          { number: 3, label: '1/CLR', function: 'input' },
          { number: 4, label: '1J', function: 'input' },
          { number: 5, label: 'VCC', function: 'vcc' },
          { number: 6, label: '2CLK', function: 'clock' },
          { number: 7, label: '2/PRE', function: 'input' },
          { number: 8, label: '2/CLR', function: 'input' },
          { number: 9, label: '2J', function: 'input' },
          { number: 10, label: '2K', function: 'input' },
          { number: 11, label: '2Q', function: 'output' },
          { number: 12, label: '2/Q', function: 'output' },
          { number: 13, label: 'GND', function: 'gnd' },
          { number: 14, label: '1/Q', function: 'output' },
          { number: 15, label: '1Q', function: 'output' },
          { number: 16, label: '1K', function: 'input' },
        ],
      },
    ],
  },

  {
    category: 'Counters',
    ics: [
      {
        // ── 74LS90  Decade Counter BCD  DIP14 ─────────────────────────────
        // VCC=5, GND=10 (non-standard!)
        // Inputs: CKA(14) CKB(1) R0(1)(2) R0(2)(3) R9(1)(6) R9(2)(7)
        // Outputs: QA(12) QB(9) QC(8) QD(11)
        part: '74LS90',
        name: 'Decade Counter BCD',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 32,
        vcc: 5,
        gnd: 10,
        advanced: false,
        pins: [
          { number: 1, label: 'CKB', function: 'clock' },
          { number: 2, label: 'R0(1)', function: 'input' },
          { number: 3, label: 'R0(2)', function: 'input' },
          { number: 4, label: 'NC', function: 'nc' },
          { number: 5, label: 'VCC', function: 'vcc' },
          { number: 6, label: 'R9(1)', function: 'input' },
          { number: 7, label: 'R9(2)', function: 'input' },
          { number: 8, label: 'QC', function: 'output' },
          { number: 9, label: 'QB', function: 'output' },
          { number: 10, label: 'GND', function: 'gnd' },
          { number: 11, label: 'QD', function: 'output' },
          { number: 12, label: 'QA', function: 'output' },
          { number: 13, label: 'NC', function: 'nc' },
          { number: 14, label: 'CKA', function: 'clock' },
        ],
      },
      {
        // ── 74LS93  4-Bit Binary Counter  DIP14 ───────────────────────────
        // Same non-standard VCC/GND as 74LS90
        part: '74LS93',
        name: '4-Bit Binary Counter',
        packageType: 'DIP14',
        family: 'LSTTL',
        delay: 32,
        vcc: 5,
        gnd: 10,
        advanced: false,
        pins: [
          { number: 1, label: 'CKB', function: 'clock' },
          { number: 2, label: 'R0(1)', function: 'input' },
          { number: 3, label: 'R0(2)', function: 'input' },
          { number: 4, label: 'NC', function: 'nc' },
          { number: 5, label: 'VCC', function: 'vcc' },
          { number: 6, label: 'NC', function: 'nc' },
          { number: 7, label: 'NC', function: 'nc' },
          { number: 8, label: 'QC', function: 'output' },
          { number: 9, label: 'QB', function: 'output' },
          { number: 10, label: 'GND', function: 'gnd' },
          { number: 11, label: 'QD', function: 'output' },
          { number: 12, label: 'QA', function: 'output' },
          { number: 13, label: 'NC', function: 'nc' },
          { number: 14, label: 'CKA', function: 'clock' },
        ],
      },
      {
        // ── 74HC191 / 74LS191  Sync Up/Down Counter  DIP16 ────────────────
        // /CTEN(4), D/U(5), CLK(14), /LOAD(11)
        // Inputs: A(4) B(3) C(2) D(1) also active-low /CTEN, D/U, /LOAD
        // Outputs: QA(3) QB(2) QC(6) QD(7), /MAX//MIN(12), RCO(13)
        // Note: identical pinout for HC191 and LS191
        part: '74HC191',
        name: 'Sync Up/Down Counter',
        packageType: 'DIP16',
        family: 'HCMOS',
        delay: 18,
        vcc: 16,
        gnd: 8,
        advanced: true,
        pins: [
          { number: 1, label: 'B', function: 'input' },
          { number: 2, label: 'QA', function: 'output' },
          { number: 3, label: 'QB', function: 'output' },
          { number: 4, label: 'QC', function: 'output' },
          { number: 5, label: 'QD', function: 'output' },
          { number: 6, label: 'D/U', function: 'input' },
          { number: 7, label: '/CTEN', function: 'input' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: '/LOAD', function: 'input' },
          { number: 10, label: 'C', function: 'input' },
          { number: 11, label: 'D', function: 'input' },
          { number: 12, label: 'A', function: 'input' },
          { number: 13, label: 'RCO', function: 'output' },
          { number: 14, label: '/MAX//MIN', function: 'output' },
          { number: 15, label: 'CLK', function: 'clock' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        part: '74LS191',
        name: 'Sync Up/Down Counter',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 30,
        vcc: 16,
        gnd: 8,
        advanced: true,
        pins: [
          { number: 1, label: 'B', function: 'input' },
          { number: 2, label: 'QA', function: 'output' },
          { number: 3, label: 'QB', function: 'output' },
          { number: 4, label: 'QC', function: 'output' },
          { number: 5, label: 'QD', function: 'output' },
          { number: 6, label: 'D/U', function: 'input' },
          { number: 7, label: '/CTEN', function: 'input' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: '/LOAD', function: 'input' },
          { number: 10, label: 'C', function: 'input' },
          { number: 11, label: 'D', function: 'input' },
          { number: 12, label: 'A', function: 'input' },
          { number: 13, label: 'RCO', function: 'output' },
          { number: 14, label: '/MAX//MIN', function: 'output' },
          { number: 15, label: 'CLK', function: 'clock' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
    ],
  },

  {
    category: 'Registers',
    ics: [
      {
        // ── 74HC194 / 74LS194  Bidirectional Shift Reg  DIP16 ─────────────
        // S0(9), S1(10), CLK(11), /CLR(1)
        // Serial in: SR(2) SL(7); Parallel in: A(3) B(4) C(5) D(6)
        // Outputs: QA(3) QB(4) QC(5) QD(6) → re-mapped below from datasheet
        part: '74HC194',
        name: 'Bidirectional Shift Reg',
        packageType: 'DIP16',
        family: 'HCMOS',
        delay: 18,
        vcc: 16,
        gnd: 8,
        advanced: true,
        pins: [
          { number: 1, label: '/CLR', function: 'input' },
          { number: 2, label: 'SR', function: 'input' },
          { number: 3, label: 'A', function: 'input' },
          { number: 4, label: 'B', function: 'input' },
          { number: 5, label: 'C', function: 'input' },
          { number: 6, label: 'D', function: 'input' },
          { number: 7, label: 'SL', function: 'input' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: 'S0', function: 'input' },
          { number: 10, label: 'S1', function: 'input' },
          { number: 11, label: 'CLK', function: 'clock' },
          { number: 12, label: 'QD', function: 'output' },
          { number: 13, label: 'QC', function: 'output' },
          { number: 14, label: 'QB', function: 'output' },
          { number: 15, label: 'QA', function: 'output' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        part: '74LS194',
        name: 'Bidirectional Shift Reg',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 36,
        vcc: 16,
        gnd: 8,
        advanced: false,
        pins: [
          { number: 1, label: '/CLR', function: 'input' },
          { number: 2, label: 'SR', function: 'input' },
          { number: 3, label: 'A', function: 'input' },
          { number: 4, label: 'B', function: 'input' },
          { number: 5, label: 'C', function: 'input' },
          { number: 6, label: 'D', function: 'input' },
          { number: 7, label: 'SL', function: 'input' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: 'S0', function: 'input' },
          { number: 10, label: 'S1', function: 'input' },
          { number: 11, label: 'CLK', function: 'clock' },
          { number: 12, label: 'QD', function: 'output' },
          { number: 13, label: 'QC', function: 'output' },
          { number: 14, label: 'QB', function: 'output' },
          { number: 15, label: 'QA', function: 'output' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
    ],
  },

  {
    category: 'Combinational',
    ics: [
      {
        // ── 74LS83  4-Bit Binary Adder  DIP16 ─────────────────────────────
        // Carries on pin 16(C4 out) and 7(C0 in)
        part: '74LS83',
        name: '4-Bit Binary Adder',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 24,
        vcc: 5,
        gnd: 13,
        advanced: false,
        pins: [
          { number: 1, label: 'A4', function: 'input' },
          { number: 2, label: 'S3', function: 'output' },
          { number: 3, label: 'A3', function: 'input' },
          { number: 4, label: 'B3', function: 'input' },
          { number: 5, label: 'VCC', function: 'vcc' },
          { number: 6, label: 'S2', function: 'output' },
          { number: 7, label: 'B2', function: 'input' },
          { number: 8, label: 'A2', function: 'input' },
          { number: 9, label: 'S1', function: 'output' },
          { number: 10, label: 'A1', function: 'input' },
          { number: 11, label: 'B1', function: 'input' },
          { number: 12, label: 'C0', function: 'input' },
          { number: 13, label: 'GND', function: 'gnd' },
          { number: 14, label: 'S4', function: 'output' },
          { number: 15, label: 'C4', function: 'output' },
          { number: 16, label: 'B4', function: 'input' },
        ],
      },
      {
        // ── 74LS85  4-Bit Comparator  DIP16 ───────────────────────────────
        // Cascading inputs: IAGTB(2) IAEQB(3) IALTB(4)
        part: '74LS85',
        name: '4-Bit Comparator',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 23,
        vcc: 16,
        gnd: 8,
        advanced: false,
        pins: [
          { number: 1, label: 'B3', function: 'input' },
          { number: 2, label: 'IAGTB', function: 'input' },
          { number: 3, label: 'IAEQB', function: 'input' },
          { number: 4, label: 'IALTB', function: 'input' },
          { number: 5, label: 'OALTB', function: 'output' },
          { number: 6, label: 'OAEQB', function: 'output' },
          { number: 7, label: 'OAGTB', function: 'output' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: 'B0', function: 'input' },
          { number: 10, label: 'A0', function: 'input' },
          { number: 11, label: 'B1', function: 'input' },
          { number: 12, label: 'A1', function: 'input' },
          { number: 13, label: 'A2', function: 'input' },
          { number: 14, label: 'B2', function: 'input' },
          { number: 15, label: 'A3', function: 'input' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS138  3-to-8 Decoder  DIP16 ────────────────────────────────
        // Active-low outputs Y0–Y7; /G2A, /G2B enable inputs
        part: '74LS138',
        name: '3-to-8 Decoder',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 22,
        vcc: 16,
        gnd: 8,
        advanced: false,
        pins: [
          { number: 1, label: 'A', function: 'input' },
          { number: 2, label: 'B', function: 'input' },
          { number: 3, label: 'C', function: 'input' },
          { number: 4, label: '/G2A', function: 'input' },
          { number: 5, label: '/G2B', function: 'input' },
          { number: 6, label: 'G1', function: 'input' },
          { number: 7, label: '/Y7', function: 'output' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: '/Y6', function: 'output' },
          { number: 10, label: '/Y5', function: 'output' },
          { number: 11, label: '/Y4', function: 'output' },
          { number: 12, label: '/Y3', function: 'output' },
          { number: 13, label: '/Y2', function: 'output' },
          { number: 14, label: '/Y1', function: 'output' },
          { number: 15, label: '/Y0', function: 'output' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS139  Dual 2-to-4 Demux  DIP16 ────────────────────────────
        // Active-low outputs; /E enable per decoder
        part: '74LS139',
        name: 'Dual 2-to-4 Demux',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 22,
        vcc: 16,
        gnd: 8,
        advanced: false,
        pins: [
          { number: 1, label: '1/E', function: 'input' },
          { number: 2, label: '1A', function: 'input' },
          { number: 3, label: '1B', function: 'input' },
          { number: 4, label: '1/Y0', function: 'output' },
          { number: 5, label: '1/Y1', function: 'output' },
          { number: 6, label: '1/Y2', function: 'output' },
          { number: 7, label: '1/Y3', function: 'output' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: '2/Y3', function: 'output' },
          { number: 10, label: '2/Y2', function: 'output' },
          { number: 11, label: '2/Y1', function: 'output' },
          { number: 12, label: '2/Y0', function: 'output' },
          { number: 13, label: '2B', function: 'input' },
          { number: 14, label: '2A', function: 'input' },
          { number: 15, label: '2/E', function: 'input' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS151  8-to-1 MUX  DIP16 ────────────────────────────────────
        // Selects S0(11) S1(10) S2(9); /E strobe(7)
        // Both Y and /Y output available
        part: '74LS151',
        name: '8-to-1 MUX',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 21,
        vcc: 16,
        gnd: 8,
        advanced: false,
        pins: [
          { number: 1, label: 'D4', function: 'input' },
          { number: 2, label: 'D5', function: 'input' },
          { number: 3, label: 'D6', function: 'input' },
          { number: 4, label: 'D7', function: 'input' },
          { number: 5, label: 'Y', function: 'output' },
          { number: 6, label: '/Y', function: 'output' },
          { number: 7, label: '/E', function: 'input' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: 'S2', function: 'input' },
          { number: 10, label: 'S1', function: 'input' },
          { number: 11, label: 'S0', function: 'input' },
          { number: 12, label: 'D0', function: 'input' },
          { number: 13, label: 'D1', function: 'input' },
          { number: 14, label: 'D2', function: 'input' },
          { number: 15, label: 'D3', function: 'input' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
      {
        // ── 74LS153  Dual 4-to-1 MUX  DIP16 ──────────────────────────────
        // Common selects S0(14) S1(2); /E strobe per MUX(1,15)
        part: '74LS153',
        name: 'Dual 4-to-1 MUX',
        packageType: 'DIP16',
        family: 'LSTTL',
        delay: 23,
        vcc: 16,
        gnd: 8,
        advanced: false,
        pins: [
          { number: 1, label: '1/E', function: 'input' },
          { number: 2, label: 'S1', function: 'input' },
          { number: 3, label: '1C3', function: 'input' },
          { number: 4, label: '1C2', function: 'input' },
          { number: 5, label: '1C1', function: 'input' },
          { number: 6, label: '1C0', function: 'input' },
          { number: 7, label: '1Y', function: 'output' },
          { number: 8, label: 'GND', function: 'gnd' },
          { number: 9, label: '2Y', function: 'output' },
          { number: 10, label: '2C0', function: 'input' },
          { number: 11, label: '2C1', function: 'input' },
          { number: 12, label: '2C2', function: 'input' },
          { number: 13, label: '2C3', function: 'input' },
          { number: 14, label: 'S0', function: 'input' },
          { number: 15, label: '2/E', function: 'input' },
          { number: 16, label: 'VCC', function: 'vcc' },
        ],
      },
    ],
  },
  {
    category: 'Programmable Logic',
    ics: [{
      part: 'KLYRO-PLD', name: 'Educational PLD', packageType: 'DIP20',
      family: 'Klyro', delay: 0, vcc: 20, gnd: 10, advanced: true,
      pins: Array.from({ length: 20 }, (_, index): ICPin => {
        const number = index + 1
        if (number === 20) return { number, label: 'VCC', function: 'vcc' }
        if (number === 10) return { number, label: 'GND', function: 'gnd' }
        if (number <= 5) return { number, label: `I${number - 1}`, function: 'input' }
        if (number === 6) return { number, label: 'CLK', function: 'clock' }
        if (number === 7) return { number, label: 'RESET', function: 'input' }
        if (number >= 16) return { number, label: `O${number - 16}`, function: 'output' }
        return { number, label: 'NC', function: 'nc' }
      }),
    }],
  },
]


const icCatalog = new Map(IC_LIBRARY.flatMap(({ ics }) => ics.map((ic) => [ic.part, ic] as const)))
const groupsByPart = new Map<string, { inputs: number[]; output: number }[]>()

export function getICGateGroups(ic: ICEntry) {
  if (ic.gateGroups) return ic.gateGroups
  const cached = groupsByPart.get(ic.part)
  if (cached) return cached
  const byUnit = new Map<number, { inputs: number[]; output: number }>()
  for (const { label, number, function: role } of ic.pins) {
    const unit = Number(/^\d+/.exec(label)?.[0])
    if (!unit || (role !== 'input' && role !== 'output')) continue
    const gate = byUnit.get(unit) ?? { inputs: [], output: -1 }
    if (role === 'input') gate.inputs.push(number)
    else gate.output = number
    byUnit.set(unit, gate)
  }
  const gates = Array.from(byUnit.values()).filter((gate) => gate.output !== -1)
  groupsByPart.set(ic.part, gates)
  return gates
}
