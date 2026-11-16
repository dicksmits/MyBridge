# MyBridge

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

A modern, professional duplicate bridge system written in pure TypeScript, designed as an advanced training and playing environment for both human players and bots.

## Status

In active development. Currently equipped with a thoroughly tested core engine, a WebAssembly-based Double Dummy Solver (DDS), PBN support, configurable JSON bidding systems, and a layered AI pipeline for bidding and card play.

## What It Is

A client-side bridge platform that bridges the gap between a strict rules engine and a full-featured training environment:

- **Pure Core Engine:** Full regulatory handling of the auction, card play, following suit, and duplicate/IMP scoring.

- **WASM Double Dummy Solver (DDS):** Integration of Bo Haglund's C++ Double Dummy Solver for mathematically optimal declarer play and defense.

- **PBN Import & Export:** Seamless reading and writing of individual boards and club sessions (compatible with NBB / Bridge-It).

- **Layered AI & Player Abstraction:** Uniform support for human players and bots, where the robot AI operates through a layered pipeline (legal rules, classical bridge heuristics, and deep DDS analysis).

- **Zero Backend Required:** Runs 100% client-side in TypeScript and WebAssembly.

## What It Is Not

- Not a commercial online bridge service (such as BBO or Stepbridge, although the architecture is designed with future networking in mind).

- Not commercially supported production software with warranties; primarily built for educational and serious training purposes.

## Quick Start & Desktop

```bash
npm install
npm run dev        # Start local dev server at http://localhost:3000
npm run build      # Build production bundle into dist/
npm test           # Run all unit and integration tests
```

For standalone desktop builds (Linux AppImage, Windows portable `.exe`, macOS `.zip`), see `docs/DESKTOP_BUILD.md`.

## Development & Architecture

All design decisions and engineering guidelines are documented in the project documentation:

- `docs/protocol/PROTOCOL.md` — Binding ground rules and test-first protocols.

- `docs/architecture/` — System architecture, networking vision, and the layered design for card play and AI.
