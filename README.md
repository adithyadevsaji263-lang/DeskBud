<div align="center">

# 💧 Bloop Desk Buddy

**A cheerful, goofy cartoon desktop companion that pops in to show the time, chugs water to remind you to hydrate, and nudges you to stand up for a 5-minute break when you've been sitting too long.**

![Electron](https://img.shields.io/badge/Electron-35-47848F?style=for-the-badge&logo=electron&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-22d3ee?style=for-the-badge)
![Tests](https://img.shields.io/badge/Tests-6%20Passing-34d399?style=for-the-badge)

</div>

---

## ✨ See Bloop in Action

Bloop lives quietly in your system tray and slides up from the bottom-right corner of your screen without stealing keyboard focus while you type.

<table>
  <tr>
    <td align="center" width="50%">
      <strong>🕒 Periodic Time Check-In</strong><br />
      <sub>Waves with a ticking pocket clock, displays the time, then slides away.</sub><br /><br />
      <img src="docs/assets/time-peek.gif" alt="Bloop Time Check-In Animation" width="320" />
    </td>
    <td align="center" width="50%">
      <strong>💧 Funny Water Reminder</strong><br />
      <sub>Dramatic bottle-chug animation with splashing droplets to keep you hydrated.</sub><br /><br />
      <img src="docs/assets/water-reminder.gif" alt="Bloop Drink Water Animation" width="320" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <strong>🏃 Prolonged Sitting Alert</strong><br />
      <sub>Puts on a sporty headband when you sit too long and offers a 1-click break button.</sub><br /><br />
      <img src="docs/assets/stand-reminder.gif" alt="Bloop Stand Up Alert Animation" width="320" />
    </td>
    <td align="center" width="50%">
      <strong>⏱ Interactive 5-Minute Break Timer</strong><br />
      <sub>Stretches alongside a live circular countdown with Pause/Resume & Done Early controls.</sub><br /><br />
      <img src="docs/assets/break-timer.gif" alt="Bloop 5-Minute Break Timer Animation" width="320" />
    </td>
  </tr>
</table>

---

## 🚀 Features

- **Smart Activity & Idle Detection**: Uses Electron's `powerMonitor.getSystemIdleTime()` to count only active desk time and automatically resets your sitting timer if you step away from your keyboard/mouse.
- **Non-Intrusive Desktop Overlay**: Transparent, frameless, always-on-top corner widget that uses `showInactive()` so pop-ins never interrupt your typing or gaming.
- **Playful SVG Animations & Synthesized Audio**: Hand-crafted animated SVG mascot with blinking eyes, squash-and-stretch physics, props (pocket clock, giant water bottle, workout headband, confetti), and optional Web Audio sound effects (zero external audio files).
- **System Tray + Instant Demo Controls**: Right-click or click Bloop's tray icon (or the `⚙` icon on Bloop's speech bubble) to preview any animation immediately, check live timers, or tune intervals.

---

## 🎛 Controls & Settings

<p align="center">
  <img src="docs/assets/settings-panel.png" alt="Bloop Controls and Settings Window" width="440" />
</p>

| Setting | Default | Description |
| :--- | :---: | :--- |
| **Time check-in interval** | `20 min` | How often Bloop casually pops in to display the current time |
| **Water reminder interval** | `45 min` | How often Bloop pops in with the water-chugging reminder |
| **Prolonged sitting limit** | `60 min` | Active desk time before Bloop insists on a stand-up break |
| **Break timer duration** | `5 min` | Countdown duration started when clicking **Start 5-Min Break** |
| **Auto-reset sitting if away** | `3 min` | Idle duration that automatically resets the active sitting timer |
| **Playful sound effects** | `On` | Gentle synthesized bubble pops, water glugs, and break chimes |

Settings are persisted automatically to your OS user data directory (`bloop-settings.json`).

---

## 🛠 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) **18+** (tested on Node v24.13.0)

### Install & Run

```bash
git clone https://github.com/<your-username>/bloop-desk-buddy.git
cd bloop-desk-buddy
npm install
npm start
```

> **Tip:** `npm start` uses [`scripts/launch.js`](scripts/launch.js) to clear `ELECTRON_RUN_AS_NODE` if present, so launching works cleanly from both standalone terminals and IDE-integrated terminals.

Once launched, Bloop greets you with a quick time check-in after ~1.2 seconds and stays accessible from your system tray.

---

## 🧪 Running Tests

Unit tests cover settings normalization/persistence, time check-ins, water acknowledgments, prolonged sitting thresholds, idle auto-resets, break countdown/pause behavior, and tray icon generation:

```bash
npm test
```

---

## 📁 Project Structure

```text
bloop-desk-buddy/
├── docs/
│   └── assets/                # Animated GIFs & settings screenshot for documentation
├── scripts/
│   └── launch.js              # Clean Electron launcher (unsets ELECTRON_RUN_AS_NODE)
├── src/
│   ├── main/
│   │   ├── index.js           # Electron app lifecycle, overlay/settings windows & tray
│   │   ├── preload.js         # Context-isolated IPC bridge (window.bloopApi)
│   │   ├── scheduler.js       # Pure state machine for sitting, water & break timers
│   │   ├── settings.js        # JSON persistence & bounds validation
│   │   └── trayIcon.js        # Pure-Node 32x32 RGBA PNG generator for the tray icon
│   └── renderer/
│       ├── overlay.html/css/js # Bloop animated SVG mascot & speech bubble UI
│       ├── settings.html/css/js# Live timer dashboard, demo triggers & settings form
│       └── sounds.js          # Web Audio API synthesized sound effects
└── tests/
    └── scheduler.test.js      # Node built-in test suite
```

---

## 🤝 Contributing

Contributions, new character expressions, and custom theme ideas are welcome! Feel free to open an issue or submit a pull request.

## 📄 License

Distributed under the [MIT License](LICENSE).
