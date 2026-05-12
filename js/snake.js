/**
 * Synthwave Snake - Hub Integration
 */

class SnakeGame {
    constructor(hub) {
        this.hub = hub;
        this.board = document.getElementById('snake-board');
        this.gridSize = 20;
        this.cells = [];
        this.snake = [];
        this.food = { x: 0, y: 0 };
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.score = 0;
        this.highScore = localStorage.getItem('hub-snake-hi') || 0;
        this.loop = null;
        this.speed = 150;

        this.initBoard();
        this.handleInput = this.handleInput.bind(this);
    }

    initBoard() {
        this.board.innerHTML = '';
        this.board.style.display = 'grid';
        this.board.style.gridTemplateColumns = `repeat(${this.gridSize}, 1fr)`;
        this.cells = [];
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const cell = document.createElement('div');
                cell.classList.add('cell');
                this.board.appendChild(cell);
                this.cells.push({ x, y, el: cell });
            }
        }
    }

    start() {
        this.snake = [{x: 10, y: 10}, {x: 9, y: 10}, {x: 8, y: 10}];
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.score = 0;
        this.speed = 150;
        this.spawnFood();
        this.hub.updateHUD(this.score, this.highScore);
        
        document.addEventListener('keydown', this.handleInput);
        this.run();
    }

    stop() {
        clearTimeout(this.loop);
        document.removeEventListener('keydown', this.handleInput);
    }

    handleInput(e) {
        const k = e.key;
        if ((k === 'ArrowUp' || k === 'w') && this.direction !== 'DOWN') this.nextDirection = 'UP';
        if ((k === 'ArrowDown' || k === 's') && this.direction !== 'UP') this.nextDirection = 'DOWN';
        if ((k === 'ArrowLeft' || k === 'a') && this.direction !== 'RIGHT') this.nextDirection = 'LEFT';
        if ((k === 'ArrowRight' || k === 'd') && this.direction !== 'LEFT') this.nextDirection = 'RIGHT';
    }

    spawnFood() {
        this.food = {
            x: Math.floor(Math.random() * this.gridSize),
            y: Math.floor(Math.random() * this.gridSize)
        };
        if (this.snake.some(s => s.x === this.food.x && s.y === this.food.y)) this.spawnFood();
    }

    run() {
        this.direction = this.nextDirection;
        const head = {...this.snake[0]};

        if (this.direction === 'UP') head.y--;
        if (this.direction === 'DOWN') head.y++;
        if (this.direction === 'LEFT') head.x--;
        if (this.direction === 'RIGHT') head.x++;

        if (head.x < 0 || head.x >= this.gridSize || head.y < 0 || head.y >= this.gridSize ||
            this.snake.some(s => s.x === head.x && s.y === head.y)) {
            this.gameOver();
            return;
        }

        this.snake.unshift(head);
        if (head.x === this.food.x && head.y === this.food.y) {
            this.score += 10;
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem('hub-snake-hi', this.highScore);
            }
            this.hub.updateHUD(this.score, this.highScore);
            this.spawnFood();
            this.speed = Math.max(60, this.speed - 2);
        } else {
            this.snake.pop();
        }

        this.draw();
        this.loop = setTimeout(() => this.run(), this.speed);
    }

    draw() {
        this.cells.forEach(c => c.el.className = 'cell');
        this.snake.forEach((s, i) => {
            const cell = this.cells.find(c => c.x === s.x && c.y === s.y);
            if (cell) cell.el.classList.add(i === 0 ? 'snake-head' : 'snake-body');
        });
        const fCell = this.cells.find(c => c.x === this.food.x && c.y === this.food.y);
        if (fCell) fCell.el.classList.add('food');
    }

    gameOver() {
        this.stop();
        this.hub.showGameOver(this.score);
    }
}
