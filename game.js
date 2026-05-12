/**
 * NEON DASH: ANIQUILAÇÃO TOTAL
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CONFIG = {
    GRAVITY: 0.8,
    JUMP_FORCE: -18,
    FORWARD_SPEED: 8,
    PLAYER_SIZE: 40,
    COLORS: {
        player: '#00f2ff',
        spike: '#ff00ea',
        block: '#ffffff',
        pad: '#ffff00',
        portal: '#ffaa00',
        elias: '#ff0000',
        bullet: '#00f2ff'
    }
};

let state = 'MENU';
let currentLevelIdx = 0;
let unlockedLevels = parseInt(localStorage.getItem('neonDashUnlocked')) || 1;
let animationId, player, obstacles = [], bullets = [], particles = [], boss = null;
let cameraX = 0, progress = 0, shakeAmount = 0, gravityDir = 1;

const LEVELS = Array.from({ length: 10 }, (_, i) => ({
    name: `Phase ${i + 1}`,
    length: 5000 + i * 2000,
    color: `hsl(${i * 36}, 50%, 10%)`,
    difficulty: i + 1,
    hasBoss: i >= 4 // Elias starts appearing at Level 5
}));

class Particle {
    constructor(x, y, color, size = 5) {
        this.x = x; this.y = y; this.color = color;
        this.vx = (Math.random() - 0.5) * 15;
        this.vy = (Math.random() - 0.5) * 15;
        this.life = 1.0;
        this.size = Math.random() * size + 2;
    }
    update() { this.x += this.vx; this.y += this.vy; this.life -= 0.02; }
    draw() {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - cameraX, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class Bullet {
    constructor(x, y) {
        this.x = x; this.y = y;
        this.vx = 15;
    }
    update() { this.x += this.vx; }
    draw() {
        ctx.shadowBlur = 10; ctx.shadowColor = CONFIG.COLORS.bullet;
        ctx.fillStyle = CONFIG.COLORS.bullet;
        ctx.fillRect(this.x - cameraX, this.y, 15, 5);
    }
}

class Player {
    constructor() { this.reset(); }
    reset() {
        this.x = 100;
        this.y = canvas.height - 150 - CONFIG.PLAYER_SIZE;
        this.vy = 0; this.rotation = 0; this.isGrounded = true; this.trail = [];
    }
    jump() {
        if (this.isGrounded) { this.vy = CONFIG.JUMP_FORCE * gravityDir; this.isGrounded = false; }
    }
    shoot() { bullets.push(new Bullet(this.x + CONFIG.PLAYER_SIZE, this.y + CONFIG.PLAYER_SIZE / 2)); }
    update() {
        this.x += CONFIG.FORWARD_SPEED;
        this.vy += CONFIG.GRAVITY * gravityDir;
        this.y += this.vy;

        const groundY = canvas.height - 150;
        const ceilY = 100;

        if (gravityDir === 1 && this.y + CONFIG.PLAYER_SIZE >= groundY) {
            this.y = groundY - CONFIG.PLAYER_SIZE; this.vy = 0; this.isGrounded = true; this.rotation = 0;
        } else if (gravityDir === -1 && this.y <= ceilY) {
            this.y = ceilY; this.vy = 0; this.isGrounded = true; this.rotation = 0;
        } else {
            this.rotation += 0.2 * gravityDir;
            this.isGrounded = false;
        }
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 12) this.trail.shift();
    }
    draw() {
        this.trail.forEach((p, i) => {
            ctx.fillStyle = `rgba(0, 242, 255, ${i / 30})`;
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
        this.visible = true;
        if (type === 'GHOST') this.visible = false;
    }
    draw() {
        if (!this.visible && Math.random() > 0.05) return;
        ctx.save();
        ctx.shadowBlur = 10;
        if (this.type === 'SPIKE' || this.type === 'GHOST') {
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
            ctx.fillRect(this.x - cameraX, this.y, 20, 150);
        } else {
            ctx.fillStyle = CONFIG.COLORS.block; ctx.shadowColor = CONFIG.COLORS.block;
            ctx.fillRect(this.x - cameraX, this.y, this.w, this.h);
        }
        ctx.restore();
    }
    checkCollision(p) {
        const ps = CONFIG.PLAYER_SIZE;
        if (p.x + ps > this.x && p.x < this.x + this.w && p.y + ps > this.y && p.y < this.y + this.h) {
            if (this.type === 'SPIKE' || this.type === 'GHOST') return 'DEATH';
            if (this.type === 'PAD') { p.vy = CONFIG.JUMP_FORCE * 1.6 * gravityDir; return 'PAD'; }
            if (this.type === 'PORTAL') { gravityDir *= -1; this.type = 'USED'; return 'PORTAL'; }
            if (p.x + ps - 10 < this.x) return 'DEATH';
            p.y = gravityDir === 1 ? this.y - ps : this.y + this.h;
            p.vy = 0; p.isGrounded = true; return 'LAND';
        }
        return false;
    }
}

class Elias {
    constructor() {
        this.x = 0; this.y = 200;
        this.hp = 100;
        this.maxHp = 100;
        this.targetY = 200;
        this.timer = 0;
        this.isDead = false;
        document.getElementById('boss-health-container').style.display = 'block';
    }
    update(playerX) {
        if (this.isDead) return;
        this.x = playerX + canvas.width * 0.6;
        this.y += (this.targetY - this.y) * 0.04;
        this.timer++;

        if (this.timer % 100 === 0) this.targetY = Math.random() * (canvas.height - 300) + 100;
        if (this.timer % 60 === 0) this.shoot();
        if (this.timer % 400 === 0) triggerScare();

        // Hit by bullets
        bullets.forEach((b, i) => {
            if (b.x > this.x && b.x < this.x + 100 && b.y > this.y && b.y < this.y + 100) {
                this.hp -= 5;
                bullets.splice(i, 1);
                shakeAmount = 10;
                createExplosion(this.x + 50, this.y + 50, 'white', 10);
            }
        });

        if (this.hp <= 0) this.die();
        document.getElementById('boss-health-bar').style.width = `${(this.hp / this.maxHp) * 100}%`;
    }
    shoot() {
        const type = Math.random() > 0.5 ? 'SPIKE' : 'GHOST';
        obstacles.push(new Obstacle(this.x, this.y + 30, type));
    }
    die() {
        this.isDead = true;
        createExplosion(this.x + 50, this.y + 50, 'red', 100);
        document.getElementById('boss-health-container').style.display = 'none';
        shakeAmount = 50;
    }
    draw() {
        if (this.isDead) return;
        ctx.save();
        ctx.shadowBlur = 50; ctx.shadowColor = 'red';
        ctx.fillStyle = 'red';
        ctx.fillRect(this.x - cameraX, this.y, 100, 100);
        // Face
        ctx.fillStyle = 'white';
        ctx.fillRect(this.x - cameraX + 20, this.y + 30, 20, 20);
        ctx.fillRect(this.x - cameraX + 60, this.y + 30, 20, 20);
        ctx.fillStyle = 'black';
        ctx.fillRect(this.x - cameraX + 25, this.y + 35, 10, 10);
        ctx.fillRect(this.x - cameraX + 65, this.y + 35, 10, 10);
        ctx.restore();
    }
}

// --- Logic ---

function triggerScare() {
    const scare = document.getElementById('scare-layer');
    const glitch = document.getElementById('glitch-overlay');
    scare.style.display = 'block';
    glitch.style.display = 'block';
    shakeAmount = 40;
    setTimeout(() => {
        scare.style.display = 'none';
        glitch.style.display = 'none';
    }, 200);
}

function generateLevel() {
    obstacles = []; bullets = []; particles = [];
    gravityDir = 1;
    const level = LEVELS[currentLevelIdx];
    let x = 1000;
    while (x < level.length - 1000) {
        const r = Math.random();
        const y = gravityDir === 1 ? canvas.height - 150 - 40 : 100;
        
        if (r < 0.2 * level.difficulty) obstacles.push(new Obstacle(x, y, 'SPIKE'));
        else if (r < 0.3 * level.difficulty) {
            obstacles.push(new Obstacle(x, y, 'BLOCK'));
            if (Math.random() > 0.5) obstacles.push(new Obstacle(x + 40, y - 80, 'SPIKE'));
        }
        else if (r < 0.35 * level.difficulty) obstacles.push(new Obstacle(x, y, 'PAD'));
        else if (r < 0.4 * level.difficulty) obstacles.push(new Obstacle(x, y, 'PORTAL'));
        else if (r < 0.45 * level.difficulty) obstacles.push(new Obstacle(x, y, 'GHOST'));

        x += (600 - level.difficulty * 30) + Math.random() * 200;
    }
    boss = level.hasBoss ? new Elias() : null;
}

function update() {
    if (state !== 'PLAYING') return;
    player.update();
    cameraX = player.x - 400;
    if (boss) boss.update(player.x);
    if (shakeAmount > 0) shakeAmount *= 0.9;

    bullets.forEach((b, i) => {
        b.update();
        if (b.x > cameraX + canvas.width + 100) bullets.splice(i, 1);
    });

    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        if (particles[i].life <= 0) particles.splice(i, 1);
    }

    progress = Math.min(100, Math.floor((player.x / LEVELS[currentLevelIdx].length) * 100));
    document.getElementById('progress-bar').style.width = `${progress}%`;

    for (let obs of obstacles) {
        if (obs.x < cameraX - 100) continue;
        if (obs.x > cameraX + canvas.width + 100) break;
        const col = obs.checkCollision(player);
        if (col === 'DEATH') return gameOver();
    }

    if (player.x >= LEVELS[currentLevelIdx].length) return gameWin();
    render();
    animationId = requestAnimationFrame(update);
}

function render() {
    ctx.save();
    if (shakeAmount > 0.5) ctx.translate((Math.random()-0.5)*shakeAmount, (Math.random()-0.5)*shakeAmount);
    
    ctx.fillStyle = LEVELS[currentLevelIdx].color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Limits
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, canvas.height - 150, canvas.width, 5);
    ctx.fillRect(0, 100, canvas.width, 5);

    obstacles.forEach(o => o.draw());
    bullets.forEach(b => b.draw());
    particles.forEach(p => p.draw());
    if (boss) boss.draw();
    player.draw();
    ctx.restore();
}

function createExplosion(x, y, color, count) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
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
    document.getElementById('progress-text').innerText = `Annihilated at: ${progress}%`;
    cancelAnimationFrame(animationId);
}

function gameWin() {
    state = 'WIN';
    if (currentLevelIdx + 1 === unlockedLevels && unlockedLevels < 10) {
        unlockedLevels++;
        localStorage.setItem('neonDashUnlocked', unlockedLevels);
    }
    document.getElementById('win').classList.remove('hidden');
    document.getElementById('win-text').innerText = currentLevelIdx === 9 ? "ELIAS ANNIHILATED. YOU ARE THE MASTER." : `Phase ${currentLevelIdx + 1} Complete.`;
    cancelAnimationFrame(animationId);
}

function showMenu() { location.reload(); }
function nextLevel() {
    if (currentLevelIdx < 9) { currentLevelIdx++; startGame(); }
    else showMenu();
}

function initUI() {
    const grid = document.getElementById('level-grid');
    LEVELS.forEach((l, i) => {
        const card = document.createElement('div');
        card.className = `level-card ${i + 1 > unlockedLevels ? 'locked' : ''}`;
        card.innerHTML = `<h4>${l.name}</h4><p>${l.hasBoss ? 'BOSS' : 'NORMAL'}</p>`;
        card.onclick = () => { if (i < unlockedLevels) { currentLevelIdx = i; startGame(); } };
        grid.appendChild(card);
    });
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (player) player.y = canvas.height - 150 - CONFIG.PLAYER_SIZE;
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', e => {
    if (e.code === 'Space') player.jump();
    if (e.code === 'ShiftLeft' || e.code === 'KeyX') player.shoot();
});
canvas.addEventListener('mousedown', () => player.jump());

resize();
initUI();
