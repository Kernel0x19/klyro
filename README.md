# Klyro

Klyro is an open-source digital logic simulator for the browser. Build and wire
circuits on a virtual breadboard, inspect waveforms, simplify Boolean
expressions, and design finite-state machines and programmable logic.

[Open Klyro](https://klyro.live/) · [Changelog](CHANGELOG.md) ·
[Report an issue](https://github.com/Kernel0x19/klyro/issues) ·
[AGPL-3.0 license](LICENSE)

## What you can do

- **Build circuits** with simulated 7400-series ICs, including logic gates,
  multiplexers, flip-flops, counters, and shift registers. The board has five
  IC sockets, 16 digital inputs, 16 outputs, and enforces physical TTL power
  rail requirements (VCC & GND).
- **Inspect signals** with live pin states, output LEDs, a two-digit hex display,
  and a waveform viewer. Run a continuous clock or step through one pulse at a
  time. Open a prewired sequential lab to explore flip-flops, ripple counters,
  or shift registers.
- **Simplify Boolean logic** using 2–5-variable Karnaugh maps with numbered
  grouping overlays, a synced truth table with bidirectional hover highlights,
  minimal sum-of-products (SOP) and product-of-sums (POS), and canonical
  minterm ($\Sigma m$) and maxterm ($\Pi M$) notation.
- **Build a circuit from a K-map** by converting the minimized SOP expression
  into wired ICs. The generated circuit must fit within the board’s five slots.
- **Design Finite State Machines (FSM)** with symmetrical circular layouts,
  outward radial self-loops, and dual-lane mutual transition routing. Auto-generate
  vertical Algorithmic State Machine (ASM) charts with non-overlapping orthogonal
  rail tracks, interactive clock stepping, binary/gray/one-hot encodings, state
  transition table export (Markdown, CSV, LaTeX), and minimal next-state Boolean
  logic derivation.
- **Program PAL and PLA devices** with AND and OR matrices, a read-only schematic,
  and live equations and truth tables. Import a K-Map expression, map an FSM
  to a registered PLD, or place a programmed device on Board.
- **Keep and share your work** with browser drafts, signed-in project saves,
  and PNG exports for Board, K-Map, and FSM views.


## Try the editor

Open Klyro in a desktop or laptop browser and select **Open Board** or **Open K-Map**.

1. In **Board**, place a `74LS08` AND gate. Switch to **Wire** with `W`, connect
   inputs `0` and `1` to pins `1` and `2`, and connect pin `3` to output `0`.
2. Connect VCC to pin `14` and GND to pin `7`. Turn on board power and toggle the inputs. Output `0` lights up when both
   inputs are high.
3. To try synthesis, switch to **K-Map Visualiser**, choose three variables, and
   enter `A'B + BC'` in **Load SOP**. Submit the expression and select
   **Build Circuit** to place the generated circuit on the board.
4. To explore programmable logic, switch to **PLD**, select **PLA**, and load the
   **Shared-term example**. Open **Schematic** to see how one product term feeds
   both outputs.

## Run locally

You’ll need Node.js 20 or later, pnpm `9.15.9`, and a hosted or local Supabase project.

### Install dependencies

```sh
git clone https://github.com/Kernel0x19/klyro.git
cd klyro
pnpm install
```

### Configure Supabase

Create `packages/web/.env.local` with your project URL and anon key. The web
client and server read separate variable names for the same credentials.

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

Sign-in uses Supabase Auth. Set the site URL to `http://localhost:3000` and allow
`http://localhost:3000/auth/callback` as a redirect URL for local development.
Enable the GitHub provider to test GitHub sign-in.

Apply the checked-in Supabase migrations before testing signed-in saves or
account deletion. The service-role key is used on the server for account
deletion. See the [database setup](packages/web/README.md#database-migrations)
for migration order and local Supabase tests.

### Start the app

```sh
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). To build the workspace for
production, run `pnpm build` from the repository root.

## Repository layout

| Path | Contents |
| --- | --- |
| [`packages/web`](packages/web) | Next.js editor, Board UI, K-Map, FSM, PLD, and Supabase integration |
| [`packages/core`](packages/core) | Shared TypeScript Board simulator, IC catalog, net compiler, and PLD evaluator |

## Contributing

Open a [GitHub issue](https://github.com/Kernel0x19/klyro/issues) to report a bug
or propose a change. For circuit bugs, include the IC part numbers, pin
connections, and expected and observed outputs. For K-map bugs, include the
expression or truth table. In a pull request, describe how you verified the
behavior you changed.

Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and
`pnpm --filter @klyro/web build --turbopack` before opening a pull request.
See the [web test instructions](packages/web/README.md#development-scripts) for
the Playwright checks.

## License

Klyro is licensed under the
[GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`).
