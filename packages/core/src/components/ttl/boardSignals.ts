/**
 * 4-state digital signal representing logic levels on breadboard pins and wire edges.
 */
export type SignalState = 'HIGH' | 'LOW' | 'X' | 'unconnected'

/**
 * Pin signal lookup table indexed by nodeId (e.g. 'ic-chip-1') and pinId (e.g. 'pin-3').
 */
export interface PinSignals {
  [nodeId: string]: {
    [pinId: string]: SignalState
  }
}

export type ChipState = Record<string, boolean | number | string | undefined>
