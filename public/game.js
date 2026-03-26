const socket = io();

// Canvas setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Game State
let gameState = 'menu'; // menu, lobby, racing, finished
let currentRoom = null;
let players = {};
let localPlayerId = null;
let currentTrack = null;
let powerups = [];
let localLap = 0;
let lastTick = performance.now();

// Input handling
const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
    Space: false, // Drift
    ShiftLeft: false, // Powerup
    ShiftRight: false // Powerup
};

window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.code)) keys[e.code] = true;
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.code)) keys[e.code] = false;
});

// UI Elements
const uiMenu = document.getElementById('main-menu');
const uiLobby = document.getElementById('lobby');
const uiGame = document.getElementById('game-ui');
const uiResults = document.getElementById('results-screen');
const errorMsg = document.getElementById('error-message');

// Buttons
document.getElementById('btn-join').addEventListener('click', () => {
    const name = document.getElementById('player-name').value || 'Racer';
    const color = document.getElementById('player-color').value;
    const room = document.getElementById('room-name').value || 'lobby1';

    socket.emit('joinRoom', room, { name, color });
    currentRoom = room;
});

document.getElementById('btn-leave').addEventListener('click', () => {
    location.reload(); // Simple way to reset state
});

document.getElementById('btn-back-lobby').addEventListener('click', () => {
    location.reload(); // Reset state after race
});

document.getElementById('btn-start').addEventListener('click', () => {
    const track = document.getElementById('track-select').value;
    socket.emit('startGame', currentRoom, track);
});

// Socket Events
socket.on('connect', () => {
    localPlayerId = socket.id;
});

socket.on('roomUpdated', (room) => {
    if (gameState === 'menu') {
        uiMenu.classList.add('hidden');
        uiLobby.classList.remove('hidden');
        gameState = 'lobby';
    }

    document.getElementById('lobby-room-name').innerText = currentRoom;
    const playersList = document.getElementById('players-list-ul');
    playersList.innerHTML = '';

    // We assume the first player in the object is the host
    const playerIds = Object.keys(room.players);
    const isHost = playerIds[0] === localPlayerId;

    if (isHost && playerIds.length >= 1) { // Allowing 1 player for testing
        document.getElementById('btn-start').classList.remove('hidden');
    } else {
        document.getElementById('btn-start').classList.add('hidden');
    }

    for (const id in room.players) {
        const p = room.players[id];
        const li = document.createElement('li');
        li.innerHTML = `<span class="color-box" style="background-color: ${p.color}"></span> ${p.name} ${id === localPlayerId ? '(You)' : ''}`;
        playersList.appendChild(li);

        // Ensure local instance is created
        if (!players[id]) {
            players[id] = new Player(id, p.name, p.color, 0, 0, 0); // Starting pos assigned later
        }
    }

    // Cleanup disconnected players locally
    for (const id in players) {
        if (!room.players[id]) {
            delete players[id];
        }
    }
});

socket.on('roomFull', () => {
    errorMsg.innerText = "Room is full!";
    errorMsg.classList.remove('hidden');
});

socket.on('powerupUsed', (data) => {
    // Other player used a powerup (e.g. dropped oil, fired missile)
    if (data.type === 'oil') {
        powerups.push({
            id: Math.random().toString(36).substr(2, 9),
            type: 'oil', // Now acts as a hazard
            x: data.data.x,
            y: data.data.y
        });
    } else if (data.type === 'missile') {
        // Ideally we simulate a moving missile, but for simplicity we place it as a hazard
        powerups.push({
            id: Math.random().toString(36).substr(2, 9),
            type: 'missile',
            x: data.data.x,
            y: data.data.y
        });
    }
});

socket.on('gameStarted', (trackName) => {
    gameState = 'racing';
    uiLobby.classList.add('hidden');
    uiGame.classList.remove('hidden');

    // Initialize Track (Assuming Track object exists globally from track.js)
    if (typeof Tracks !== 'undefined' && Tracks[trackName]) {
        currentTrack = Tracks[trackName];

        // Set starting positions based on track checkpoints or simple grid
        let startX = currentTrack.startX || 100;
        let startY = currentTrack.startY || 100;

        let index = 0;
        for(let id in players) {
            players[id].x = startX + (index % 2) * 50;
            players[id].y = startY + Math.floor(index / 2) * 50;
            players[id].angle = 0; // facing right for simplicity
            index++;
        }
    } else {
        console.error("Track not found: " + trackName);
        // Fallback dummy track if track.js is not loaded yet
        currentTrack = { name: "Default", friction: 0.9, draw: (ctx) => { ctx.fillStyle = '#333'; ctx.fillRect(-500,-500,2000,2000); } };
    }
});

socket.on('gameStateUpdate', (serverState) => {
    if (gameState !== 'racing') return;

    // Update other players' positions
    for (const id in serverState.players) {
        if (id !== localPlayerId && players[id]) {
            // Basic interpolation or direct assignment
            players[id].x = serverState.players[id].x;
            players[id].y = serverState.players[id].y;
            players[id].angle = serverState.players[id].angle;
            players[id].lap = serverState.players[id].lap;
        }
    }

    // Sync powerups (but keep hazards dropped by clients intact)
    // Server only tracks collectibles right now, clients track active hazards
    const hazards = powerups.filter(p => p.type === 'oil' || p.type === 'missile');
    powerups = (serverState.powerups || []).concat(hazards);

    updateHUD();
});

socket.on('playerLapped', (id, lap) => {
    if (players[id]) players[id].lap = lap;
});

socket.on('playerFinished', (data) => {
    if (players[data.id]) {
        players[data.id].finished = true;
    }
});

socket.on('raceOver', (finalPlayersState) => {
    gameState = 'finished';
    uiGame.classList.add('hidden');
    uiResults.classList.remove('hidden');

    const resultsList = document.getElementById('results-list-ul');
    resultsList.innerHTML = '';

    // Sort by rank
    const sortedPlayers = Object.values(finalPlayersState).sort((a,b) => {
        if (a.rank === null) return 1;
        if (b.rank === null) return -1;
        return a.rank - b.rank;
    });

    sortedPlayers.forEach(p => {
        const li = document.createElement('li');
        li.innerText = `${p.rank ? p.rank + '.' : 'DNF'} ${p.name} - ${p.lap} Laps`;
        resultsList.appendChild(li);
    });
});

// Game Loop
function gameLoop() {
    const now = performance.now();
    const dt = now - lastTick;
    lastTick = now;

    if (gameState === 'racing') {
        update(dt);
        draw();
    }

    requestAnimationFrame(gameLoop);
}

function update(dt) {
    const localPlayer = players[localPlayerId];
    if (!localPlayer || localPlayer.finished) return;

    // Build input object
    const input = {
        up: keys.ArrowUp,
        down: keys.ArrowDown,
        left: keys.ArrowLeft,
        right: keys.ArrowRight,
        drift: keys.Space,
        usePowerup: keys.ShiftLeft || keys.ShiftRight
    };

    // Update local physics
    const trackFriction = currentTrack ? currentTrack.friction : 1.0;
    localPlayer.update(input, dt, trackFriction);

    // Audio update
    if (typeof updateEngineSound === 'function') {
        updateEngineSound(localPlayer.speed, localPlayer.maxSpeed);
    }

    // Powerup mechanics
    if (typeof checkPowerups === 'function') {
        checkPowerups(localPlayer, powerups);
    }
    if (input.usePowerup && localPlayer.currentPowerup) {
        usePowerup(localPlayer);
    }

    // Check lap completion
    if (typeof checkLap === 'function' && currentTrack) {
        checkLap(localPlayer, currentTrack);
    }

    // Camera follow (calculate offset)
    camera.x = localPlayer.x - canvas.width / 2;
    camera.y = localPlayer.y - canvas.height / 2;

    // Emit state to server
    socket.emit('playerStateUpdate', currentRoom, {
        x: localPlayer.x,
        y: localPlayer.y,
        angle: localPlayer.angle
    });
}

const camera = { x: 0, y: 0 };

function draw() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Apply camera transform
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Draw Track
    if (currentTrack && typeof currentTrack.draw === 'function') {
        currentTrack.draw(ctx);
    } else {
        // Fallback grid
        ctx.fillStyle = '#222';
        ctx.fillRect(-2000, -2000, 4000, 4000);
        ctx.strokeStyle = '#444';
        ctx.beginPath();
        for(let i=-2000; i<2000; i+=100) {
            ctx.moveTo(i, -2000); ctx.lineTo(i, 2000);
            ctx.moveTo(-2000, i); ctx.lineTo(2000, i);
        }
        ctx.stroke();
    }

    // Draw Powerups
    powerups.forEach(p => {
        if(p.x && p.y && typeof PowerupAssets !== 'undefined' && PowerupAssets[p.type]) {
            PowerupAssets[p.type].draw(ctx, p.x, p.y);
        } else if (p.x && p.y) {
            // Fallback
            ctx.fillStyle = 'cyan';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 10, 0, Math.PI*2);
            ctx.fill();
        }
    });

    // Draw Players
    for (const id in players) {
        players[id].draw(ctx, id === localPlayerId);
        if (typeof drawPlayerEffects === 'function') {
            drawPlayerEffects(ctx, players[id]);
        }
    }

    ctx.restore();
}

function updateHUD() {
    const localPlayer = players[localPlayerId];
    if (!localPlayer) return;

    document.getElementById('current-lap').innerText = localPlayer.lap;
    document.getElementById('speed').innerText = Math.round(localPlayer.speed * 10);
    document.getElementById('total-players').innerText = Object.keys(players).length;

    // Simple position calculation (based on lap, not distance yet)
    let pos = 1;
    for(let id in players) {
        if (id !== localPlayerId && players[id].lap > localPlayer.lap) {
            pos++;
        }
    }
    document.getElementById('current-pos').innerText = pos;
}

// Start loop
requestAnimationFrame(gameLoop);
