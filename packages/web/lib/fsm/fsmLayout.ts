import type { FSMState } from './types'

const radius = 48

export function applySymmetricalLayout(states: FSMState[], centerX = 380, centerY = 260): FSMState[] {
  const initial = states.findIndex((state) => state.isInitial)
  const sides = states.length
  const ring = sides <= 1 ? 0 : Math.max(150, 88 / Math.sin(Math.PI / sides))
  return states.map((state, index) => {
    const angle = -Math.PI / 2 + ((index - Math.max(0, initial)) * 2 * Math.PI) / sides
    return {
      ...state,
      x: Math.round(centerX + ring * Math.cos(angle) - radius),
      y: Math.round(centerY + ring * Math.sin(angle) - radius),
    }
  })
}

type Point = { x: number; y: number }

export function transitionGeometry(source: Point, target: Point, center: Point, lane: number, loop: boolean) {
  const a = { x: source.x + radius, y: source.y + radius }
  const b = { x: target.x + radius, y: target.y + radius }
  const dx = loop ? a.x - center.x : b.x - a.x
  const dy = loop ? a.y - center.y : b.y - a.y
  const angle = dx === 0 && dy === 0 ? -Math.PI / 2 : Math.atan2(dy, dx)
  const anchor = (point: Point, rad: number, theta: number) => ({
    x: point.x + rad * Math.cos(theta), y: point.y + rad * Math.sin(theta),
  })
  const coordinates = (point: Point) => `${point.x} ${point.y}`
  if (loop) {
    const start = anchor(a, radius, angle - 0.28)
    const end = anchor(a, radius + 2, angle + 0.28)
    const reach = 105 + lane * 38
    const first = anchor(a, reach, angle - 0.48)
    const second = anchor(a, reach, angle + 0.48)
    return { path: `M ${coordinates(start)} C ${coordinates(first)}, ${coordinates(second)}, ${coordinates(end)}`, label: anchor(a, reach * 0.8, angle) }
  }
  const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const control = anchor(midpoint, lane, angle + Math.PI / 2)
  const start = anchor(a, radius, Math.atan2(control.y - a.y, control.x - a.x))
  const end = anchor(b, radius + 2, Math.atan2(control.y - b.y, control.x - b.x))
  return {
    path: `M ${coordinates(start)} Q ${coordinates(control)}, ${coordinates(end)}`,
    label: { x: (start.x + 2 * control.x + end.x) / 4, y: (start.y + 2 * control.y + end.y) / 4 },
  }
}
