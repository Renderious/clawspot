const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from the public directory
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;

// Game State
const rooms = {};

// Matchmaking and Game Loop config
const MAX_PLAYERS = 8;
const GAME_TICK_RATE = 1000 / 60; // 60fps

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    // Matchmaking / Join Room
    socket.on('joinRoom', (roomName, playerData) => {
        // Leave previous rooms
        Array.from(socket.rooms).forEach(r => {
            if (r !== socket.id) socket.leave(r);
        });

        if (!rooms[roomName]) {
            rooms[roomName] = {
                players: {},
                powerups: [],
                track: null,
                gameState: 'lobby' // lobby, racing, finished
            };
        }

        const room = rooms[roomName];

        if (Object.keys(room.players).length >= MAX_PLAYERS) {
            socket.emit('roomFull');
            return;
        }

        socket.join(roomName);

        // Add player to state
        room.players[socket.id] = {
            id: socket.id,
            name: playerData.name || `Player ${Object.keys(room.players).length + 1}`,
            color: playerData.color || '#ff0000',
            x: 0,
            y: 0,
            angle: 0,
            lap: 0,
            checkpoint: 0,
            finished: false,
            rank: null
        };

        // Notify room
        io.to(roomName).emit('roomUpdated', room);
    });

    // Start Game
    socket.on('startGame', (roomName, trackName) => {
        if (rooms[roomName] && rooms[roomName].gameState === 'lobby') {
            rooms[roomName].gameState = 'racing';
            rooms[roomName].track = trackName;
            io.to(roomName).emit('gameStarted', trackName);

            // Generate initial powerups with rough random coordinates based on basic tracking
            rooms[roomName].powerups = spawnPowerups(10, trackName);
        }
    });

    // Player Input / State Update from Client
    socket.on('playerStateUpdate', (roomName, state) => {
        if (rooms[roomName] && rooms[roomName].players[socket.id]) {
            // Update the server's state with the client's reported state (trust client for now to keep it simple)
            rooms[roomName].players[socket.id].x = state.x;
            rooms[roomName].players[socket.id].y = state.y;
            rooms[roomName].players[socket.id].angle = state.angle;
        }
    });

    // Handle Checkpoint and Laps
    socket.on('lapCompleted', (roomName) => {
        if (rooms[roomName] && rooms[roomName].players[socket.id]) {
            rooms[roomName].players[socket.id].lap++;
            io.to(roomName).emit('playerLapped', socket.id, rooms[roomName].players[socket.id].lap);

            // Check for finish (e.g., 3 laps)
            if (rooms[roomName].players[socket.id].lap >= 3 && !rooms[roomName].players[socket.id].finished) {
                 rooms[roomName].players[socket.id].finished = true;

                 // Determine rank
                 let currentFinishers = Object.values(rooms[roomName].players).filter(p => p.finished).length;
                 rooms[roomName].players[socket.id].rank = currentFinishers;

                 io.to(roomName).emit('playerFinished', {
                     id: socket.id,
                     rank: currentFinishers
                 });

                 // Check if all players finished
                 const allFinished = Object.values(rooms[roomName].players).every(p => p.finished);
                 if (allFinished) {
                     rooms[roomName].gameState = 'finished';
                     io.to(roomName).emit('raceOver', rooms[roomName].players);
                 }
            }
        }
    });

    // Powerup events
    socket.on('powerupCollected', (roomName, powerupId) => {
         if (rooms[roomName]) {
             // Remove powerup from state
             rooms[roomName].powerups = rooms[roomName].powerups.filter(p => p.id !== powerupId);
             io.to(roomName).emit('powerupDespawned', powerupId);
         }
    });

    socket.on('usePowerup', (roomName, powerupType, data) => {
        // Broadcast powerup usage to other players (e.g., missile launched, oil slick dropped)
        socket.to(roomName).emit('powerupUsed', { userId: socket.id, type: powerupType, data });
    });


    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        // Remove from rooms
        for (const roomName in rooms) {
            if (rooms[roomName].players[socket.id]) {
                delete rooms[roomName].players[socket.id];
                io.to(roomName).emit('roomUpdated', rooms[roomName]);
                io.to(roomName).emit('playerDisconnected', socket.id);

                // Cleanup empty rooms
                if (Object.keys(rooms[roomName].players).length === 0) {
                    delete rooms[roomName];
                }
            }
        }
    });
});

function spawnPowerups(count, trackName) {
    const types = ['boost', 'shield', 'missile', 'oil'];
    const p = [];

    // Very simple randomized powerup placement (roughly mapping the city layout bounds)
    const bounds = {
        minX: -200, maxX: 1200,
        minY: -200, maxY: 1400
    };

    for(let i=0; i<count; i++) {
        p.push({
            id: Math.random().toString(36).substr(2, 9),
            type: types[Math.floor(Math.random() * types.length)],
            x: Math.random() * (bounds.maxX - bounds.minX) + bounds.minX,
            y: Math.random() * (bounds.maxY - bounds.minY) + bounds.minY
        });
    }
    return p;
}

// Game Loop to broadcast state
setInterval(() => {
    for (const roomName in rooms) {
        if (rooms[roomName].gameState === 'racing') {
            io.to(roomName).emit('gameStateUpdate', {
                players: rooms[roomName].players,
                powerups: rooms[roomName].powerups
            });
        }
    }
}, GAME_TICK_RATE);

server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
