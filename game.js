/**
 * NEON DASH - A Rhythm-based Platformer
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Configuration ---
const CONFIG = {
    GRAVITY: 0.8,
    JUMP_FORCE: -14,
    FORWARD_SPEED: 7,
    GROUND_Y: 450,
    PLAYER_SIZE: 40,
    LEVEL_LENGTH: 15000, // Total X distance to win
    COLORS: {
        player: '#00f2ff',
        spike: '#ff00ea',
        block: '#ffffff',
        ground: '#1a1a2e',
        trail: 'rgba(0, 242, 255, 0.3)'
    }   
};

// --- Game State ---
let state = 'MENU';
let animationId;
let player;
let obstacles = [];
let particles = [];
let cameraX = 0;
let progress = 0;
let shakeAmount = 0;

// --- Classes ---

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.life = 1.0;
        this.color = color;
        this.size = Math.random() * 5 + 2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= 0.02;
    }

    draw() {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - cameraX, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class Player {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = 100;
        this.y = CONFIG.GROUND_Y - CONFIG.PLAYER_SIZE;
        this.vy = 0;
        this.rotation = 0;
        this.isGrounded = true;
        this.trail = [];
    }

    jump() {
        if (this.isGrounded) {
            this.vy = CONFIG.JUMP_FORCE;
            this.isGrounded = false;
        }
    }

    update() {
        // Horizontal movement
        this.x += CONFIG.FORWARD_SPEED;

        // Physics
        this.vy += CONFIG.GRAVITY;
        this.y += this.vy;

        // Ground collision
        if (this.y + CONFIG.PLAYER_SIZE >= CONFIG.GROUND_Y) {
            this.y = CONFIG.GROUND_Y - CONFIG.PLAYER_SIZE;
            this.vy = 0;
            this.isGrounded = true;
            this.rotation = 0;
        } else {
            // Rotation in air
            this.rotation += 0.15;
        }

        // Trail
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 10) this.trail.shift();
    }

    draw() {
        // Draw Trail
        ctx.fillStyle = CONFIG.COLORS.trail;
        this.trail.forEach((p, i) => {
            const size = (CONFIG.PLAYER_SIZE * (i / 10));
            ctx.fillRect(p.x - cameraX + (CONFIG.PLAYER_SIZE - size) / 2, p.y + (CONFIG.PLAYER_SIZE - size) / 2, size, size);
        });

        // Draw Player
        ctx.save();
        ctx.translate(this.x - cameraX + CONFIG.PLAYER_SIZE / 2, this.y + CONFIG.PLAYER_SIZE / 2);
        ctx.rotate(this.rotation);
        
        // Neon Glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = CONFIG.COLORS.player;
        ctx.fillStyle = CONFIG.COLORS.player;
        ctx.fillRect(-CONFIG.PLAYER_SIZE / 2, -CONFIG.PLAYER_SIZE / 2, CONFIG.PLAYER_SIZE, CONFIG.PLAYER_SIZE);
        
        // Inner detail
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.strokeRect(-CONFIG.PLAYER_SIZE / 2 + 5, -CONFIG.PLAYER_SIZE / 2 + 5, CONFIG.PLAYER_SIZE - 10, CONFIG.PLAYER_SIZE - 10);
        
        ctx.restore();
    }
}

class Obstacle {
    constructor(x, type) {
        this.x = x;
        this.type = type; // 'SPIKE' or 'BLOCK'
        this.w = 40;
        this.h = type === 'SPIKE' ? 40 : 40;
        this.y = CONFIG.GROUND_Y - this.h;
    }

    draw() {
        ctx.save();
        if (this.type === 'SPIKE') {
            ctx.shadowBlur = 10;
            ctx.shadowColor = CONFIG.COLORS.spike;
            ctx.fillStyle = CONFIG.COLORS.spike;
            ctx.beginPath();
            ctx.moveTo(this.x - cameraX, this.y + this.h);
            ctx.lineTo(this.x - cameraX + this.w / 2, this.y);
            ctx.lineTo(this.x - cameraX + this.w, this.y + this.h);
            ctx.fill();
        } else {
            ctx.shadowBlur = 5;
            ctx.shadowColor = CONFIG.COLORS.block;
            ctx.fillStyle = CONFIG.COLORS.block;
            ctx.fillRect(this.x - cameraX, this.y, this.w, this.h);
            ctx.strokeStyle = '#333';
            ctx.strokeRect(this.x - cameraX, this.y, this.w, this.h);
        }
        ctx.restore();
    }

    checkCollision(p) {
        const px = p.x;
        const py = p.y;
        const ps = CONFIG.PLAYER_SIZE;

        if (this.type === 'SPIKE') {
            // Simplified spike collision (rect-rect for robustness)
            // Making it slightly smaller for "fairness"
            const padding = 8;
            const hit = (px + ps - padding > this.x && 
                         px + padding < this.x + this.w && 
                         py + ps - padding > this.y && 
                         py + padding < this.y + this.h);
            return hit ? 'DEATH' : false;
        } else {
            // Block collision
            if (px + ps > this.x && px < this.x + this.w && py + ps > this.y && py < this.y + this.h) {
                // If hitting the side -> Death
                if (px + ps - 10 < this.x) return 'DEATH';
                // If hitting from top -> Land
                if (py + ps - 15 < this.y) {
                    p.y = this.y - ps;
                    p.vy = 0;
                    p.isGrounded = true;
                    p.rotation = 0;
                    return 'LANDED';
                }
                return 'DEATH';
            }
        }
        return false;
    }
}

// --- Level Generation ---
function generateLevel() {
    obstacles = [];
    // Start obstacles after 800px
    let currentX = 800;
    
    // Level Design Logic
    while (currentX < CONFIG.LEVEL_LENGTH - 1000) {
        const rand = Math.random();
        
        if (rand < 0.4) {
            // Single spike
            obstacles.push(new Obstacle(currentX, 'SPIKE'));
            currentX += 400 + Math.random() * 200;
        } else if (rand < 0.7) {
            // Triple spike
            obstacles.push(new Obstacle(currentX, 'SPIKE'));
            obstacles.push(new Obstacle(currentX + 45, 'SPIKE'));
            obstacles.push(new Obstacle(currentX + 90, 'SPIKE'));
            currentX += 600 + Math.random() * 200;
        } else {
            // Block jump
            obstacles.push(new Obstacle(currentX, 'BLOCK'));
            obstacles.push(new Obstacle(currentX + 40, 'BLOCK'));
            currentX += 500 + Math.random() * 300;
        }
    }
}

// --- Game Loop ---

function update() {
    if (state !== 'PLAYING') {
        if (state === 'GAMEOVER') {
            updateParticles();
            render();
            animationId = requestAnimationFrame(update);
        }
        return;
    }

    player.update();
    cameraX = player.x - 200;
    
    // Camera shake decay
    if (shakeAmount > 0) shakeAmount *= 0.9;

    // Update particles
    updateParticles();

    // Update progress
    progress = Math.min(100, Math.floor((player.x / CONFIG.LEVEL_LENGTH) * 100));
    document.getElementById('progress-bar').style.width = `${progress}%`;

    // Collision detection
    for (let obs of obstacles) {
        if (obs.x < cameraX - 100) continue;
        if (obs.x > cameraX + canvas.width + 100) break;

        const collision = obs.checkCollision(player);
        if (collision === 'DEATH') {
            createExplosion(player.x, player.y);
            gameOver();
            return;
        }
    }

    // Win check
    if (player.x >= CONFIG.LEVEL_LENGTH) {
        gameWin();
        return;
    }

    render();
    animationId = requestAnimationFrame(update);
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        if (particles[i].life <= 0) particles.splice(i, 1);
    }
}

function createExplosion(x, y) {
    shakeAmount = 20;
    for (let i = 0; i < 30; i++) {
        particles.push(new Particle(x + CONFIG.PLAYER_SIZE/2, y + CONFIG.PLAYER_SIZE/2, CONFIG.COLORS.player));
    }
}

function render() {
    ctx.save();
    
    // Apply Shake
    if (shakeAmount > 0.5) {
        ctx.translate((Math.random() - 0.5) * shakeAmount, (Math.random() - 0.5) * shakeAmount);
    }

    // Clear
    ctx.fillStyle = CONFIG.COLORS.ground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw Parallax Stars/Dots
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    for (let i = 0; i < 50; i++) {
        const x = (i * 250 - cameraX * 0.2) % canvas.width;
        const y = (i * 137) % CONFIG.GROUND_Y;
        ctx.fillRect(x < 0 ? x + canvas.width : x, y, 2, 2);
    }
    
    // Draw Ground
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, CONFIG.GROUND_Y, canvas.width, canvas.height - CONFIG.GROUND_Y);
    ctx.strokeStyle = CONFIG.COLORS.player;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.GROUND_Y);
    ctx.lineTo(canvas.width, CONFIG.GROUND_Y);
    ctx.stroke();

    // Draw Obstacles
    obstacles.forEach(obs => {
        if (obs.x > cameraX - 100 && obs.x < cameraX + canvas.width + 100) {
            obs.draw();
        }
    });

    // Draw Particles
    particles.forEach(p => p.draw());

    // Draw Player
    if (state === 'PLAYING') {
        player.draw();
    }
    
    ctx.restore();
}

// --- UI & Controls ---

function init() {
    // Setup Canvas
    resize();
    window.addEventListener('resize', resize);

    player = new Player();
    
    // Event Listeners
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') handleInput();
    });
    canvas.addEventListener('mousedown', handleInput);
    
    document.getElementById('start-btn').onclick = startGame;
    document.getElementById('retry-btn').onclick = startGame;
    document.getElementById('play-again-btn').onclick = startGame;
}

function handleInput() {
    if (state === 'PLAYING') {
        player.jump();
    }
}

function resize() {
    const container = document.getElementById('game-container');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
}

function startGame() {
    state = 'PLAYING';
    player.reset();
    particles = [];
    shakeAmount = 0;
    cameraX = 0;
    progress = 0;
    generateLevel();
    
    // UI
    document.querySelectorAll('.overlay').forEach(el => el.classList.add('hidden'));
    document.getElementById('hud').classList.remove('hidden');
    
    if (animationId) cancelAnimationFrame(animationId);
    update();
}

function gameOver() {
    state = 'GAMEOVER';
    document.getElementById('game-over').classList.remove('hidden');
    document.getElementById('progress-text').innerText = `Progress: ${progress}%`;
    cancelAnimationFrame(animationId);
}

function gameWin() {
    state = 'WIN';
    document.getElementById('win').classList.remove('hidden');
    cancelAnimationFrame(animationId);
}

// Boot
init();
