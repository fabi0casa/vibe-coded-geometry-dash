/**
 * NEON DASH: ELIAS' WRATH
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Configuration ---
const CONFIG = {
    GRAVITY: 0.01,
    JUMP_FORCE: -14,
    FORWARD_SPEED: 7,
    GROUND_Y: 450,
    PLAYER_SIZE: 40,
    COLORS: {
        player: '#00f2ff',
        spike: '#ff00ea',
        block: '#ffffff',
        ground: '#1a1a2e',
        pad: '#ffff00',
        portal: '#ffaa00',
        elias: '#ff0000',
        egg: '#ffffff'
    }
};

// --- Game State ---
let state = 'MENU';
let currentLevelIdx = 0;
let unlockedLevels = parseInt(localStorage.getItem('neonDashUnlocked')) || 1;
let animationId;
let player;
let obstacles = [];
let particles = [];
let cameraX = 0;
let progress = 0;
let shakeAmount = 0;
let gravityDir = 1; // 1 for normal, -1 for flipped
let boss = null;

const LEVELS = [
    { name: 'The Spark', length: 5000, color: '#1a1a2e', type: 'NORMAL' },
    { name: 'Upside Down', length: 7000, color: '#2e1a1a', type: 'PORTALS' },
    { name: 'BOSS: ELIAS', length: 10000, color: '#1a2e1a', type: 'BOSS' }
];

// --- Classes ---

class Particle {
    constructor(x, y, color) {
        this.x = x; this.y = y;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.life = 1.0;
        this.color = color;
        this.size = Math.random() * 5 + 2;
    }
    update() { this.x += this.vx; this.y += this.vy; this.life -= 0.02; }
    draw() {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - cameraX, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class Player {
    constructor() { this.reset(); }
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
            this.vy = CONFIG.JUMP_FORCE * gravityDir;
            this.isGrounded = false;
        }
    }
    update() {
        this.x += CONFIG.FORWARD_SPEED;
        this.vy += CONFIG.GRAVITY * gravityDir;
        this.y += this.vy;

        // Floor/Ceiling collisions
        const floorY = gravityDir === 1 ? CONFIG.GROUND_Y : 50;
        const ceilY = gravityDir === 1 ? 50 : CONFIG.GROUND_Y;

        if (gravityDir === 1 && this.y + CONFIG.PLAYER_SIZE >= floorY) {
            this.y = floorY - CONFIG.PLAYER_SIZE; this.vy = 0; this.isGrounded = true; this.rotation = 0;
        } else if (gravityDir === -1 && this.y <= floorY) {
            this.y = floorY; this.vy = 0; this.isGrounded = true; this.rotation = 0;
        } else {
            this.rotation += 0.15 * gravityDir;
            this.isGrounded = false;
        }

        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 10) this.trail.shift();
    }
    draw() {
        this.trail.forEach((p, i) => {
            ctx.fillStyle = `rgba(0, 242, 255, ${i / 20})`;
            ctx.fillRect(p.x - cameraX, p.y, CONFIG.PLAYER_SIZE, CONFIG.PLAYER_SIZE);
        });
        ctx.save();
        ctx.translate(this.x - cameraX + CONFIG.PLAYER_SIZE / 2, this.y + CONFIG.PLAYER_SIZE / 2);
        ctx.rotate(this.rotation);
        ctx.shadowBlur = 15; ctx.shadowColor = CONFIG.COLORS.player;
        ctx.fillStyle = CONFIG.COLORS.player;
        ctx.fillRect(-CONFIG.PLAYER_SIZE / 2, -CONFIG.PLAYER_SIZE / 2, CONFIG.PLAYER_SIZE, CONFIG.PLAYER_SIZE);
        ctx.restore();
    }
}

class Obstacle {
    constructor(x, y, type) {
        this.x = x; this.y = y; this.type = type;
        this.w = 40; this.h = 40;
    }
    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        if (this.type === 'SPIKE') {
            ctx.fillStyle = CONFIG.COLORS.spike; ctx.shadowColor = CONFIG.COLORS.spike;
            ctx.beginPath();
            ctx.moveTo(this.x - cameraX, this.y + this.h);
            ctx.lineTo(this.x - cameraX + this.w / 2, this.y);
            ctx.lineTo(this.x - cameraX + this.w, this.y + this.h);
            ctx.fill();
        } else if (this.type === 'PAD') {
            ctx.fillStyle = CONFIG.COLORS.pad; ctx.shadowColor = CONFIG.COLORS.pad;
            ctx.fillRect(this.x - cameraX, this.y + this.h - 10, this.w, 10);
        } else if (this.type === 'PORTAL') {
            ctx.fillStyle = CONFIG.COLORS.portal; ctx.shadowColor = CONFIG.COLORS.portal;
            ctx.fillRect(this.x - cameraX, this.y, 20, 100);
        } else {
            ctx.fillStyle = CONFIG.COLORS.block; ctx.shadowColor = CONFIG.COLORS.block;
            ctx.fillRect(this.x - cameraX, this.y, this.w, this.h);
        }
        ctx.restore();
    }
    checkCollision(p) {
        const ps = CONFIG.PLAYER_SIZE;
        if (p.x + ps > this.x && p.x < this.x + this.w && p.y + ps > this.y && p.y < this.y + this.h) {
            if (this.type === 'SPIKE') return 'DEATH';
            if (this.type === 'PAD') { p.vy = CONFIG.JUMP_FORCE * 1.5 * gravityDir; return 'PAD'; }
            if (this.type === 'PORTAL') { gravityDir *= -1; this.type = 'USED'; return 'PORTAL'; }
            if (p.x + ps - 10 < this.x) return 'DEATH';
            return 'LAND';
        }
        return false;
    }
}

class Elias {
    constructor() {
        this.x = 800; this.y = 200;
        this.targetY = 200;
        this.timer = 0;
        this.dialogueIdx = 0;
        this.dialogues = [
            "Meu nome é Elias...",
            "ENTÃO!!!",
            "FAÇAM MEUS OVOS!"
        ];
    }
    update(playerX) {
        this.x = playerX + 600;
        this.y += (this.targetY - this.y) * 0.05;
        this.timer++;
        
        if (this.timer % 120 === 0) {
            this.targetY = 100 + Math.random() * 300;
            if (this.dialogueIdx < this.dialogues.length) {
                showDialogue(this.dialogues[this.dialogueIdx++]);
            }
            if (this.dialogueIdx >= 3) this.shoot();
        }
    }
    shoot() {
        obstacles.push(new Obstacle(this.x, this.y + 20, 'SPIKE')); // Elias' Eggs are just spikes for now
    }
    draw() {
        ctx.save();
        ctx.shadowBlur = 30; ctx.shadowColor = 'red';
        ctx.fillStyle = 'red';
        ctx.fillRect(this.x - cameraX, this.y, 80, 80);
        ctx.fillStyle = 'white';
        ctx.fillRect(this.x - cameraX + 15, this.y + 20, 15, 15);
        ctx.fillRect(this.x - cameraX + 50, this.y + 20, 15, 15);
        ctx.restore();
    }
}

// --- Logic ---

function selectLevel(idx) {
    if (idx + 1 > unlockedLevels) return;
    currentLevelIdx = idx;
    startGame();
}

function generateLevel() {
    obstacles = [];
    gravityDir = 1;
    const level = LEVELS[currentLevelIdx];
    let x = 800;
    while (x < level.length - 1000) {
        const r = Math.random();
        if (r < 0.3) obstacles.push(new Obstacle(x, CONFIG.GROUND_Y - 40, 'SPIKE'));
        else if (r < 0.5) obstacles.push(new Obstacle(x, CONFIG.GROUND_Y - 40, 'BLOCK'));
        else if (r < 0.6 && level.type !== 'NORMAL') obstacles.push(new Obstacle(x, CONFIG.GROUND_Y - 40, 'PAD'));
        else if (r < 0.7 && level.type === 'PORTALS') obstacles.push(new Obstacle(x, CONFIG.GROUND_Y - 100, 'PORTAL'));
        x += 400 + Math.random() * 300;
    }
    boss = level.type === 'BOSS' ? new Elias() : null;
}

function update() {
    if (state !== 'PLAYING') return;
    player.update();
    cameraX = player.x - 200;
    if (boss) boss.update(player.x);
    
    progress = Math.min(100, Math.floor((player.x / LEVELS[currentLevelIdx].length) * 100));
    document.getElementById('progress-bar').style.width = `${progress}%`;

    for (let obs of obstacles) {
        if (obs.x < cameraX - 100) continue;
        const col = obs.checkCollision(player);
        if (col === 'DEATH') return gameOver();
    }

    if (player.x >= LEVELS[currentLevelIdx].length) return gameWin();
    render();
    animationId = requestAnimationFrame(update);
}

function render() {
    ctx.fillStyle = LEVELS[currentLevelIdx].color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, CONFIG.GROUND_Y, canvas.width, 2);
    ctx.fillRect(0, 50, canvas.width, 2);
    obstacles.forEach(o => o.draw());
    if (boss) boss.draw();
    player.draw();
}

function showDialogue(text) {
    const el = document.getElementById('boss-dialogue');
    el.innerText = text;
    el.style.display = 'block';
    setTimeout(() => el.style.display = 'none', 2000);
}

function startGame() {
    state = 'PLAYING';
    player = new Player();
    generateLevel();
    document.querySelectorAll('.overlay').forEach(e => e.classList.add('hidden'));
    document.getElementById('hud').classList.remove('hidden');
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
    if (currentLevelIdx + 1 === unlockedLevels && unlockedLevels < 3) {
        unlockedLevels++;
        localStorage.setItem('neonDashUnlocked', unlockedLevels);
    }
    document.getElementById('win').classList.remove('hidden');
    document.getElementById('win-text').innerText = currentLevelIdx === 2 ? "ELIAS DEFEATED!" : "Level Clear!";
    cancelAnimationFrame(animationId);
}

function showMenu() {
    location.reload(); // Simplest way to reset state
}

function nextLevel() {
    if (currentLevelIdx < 2) {
        currentLevelIdx++;
        startGame();
    } else {
        showMenu();
    }
}

// Init
canvas.width = 1200; canvas.height = 600;
window.addEventListener('keydown', e => { if (e.code === 'Space') player.jump(); });
canvas.addEventListener('mousedown', () => player.jump());
if (unlockedLevels >= 2) document.getElementById('card-1').classList.remove('locked');
if (unlockedLevels >= 3) document.getElementById('card-2').classList.remove('locked');
