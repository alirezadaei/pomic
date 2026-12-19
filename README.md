# pomic

A fast, playful multiplayer color-memory and emoji mind-games arcade for **1 to 4 players**. Watch the glowing jewels, remember the order, ignore the sneaky emoji decoys, and race friends live across phones or computers.

## Game Modes

- **Fair Showdown (2–4 players):** Choose 3 or 5 rounds. Every player faces equal-difficulty seeded sequences, with speed bonuses and streak multipliers (×2 at 2 streak, ×3 at 5+).
- **Trickster Duel (2–4 players):** Two hearts each. Co-author one growing color chain—repeat it, append a new color, and plant a secret emoji decoy trap for the next player. Last player standing earns the survivor bonus.
- **Solo Arcade (1 player):** Three hearts, rising sequence lengths and speeds, earnable Peek replays (every 3 streak, up to 3), and a locally saved high score. Runs completely locally with no server required.

## Highlights

- **Real Cross-Device Multiplayer:** Host a room to get a 4-character code and a shareable `?room=XXXX` invite link. Friends on separate devices join the same live match over WebSockets (`/ws`), watch active players tap in real time, and automatically reconnect if their connection briefly drops.
- **Hybrid Couch Play:** Hosts can mix remote players and local pass-and-play players using **Add Local Player** (up to 4 total).
- **Bilingual (English & Persian RTL):** Switch instantaneously between English (`LTR`) and natural spoken Persian (`RTL`) from the header. The bundled `Baloo Bhaijaan 2` font covers both Latin and Persian glyphs.
- **Procedural Comedy Audio:** Built-in Web Audio sound effects with dynamics compression for jewel chimes, emoji pops, fanfares, trap planting, and rotating roast sounds—no external audio files needed.
- **Smooth Bouncy Mobile UI:** Responsive layout with safe-area support, GPU-only transform animations with overshoot bounce curves, automatic cancellation on rapid taps, and full `prefers-reduced-motion` support.

## Controls

| Action | Input |
| --- | --- |
| Tap a jewel | Click / Tap, or keys `1`–`5` (Ruby `1`, Violet `2`, Emerald `3`, Azure `4`, Amber `5`) |
| Confirm ready on turn handoff | Click **I’m Ready!**, `Space`, or `Enter` |
| Replay sequence (Peek) | Click **Peek**, or press `P` |
| Toggle mute | Click **Sound**, or press `M` |
| Open rules modal | Click **Rules**, or press `?` |

## Getting Started

### Prerequisites

- Node.js 20+ (uses ES modules and `node --check`)

### Install & Run

```bash
npm install
npm start
```

The Express HTTP and WebSocket server listens on `http://localhost:3000` (configurable via the `PORT` environment variable).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Node.js server (`node server.js`) |
| `npm start` | Start the Node.js server (`node server.js`) |
| `npm run build` | Syntax-check server and client modules |
| `npm run lint` | Syntax-check server and client modules |

### Health Check

```text
GET /api/health -> { "ok": true, "rooms": 0, "sessions": 0 }
```

## Project Structure

```text
.
├── index.html          # Main HTML entry point (Home, Lobby, Arena, Podium, Rules dialog)
├── styles.css          # Theme tokens, responsive layout, RTL rules, and modal transitions
├── script.js           # DOM bootstrap wiring elements into the game app
├── server.js           # Express static server + HTTP server + /api/health
├── multiplayer.js      # Server-authoritative WebSocket room manager (/ws)
├── favicon.svg         # App icon & header logo
├── fonts/
│   └── BalooBhaijaan2-SemiBold.ttf
└── js/
    ├── config.js       # Shared colors, avatars, emojis, difficulty curve, seeded RNG
    ├── game.js         # Game state, UI rendering, solo loop, and multiplayer event wiring
    ├── room.js         # Auto-reconnecting WebSocket client with session resume
    ├── i18n.js         # English & Persian dictionaries, digit formatting, RTL switcher
    ├── audio.js        # Procedural Web Audio synthesizer
    └── animations.js   # Motion/WAAPI bouncy GPU animations & confetti effects
```

## Multiplayer & Security Notes

- **Server-authoritative matches:** `multiplayer.js` owns room state, deterministic sequence generation (shared via `js/config.js`), turn timers, speed bonuses, and scoring.
- **Role & turn enforcement:** Only the host can change match settings, reroll the room code, kick players, start matches, or trigger rematches. Gameplay messages (`TURN_READY`, `TURN_PEEK`, `PAD_TAP`, `SABOTAGE_*`) are accepted only from the active turn's owning session.
- **Secret traps:** In Trickster Duel, a planted emoji trap preview is sent only to the planter; other players do not receive the trap emoji until the victim's actual playback phase begins.
- **Session recovery & cleanup:** Each browser tab gets a session ID stored in `sessionStorage` so separate tabs can play against each other, while mobile refreshes or brief disconnects have a 45-second reconnect grace window. Heartbeat pings clean up dropped sockets, and empty rooms expire after 10 minutes.
- **Validation & limits:** Room codes, player names, avatars, colors, formats, and round counts are strictly validated server-side with a `8192`-byte WebSocket payload cap and a `500`-room limit.

## Local Persistence

Only non-sensitive preferences and Solo data are stored in `localStorage`:

- `pomic_solo_best_v3` (and legacy `pomic_best_score`) — Solo Arcade high score
- `pomic_lang_v1` — Preferred language (`en` or `fa`)
- `pomic_sound_muted` — Mute preference
- `pomic_show_shapes` — Shape overlay preference
- `pomic_party_roster_v3` — Last-used local profile name & avatar
