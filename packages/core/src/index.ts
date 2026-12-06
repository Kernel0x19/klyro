// Klyro — Core Engine
// Public API surface for @dls/core

// Contracts
export * from './contracts/Signal'
export * from './contracts/Circuit'
export * from './contracts/Component'

// Engine
export * from './engine/EventScheduler'
export * from './engine/NetlistCompiler'
export * from './engine/groupConnectedPins'

// Registry
export { componentRegistry } from './components/registry/ComponentRegistry'
export type { KlyroComponentRegistry } from './components/registry/ComponentRegistry'
export { registerAllComponents } from './components/registry/registerAllComponents'

// Bus
export { eventBus } from './bus/EventBus'
export type { KlyroEventBus } from './bus/EventBus'
export type { KlyroBusEvents, BusEventName, BusEventPayload } from './bus/EventTypes'

export { IC_LIBRARY, DATASHEET_URLS, getICDefinition } from './components/ttl/icLibrary'
export type { ICCategory, ICEntry, ICPin } from './components/ttl/icLibrary'
export { boardPinKey, CLOCK_PINS, compileBoardNets, findBoardIC, INPUT_SWITCHES, isBoardDriver } from './components/ttl/boardNets'
export { stepBoardSimulation, toBoardSignal } from './components/ttl/simulationEngine'
export type { BoardSimulationState } from './components/ttl/simulationEngine'
export type { ChipState, PinSignals, SignalState } from './components/ttl/boardSignals'
export * from './pld/program'
