/** Joins wire endpoints into nets, including wires that share a sink or a driver. */
export function groupConnectedPins<Pin>(wires: readonly (readonly Pin[])[], keyOf: (pin: Pin) => string): Pin[][] {
  const parents = new Map<string, string>()
  const pins = new Map<string, Pin>()

  function root(key: string): string {
    let parent = parents.get(key)
    while (parent !== undefined) {
      key = parent
      parent = parents.get(key)
    }
    return key
  }

  for (const wire of wires) {
    if (!wire.length) continue
    const firstKey = keyOf(wire[0]!)
    for (const pin of wire) {
      const key = keyOf(pin)
      if (!pins.has(key)) pins.set(key, pin)
      const pinRoot = root(key)
      const wireRoot = root(firstKey)
      if (pinRoot !== wireRoot) parents.set(pinRoot, wireRoot)
    }
  }

  const nets = new Map<string, Pin[]>()
  for (const [key, pin] of pins) {
    const net = root(key)
    const members = nets.get(net)
    if (members) members.push(pin)
    else nets.set(net, [pin])
  }
  return [...nets.values()]
}
