/**
 * Cyber Runner (Dino-style) - Hub Integration
 */

class RunnerGame {
    constructor(hub) {
        this.hub = hub;
        this.canvas = document.getElementById('runner-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.score = 0;
        this.highScore = localStorage.getItem('hub-runner-hi') || 0;
        this.isRunning = false;
        
        this.player = {
            x: 50,
            y: 0,
            w: 30,
            h: 30,
            dy: 0,
            jumpForce: 12,
            gravity: 0.6,
            grounded: false
        };
        
        this.obstacles = [];
        this.obstacleTimer = 0;
        this.speed = 5;
        this.lastTime = 0;

        this.handleInput = this.handleInput.bind(this);
    }

    start() {
        this.canvas.width = 400;
        this.canvas.height = 500;
        this.score = 0;
        this.speed = 5;
        this.obstacles = [];
        this.player.y = this.canvas.height - 50;
        this.player.dy = 0;
        this.isRunning = true;
        this.hub.updateHUD(this.score, this.highScore);
        
        document.addEventListener('keydown', this.handleInput);
        requestAnimationFrame((t) => this.loop(t));
    }

    stop() {
        this.isRunning = false;
        document.removeEventListener('keydown', this.handleInput);
    }

    handleInput(e) {
        if ((e.code === 'Space' || e.key === 'ArrowUp') && this.player.grounded) {
            this.player.dy = -this.player.jumpForce;
            this.player.grounded = false;
        }
    }

    loop(timestamp) {
        if (!this.isRunning) return;
        
        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update();
        this.draw();
        
        requestAnimationFrame((t) => this.loop(t));
    }

    update() {
        // Physics
        this.player.dy += this.player.gravity;
        this.player.y += this.player.dy;

        const ground = this.canvas.height - 50;
        if (this.player.y + this.player.h > ground) {
            this.player.y = ground - this.player.h;
            this.player.dy = 0;
            this.player.grounded = true;
        }

        // Obstacles
        this.obstacleTimer++;
        if (this.obstacleTimer > 100 - (this.speed * 2)) {
            this.obstacles.push({
                x: this.canvas.width,
                y: ground - 30,
                w: 20,
                h: 30
            });
            this.obstacleTimer = 0;
        }

        this.obstacles.forEach((obs, index) => {
            obs.x -= this.speed;
            
            // Collision
            if (this.player.x < obs.x + obs.w &&
                this.player.x + this.player.w > obs.x &&
                this.player.y < obs.y + obs.h &&
                this.player.y + this.player.h > obs.y) {
                this.gameOver();
            }

            if (obs.x + obs.w < 0) {
                this.obstacles.splice(index, 1);
                this.score += 10;
                if (this.score > this.highScore) {
                    this.highScore = this.score;
                    localStorage.setItem('hub-runner-hi', this.highScore);
                }
                this.hub.updateHUD(this.score, this.highScore);
                this.speed += 0.1;
            }
        });
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Ground line
        this.ctx.strokeStyle = '#ff00ff';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.canvas.height - 50);
        this.ctx.lineTo(this.canvas.width, this.canvas.height - 50);
        this.ctx.stroke();

        // Player (Neon Cyan Square/Bike)
        this.ctx.fillStyle = '#00f3ff';
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = '#00f3ff';
        this.ctx.fillRect(this.player.x, this.player.y, this.player.w, this.player.h);
        
        // Obstacles (Neon Magenta Triangles)
        this.ctx.fillStyle = '#ff00ff';
        this.ctx.shadowColor = '#ff00ff';
        this.obstacles.forEach(obs => {
            this.ctx.beginPath();
            this.ctx.moveTo(obs.x, obs.y + obs.h);
            this.ctx.lineTo(obs.x + obs.w / 2, obs.y);
            this.ctx.lineTo(obs.x + obs.w, obs.y + obs.h);
            this.ctx.fill();
        });

        this.ctx.shadowBlur = 0;
    }

    gameOver() {
        this.stop();
        this.hub.showGameOver(this.score);
    }
}
