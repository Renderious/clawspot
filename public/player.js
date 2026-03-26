class Player {
    constructor(id, name, color, startX, startY, startAngle) {
        this.id = id;
        this.name = name;
        this.color = color;

        // Physics variables
        this.x = startX;
        this.y = startY;
        this.angle = startAngle; // Radians

        this.velocity = { x: 0, y: 0 };
        this.speed = 0;
        this.maxSpeed = 15;
        this.acceleration = 0.4;
        this.braking = 0.8;
        this.friction = 0.96; // Adjusted by track later
        this.turnSpeed = 0.06;

        // Drift mechanics
        this.drifting = false;
        this.slipAngle = 0;

        // Game state
        this.lap = 0;
        this.finished = false;
        this.currentPowerup = null;

        // Visual properties
        this.width = 20;
        this.length = 40;
    }

    update(input, dt, trackFriction = 1.0) {
        if (this.finished) return;

        // Base friction
        let currentFriction = this.friction * trackFriction;

        // Spinning effect from hazards
        if (this.spinning) {
            this.speed *= 0.9; // Stop moving quickly
            return;
        }

        // Handle Input
        let drivingForce = 0;

        if (input.up) {
            drivingForce = this.acceleration;
        } else if (input.down) {
            drivingForce = -this.braking;
        }

        // Turning
        // Only turn if we are moving
        if (Math.abs(this.speed) > 0.1) {
            let turnMod = (this.speed / this.maxSpeed) * 1.2; // tighter turns at lower speeds, looser at high
            turnMod = Math.max(0.5, turnMod); // min turning

            // Reverse direction turning logic
            let dir = this.speed > 0 ? 1 : -1;

            if (input.left) {
                this.angle -= this.turnSpeed * turnMod * dir;
            }
            if (input.right) {
                this.angle += this.turnSpeed * turnMod * dir;
            }
        }

        // Drifting (Spacebar)
        if (input.drift && Math.abs(this.speed) > 5) {
            this.drifting = true;
            currentFriction *= 0.98; // slightly less friction while drifting
            this.turnSpeed = 0.08; // sharper turns
        } else {
            this.drifting = false;
            this.turnSpeed = 0.05; // normal turn
        }

        // Calculate velocity vector based on angle and driving force
        // To simulate slip/drift, we calculate forward vector and current velocity vector
        let forwardX = Math.cos(this.angle);
        let forwardY = Math.sin(this.angle);

        // Apply acceleration in forward direction
        this.velocity.x += forwardX * drivingForce;
        this.velocity.y += forwardY * drivingForce;

        // Apply friction
        this.velocity.x *= currentFriction;
        this.velocity.y *= currentFriction;

        // Simulate lateral friction (grip)
        // If not drifting, kill lateral velocity quickly to simulate tire grip
        let grip = this.drifting ? 0.85 : 0.92; // How much of lateral velocity is kept

        // Project velocity onto forward and lateral vectors
        let dotForward = this.velocity.x * forwardX + this.velocity.y * forwardY;
        let lateralX = this.velocity.x - dotForward * forwardX;
        let lateralY = this.velocity.y - dotForward * forwardY;

        // Reduce lateral velocity to simulate tire grip
        lateralX *= grip;
        lateralY *= grip;

        // Recombine velocity
        this.velocity.x = (forwardX * dotForward) + lateralX;
        this.velocity.y = (forwardY * dotForward) + lateralY;

        // Cap speed
        this.speed = Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);
        if (this.speed > this.maxSpeed) {
            let ratio = this.maxSpeed / this.speed;
            this.velocity.x *= ratio;
            this.velocity.y *= ratio;
            this.speed = this.maxSpeed;
        }

        // If speed is very low, stop completely to avoid micro-sliding
        if (this.speed < 0.1 && drivingForce === 0) {
            this.velocity.x = 0;
            this.velocity.y = 0;
            this.speed = 0;
        }

        // Update position
        this.x += this.velocity.x;
        this.y += this.velocity.y;

        // Normalize angle to 0-2PI for easier calculations later
        this.angle = this.angle % (Math.PI * 2);
        if (this.angle < 0) this.angle += Math.PI * 2;
    }

    draw(ctx, isLocalPlayer = false) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Draw car body
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.length / 2, -this.width / 2, this.length, this.width);

        // Draw roof/window
        ctx.fillStyle = '#111';
        ctx.fillRect(-this.length / 4, -this.width / 2 + 2, this.length / 2, this.width - 4);

        // Draw headlights
        ctx.fillStyle = 'yellow';
        ctx.fillRect(this.length / 2 - 4, -this.width / 2 + 2, 4, 4);
        ctx.fillRect(this.length / 2 - 4, this.width / 2 - 6, 4, 4);

        ctx.restore();

        // Draw name above car
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.fillStyle = isLocalPlayer ? '#fff' : '#aaa';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, 0, -25);
        ctx.restore();
    }
}

// For Node.js (if we eventually share code, though currently client-side only)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Player;
}