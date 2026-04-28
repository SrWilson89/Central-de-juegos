import { Player, Bubble, Projectile } from './entities.js';

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.lives = 3;
        this.money = 0;
        this.level = 1;
        this.player = new Player(this.canvas.width, this.canvas.height);
        this.bubbles = [];
        this.projectiles = [];
        this.keys = {};
        
        this.init();
    }

    init() {
        window.addEventListener('keydown', e => this.keys[e.key] = true);
        window.addEventListener('keyup', e => this.keys[e.key] = false);
        this.generateLevel();
        this.loop();
    }

    generateLevel() {
        this.bubbles = [];
        const count = Math.min(this.level, 4);
        for(let i = 0; i < count; i++) {
            this.bubbles.push(new Bubble(100 + i*50, 100, 30, 2, 100, 0));
        }
    }

    handlePlayerHit() {
        this.lives--;
        if (this.lives <= 0) {
            alert("GAME OVER");
            this.lives = 3;
            this.level = 1;
            this.money = 0;
        }
        this.generateLevel(); // Reiniciar nivel al morir
    }

    update(dt) {
        // Movimiento Jugador
        if (this.keys['ArrowLeft']) this.player.x -= 200 * dt;
        if (this.keys['ArrowRight']) this.player.x += 200 * dt;

        // Actualizar Burbujas y detectar colisión con Jugador
        this.bubbles.forEach(b => {
            b.update(dt, this.canvas.width, this.canvas.height);
            
            // Colisión simple Círculo-Punto (al centro del jugador)
            const dx = b.x - this.player.x;
            const dy = b.y - this.player.y;
            const distance = Math.sqrt(dx*dx + dy*dy);
            if (distance < b.radius + 15) {
                this.handlePlayerHit();
            }
        });

        // Proyectiles
        if (this.keys[' '] && this.projectiles.length < 3) {
            this.projectiles.push(new Projectile(this.player.x, this.player.y, 0, -400));
            this.keys[' '] = false; // Evitar spam
        }

        this.projectiles.forEach((p, pi) => {
            p.update(dt);
            this.bubbles.forEach((b, bi) => {
                const dx = p.x - b.x;
                const dy = p.y - b.y;
                if (Math.sqrt(dx*dx + dy*dy) < b.radius) {
                    this.splitBubble(bi);
                    this.projectiles.splice(pi, 1);
                }
            });
        });

        this.updateHUD();
    }

    splitBubble(index) {
        const b = this.bubbles[index];
        this.money += 10;
        this.bubbles.splice(index, 1);
        if (b.sizeLevel > 0) {
            this.bubbles.push(new Bubble(b.x, b.y, b.radius/1.5, b.sizeLevel-1, 100, -200));
            this.bubbles.push(new Bubble(b.x, b.y, b.radius/1.5, b.sizeLevel-1, -100, -200));
        }
    }

    updateHUD() {
        document.getElementById('livesDisplay').textContent = this.lives;
        document.getElementById('moneyDisplay').textContent = this.money;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.player.draw(this.ctx);
        this.bubbles.forEach(b => b.draw(this.ctx));
        this.projectiles.forEach(p => p.draw(this.ctx));
    }

    loop() {
        const now = performance.now();
        const dt = (now - (this.lastTime || now)) / 1000;
        this.lastTime = now;
        this.update(dt);
        this.draw();
        requestAnimationFrame(() => this.loop());
    }
}

new Game();