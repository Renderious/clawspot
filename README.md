# Clawspot Racing

An entertaining real-time multiplayer racing game built with Node.js, Socket.IO, and HTML5 Canvas.

## Features

- **Real-Time Multiplayer:** Race against up to 8 players in a custom room lobby.
- **Custom Physics:** Top-down vector-based physics with acceleration, braking, and drifting mechanics.
- **Unique Tracks:** Choose from 4 environments, each with their own look and feel:
  - **City:** Standard high grip.
  - **Desert:** Slightly lower grip, challenging turns.
  - **Ice:** Extremely low friction, requiring careful drifting.
  - **Space:** Low gravity and grip style.
- **Power-ups:** Collect items around the track to gain an edge:
  - **Boost:** Temporary massive speed increase.
  - **Shield:** Protection against hazards.
  - **Missile:** Drops a hazard targeting other racers.
  - **Oil Slick:** Drops a hazard behind you to spin out opponents.
- **Customization:** Choose your display name and vehicle color.
- **Responsive UI:** Clean overlay interfaces built with HTML/CSS that scale to any screen size.
- **Dynamic Audio:** Procedurally generated sound effects using the Web Audio API (engine revs, power-ups).

## Requirements

- Node.js (v14+ recommended)
- NPM (Node Package Manager)

## Setup and Installation

1. **Clone the repository** (if applicable) or navigate to the project directory.

2. **Install dependencies:**
   ```bash
   npm install
   ```
   This will install `express` and `socket.io`.

3. **Start the server:**
   ```bash
   node server.js
   ```
   The server will start and listen on port 3000 by default.

4. **Play the game:**
   Open a modern web browser and navigate to:
   ```
   http://localhost:3000
   ```
   *To play multiplayer locally, open multiple browser tabs or windows and connect to the same room.*

## How to Play

### Controls

- **Up Arrow:** Accelerate
- **Down Arrow:** Brake / Reverse
- **Left / Right Arrows:** Steer
- **Spacebar:** Drift (Press while turning at speed for sharper turns at the cost of some grip)
- **Shift (Left or Right):** Use Power-up

### Game Flow

1. Enter your name and pick a vehicle color.
2. Enter a Room Code to join an existing lobby or create a new one.
3. Once players have joined, the first player (Host) selects a track and clicks "Start Race".
4. The first player to complete 3 laps wins. The game ends when all players have finished.

## Technologies Used

- **Backend:** Node.js, Express
- **Networking:** Socket.IO
- **Frontend Engine:** Vanilla JavaScript, HTML5 Canvas API
- **Audio:** Web Audio API

## Architecture Overview

- `server.js`: Handles Express routing and Socket.IO state synchronization for rooms, players, and powerups.
- `public/game.js`: Main client-side game loop (render, input collection, state emission).
- `public/player.js`: Client-side physics and vehicle rendering class.
- `public/track.js`: Configurations and rendering logic for the race tracks.
- `public/powerups.js`: Mechanics for powerup collection and item effects.
- `public/audio.js`: Synthesized sound effect generation.
- `public/index.html` & `public/style.css`: Responsive DOM-based UI overlays.