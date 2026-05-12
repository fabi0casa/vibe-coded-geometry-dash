/**
 * NEON DASH: ANIQUILAÇÃO TOTAL - ULTIMATE EDITION
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CONFIG = {
    GRAVITY: 0.8,
    JUMP_FORCE: -14,
    FORWARD_SPEED: 8.5,
    PLAYER_SIZE: 40,
    COLORS: {
        player: '#00f2ff',
        spike: '#ff00ea',
        block: '#ffffff',
        pad: '#ffff00',
        portal: '#ffaa00',
        elias: '#ff0000',
        bullet: '#00f2ff',
        bomb: '#ff5500',
        laser: 'rgba(255, 0, 0, 0.5)'
    }
};

let state = 'MENU';
let currentLevelIdx = 0;
let unlockedLevels = parseInt(localStorage.getItem('neonDashUnlocked')) || 1;
let animationId, player, obstacles = [], bullets = [], particles = [], boss = null;
let cameraX = 0, progress = 0, shakeAmount = 0, gravityDir = 1;

const LEVELS = Array.from({ length: 10 }, (_, i) => ({
    name: `Obsession ${i + 1}`,
    length: 8000 + i * 5000, // Much longer levels
    color: `hsl(${i * 40}, 60%, 8%)`,
    difficulty: i + 1,
    hasBoss: i >= 4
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
    constructor(x, y, vx = 18, vy = 0, color = CONFIG.COLORS.bullet) {
        this.x = x; this.y = y;
        this.vx = vx; this.vy = vy;
        this.color = color;
    }
    update() { this.x += this.vx; this.y += this.vy; }
    draw() {
        ctx.shadowBlur = 10; ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - cameraX, this.y, 15, 6);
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
        if (true) { this.vy = CONFIG.JUMP_FORCE * gravityDir; this.isGrounded = false; }
    }
    shoot() { bullets.push(new Bullet(this.x + CONFIG.PLAYER_SIZE, this.y + CONFIG.PLAYER_SIZE / 2)); }
    update() {
        this.x += CONFIG.FORWARD_SPEED + (currentLevelIdx * 0.2);
        this.vy += CONFIG.GRAVITY * gravityDir;
        this.y += this.vy;

        const groundY = canvas.height - 150;
        const ceilY = 100;

        if (gravityDir === 1 && this.y + CONFIG.PLAYER_SIZE >= groundY) {
            this.y = groundY - CONFIG.PLAYER_SIZE; this.vy = 0; this.isGrounded = true; this.rotation = 0;
        } else if (gravityDir === -1 && this.y <= ceilY) {
            this.y = ceilY; this.vy = 0; this.isGrounded = true; this.rotation = 0;
        } else {
            this.rotation += 0.25 * gravityDir;
            this.isGrounded = false;
        }
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 15) this.trail.shift();
    }
    draw() {
        this.trail.forEach((p, i) => {
            ctx.fillStyle = `rgba(0, 242, 255, ${i / 40})`;
            ctx.fillRect(p.x - cameraX, p.y, CONFIG.PLAYER_SIZE, CONFIG.PLAYER_SIZE);
        });
        ctx.save();
        ctx.translate(this.x - cameraX + CONFIG.PLAYER_SIZE / 2, this.y + CONFIG.PLAYER_SIZE / 2);
        ctx.rotate(this.rotation);
        ctx.shadowBlur = 20; ctx.shadowColor = CONFIG.COLORS.player;
        ctx.fillStyle = CONFIG.COLORS.player;
        ctx.fillRect(-CONFIG.PLAYER_SIZE / 2, -CONFIG.PLAYER_SIZE / 2, CONFIG.PLAYER_SIZE, CONFIG.PLAYER_SIZE);
        ctx.restore();
    }
}

class Obstacle {
    constructor(x, y, type) {
        this.x = x; this.y = y; this.type = type;
        this.w = 40; this.h = 40;
        this.vy = 0;
        if (type === 'MOVING') this.vy = 3;
    }
    update() {
        if (this.type === 'MOVING') {
            this.y += this.vy;
            if (this.y > canvas.height - 200 || this.y < 150) this.vy *= -1;
        }
    }
    draw() {
        ctx.save();
        ctx.shadowBlur = 10;
        if (this.type === 'SPIKE' || this.type === 'GHOST' || this.type === 'MOVING') {
            ctx.fillStyle = CONFIG.COLORS.spike; ctx.shadowColor = CONFIG.COLORS.spike;
            if (this.type === 'GHOST' && Math.random() > 0.1) ctx.globalAlpha = 0.1;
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
            ctx.fillRect(this.x - cameraX, this.y, 25, 160);
        } else if (this.type === 'BOMB') {
            ctx.fillStyle = CONFIG.COLORS.bomb; ctx.shadowColor = CONFIG.COLORS.bomb;
            ctx.beginPath();
            ctx.arc(this.x - cameraX + 20, this.y + 20, 20, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = CONFIG.COLORS.block; ctx.shadowColor = CONFIG.COLORS.block;
            ctx.fillRect(this.x - cameraX, this.y, this.w, this.h);
        }
        ctx.restore();
    }
    checkCollision(p) {
        const ps = CONFIG.PLAYER_SIZE;
        if (p.x + ps > this.x && p.x < this.x + this.w && p.y + ps > this.y && p.y < this.y + this.h) {
            if (['SPIKE', 'GHOST', 'MOVING', 'BOMB'].includes(this.type)) return 'DEATH';
            if (this.type === 'PAD') { p.vy = CONFIG.JUMP_FORCE * 1.7 * gravityDir; return 'PAD'; }
            if (this.type === 'PORTAL') { gravityDir *= -1; this.type = 'USED'; return 'PORTAL'; }
            if (p.x + ps - 12 < this.x) return 'DEATH';
            p.y = gravityDir === 1 ? this.y - ps : this.y + this.h;
            p.vy = 0; p.isGrounded = true; return 'LAND';
        }
        return false;
    }
}

class Elias {
    constructor() {
        this.hp = 100 + currentLevelIdx * 50;
        this.maxHp = this.hp;
        this.x = 0; this.y = 300;
        this.targetY = 300;
        this.timer = 0;
        this.isDead = false;
        document.getElementById('boss-health-container').style.display = 'block';
    }
    update(p) {
        if (this.isDead) return;
        this.x = p.x + canvas.width * 0.6;
        this.y += (this.targetY - this.y) * 0.05;
        this.timer++;

        // Behavior scaling
        const attackRate = Math.max(20, 80 - currentLevelIdx * 5);
        
        if (this.timer % 120 === 0) this.targetY = 150 + Math.random() * (canvas.height - 300);
        
        // Attack logic
        if (this.timer % attackRate === 0) {
            if (currentLevelIdx < 6) this.shootRegular();
            else if (currentLevelIdx < 8) this.shootBomb();
            else this.annihilateAttack();
        }

        if (this.timer % 500 === 0) triggerScare();

        // Check for damage
        bullets.forEach((b, i) => {
            if (b.x > this.x && b.x < this.x + 120 && b.y > this.y && b.y < this.y + 120) {
                this.hp -= 5;
                bullets.splice(i, 1);
                shakeAmount = 15;
                createExplosion(this.x + 60, this.y + 60, 'white', 12);
            }
        });

        if (this.hp <= 0) this.die();
        document.getElementById('boss-health-bar').style.width = `${(this.hp / this.maxHp) * 100}%`;
    }
    shootRegular() {
        obstacles.push(new Obstacle(this.x, this.y + 40, 'SPIKE'));
    }
    shootBomb() {
        obstacles.push(new Obstacle(this.x, this.y + 40, 'BOMB'));
    }
    annihilateAttack() {
        // Shoots bullets backwards at the player
        bullets.push(new Bullet(this.x, this.y + 50, -12, (player.y - this.y) * 0.02, 'red'));
    }
    die() {
        this.isDead = true;
        createExplosion(this.x + 60, this.y + 60, 'red', 150);
        document.getElementById('boss-health-container').style.display = 'none';
        shakeAmount = 60;
    }
    draw() {
        if (this.isDead) return;
        ctx.save();
        ctx.shadowBlur = 60; ctx.shadowColor = 'red';
        ctx.fillStyle = 'red';
        ctx.fillRect(this.x - cameraX, this.y, 120, 120);
        // Demon Face
        ctx.fillStyle = 'white';
        ctx.fillRect(this.x - cameraX + 25, this.y + 35, 25, 25);
        ctx.fillRect(this.x - cameraX + 70, this.y + 35, 25, 25);
        ctx.fillStyle = 'black';
        ctx.fillRect(this.x - cameraX + 30, this.y + 40, 15, 15);
        ctx.fillRect(this.x - cameraX + 75, this.y + 40, 15, 15);
        // Mouth
        ctx.fillStyle = 'white';
        ctx.fillRect(this.x - cameraX + 30, this.y + 80, 60, 10);
        ctx.restore();
    }
}

// --- Logic ---

function triggerScare() {
    const scare = document.getElementById('scare-layer');
    const glitch = document.getElementById('glitch-overlay');
    scare.style.display = 'block';
    glitch.style.display = 'block';
    shakeAmount = 50;
    setTimeout(() => {
        scare.style.display = 'none';
        glitch.style.display = 'none';
    }, 250);
}

function generateLevel() {
    obstacles = []; bullets = []; particles = [];
    gravityDir = 1;
    const level = LEVELS[currentLevelIdx];
    let x = 1200;
    const diff = level.difficulty;
    
    while (x < level.length - 1500) {
        const r = Math.random();
        const yBase = gravityDir === 1 ? canvas.height - 150 - 40 : 100;
        
        if (r < 0.15 * diff) {
            obstacles.push(new Obstacle(x, yBase, 'SPIKE'));
            if (diff > 5 && Math.random() > 0.6) obstacles.push(new Obstacle(x + 40, yBase, 'SPIKE'));
        }
        else if (r < 0.25 * diff) {
            obstacles.push(new Obstacle(x, yBase, 'BLOCK'));
            if (diff > 3) obstacles.push(new Obstacle(x, yBase - 80, 'SPIKE'));
        }
        else if (r < 0.3 * diff) obstacles.push(new Obstacle(x, yBase, 'PAD'));
        else if (r < 0.35 * diff) obstacles.push(new Obstacle(x, yBase, 'PORTAL'));
        else if (r < 0.4 * diff) obstacles.push(new Obstacle(x, yBase, 'GHOST'));
        else if (r < 0.45 * diff && diff > 4) obstacles.push(new Obstacle(x, 200 + Math.random() * 200, 'MOVING'));

        x += (700 - diff * 40) + Math.random() * 200;
    }
    boss = level.hasBoss ? new Elias() : null;
}

function update() {
    if (state !== 'PLAYING') return;
    player.update();
    cameraX = player.x - (canvas.width * 0.3);
    if (boss) boss.update(player);
    if (shakeAmount > 0) shakeAmount *= 0.92;

    bullets.forEach((b, i) => {
        b.update();
        // Check bullet hit on player if it's a boss bullet (red)
        if (b.color === 'red') {
            if (b.x > player.x && b.x < player.x + CONFIG.PLAYER_SIZE && b.y > player.y && b.y < player.y + CONFIG.PLAYER_SIZE) {
                gameOver();
            }
        }
        if (b.x > cameraX + canvas.width + 500 || b.x < cameraX - 500) bullets.splice(i, 1);
    });

    particles.forEach((p, i) => {
        p.update();
        if (p.life <= 0) particles.splice(i, 1);
    });

    obstacles.forEach(o => o.update());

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
    
    // Bounds
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, canvas.height - 150, canvas.width, 4);
    ctx.fillRect(0, 100, canvas.width, 4);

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
    document.getElementById('progress-text').innerText = `ERADICATED AT ${progress}%`;
    cancelAnimationFrame(animationId);
}

function gameWin() {
    state = 'WIN';
    if (currentLevelIdx + 1 === unlockedLevels && unlockedLevels < 10) {
        unlockedLevels++;
        localStorage.setItem('neonDashUnlocked', unlockedLevels);
    }
    document.getElementById('win').classList.remove('hidden');
    document.getElementById('win-text').innerText = currentLevelIdx === 9 ? "THE COSMOS IS FREE. ELIAS IS DUST." : `Phase ${currentLevelIdx + 1} Cleared.`;
    cancelAnimationFrame(animationId);
}

function showMenu() { location.reload(); }
function nextLevel() {
    if (currentLevelIdx < 9) { currentLevelIdx++; startGame(); }
    else showMenu();
}

function initUI() {
    const grid = document.getElementById('level-grid');
    grid.innerHTML = '';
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
