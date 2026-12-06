# @klyro/core

Klyro's headless TypeScript engine. The Board editor and engine tests use the
same IC catalog, net resolution, and simulation functions.

## Board simulation

Use `stepBoardSimulation` with connected wires, placed ICs, switch and clock
levels, and optional state from the previous step. The result includes pin and
wire values, per-chip state, diagnostics, and transitions with simulation
timestamps. Use a nondecreasing `time` for explicit steps or let core advance
one tick per call.

```ts
import { stepBoardSimulation } from '@klyro/core'

const result = stepBoardSimulation({
  slots: [],
  switches: { 0: true },
  wires: [{
    id: 'switch-to-output',
    source: 'main-input-clock-panel',
    sourceHandle: 'input-0',
    target: 'main-output-panel',
    targetHandle: 'pin-0',
  }],
})

result.state.pins['main-output-panel']?.['pin-0'] // 1
```

Signals use `0` (low), `1` (high), `X` (unknown or contention), and `Z`
(floating). Clock inputs settle before the simulator samples edge-triggered
devices. Return `result.state` as `previous` when stepping flip-flops, counters,
and shift registers. Board uses these discrete steps to render its waveforms.

Add an IC to the shared catalog in `src/components/ttl/icLibrary.ts`. Use
explicit gate groups when numbered pin labels do not describe the package and
a pure evaluator for behavior beyond those gates.

## Programmable logic

`PldProgram` contains the ordered inputs, product terms, output connections,
and optional registered outputs. `validatePldProgram` checks the educational
device's limits. Use `fitPldOutput` to program an output, `evaluatePld` for
combinational logic, and `stepPld` for clocked outputs and feedback. The web
schematic and the Board PLD both use the programmed connections.

## Other core APIs

`NetlistCompiler` builds connected nets from circuit descriptions and reports
wiring errors. `registerAllComponents` populates the registry from the shared
catalog. `EventScheduler` and `eventBus` are available for scheduled-event
workloads and typed notifications.

## Development

```sh
pnpm --filter @klyro/core lint
pnpm --filter @klyro/core typecheck
pnpm --filter @klyro/core test
pnpm --filter @klyro/core build
```
