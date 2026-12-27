# Snake — Retro Classic

A fully playable, nostalgic **Snake** game inspired by old Nokia mobile phones. Built from scratch with **HTML, CSS, and JavaScript** using the `<canvas>` API — no libraries, no dependencies.

![Retro Snake](https://img.shields.io/badge/style-retro%20pixel-7ed957?labelColor=0b100b) ![No Dependencies](https://img.shields.io/badge/dependencies-none-7ed957?labelColor=0b100b) ![Made With](https://img.shields.io/badge/made%20with-HTML%20%2B%20CSS%20%2B%20JS-7ed957?labelColor=0b100b)

## Features

- **Classic gameplay** — move the snake, eat food, grow longer, avoid walls and yourself
- **Retro look** — dark screen, green pixel snake, bright red food, scanline vibe
- **Smooth & responsive** — grid-based movement with clean rendering
- **Score & high score** — live score counter and persistent high score saved in `localStorage`
- **Increasing difficulty** — speed ramps up as you level up (every 5 foods)
- **Controls that work everywhere**
  - Keyboard: Arrow keys or WASD
  - Mobile/touch: on-screen D-pad buttons + swipe on the game board
- **Pause/Resume** — pause button, `P`, or `Space`
- **Game Over screen** with final score and new-high-score badge
- **Sound effects** — eat and game-over sounds (Web Audio API, no audio files), with mute toggle
- **Fullscreen mode** — play in fullscreen with the button or `F` key
- **Responsive layout** — plays nicely on desktop and mobile

## Project Structure

```
classic-snake-game/
├── index.html   # Game markup and layout
├── style.css    # Retro styling and responsive layout
├── script.js    # Game logic, rendering, input, and sound
└── README.md    # This file
```

## How to Run Locally

You can run the game in any modern browser. No build step or install required.

### Option 1: Open the file directly (simplest)
1. Download or clone this project.
2. Open the `classic-snake-game` folder.
3. Double-click `index.html` to open it in your browser.

### Option 2: Use a local static server (recommended)
Using a local server is a good habit and avoids any browser restrictions.

**With Python (if installed):**
```bash
cd classic-snake-game
python -m http.server 8000
```
Then open: [http://localhost:8000](http://localhost:8000)

**With Node.js (if installed):**
```bash
cd classic-snake-game
npx serve .
```
Then open the URL shown in the terminal (usually `http://localhost:3000`).

**With VS Code:**
1. Install the "Live Server" extension.
2. Right-click `classic-snake-game/index.html` → "Open with Live Server".

## Controls

| Action        | Keyboard                  | Mobile / Touch              |
|---------------|---------------------------|-----------------------------|
| Move Up       | `↑` or `W`                | D-pad Up / Swipe up         |
| Move Down     | `↓` or `S`                | D-pad Down / Swipe down     |
| Move Left     | `←` or `A`                | D-pad Left / Swipe left     |
| Move Right    | `→` or `D`                | D-pad Right / Swipe right   |
| Pause/Resume  | `P` or `Space`            | Pause / Resume button       |
| Restart       | `R`                       | Restart button              |
| Mute/Unmute   | `M`                       | Speaker button              |
| Fullscreen    | `F`                       | Fullscreen button (⛶)       |
| Start         | `Enter` or `Space`        | Start Game button           |

## Gameplay Notes

- You start at **Level 1**. Every **5 foods** eaten increases the level.
- Each level makes the snake a bit faster (up to a cap).
- Each food is worth **10 points**.
- The game ends if the snake hits a wall or its own body.
- Your **high score** is saved in your browser (local storage) and persists between sessions.

## Browser Support

Works in modern browsers (Chrome, Edge, Firefox, Safari). Sound uses the Web Audio API and may require a user interaction (like pressing Start) to play — which the game handles automatically.

## License

Free to use and modify.
