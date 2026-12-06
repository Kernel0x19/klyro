import { groupConnectedPins } from '../../engine/groupConnectedPins'
import { getICDefinition } from './icLibrary'

export const INPUT_SWITCHES = Array.from({ length: 16 }, (_, index) => String(index))
export const CLOCK_PINS = ['10', '5', '1', '0.5']

interface BoardPin {
  nodeId: string
  handle: string
}

export interface BoardWire {
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

export const boardPinKey = ({ nodeId, handle }: BoardPin) => JSON.stringify([nodeId, handle])

export function compileBoardNets(wires: readonly BoardWire[]) {
  const pairs = wires.flatMap(({ source, sourceHandle, target, targetHandle }) =>
    sourceHandle && targetHandle ? [[{ nodeId: source, handle: sourceHandle }, { nodeId: target, handle: targetHandle }]] : []
  )
  return groupConnectedPins(pairs, boardPinKey)
}

export const findBoardIC = getICDefinition

export function isBoardDriver(
  { nodeId, handle }: BoardPin,
  slots: readonly { icDefinition?: { partNumber: string } | null }[],
): boolean {
  if (nodeId === 'main-input-clock-panel') {
    return handle === 'input-gnd' || INPUT_SWITCHES.some((pin) => handle === `input-${pin}`) ||
      CLOCK_PINS.some((pin) => handle === `clock-${pin}`)
  }
  if (nodeId === 'main-output-panel') return handle === 'pin-VCC'
  const chip = /^ic-chip-(\d+)$/.exec(nodeId)
  const slot = slots[Number(chip?.[1]) - 1]
  return Boolean(slot?.icDefinition && findBoardIC(slot.icDefinition.partNumber)?.pins.some(
    (pin) => pin.function === 'output' && handle === `pin-${pin.number}`,
  ))
}
