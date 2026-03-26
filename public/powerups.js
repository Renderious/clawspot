// Powerup types and visuals
const PowerupAssets = {
    'boost': { color: '#ffaa00', text: 'B', draw: drawBoost },
    'shield': { color: '#00aaff', text: 'S', draw: drawShield },
    'missile': { color: '#ff0000', text: 'M', draw: drawMissile },
    'oil': { color: '#333333', text: 'O', draw: drawOil }
};

function drawBoost(ctx, x, y) {
    ctx.fillStyle = '#ffaa00';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '16px bold sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', x, y);
}

function drawShield(ctx, x, y) {
    ctx.fillStyle = '#00aaff';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('S', x, y);
}

function drawMissile(ctx, x, y) {
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('M', x, y);
}

function drawOil(ctx, x, y) {
    ctx.fillStyle = '#333333';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('O', x, y);
}

// Client-side powerup collection check
function checkPowerups(player, powerupsList) {
    for (let i = 0; i < powerupsList.length; i++) {
        let p = powerupsList[i];
        if (p.x && p.y) { // ensure it's spawned properly
            let dx = player.x - p.x;
            let dy = player.y - p.y;
            let dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < 25) { // collision radius
                if (p.type === 'oil' || p.type === 'missile') {
                    if (!player.shieldActive && !player.spinning) {
                        // Apply hazard effect
                        player.spinning = true;
                        player.velocity.x *= 0.1;
                        player.velocity.y *= 0.1;
                        if (typeof playCrashSound === 'function') playCrashSound();

                        // Spin animation
                        let spins = 0;
                        let spinInterval = setInterval(() => {
                            player.angle += 0.5;
                            spins++;
                            if (spins > 20) {
                                clearInterval(spinInterval);
                                player.spinning = false;
                            }
                        }, 50);

                        // Remove hazard locally
                        powerupsList.splice(i, 1);
                        i--;
                    }
                } else if (!player.currentPowerup) {
                    player.currentPowerup = p.type;

                    // Update UI
                    const pSlot = document.getElementById('current-powerup');
                    if(pSlot) {
                        pSlot.innerText = p.type.toUpperCase();
                        pSlot.style.backgroundColor = PowerupAssets[p.type].color;
                    }

                    // Audio
                    if (typeof playPowerupSound === 'function') {
                        playPowerupSound();
                    }

                    // Notify server to remove for everyone
                    socket.emit('powerupCollected', currentRoom, p.id);
                    break;
                }
            }
        }
    }
}

// Applying effects
function usePowerup(player) {
    if (!player.currentPowerup) return;

    const type = player.currentPowerup;
    player.currentPowerup = null;

    // Update UI
    const pSlot = document.getElementById('current-powerup');
    if(pSlot) {
        pSlot.innerText = 'NONE';
        pSlot.style.backgroundColor = 'rgba(0,0,0,0.5)';
    }

    // Apply immediate local effect or emit to server for global effects
    switch(type) {
        case 'boost':
            player.velocity.x += Math.cos(player.angle) * 15;
            player.velocity.y += Math.sin(player.angle) * 15;
            break;
        case 'shield':
            player.shieldActive = true;
            setTimeout(() => { player.shieldActive = false; }, 5000); // 5 sec shield
            break;
        case 'missile':
            // Simple implementation: send a hazard to server to spawn in front
            socket.emit('usePowerup', currentRoom, 'missile', {
                x: player.x + Math.cos(player.angle) * 50,
                y: player.y + Math.sin(player.angle) * 50,
                angle: player.angle
            });
            break;
        case 'oil':
            socket.emit('usePowerup', currentRoom, 'oil', {
                x: player.x - Math.cos(player.angle) * 50,
                y: player.y - Math.sin(player.angle) * 50
            });
            break;
    }
}

// Draw active effects on player (called from game.js ideally, but can hook in)
function drawPlayerEffects(ctx, player) {
    if (player.shieldActive) {
        ctx.strokeStyle = '#00aaff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 30, 0, Math.PI * 2);
        ctx.stroke();
    }
}

// Export for module loader if needed
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PowerupAssets, usePowerup };
}