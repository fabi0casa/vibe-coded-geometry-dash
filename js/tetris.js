/**
 * Neon Tetris - Hub Integration
 */

class TetrisGame {
    constructor(hub) {
        this.hub = hub;
        this.boardEl = document.getElementById('tetris-board');
        this.cols = 10;
        this.rows = 20;
        this.cells = [];
        this.grid = [];
        this.piece = null;
        this.score = 0;
        this.highScore = localStorage.getItem('hub-tetris-hi') || 0;
        this.loop = null;
        this.speed = 800;

        this.colors = {
            I: '#00f3ff', J: '#0055ff', L: '#ffaa00',
            O: '#fff200', S: '#00ff00', T: '#ff00ff', Z: '#ff0000'
        };

        this.shapes = {
            I: [[1,1,1,1]],
            J: [[1,0,0],[1,1,1]],
            L: [[0,0,1],[1,1,1]],
            O: [[1,1],[1,1]],
            S: [[0,1,1],[1,1,0]],
            T: [[0,1,0],[1,1,1]],
            Z: [[1,1,0],[0,1,1]]
        };

        this.initBoard();
        this.handleInput = this.handleInput.bind(this);
    }

    initBoard() {
        this.boardEl.innerHTML = '';
        this.cells = [];
        for (let y = 0; y < this.rows; y++) {
            for (let x = 0; x < this.cols; x++) {
                const cell = document.createElement('div');
                cell.classList.add('t-block');
                this.boardEl.appendChild(cell);
                this.cells.push(cell);
            }
        }
    }

    start() {
        this.grid = Array.from({length: this.rows}, () => Array(this.cols).fill(0));
        this.score = 0;
        this.speed = 800;
        this.spawnPiece();
        this.hub.updateHUD(this.score, this.highScore);
        document.addEventListener('keydown', this.handleInput);
        this.run();
    }

    stop() {
        clearTimeout(this.loop);
        document.removeEventListener('keydown', this.handleInput);
    }

    spawnPiece() {
        const keys = Object.keys(this.shapes);
        const type = keys[Math.floor(Math.random() * keys.length)];
        this.piece = {
            type,
            shape: this.shapes[type],
            x: Math.floor(this.cols / 2) - 1,
            y: 0,
            color: this.colors[type]
        };
        if (this.collide()) this.gameOver();
    }

    handleInput(e) {
        if (e.key === 'ArrowLeft') this.move(-1, 0);
        if (e.key === 'ArrowRight') this.move(1, 0);
        if (e.key === 'ArrowDown') this.move(0, 1);
        if (e.key === 'ArrowUp') this.rotate();
    }

    move(dx, dy) {
        this.piece.x += dx;
        this.piece.y += dy;
        if (this.collide()) {
            this.piece.x -= dx;
            this.piece.y -= dy;
            if (dy > 0) this.lock();
            return false;
        }
        this.draw();
        return true;
    }

    rotate() {
        const s = this.piece.shape;
        const rotated = s[0].map((_, i) => s.map(row => row[i]).reverse());
        const prev = this.piece.shape;
        this.piece.shape = rotated;
        if (this.collide()) this.piece.shape = prev;
        this.draw();
    }

    collide() {
        return this.piece.shape.some((row, dy) => {
            return row.some((val, dx) => {
                if (!val) return false;
                const nx = this.piece.x + dx;
                const ny = this.piece.y + dy;
                return nx < 0 || nx >= this.cols || ny >= this.rows || (ny >= 0 && this.grid[ny][nx]);
            });
        });
    }

    lock() {
        this.piece.shape.forEach((row, dy) => {
            row.forEach((val, dx) => {
                if (val) this.grid[this.piece.y + dy][this.piece.x + dx] = this.piece.color;
            });
        });
        this.clearLines();
        this.spawnPiece();
    }

    clearLines() {
        let lines = 0;
        this.grid = this.grid.reduce((acc, row) => {
            if (row.every(cell => cell !== 0)) {
                lines++;
                acc.unshift(Array(this.cols).fill(0));
            } else {
                acc.push(row);
            }
            return acc;
        }, []);
        if (lines > 0) {
            this.score += [0, 100, 300, 500, 800][lines];
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('hub-tetris-hi', this.highScore);
            }
            this.hub.updateHUD(this.score, this.highScore);
            this.speed = Math.max(100, 800 - (Math.floor(this.score / 500) * 50));
        }
    }

    run() {
        this.move(0, 1);
        this.loop = setTimeout(() => this.run(), this.speed);
    }

    draw() {
        this.cells.forEach((c, i) => {
            const x = i % this.cols;
            const y = Math.floor(i / this.cols);
            c.style.backgroundColor = this.grid[y][x] || 'transparent';
            c.style.boxShadow = this.grid[y][x] ? `inset 0 0 10px rgba(255,255,255,0.5), 0 0 5px ${this.grid[y][x]}` : 'none';
        });

        if (this.piece) {
            this.piece.shape.forEach((row, dy) => {
                row.forEach((val, dx) => {
                    if (val) {
                        const idx = (this.piece.y + dy) * this.cols + (this.piece.x + dx);
                        if (idx >= 0 && idx < this.cells.length) {
                            this.cells[idx].style.backgroundColor = this.piece.color;
                            this.cells[idx].style.boxShadow = `inset 0 0 10px rgba(255,255,255,0.5), 0 0 15px ${this.piece.color}`;
                        }
                    }
                });
            });
        }
    }

    gameOver() {
        this.stop();
        this.hub.showGameOver(this.score);
    }
}
