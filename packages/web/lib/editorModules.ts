export const EDITOR_MODULES = [
  { id: 'board', label: 'Board' },
  { id: 'k-map-visualiser', label: 'K-Map Visualiser' },
  { id: 'fsm', label: 'FSM' },
  { id: 'pld', label: 'PLD' },
] as const

export type EditorModule = (typeof EDITOR_MODULES)[number]['id']

export function resolveEditorModule(value: unknown): EditorModule {
  return EDITOR_MODULES.find((module) => module.id === value)?.id ?? 'board'
}
