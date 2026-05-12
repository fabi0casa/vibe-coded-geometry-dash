/**
 * Arcade Hub Controller
 */

class Hub {
    constructor() {
        this.menuScreen = document.getElementById('hub-menu');
        this.gameScreen = document.getElementById('game-screen');
        this.gameTitle = document.getElementById('game-title');
        this.overlay = document.getElementById('game-overlay');
        this.currentScoreEl = document.getElementById('current-score');
        this.highScoreEl = document.getElementById('high-score');
        
        this.currentGame = null;
        this.activeGameId = null;

        this.setupEventListeners();
    }

    setupEventListeners() {
        document.getElementById('retry-btn').addEventListener('click', () => {
            this.overlay.classList.remove('active');
            if (this.currentGame) {
                this.currentGame.stop(); // Ensure previous instance is dead
                this.currentGame.start();
            }
        });
    }

    launch(gameId) {
        // 1. Cleanup previous game state
        if (this.currentGame) {
            this.currentGame.stop();
            this.currentGame = null;
        }

        this.activeGameId = gameId;
        this.menuScreen.classList.remove('active');
        this.gameScreen.classList.add('active');
        this.overlay.classList.remove('active');

        // 2. Hide all layers and clean them
        document.querySelectorAll('.game-layer').forEach(l => {
            l.classList.remove('active');
            l.innerHTML = ''; // Clear DOM nodes (snake cells, tetris blocks)
        });
        
        // 3. Setup new game layer
        const layer = document.getElementById(`${gameId}-board`);
        layer.classList.add('active');

        const titles = {
            'snake': 'SYNTH SNAKE',
            'tetris': 'NEON TETRIS',
            'runner': 'CYBER RUNNER'
        };
        this.gameTitle.textContent = titles[gameId];

        // 4. Instantiate and Start
        switch(gameId) {
            case 'snake': this.currentGame = new SnakeGame(this); break;
            case 'tetris': this.currentGame = new TetrisGame(this); break;
            case 'runner': this.currentGame = new RunnerGame(this); break;
        }

        this.currentGame.start();
    }

    showMenu() {
        if (this.currentGame) {
            this.currentGame.stop();
            this.currentGame = null;
        }
        this.gameScreen.classList.remove('active');
        this.overlay.classList.remove('active');
        this.menuScreen.classList.add('active');
        
        // Final cleanup of DOM
        document.querySelectorAll('.game-layer').forEach(l => l.innerHTML = '');
    }

    updateHUD(score, highScore) {
        this.currentScoreEl.textContent = String(score).padStart(3, '0');
        this.highScoreEl.textContent = String(highScore).padStart(3, '0');
    }

    showGameOver(score) {
        document.getElementById('overlay-msg').textContent = `FINAL SCORE: ${score}`;
        this.overlay.classList.add('active');
    }
}

const hub = new Hub();
window.hub = hub;
