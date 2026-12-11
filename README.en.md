# MyBridge

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

A modern, professional duplicate bridge system written in pure TypeScript, designed as an advanced training and playing environment for both human players and bots.

## Status

In active development (`Alpha 0.354`). Currently equipped with a thoroughly tested core engine, a WebAssembly-based Double Dummy Solver (DDS), PBN and RRS support, configurable JSON bidding systems, PWA support, and a layered AI pipeline for bidding and card play.

## What It Is

A client-side bridge platform that bridges the gap between a strict rules engine and a full-featured training environment:

* **Pure Core Engine:** Full regulatory handling of the auction, card play, following suit, and duplicate/IMP scoring.

* **WASM Double Dummy Solver (DDS):** Integration of Bo Haglund's C++ Double Dummy Solver for mathematically optimal declarer play and defense.

* **PBN & RRS Support + Sample Tournaments:** Seamless reading and writing of boards and club sessions (including PBN and RRS), with bundled sample tournaments included.

* **Web, PWA & Desktop:** Runs in the browser (including GitHub Pages subpaths), can be installed as a PWA on mobile/tablet with basic offline support, and ships as a desktop app for Linux, Windows, and macOS.

* **Layered AI & Player Abstraction:** Uniform support for human players and bots, where the robot AI operates through a layered pipeline (legal rules, classical bridge heuristics, and deep DDS analysis).

* **Zero Backend Required:** Runs 100% client-side in TypeScript and WebAssembly.

## What It Is Not

* Not a commercial online bridge service (such as BBO or Stepbridge, although the architecture is designed with future networking in mind).

* Not commercially supported production software with warranties; primarily built for educational and serious training purposes.

## Quick Start, PWA & Desktop

```bash
npm install
npm run dev        # Start local dev server at http://localhost:3000
npm run build      # Build production bundle into dist/
npm run check      # Run typecheck and all unit and integration tests
```

* **Web & PWA:** Open the web app in your browser and use **Install app** (or *Add to Home Screen*) to install MyBridge on mobile, tablet, or desktop.

* **Desktop Downloads:** Prebuilt packages for Linux (`.AppImage`), Windows (portable `.exe`), and macOS (`.zip`) are available on the GitHub **Releases** page. Building locally is covered in `docs/DESKTOP_BUILD.md`.

* **CLI Tools:** For converting, translating, and printing tournament files (such as game booklets and NBB sessions), see `tools/README.md`.

## Development & Architecture

All design decisions and engineering guidelines are documented in the project documentation:

* `docs/protocol/PROTOCOL.md` — Binding ground rules and test-first protocols.

* `docs/architecture/` — System architecture, networking vision, and the layered design for card play and AI.