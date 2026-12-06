# @klyro/web

The frontend web application for Klyro — an interactive digital logic lab bench, circuit simulator, and Karnaugh map visualizer.

Built with **Next.js 15 (Turbopack, App Router)**, **React 19**, **Tailwind CSS v4**, and **@xyflow/react**.

---

## Architecture

| Area | Responsibility |
| --- | --- |
| `app/editor/[projectId]/` | Unified Board, K-Map, FSM, and PLD editor |
| `components/editor/` | React Flow Board, waveform UI, sequential labs, and project sync |
| `components/kmap/`, `components/fsm/`, `components/pld/` | Editors and read-only visualizations |
| `lib/simulationEngine.ts` | Adapter from React Flow wires and editor state to the core simulator |
| `lib/circuitService.ts`, `lib/projectState.ts` | Supabase save calls, section snapshots, and drafts |
| `@klyro/core` | IC definitions, four-state Board simulation, and PLD evaluation |

## Key Systems

### 1. Virtual Breadboard & Canvas (`@xyflow/react`)
- **3-Zone Layout**:
  - **Outputs (Top)**: 16 output pins with real-time LEDs, master power toggle, and a 2-digit 7-segment hex display (`00`–`FF`).
  - **Breadboard Workspace (Middle)**: 5 standardized 20-pin DIP IC sockets labeled with part numbers and connection handles.
  - **Inputs (Bottom)**: 16 digital input switches (`HIGH`/`LOW`), `GND`/`VCC` rails, and an adjustable clock generator (0.5 Hz–10 Hz, single-pulse step).
- **Physical Power & Simulation Rules**:
  - Strict TTL IC power requirement: chips must have `VCC` connected to logic `HIGH` (`pin-VCC`) and `GND` connected to `LOW` (`input-gnd`) to operate; unpowered chips produce a constant `LOW` output.
  - The shared core simulator resolves wiring and evaluates logic when inputs, clock levels, or circuit topology change. Output LEDs and waveforms distinguish `0`, `1`, `X`, and `Z`.
  - **Sequential labs** opens a prewired circuit in a new project. Each guide describes which outputs to watch while stepping the clock.
- **Wiring & Routing**:
  - Manhattan orthogonal wire routing (`lib/manhattanRouter.ts`) with obstacle avoidance.
  - Pin connection validation (`lib/pinValidator.ts`) preventing short circuits.
- **High-Resolution Export**:
  - Fit-all viewport export (`lib/fsm/fsmExport.ts`): auto-computes the bounding box of placed components to capture a crisp, centered $1600 \times 900$ PNG regardless of current canvas pan or zoom.
- **Editor Tool Modes**:
  - Select (`V`), Wire (`W`), Delete (`D`), Pan (`H`).

### 2. K-Map Visualizer & Circuit Synthesizer
- **2 to 5-Variable Karnaugh Maps**:
  - Supports 2, 3, 4, and 5-variable (dual 4×4 half-maps) K-Maps with Gray-code coordinate mapping.
  - Two-way sync: Clicking K-Map cells updates the truth table; editing the truth table updates the K-Map.
  - Synchronized two-way hover highlighting: Hovering on a truth table row highlights the corresponding K-Map cell, and hovering on a cell highlights the truth table row.
  - Numbered grouping rectangles: visually distinct prime implicant overlays labeled with group numbers (`1`, `2`, ...) with bidirectional hover synchronization with minimized expression terms.
  - Quick-Fill toolbar actions: 1-click "All 0", "All 1", and "Invert" buttons to rapidly populate or invert cell values.
- **Minimization Algorithms & Output (`lib/kmap/`)**:
  - Quine-McCluskey solver (`quineMcCluskey.ts`) computes prime implicants.
  - Petrick's method (`petrick.ts`) finds the exact minimal Sum of Products (SOP) and Product of Sums (POS).
  - Displays canonical minterm ($\Sigma m$) and maxterm ($\Pi M$) notation with 1-click copy buttons.
  - Export K-Map workspace as high-resolution PNG (`klyro-kmap-<projectId>.png`).
  - Reverse sync: `loadFromSOP` parses user-entered Boolean equations and populates the K-Map.
- **Boolean Expression → Circuit Synthesis (`circuitSynthesizer.ts`)**:
  - Translates minimal SOP equations directly into physical TTL ICs (`74LS04` NOT, `74LS08`/`74LS11`/`74LS21` AND, `74LS32` OR).
  - Automatically places ICs into breadboard sockets and wires inputs and outputs.
  - Offers a confirmation dialog (`BuildCircuitModal.tsx`) to create a new project or overwrite the current board.

### 3. FSM Builder & ASM Chart Generator (`components/fsm/`, `lib/fsm/`)
- **Visual State Diagram Canvas**:
  - **Symmetrical circular layout** (`applySymmetricalLayout`): positions state bubbles in a regular polygon with initial state $S_0$ anchored at the top 12 o'clock apex.
  - **Radial outward self-loops**: self-loops point cleanly away from the center of the diagram.
  - Parallel and reverse transitions have separate lanes. Drag between state handles to open the transition editor and set its condition before adding it.
  - Connection handles appear on hover.
  - State nodes with names, binary/gray/one-hot encodings, initial state badges, and Moore outputs.
  - Directed transition edges with condition expressions and Mealy outputs.
  - Interactive clock stepper with input pin overrides and live glowing active state transitions.
  - Support for both Mealy and Moore sequential models.
- **Vertical ASM Chart with Orthogonal Rails**:
  - Auto-translates state diagrams into standard ASM blocks strictly aligned along a vertical spine: State Boxes, Decision Diamonds, and Conditional Output Ovals.
  - Multi-track orthogonal rails with staggered offsets for return loops, forward jumps, and wrap-arounds.
  - Read-only immutable connection terminals preventing accidental edits in ASM view.
  - Complementary conditions such as `X=0` and `X=1` share one decision diamond when they cover both branches.
  - Diagram, ASM Chart, and Split views share the editor theme. ASM refits when its pane changes size.
- **State Transition Tables & Logic Minimization**:
  - Binary, Gray Code, and One-Hot state encodings.
  - Auto-derives minimized Boolean next-state ($D_k$) and output ($Z_m$) equations using Quine-McCluskey with exact bit minterm addressing and don't-care expansion.
  - 1-click export to Markdown, CSV, and LaTeX.
  - Fit-all $1600 \times 900$ PNG export centered on the full diagram.

### 4. Programmable Logic

- **PAL** provides four fixed product-term connections per output. **PLA** lets product terms feed multiple outputs through a programmable OR plane.
- **Schematic** renders the current PAL or PLA program as a read-only SVG with true and complemented input rails and connection dots. **Matrix** is the editable view.
- Preview a K-Map SOP import before applying it. Registered PLDs also accept FSM imports, with clock stepping, reset, and feedback.
- **Place on Board** copies the program into a free educational PLD socket. Board pin numbering follows the input and output column order.

### 5. Project drafts and saves

Board, K-Map, FSM, and PLD share one project. Changes are drafted in the browser per account, project, and tab. Signed-in saves write only the changed sections through the project-save function. Edits to different sections merge, and conflicts in the same section keep the local draft available. When a project load fails, the editor can open the available local draft and reconnect later.

## Supabase Database Setup

Klyro uses Supabase for authentication, user profiles, and persistent circuit storage.

### Environment Variables

Create `packages/web/.env.local`:

```dotenv
# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Client-side Supabase credentials
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Server-side Supabase credentials (use the same anon key)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key

# Required for server-side account deletion
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

### Database migrations

Run Supabase CLI commands from the repository root. Start a disposable development stack with `packages/web/node_modules/.bin/supabase start`. The checked-in migrations create the projects table and owner policies, provision the avatars bucket, and install the account deletion and project save functions.

For an existing Supabase project, review its schema and migration history on staging first. The baseline migration supports the previous README schema. If the deletion function was previously applied in the Dashboard, verify that it matches the checked-in migration, then reconcile the migration history before deploying. Apply the save function migration before deploying the editor that calls it. The migration blocks legacy full-snapshot updates so they cannot erase other modules. Refresh any old editor tabs after deploying the app to resume cloud saves.

Run `pnpm test:e2e` for guest editor checks or `KLYRO_TEST_SUPABASE=1 pnpm test:e2e` with the local stack running to include signed-in saves, concurrent edits, and account deletion. The integration configuration reads local credentials and requires the loopback Supabase URL.

If the editor reports `PGRST202` for `klyro_save_project_sections`, verify the save function in the Supabase project used by the editor.

```sql
select to_regprocedure('public.klyro_save_project_sections(text,jsonb)');
```

If the result is null, apply the [project save migration](../../supabase/migrations/20261206000100_save_project_sections.sql) once the baseline migration is in place. If the function exists and has the correct parameter names, run `notify pgrst, 'reload schema';` in that project's SQL Editor and retry Save.

### Auth Configuration
1. In the Supabase Dashboard, go to **Authentication -> URL Configuration**.
2. Set **Site URL** to `http://localhost:3000`.
3. Add `http://localhost:3000/auth/callback` to **Redirect URLs**.
4. (Optional) Under **Authentication -> Providers**, enable GitHub or Google OAuth if desired.

---

## Development Scripts

Run from the repository root:

```bash
# Start Next.js development server with Turbopack (http://localhost:3000)
pnpm dev

# Build the web application for production
pnpm build

# Start production server
pnpm --filter @klyro/web start

# Check the workspace
pnpm lint
pnpm typecheck
pnpm test

# Install the browser, then run guest editor checks
pnpm exec playwright install chromium
pnpm test:e2e

# Run the signed-in checks against the local Supabase stack
KLYRO_TEST_SUPABASE=1 pnpm test:e2e
```
