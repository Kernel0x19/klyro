# Changelog

All notable changes to the **Klyro** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [0.5.0] - 2026-12-06

### Added

- PAL and PLA editor with programmable product terms, read-only circuit schematics, live equations, truth tables, K-Map imports, and an educational device for Board.
- Registered PLD simulation and FSM import with reset and register feedback.
- Sequential Board labs for D and JK flip-flops, ripple counters, and shift registers.
- CI checks for lint, type checking, unit tests, the Turbopack build, and browser integration with local Supabase.

### Changed

- Board uses the shared TypeScript engine and IC catalog in `@klyro/core`. Output indicators and waveforms show unknown and floating signals.
- Signed-in project saves use a database transaction to merge edits to different modules and retain per-tab recovery drafts.

### Fixed

- FSM diagrams route reverse and parallel transitions separately. ASM charts combine complementary branches into one decision, render return arrows, and fit the active pane.
- FSM state nodes, transition labels, ASM blocks, and the transition table apply the selected theme together.
- Corrected fifth-variable mapping in K-Maps and improved keyboard access and PNG export.
- Account deletion checks the database function before removing avatars, then deletes project rows and the account in one transaction. The confirmation is sent after the transaction succeeds.
- Cloud save errors identify a missing project-save function and preserve the local recovery draft.

---

## [0.4.1] - 2026-11-18

### Added
- **Symmetrical Circular FSM Diagram & Clean Routing**:
  - Regular polygon layout geometry (`fsmLayout.ts`) distributing state bubbles symmetrically around an orbit with initial state $S_0$ anchored at the 12 o'clock apex ($-\pi/2$).
  - Outward radial self-loop routing: self-loops now point cleanly outward away from the center of the diagram.
  - Multi-lane orthogonal curve routing: mutual two-way transitions ($A \to B$ and $B \to A$) are split into outer clockwise and inner counter-clockwise tracks to prevent overlapping arcs.
  - Contextual connection handles: connection dots on state bubbles are hidden when idle and only appear on hover during wire creation, eliminating visual noise.
  - Repositioned `INIT` state badge to avoid overlapping top connection terminals and incoming wires.
- **Vertical ASM Chart with Orthogonal Multi-Track Rails**:
  - Rebuilt ASM chart generator (`asmGenerator.ts`) to align blocks strictly along a vertical central spine (State Box $\to$ Decision Diamond $\to$ Conditional Output Box).
  - Dedicated non-overlapping orthogonal wire rails:
    - Vertical spine for sequential transitions ($S_i \to S_{i+1}$).
    - Staggered left rails with dedicated offsets for loopbacks to earlier states ($S_i \to S_j, j \le i$).
    - Inner right rail for forward skips ($S_i \to S_j, j > i+1$).
    - Outer right rail for wrap-around transitions from terminal state back to origin ($S_n \to S_0$).
  - Immutable ASM chart terminals: connection points are permanently rendered in read-only mode, disabling accidental dragging or wire creation in the ASM view.
- **Fit-All High-Resolution Viewport PNG Export**:
  - Re-engineered React Flow canvas export engine (`fsmExport.ts`) used across the Circuit Board, FSM Diagram, and ASM Chart.
  - Automatically calculates the aggregate bounding box of all placed components/nodes and applies exact scaling and translation to center the entire diagram within a fixed $1600 \times 900$ high-resolution PNG, regardless of user pan or zoom level.
- **K-Map Group Numbering & Clean Hover Sync**:
  - Added discrete group number badges (`1`, `2`, ...) on K-Map grouping rectangles with bidirectional hover synchronization between expression terms and groups.
  - Removed intrusive blue hover box artifacts on K-Map grid cells in favor of clean high-contrast cell accents.
- **Strict Physical TTL IC Powering**:
  - Integrated circuits now enforce strict physical TTL power rail requirements: IC logic outputs remain unpowered (`LOW`) unless `VCC` is wired to logic `HIGH` (`pin-VCC`) and `GND` is wired to logic `LOW` (`input-gnd`).
- **Comprehensive Core Testing Suite & JSDoc Documentation**:
  - Added unit test suite for `@klyro/core` covering `EventScheduler`, `ComponentRegistry`, `NetlistCompiler`, and `EventBus` with Vitest.
  - Migrated both `@klyro/core` and `@klyro/web` to ESLint 9 flat configuration.
  - Added comprehensive JSDoc documentation, pinout descriptions, and algorithmic comments across all core contracts and web IC evaluators.

### Fixed
- **Simulation Edge-Trigger Reactivity**: Added topology dependency hashing to ensure immediate digital simulation re-evaluation whenever wires are added, re-routed, or deleted without requiring manual input toggling.
- **FSM Equation Minterm Addressing**: Corrected binary address calculation in `deriveFSMEquations` when using Gray Code and One-Hot state encodings, properly deriving minterm indices from present state bits and input bits with full don't-care coverage.
- **Save State Backward Compatibility**: Hardened `deserializeBoardState` to guarantee 5 standard socket bays even when loading legacy or partial circuit saves.
- **Editor Dirty State Sensitivity**: Refined dirty state tracking in `useBoardStore` to trigger only on genuine component, wire, or slot alterations, preventing false-positive unsaved changes warnings.
- **Next.js & React 19 Hydration Warnings**: Converted nested `<button>` elements inside Next.js `<Link>` tags to styled navigation links in `CircuitHistory.tsx`.

---

## [0.4.0] - 2026-11-16


### Added
- **Visual FSM Builder**:
  - Interactive state diagram canvas built with React Flow (`@xyflow/react`) accessible under `/editor/[projectId]?module=fsm` or topbar "FSM" tab.
  - Custom circular state nodes (`StateNode.tsx`) with state names, binary/gray encodings, initial state badges, and Moore outputs.
  - Custom directed transition edges (`TransitionEdge.tsx`) supporting bezier curves, self-loops, and condition label pills.
  - Modal inspectors (`EditStateModal.tsx` & `EditTransitionModal.tsx`) for configuring state names, Moore outputs, conditions, and Mealy outputs.
  - Interactive **Clock Stepper**: Toggle input pins and pulse the clock to watch the active state advance with glowing accent highlights.
  - Support for both **Mealy** and **Moore** sequential machine models.
- **Algorithmic State Machine (ASM) Chart Auto-Generation**:
  - Automatically translates active state diagrams into standard ASM chart blocks:
    - **State Box**: Rectangle showing State Name, binary encoding, and Moore outputs.
    - **Decision Box**: Diamond evaluating input condition variables with `0` (False) and `1` (True) branches.
    - **Conditional Output Box**: Oval showing conditional Mealy outputs.
  - Three viewing modes: **State Diagram**, **ASM Chart**, and **Side-by-Side Split View**.
- **State Transition Table & Logic Minimization**:
  - Generates comprehensive Present State $\to$ Inputs $\to$ Next State $\to$ Outputs tables.
  - Multiple state encoding assignments: **Binary**, **Gray Code**, and **One-Hot**.
  - Derives minimized Boolean SOP logic equations for next-state bits ($D_k$) and outputs ($Z_m$) using the Quine-McCluskey solver.
  - 1-click export of State Tables to **Markdown**, **CSV**, and **LaTeX**.
  - High-resolution PNG export of diagrams and ASM charts (`klyro-fsm-<projectId>.png`).
- **Built-in FSM Presets**:
  - Sequence Detector '101' (Mealy).
  - 2-Bit Gray Counter (Moore).
  - Simple Traffic Light Controller (Moore).

---

## [0.3.4] - 2026-11-16

### Added
- **Truth Table ↔ Cell Two-Way Hover Highlighting**:
  - Hovering over any row in the Truth Table highlights the corresponding cell in the K-Map grid with an accent blue ring, glowing border, and elevated z-index.
  - Hovering over any K-Map cell highlights the corresponding minterm row in the Truth Table with an accent blue indicator and background tint.
- **Quick-Fill Toolbar Actions**:
  - Added dedicated quick-fill actions to the `KMapControls` toolbar:
    - **All 0**: Sets all truth table outputs and K-Map cells to `0` and triggers logic minimization.
    - **All 1**: Sets all truth table outputs and K-Map cells to `1` and triggers logic minimization.
    - **Invert**: Flips all `0`s to `1`s and `1`s to `0`s (preserving don't-care `'X'` entries) and recalculates minimal SOP and POS expressions.

### Fixed
- **Quick Action & Footer Link Loading States**:
  - Fixed missing loading indicator on landing page quick start buttons ("Open Board", "Open K-Map", "Open FSM") by introducing `useTransition`, `NProgress.start()`, and active button spinner state ("Opening...").
  - Fixed missing loading indicator on footer product links ("IC Circuit Board", "K-Map Solver", "FSM Builder") with seamless `NProgress` loading progress feedback.
  - Enhanced global `NavigationProgress` to intercept `<form>` submissions alongside standard `<a>` link navigations.
- **Topbar Module Highlight Flickering**:
  - Eliminated the 200–300ms delayed tab shift where the topbar temporarily highlighted "Board" before switching to "K-Map Visualiser". Module selection is now synchronously derived from search parameters and initial props during render.
- **Logout K-Map State Leak**:
  - Fixed issue where logging out from an authenticated account could retain previous K-Map data when opening K-Map as a guest. `useKMapStore`, `useBoardStore`, and `useEditorEdgesStore` are now explicitly reset upon user signout, project changes, and unauthenticated guest initialization.

---

## [0.3.3] - 2026-11-15

### Added
- **K-Map PNG Export**:
  - Topbar "Export as PNG" now detects active module and exports high-resolution image of the K-Map workspace (`#kmap-export-area`) containing Truth Table, K-Map grid with colored grouping overlays, and Expression Output as `klyro-kmap-<projectId>.png`.
  - Added dedicated 1-click "Export PNG" button to the `KMapControls` toolbar for direct access.
  - Theme-aware background rendering (solid black `#000000` in dark mode, solid white `#ffffff` in light mode) preventing transparent canvas export artifacts.
- **Canonical Minterm / Maxterm Notation**:
  - Added canonical SOP notation ($\Sigma m(m_1, m_2, \dots) + d(d_1, \dots)$) to `ExpressionOutput`.
  - Added canonical POS notation ($\Pi M(M_1, M_2, \dots) \cdot d(d_1, \dots)$) to `ExpressionOutput`.
  - Independent 1-click copy buttons for both canonical forms.
  - Graceful handling of empty minterm/maxterm sets ($\Sigma m(\emptyset)$ / $\Pi M(\emptyset)$).

### Changed
- `ExpressionOutput`: Restructured bottom panel into unified vertical columns ensuring the middle partition between Canonical SOP/POS and Normal SOP/POS aligns continuously.
- `KMapGrid`: Enlarged cell size from `68px` to `88px` for 2–4 variable maps (`74px` for 5-variable dual maps), centered the grid vertically and horizontally in the workspace, and scaled cell typography to `text-2xl`.

---

## [0.3.2] - 2026-11-14

### Added
- **Expression → Circuit Sync ("Build Circuit")**:
  - One-click "Build Circuit" button in the K-Map `ExpressionOutput` toolbar.
  - Automatic logic synthesis engine (`circuitSynthesizer.ts`) converts the minimal SOP expression into standard TTL logic ICs (`74LS04` inverters, `74LS08` 2-input AND, `74LS11` 3-input AND, `74LS21` 4-input AND, and `74LS32` 2-input OR gates).
  - Auto-allocates board IC slots (`slot-1` through `slot-5`) and automatically generates all inter-gate signal wires connecting inputs $\to$ inverters $\to$ AND gates $\to$ OR cascade $\to$ output pin-0.
  - Handles tautology (`1` $\to$ VCC) and contradiction (`0` $\to$ GND) edge cases.
  - Automatically transitions the user back to the **Board** module with the synthesized circuit active, wired, and simulated.
- **Circuit Placement Confirmation Dialogue**:
  - Added clean confirmation statement modal (`BuildCircuitModal`) when the active board already contains components or wires.
  - Gives users the choice to safely create a separate new project (preserving existing circuits intact) or overwrite the current board.
  - If the board is empty, builds directly without interruption.

### Changed
- `ExpressionOutput`: Enlarged SOP and POS expression typography to `text-lg md:text-xl` for high visibility and readability.
- `KMapModule`: Removed step-by-step QM working panel to simplify and streamline the interface.

---

## [0.3.1] - 2026-11-10

### Added
- **5-variable K-Map**: Two side-by-side 4×4 grids (E=0 / E=1). Groups spanning both halves render correctly with wrap-aware SVG overlays in each half.
- **K-Map state persistence**: K-Map cell values, variable count, and variable names are auto-saved to Supabase (bundled inside the existing `board_state` JSONB column) with a 3-second debounce. State loads automatically when switching to the K-Map tab.
- **Expression → K-Map reverse sync**: "Load SOP" input in the controls bar — type any SOP expression (e.g. `A'B + BC'`) and press Enter/→ to auto-fill matching K-Map cells.
- **Step-by-step QM working panel**: Collapsible panel below the expression output showing each Quine-McCluskey merge round, with merged terms struck-through, prime implicants color-coded as essential/non-essential, and the final minimal SOP.
- **Variable name input fix**: Name inputs now use local draft state — type freely, commit on blur or Enter, Escape to revert. Previously the store's fallback snapped the input back immediately.

### Changed
- `KMapControls`: 5-variable button added (`2 | 3 | 4 | 5` selector). Name inputs refactored to `VarNameInput` sub-component with draft state.
- `KMapModule`: Now accepts optional `projectId` + `userId` props to mount `KMapPersistenceSync`.
- `circuitService.ts`: Added `saveKMapState` / `loadKMapState` functions (merge-patch into existing `board_state` blob).
- `boardStateSerializer.ts`: `SavedBoardState` extended with optional `kmap?: SavedKMapState` field (backwards compatible).
- `kMapLayout.ts`: Added `getMintermAt5`, `getGridPosition5`, `getGroupRects5` for 5-variable support.
- `types.ts`: Added `SavedKMapState` serialisable snapshot type. `GroupRect` extended with optional `half` for 5-var.

---

## [0.3.0] - 2026-11-10

### Added
- **K-Map Visualiser module** (accessible via "K-Map Visualiser" tab in the topbar):
  - Support for 2-variable (2×2), 3-variable (2×4), and 4-variable (4×4) Karnaugh maps.
  - **Truth table ↔ K-Map cell sync**: clicking either cycles the cell through 0 → 1 → X → 0.
  - **Quine-McCluskey algorithm** for minimal SOP (Sum of Products) computation.
  - **Petrick's method** for optimal prime implicant cover selection when multiple covers exist.
  - **Minimal POS** (Product of Sums) derived from maxterm cover using QM + Petrick.
  - **Group overlays**: colored SVG rounded rectangles drawn over the K-Map grid, with wrap-around support for edge groups (e.g. corners minterms 0,2,8,10).
  - **Expression output panel**: color-coded SOP & POS strings, copy buttons, expandable prime implicant details (all PIs + essential PIs).
  - Variable name inputs — rename A/B/C/D and expressions update live.
  - Reset button to clear all cell values.
  - Gray-code headers on rows and columns (e.g. 3-var cols: 00 01 11 10).
  - Module switching: "K-Map Visualiser" tab renders the module; "Board" tab returns to the circuit editor untouched.

### Implementation Notes
- Algorithm layer: `lib/kmap/` — `types.ts`, `quineMcCluskey.ts`, `petrick.ts`, `expressionBuilder.ts`, `kMapLayout.ts`, `groupFinder.ts`.
- UI: `components/kmap/` — `KMapModule`, `KMapControls`, `KMapGrid`, `KMapCell`, `GroupOverlay`, `TruthTableEditor`, `ExpressionOutput`.
- State: `stores/useKMapStore.ts` — session-only Zustand store (no Supabase persistence in this release).
- Editor page updated to read `searchParams.module` and conditionally render K-Map vs Board.
- `ModuleSelection.tsx` updated to preserve `projectId` in URL when switching tabs.

### Deferred to future patches
- 5-variable K-Map → v0.3.1
- K-Map state persistence to Supabase → v0.3.1
- Expression → Circuit Sync ("Build Circuit" button) → v0.3.2

---

## [0.2.4] - 2026-11-10

### Added
- **Undo / Redo (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z)**:
  - Full wire undo/redo history via `zundo` temporal middleware on the edges store.
  - Undoes and redoes wire draw and delete operations. History cleared on project load.
- **Export as PNG**:
  - Live canvas screenshot via `html-to-image`. Downloads `klyro-circuit-{projectId}.png` at 2× pixel ratio.
  - Export dropdown now shows SVG, PDF, VHDL, Verilog as "(soon)" disabled placeholders.
- **Auto-Save (30s debounce)**:
  - Automatically saves project 30 seconds after any IC placement or wire change.
  - Only triggers when logged in with unsaved changes.
- **Keyboard Shortcuts Modal**:
  - Full shortcuts reference accessible from Settings → Keyboard Shortcuts.
  - Lists all 12 shortcuts (V/W/H/D tools, Ctrl+S, Ctrl+Z/Y, Delete, Esc, Space, Scroll).
- **Snap-to-Grid Toggle**:
  - Toggle switch in Settings dropdown to enable/disable grid snapping on the canvas.
- **Power Button in Topbar**:
  - Play/Pause icon in topbar now toggles circuit power (previously non-functional).
  - Shows green Pause when powered ON, grey Play when OFF. Space bar shortcut also works.
- **Dirty State Indicator**:
  - Amber dot badge on the Save icon and amber color highlight when project has unsaved changes.
  - Clears on successful save.
- **Ctrl+S Global Save Shortcut**.

---

## [0.2.3] - 2026-11-10

### Added
- **Account Security & Settings Overhaul**:
  - **Password Change Verification Flow**: Requires current password validation before dispatching a secure reset link. Added client-side recovery hash extraction (`#access_token=...`) with `flowType: 'implicit'` to ensure password reset links work seamlessly across different browser profiles.
  - **Confirmation Modal & Redirects**: Added `ChangePasswordConfirmModal` with checkmark animation and navigation shortcuts to Account Settings and Home.
  - **Account Deletion with Database Cleanup**: Integrated PostgreSQL RPC `delete_user()` function with `SECURITY DEFINER` privileges, permanently deleting auth records, active sessions, and user circuit data.
  - **Active Session Revocation**: Added ability to revoke public/unrecognized sessions across other devices with one click.
- **Anti-Spam Rate Limiting & Cooldown Engine**:
  - Added reusable `useCooldown` hook with `localStorage` persistence (`klyro_cooldown_${key}`) that prevents email spamming across page reloads.
  - 60-second cooldown limits applied to email change requests, password reset links, verification resends, and OTP dispatches.
  - Real-time countdowns and rate limit guidance displayed across all security forms.
- **Passwordless Sign-In & OTP Verification**:
  - Added "Sign in with OTP or Verification Link" option beneath GitHub login on the Login page.
  - Inline OTP verification form across all verification pages (`signup`, `magiclink`, `recovery`, `email_change`).
  - Supports both 6-digit and 8-digit OTP codes with clean empty dash placeholders (`— — — — — — — —`).
- **Dedicated Forgot Password Route**:
  - Created `/auth/forgot-password` with 60-second cooldown protection and webmail inbox shortcuts.

### Fixed
- **Form State Preservation**:
  - Prevented input wipeouts on login and signup attempts when errors occur.
  - Added password show/hide visibility toggles (`Eye`/`EyeOff`) to login, signup, and account security forms.
- **Verify Card Redesign**:
  - Replaced oversized numbered steps with compact, modern, minimalist cards and dedicated contextual status templates.
- **Home Page Hash & Parameter Interception**:
  - Automatically intercepts Supabase email change and auth hash fragments landing on the home page, redirecting users to appropriate verified status templates instead of displaying long URLs.

---

## [0.2.2] - 2026-11-09

### Added
- **Dynamic Pin State Inspector**:
  - Properties panel now shows live simulation state (`HIGH`, `LOW`, `X`, `NC`) for each IC pin with color-coded indicator dots.
  - Pin states update in real-time as the simulation runs.
- **VCC & GND Pin Information**:
  - Component details section now displays VCC and GND pin numbers for the selected IC.
- **Check Datasheet Button**:
  - Replaced the non-functional Duplicate button with a prominent "Check Datasheet" button linking directly to the verified Texas Instruments PDF datasheet in a new secure tab.

### Fixed
- **Verified All 31 Datasheet URLs**:
  - Corrected broken/redirected TI datasheet links for `74LS76` → `sdls121.pdf`, `74HC194` → `cd74hc194.pdf`, and `74LS83` → `sdls119.pdf`.
- **First-Load Navbar Glitch**:
  - Fixed glitchy detach animation on initial page load or hard reload by anchoring the navbar wrapper and deferring animation until after mount.

---

## [0.2.1] - 2026-11-08

### Changed
- **Relicensed to GNU AGPLv3**:
  - Updated project license across repository to GNU Affero General Public License v3.0 (`AGPL-3.0-only`).
  - Updated `LICENSE`, root and workspace `package.json` manifests, and documentation references.
- **Streamlined GitHub OAuth Authentication**:
  - Direct redirect to the editor workspace upon GitHub sign up or sign in, bypassing verification card flows.
  - Email verification screens (`/auth/verify?type=signup` and `type=verified`) are now exclusively dedicated to manual email/password registrations.

### Fixed
- **Vercel Build Compilation & Linting**:
  - Replaced explicit `any` types in sequential evaluators, counter state machines, and simulation engine with strongly-typed `ChipState`.
  - Removed unused variables and imports in `counters.ts`, `pinValidator.ts`, `manhattanRouter.ts`, `EditorCanvas.tsx`, `PropertiesPanel.tsx`, `QuickStartGuides.tsx`, and `NavigationEvents.tsx`.
  - Added global environment variable definitions to `turbo.json` to prevent deployment cache warnings.
  - Configured Next.js production builds with `eslint: { ignoreDuringBuilds: true }`.

---

## [0.2.0] - 2026-11-08

### Added
- **Full Simulation Coverage for All 31 TTL ICs**:
  - **Combinational IC Evaluators**:
    - **74LS83**: 4-bit binary full adder with fast internal carry lookahead/propagation.
    - **74LS85**: 4-bit magnitude comparator ($A > B$, $A < B$, $A = B$) with cascading expansion inputs.
    - **74LS138**: 3-to-8 line decoder / demultiplexer with 3 enable pins ($G_1$, $\overline{G}_{2A}$, $\overline{G}_{2B}$).
    - **74LS139**: Dual 2-to-4 line decoder / demultiplexer with individual active-low enables.
    - **74LS151**: 8-to-1 data selector / multiplexer with strobe and complementary ($Y$, $W$) outputs.
    - **74LS153**: Dual 4-to-1 data selector / multiplexer with separate select and enable inputs.
  - **Sequential Edge Detection Engine & Flip-Flops**:
    - Transition edge detector tracking rising ($\uparrow$) and falling ($\downarrow$) clock transitions across simulation ticks.
    - **74LS74**: Dual D-type positive-edge-triggered flip-flops with asynchronous preset ($\overline{PRE}$) and clear ($\overline{CLR}$).
    - **74LS76**: Dual JK flip-flops with preset and clear (pulse-triggered master-slave architecture).
  - **Counter State Machines**:
    - **74LS90**: Asynchronous BCD decade counter (independent divide-by-2 and divide-by-5 sections, BCD reset and set-to-9).
    - **74LS93**: 4-bit binary ripple counter (independent divide-by-2 and divide-by-8 sections with master reset).
    - **74HC191 / 74LS191**: Synchronous 4-bit reversible up/down counters with asynchronous parallel load, count enable, and ripple clock / max-min outputs.
  - **Universal Shift Register Modes**:
    - **74HC194 / 74LS194**: 4-bit bidirectional universal shift registers with full mode support:
      - SISO (Serial-In, Serial-Out)
      - SIPO (Serial-In, Parallel-Out)
      - PISO (Parallel-In, Serial-Out)
      - PIPO (Parallel-In, Parallel-Out)
      - Synchronous parallel load and asynchronous active-low master reset.
- **Active Clock Oscillator & Pulse Generator**:
  - Interactive multi-frequency clock generator (0.5 Hz, 1 Hz, 5 Hz, 10 Hz) driving periodic clock pulses to sequential ICs.
  - Dedicated `GENERATE PULSE` button triggering a clean single rising-edge pulse for step-by-step sequential circuit debugging.
- **Topbar Circuit Reset Button**:
  - Added a one-click circuit reset button (`RotateCcw`) in the editor top bar next to Save, resetting all inputs, outputs, IC states, and simulation signals back to initial defaults.

### Fixed
- **Sequential Multi-Pass Clock Edge Protection**:
  - Guarded clock edge transitions with `isClockTriggered` using a tick-scoped edge set in `simulateBoard`, preventing multi-pass relaxation loops from repeatedly clocking sequential state machines (e.g. 74LS93 ripple toggle loops or 74HC194 rapid shift-overflows).
- **74LS74 Inverted Pin Label Wrapping**:
  - Fixed active-low pin labels (`1/CLR`, `1/PRE`, `1/Q`, `2/CLR`, `2/PRE`, `2/Q`) breaking across multiple lines by enforcing `whitespace-nowrap`, `leading-none`, and `overflow-visible` on IC pin badges.
- **Handle Hover Scaling Polish**:
  - Removed disruptive purple hover scaling and drop-shadow expansions from input, output, and IC pin handles, keeping handles cleanly rendered at fixed pin coordinates.

---

## [0.1.5] - 2026-11-06

### Added
- **Multi-Color Wire Net Palette**:
  - Implemented 12 high-contrast wire net colors derived deterministically from the source driver pin, making dense multi-IC circuit nets instantly distinguishable.
- **Interactive Wire Focus Dimming**:
  - Hovering any wire dims unrelated wires to 20% opacity while elevating the active net with a highlight glow.
- **Pin Inspection Tooltips**:
  - Hovering a wire displays a midpoint badge indicating origin and destination pin labels (e.g., `IN-0 → 74LS08:1A`).
- **Crossover Bridge Hops**:
  - Manhattan routing engine automatically detects orthogonal intersections and renders SVG arc jumper hops to clearly distinguish crossing wires.

### Fixed
- **Wire Routing Boundary Clamping**:
  - Resolved wire routing overflow where unmounted edges with uninitialized handle coordinates caused wires to project outside the canvas.
  - Implemented exact pin coordinate resolution (`resolveHandlePosition`) and clamped orthogonal wire corridors to board boundaries ($X \in [85, 1415]$) with adaptive track pitch.
- **Simulation Signal Freeze on Cascaded Gates**:
  - Fixed edge propagation logic in `propagateEdges` where non-unconnected receiving pins were prevented from updating when driver outputs changed.
  - Added directional `isDriver` awareness to ensure downstream gate inputs update reliably on state changes.
  - Increased convergence iteration limit to 10 passes for complete settling of deep combinational networks (e.g., multi-stage full adders).

---

## [0.1.4] - 2026-11-06

### Added
- **Functional Editor Tool Switcher**:
  - Implemented working tools in sidebar: **Select** (`V`), **Wire** (`W`), **Pan** (`H`), and **Delete** (`D`).
  - Restricted canvas panning strictly to the Pan tool (`panOnDrag`), preventing unintentional canvas shifts during wiring and IC selection.
  - Restricted wire creation strictly to the Wire tool (`nodesConnectable`), disabling pin handles in other modes.
  - Added click-to-delete for wires and IC slots, with automatic cleanup of all connected wires on IC removal.
  - Added visual hover feedback for Delete mode: 16px wide interaction stroke, red dashed line with drop-shadow glow for wires, and red highlight with remove badge for ICs.
  - Added keyboard shortcuts (<kbd>V</kbd>, <kbd>W</kbd>, <kbd>H</kbd>, <kbd>D</kbd>) and dynamic bottom panel tool hints.

### Fixed
- **Navbar Scroll Persistence**: Removed legacy `klyro_scrolled` from `sessionStorage` in `NavbarClient.tsx` that caused the navbar to incorrectly load in a detached/floating state when returning to the top of the homepage from other pages.

---

## [0.1.3] - 2026-11-06

### Fixed
- **App Version Resolution**: Resolved `.env.local` priority shadowing in Next.js build using `@next/env` to ensure `NEXT_PUBLIC_APP_VERSION` accurately updates client bundles.

### Changed
- Refactored internal workspace packages to `@klyro/core`.

---

## [0.1.2] - 2026-11-06

### Added
- **Email Verification Callback**: Updated Supabase `/auth/callback` to redirect to `/auth/verify?type=signup-success` upon successful email confirmation instead of dumping users on `/` with raw access tokens.

---

## [0.1.1] - 2026-11-06

### Added
- **Dynamic Verification Route**: Added `/auth/verify` supporting email verification, magic links, email change confirmations, and password recovery states.
- **Form State Preservation**: Fixed `SignupForm` controlled state to retain entered field values during validation errors and added real-time pre-submit validation.

---

## [0.1.0] - 2026-11-05

The inaugural release of **Klyro** — an open-source, web-based digital logic lab bench and 7400-series circuit simulator.

### Added

#### Circuit Board (3-Zone Layout)
- **Output Section (Top)**:
  - 16 output pins (`0`–`15`) plus `VCC` reference.
  - Live red LED indicators per output pin (`HIGH` = ON, `LOW` = OFF).
  - 2-digit 7-segment hex display decoding output pins `0`–`7` (`00` to `FF`) in real time (turns dark when power is OFF).
  - Master simulation power toggle button.
- **Breadboard Workspace (Middle)**:
  - Realistic blue lab bench canvas with 5 standardized 20-pin DIP IC slots.
  - Clear pin numbering (`1`–`20`) per slot, part number labeling, and pin connection handles.
  - Slot selection with blue highlight border and empty-slot hint banner.
  - Direct IC assignment via sidebar click or drag-and-drop.
- **Input Section (Bottom)**:
  - 16 digital input pins (`0`–`15`) plus `GND`.
  - Individual toggle switches to flip between `HIGH` and `LOW` with amber LED indicators.
  - Clock section with selectable frequency markers (0.5 Hz, 1 Hz, 5 Hz, 10 Hz), `GENERATE PULSE` button, and manual HIGH/LOW controls.

#### IC Library & Navigation
- **31 7400-Series ICs** organized across 5 distinct categories:
  - Basic Gates (17 ICs)
  - Flip-Flops (2 ICs)
  - Counters (4 ICs)
  - Registers (2 ICs)
  - Combinational Logic (6 ICs)
- Instant search filtering by part number or name, collapsible categories, and star indicators for advanced MSI ICs.
- Responsive sidebar with smooth collapse to a compact icon rail.

#### Wire Routing & Real-Time Signal Colors
- Interactive click-and-drag wiring between pin handles.
- Orthogonal routing engine generating clean step-path schematics.
- Dynamic 4-value logic coloring in real time:
  - **GREEN**: `HIGH` (`1`)
  - **RED**: `LOW` (`0`)
  - **GRAY**: Unconnected / Not Simulated
  - **YELLOW**: Unknown / Contention (`X`)
- Connection validation rules preventing illegal wiring (e.g., output-to-output conflicts) with toast alerts.
- Wire selection and deletion via `Delete` / `Backspace`.

#### Signal Simulation — Basic Gates
- Event-driven discrete simulation engine evaluating circuit state on every input transition.
- Full gate evaluation for all 17 fundamental gate ICs:
  - **74LS00**: Quad 2-Input NAND
  - **74LS02**: Quad 2-Input NOR
  - **74LS03**: Quad 2-Input NAND (Open Collector)
  - **74LS04**: Hex Inverter (NOT)
  - **74LS05**: Hex Inverter (Open Collector)
  - **74LS08**: Quad 2-Input AND
  - **74LS10**: Triple 3-Input NAND
  - **74LS11**: Triple 3-Input AND
  - **74LS14**: Hex Schmitt-Trigger Inverter
  - **74LS20**: Dual 4-Input NAND
  - **74LS21**: Dual 4-Input AND
  - **74LS27**: Triple 3-Input NOR
  - **74LS30**: 8-Input NAND
  - **74LS32**: Quad 2-Input OR
  - **74LS38**: Quad 2-Input NAND Buffer (Open Collector)
  - **74LS86**: Quad 2-Input XOR
  - **74LS132**: Quad 2-Input NAND Schmitt-Trigger

#### Waveform Viewer & Diagnostics
- Multi-channel digital timing diagram recording signal history on every state change.
- Dedicated tracks for active inputs (`IN-x`), outputs (`OUT-x`), and clock signals.
- Color-coded waveforms (Green = `HIGH`, Red = `LOW`) with horizontal scroll support and history clearing.

#### Cloud Persistence & Project Isolation
- Full circuit state serialization to Supabase `circuits` table (`board_state`): IC slot placements, wire topology, input states, and power status.
- Strict project isolation ensuring IC assignments, wire connections, and inputs do not bleed between projects.
- Inline project title editing with automatic persistence and last-edited timestamp updates.
- Row-Level Security (RLS) policies protecting user circuits.

#### Properties Panel
- Collapsible right-hand inspector displaying part number, description, package type (DIP14/DIP16/DIP20), logic family (LSTTL/HCMOS), propagation delay, and live pin states table during simulation.
- Quick actions for viewing datasheets and component removal.
- Seamless Dark and Light theme integration.

