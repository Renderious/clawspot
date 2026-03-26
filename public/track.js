class Track {
    constructor(config) {
        this.name = config.name;
        this.friction = config.friction;
        this.backgroundColor = config.backgroundColor;
        this.roadColor = config.roadColor;
        this.lineColor = config.lineColor;
        this.width = config.width || 200;
        this.segments = config.segments || []; // [{x, y, r}]

        // Define starting grid
        this.startX = this.segments[0].x;
        this.startY = this.segments[0].y;
    }

    draw(ctx) {
        // Draw background
        ctx.fillStyle = this.backgroundColor;
        ctx.fillRect(-5000, -5000, 10000, 10000);

        if (this.segments.length < 2) return;

        // Draw track base (Road)
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = this.width;
        ctx.strokeStyle = this.roadColor;

        ctx.beginPath();
        ctx.moveTo(this.segments[0].x, this.segments[0].y);
        for (let i = 1; i < this.segments.length; i++) {
            // Optional: Draw quadratic curves for smoother turns
            ctx.lineTo(this.segments[i].x, this.segments[i].y);
        }
        // Close track
        ctx.lineTo(this.segments[0].x, this.segments[0].y);
        ctx.stroke();

        // Draw center lines
        ctx.lineWidth = 4;
        ctx.strokeStyle = this.lineColor;
        ctx.setLineDash([20, 20]);
        ctx.beginPath();
        ctx.moveTo(this.segments[0].x, this.segments[0].y);
        for (let i = 1; i < this.segments.length; i++) {
            ctx.lineTo(this.segments[i].x, this.segments[i].y);
        }
        ctx.lineTo(this.segments[0].x, this.segments[0].y);
        ctx.stroke();
        ctx.setLineDash([]); // Reset

        // Draw Finish Line at segment 0
        ctx.save();
        ctx.translate(this.segments[0].x, this.segments[0].y);

        // Calculate angle of first segment
        let dx = this.segments[1].x - this.segments[0].x;
        let dy = this.segments[1].y - this.segments[0].y;
        let angle = Math.atan2(dy, dx);
        ctx.rotate(angle);

        // Draw checkerboard
        let cols = 10;
        let rows = 4;
        let bw = this.width / cols;
        let bh = 40 / rows;
        for(let r=0; r<rows; r++) {
            for(let c=0; c<cols; c++) {
                ctx.fillStyle = (r+c) % 2 === 0 ? 'white' : 'black';
                ctx.fillRect(-20 + r*bh, -this.width/2 + c*bw, bh, bw);
            }
        }
        ctx.restore();
    }
}

// Simple oval/circuit layouts
const cityCircuit = [
    {x: 0, y: 0},
    {x: 800, y: 0},
    {x: 1200, y: 400},
    {x: 1200, y: 1000},
    {x: 800, y: 1400},
    {x: 0, y: 1400},
    {x: -400, y: 1000},
    {x: -400, y: 400}
];

const Tracks = {
    City: new Track({
        name: 'City',
        friction: 0.96, // High grip
        backgroundColor: '#444',
        roadColor: '#222',
        lineColor: '#fff',
        width: 180,
        segments: cityCircuit
    }),
    Desert: new Track({
        name: 'Desert',
        friction: 0.92, // Medium grip, slightly slidey
        backgroundColor: '#c2b280',
        roadColor: '#8a734d',
        lineColor: '#e6d8a7',
        width: 200,
        segments: [
            {x: 0, y: 0},
            {x: 1500, y: 200},
            {x: 1000, y: 800},
            {x: 2000, y: 1500},
            {x: 500, y: 1800},
            {x: -500, y: 1000}
        ]
    }),
    Ice: new Track({
        name: 'Ice',
        friction: 0.99, // Very low friction (values closer to 1 mean less speed loss)
        backgroundColor: '#a5f2f3',
        roadColor: '#c4f7f8',
        lineColor: '#fff',
        width: 250, // Wider due to sliding
        segments: cityCircuit // Reuse layout for simplicity
    }),
    Space: new Track({
        name: 'Space',
        friction: 0.98,
        backgroundColor: '#000011',
        roadColor: '#1a1a3a',
        lineColor: '#00ffcc',
        width: 150,
        segments: cityCircuit // Reuse layout
    })
};

// Check if player crossed finish line
function checkLap(player, track) {
    if(!track || track.segments.length < 2) return;

    // Very simple lap detection:
    // If player crosses the y-axis of the start position while moving right.
    // A robust version would use line-segment intersection between player's old/new pos and the finish line.

    const finishLineX = track.segments[0].x;
    const finishLineY = track.segments[0].y;
    const finishLineWidth = track.width;

    // Check distance to finish line center
    let dist = Math.sqrt(Math.pow(player.x - finishLineX, 2) + Math.pow(player.y - finishLineY, 2));

    if (dist < finishLineWidth / 2) {
        // Player is ON the finish line.
        // Need a simple debounce mechanism to avoid multiple lap counts.
        if (!player._crossedLine) {
            player._crossedLine = true;
            // Inform server
            socket.emit('lapCompleted', currentRoom);
            localLap++;

            if(localLap >= 3) {
                player.finished = true;
            }
        }
    } else {
        // Reset flag when far away
        if (dist > finishLineWidth * 1.5) {
            player._crossedLine = false;
        }
    }
}