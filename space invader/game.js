/**
 * SPACE INVADERS - Senior Edition
 * Con sistema de niveles y textos flotantes de recompensa
 */

class FloatingText {
    constructor(x, y, text, color = "#ffd700") {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.alpha = 1;
        this.vy = -1.5;
        this.life = 60; // frames
        this.active = true;
    }
    update() {
        this.y += this.vy;
        this.life--;
        this.alpha = this.life / 60;
        if (this.life <= 0) this.active = false;
    }
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.font = "bold 14px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 6;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

class Projectile {
    constructor(x, y, vx, vy, color = "#fff") {
        this.x = x; this.y = y;
        this.vx = vx; this.vy = vy;
        this.color = color;
        this.radius = 3;
        this.active = true;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        if (this.y < 0 || this.y > 600 || this.x < 0 || this.x > 800) this.active = false;
    }
    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

class EnemyProjectile extends Projectile {
    constructor(x, y) {
        super(x, y, 0, 3, "#ff3366");
        this.radius = 4;
    }
}

class HomingMissile extends Projectile {
    update(enemies) {
        if (!enemies.length) return super.update();
        // Buscar el enemigo más cercano
        let closest = enemies[0];
        let minDist = Infinity;
        enemies.forEach(en => {
            const d = Math.hypot(en.x - this.x, en.y - this.y);
            if (d < minDist) { minDist = d; closest = en; }
        });
        const dx = (closest.x + 15) - this.x;
        const dy = (closest.y + 10) - this.y;
        const angle = Math.atan2(dy, dx);
        this.vx += Math.cos(angle) * 0.5;
        this.vy += Math.sin(angle) * 0.5;
        const speed = Math.hypot(this.vx, this.vy);
        if (speed > 6) {
            this.vx = (this.vx / speed) * 6;
            this.vy = (this.vy / speed) * 6;
        }
        this.x += this.vx;
        this.y += this.vy;
        if (this.y < 0 || this.y > 600 || this.x < 0 || this.x > 800) this.active = false;
    }
}

// Configuración de niveles
const LEVEL_CONFIG = [
    // Nivel 1
    {
        rows: 3, cols: 8, speed: 0.3, dropDistance: 15,
        shootInterval: 120, gold: 5, score: 10,
        color: "#ff3366", label: "ROOKIE", bgColor: "#1a1a2e"
    },
    // Nivel 2
    {
        rows: 4, cols: 9, speed: 0.5, dropDistance: 18,
        shootInterval: 90, gold: 8, score: 15,
        color: "#ff6600", label: "SOLDIER", bgColor: "#1a0a2e"
    },
    // Nivel 3
    {
        rows: 4, cols: 10, speed: 0.7, dropDistance: 20,
        shootInterval: 70, gold: 12, score: 20,
        color: "#ff0099", label: "VETERAN", bgColor: "#0a1a2e"
    },
    // Nivel 4
    {
        rows: 5, cols: 10, speed: 1.0, dropDistance: 22,
        shootInterval: 55, gold: 18, score: 30,
        color: "#aa00ff", label: "ELITE", bgColor: "#0a0a1e"
    },
    // Nivel 5
    {
        rows: 5, cols: 11, speed: 1.4, dropDistance: 25,
        shootInterval: 40, gold: 25, score: 50,
        color: "#ff2200", label: "COMMANDER", bgColor: "#0e0005"
    },
    // Nivel 6
    {
        rows: 6, cols: 11, speed: 1.8, dropDistance: 28,
        shootInterval: 30, gold: 35, score: 75,
        color: "#00ccff", label: "LEGEND", bgColor: "#000a1a"
    },
];

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = 800;
        this.canvas.height = 600;

        this.score = 0;
        this.gold = 0;
        this.level = 1;
        this.lives = 3;
        this.gameOver = false;
        this.levelComplete = false;
        this.levelTransitionTimer = 0;

        this.player = { x: 400, y: 550, w: 40, h: 20, weapon: 'standard' };
        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.floatingTexts = [];
        this.beamActive = false;
        this.keys = {};

        this.enemyDir = 1;
        this.enemyMoveTimer = 0;
        this.enemyShootTimer = 0;

        this.initEnemies();
        this.setupListeners();
        this.loop();
    }

    getLevelConfig() {
        const idx = Math.min(this.level - 1, LEVEL_CONFIG.length - 1);
        return LEVEL_CONFIG[idx];
    }

    initEnemies() {
        this.enemies = [];
        this.enemyDir = 1;
        const cfg = this.getLevelConfig();
        for (let i = 0; i < cfg.rows; i++) {
            for (let j = 0; j < cfg.cols; j++) {
                const startX = Math.max(40, (800 - cfg.cols * 55) / 2);
                this.enemies.push({
                    x: startX + j * 55,
                    y: 60 + i * 40,
                    w: 30, h: 20,
                    hp: this.level >= 4 ? 2 : 1,
                    maxHp: this.level >= 4 ? 2 : 1,
                    color: cfg.color
                });
            }
        }
        this.enemyShootTimer = 0;
    }

    setupListeners() {
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (e.code === 'Space') {
                e.preventDefault();
                if (!this.gameOver) this.fire();
            }
        });
        window.addEventListener('keyup', e => this.keys[e.code] = false);
    }

    buyUpgrade(type) {
        const prices = { double: 50, triple: 150, missile: 300, beam: 500 };
        if (this.gold >= prices[type]) {
            this.gold -= prices[type];
            this.player.weapon = type;
            this.updateUI();
        }
    }

    fire() {
        const p = this.player;
        const midX = p.x + p.w / 2;
        if (this.player.weapon === 'standard') {
            this.projectiles.push(new Projectile(midX, p.y, 0, -8, "#00ffcc"));
        } else if (this.player.weapon === 'double') {
            this.projectiles.push(
                new Projectile(p.x + 4, p.y, 0, -8, "#00ffcc"),
                new Projectile(p.x + p.w - 4, p.y, 0, -8, "#00ffcc")
            );
        } else if (this.player.weapon === 'triple') {
            this.projectiles.push(
                new Projectile(midX, p.y, 0, -8, "#00ffcc"),
                new Projectile(midX, p.y, -2.5, -7, "#00ffcc"),
                new Projectile(midX, p.y, 2.5, -7, "#00ffcc")
            );
        } else if (this.player.weapon === 'missile') {
            this.projectiles.push(new HomingMissile(midX, p.y, 0, -5, "#ff0066"));
        } else if (this.player.weapon === 'beam') {
            if (!this.beamActive) {
                this.beamActive = true;
                setTimeout(() => this.beamActive = false, 2000);
            }
        }
    }

    updateUI() {
        document.getElementById('score').innerText = this.score;
        document.getElementById('gold').innerText = this.gold;
        document.getElementById('level').innerText = this.level;
        document.getElementById('lives').innerText = '♥'.repeat(this.lives);
        const cfg = this.getLevelConfig();
        document.getElementById('level-label').innerText = cfg.label;
    }

    spawnFloatingText(x, y, text, color) {
        this.floatingTexts.push(new FloatingText(x, y, text, color));
    }

    hitEnemy(enemy, index) {
        const cfg = this.getLevelConfig();
        enemy.hp--;
        if (enemy.hp <= 0) {
            // Destruido
            this.enemies.splice(index, 1);
            this.score += cfg.score;
            this.gold += cfg.gold;
            this.spawnFloatingText(enemy.x + 15, enemy.y, `+${cfg.gold}g`, "#ffd700");
            this.spawnFloatingText(enemy.x + 15, enemy.y - 18, `+${cfg.score}pts`, "#00ffcc");
            return true;
        } else {
            // Dañado pero no destruido
            this.spawnFloatingText(enemy.x + 15, enemy.y, `HIT!`, "#ff9900");
            return false;
        }
    }

    update() {
        if (this.gameOver) return;

        if (this.levelComplete) {
            this.levelTransitionTimer--;
            if (this.levelTransitionTimer <= 0) {
                this.levelComplete = false;
                this.level++;
                this.initEnemies();
            }
            return;
        }

        const cfg = this.getLevelConfig();

        // Mover jugador
        if (this.keys['ArrowLeft'] && this.player.x > 0) this.player.x -= 5;
        if (this.keys['ArrowRight'] && this.player.x < 760) this.player.x += 5;

        // Mover enemigos
        this.enemyMoveTimer++;
        if (this.enemyMoveTimer >= 30) {
            this.enemyMoveTimer = 0;
            let moveDown = false;
            const leftmost = Math.min(...this.enemies.map(e => e.x));
            const rightmost = Math.max(...this.enemies.map(e => e.x + e.w));

            if (this.enemyDir === 1 && rightmost >= 780) {
                this.enemyDir = -1;
                moveDown = true;
            } else if (this.enemyDir === -1 && leftmost <= 20) {
                this.enemyDir = 1;
                moveDown = true;
            }

            this.enemies.forEach(en => {
                en.x += this.enemyDir * (cfg.speed * 30);
                if (moveDown) en.y += cfg.dropDistance;
            });
        }

        // Disparo enemigos
        this.enemyShootTimer++;
        if (this.enemyShootTimer >= cfg.shootInterval && this.enemies.length > 0) {
            this.enemyShootTimer = 0;
            // Disparar desde un enemigo aleatorio de la fila más baja visible
            const shooter = this.enemies[Math.floor(Math.random() * this.enemies.length)];
            this.enemyProjectiles.push(new EnemyProjectile(shooter.x + shooter.w / 2, shooter.y + shooter.h));
        }

        // Actualizar proyectiles jugador
        this.projectiles.forEach(p => {
            if (p instanceof HomingMissile) p.update(this.enemies);
            else p.update();
        });

        // Colisiones proyectil -> enemigo
        this.projectiles = this.projectiles.filter(p => {
            let hit = false;
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const en = this.enemies[i];
                if (p.x > en.x && p.x < en.x + en.w && p.y > en.y && p.y < en.y + en.h) {
                    this.hitEnemy(en, i);
                    hit = true;
                    break;
                }
            }
            return !hit && p.active;
        });

        // Beam
        if (this.beamActive) {
            const beamX = this.player.x + this.player.w / 2;
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const en = this.enemies[i];
                if (en.x < beamX + 10 && en.x + en.w > beamX - 10) {
                    this.hitEnemy(en, i);
                }
            }
        }

        // Actualizar proyectiles enemigos
        this.enemyProjectiles.forEach(p => p.update());
        this.enemyProjectiles = this.enemyProjectiles.filter(p => p.active);

        // Colisión proyectil enemigo -> jugador
        const px = this.player, pr = 12;
        this.enemyProjectiles = this.enemyProjectiles.filter(p => {
            const hit = p.x > px.x && p.x < px.x + px.w && p.y > px.y && p.y < px.y + px.h;
            if (hit) {
                this.lives--;
                this.spawnFloatingText(px.x + px.w / 2, px.y - 10, `-1 ♥`, "#ff0000");
                if (this.lives <= 0) this.gameOver = true;
            }
            return !hit;
        });

        // Enemigos llegan abajo
        if (this.enemies.some(en => en.y + en.h >= this.player.y)) {
            this.gameOver = true;
        }

        // Textos flotantes
        this.floatingTexts.forEach(t => t.update());
        this.floatingTexts = this.floatingTexts.filter(t => t.active);

        // Nivel completado
        if (this.enemies.length === 0) {
            this.levelComplete = true;
            this.levelTransitionTimer = 120;
        }

        this.updateUI();
    }

    drawStars() {
        // Fondo de estrellas simple basado en nivel
        if (!this._stars) {
            this._stars = Array.from({ length: 80 }, () => ({
                x: Math.random() * 800,
                y: Math.random() * 600,
                r: Math.random() * 1.5 + 0.3,
                a: Math.random()
            }));
        }
        this.ctx.fillStyle = "rgba(255,255,255,0.6)";
        this._stars.forEach(s => {
            this.ctx.globalAlpha = s.a;
            this.ctx.beginPath();
            this.ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            this.ctx.fill();
        });
        this.ctx.globalAlpha = 1;
    }

    draw() {
        const ctx = this.ctx;
        const cfg = this.getLevelConfig();

        // Fondo
        const grad = ctx.createRadialGradient(400, 300, 0, 400, 300, 500);
        grad.addColorStop(0, cfg.bgColor);
        grad.addColorStop(1, "#020202");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 800, 600);

        this.drawStars();

        if (this.gameOver) {
            ctx.fillStyle = "rgba(0,0,0,0.6)";
            ctx.fillRect(0, 0, 800, 600);
            ctx.fillStyle = "#ff3366";
            ctx.font = "bold 64px 'Courier New'";
            ctx.textAlign = "center";
            ctx.shadowColor = "#ff3366";
            ctx.shadowBlur = 30;
            ctx.fillText("GAME OVER", 400, 260);
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#00ffcc";
            ctx.font = "24px 'Courier New'";
            ctx.fillText(`SCORE: ${this.score}`, 400, 320);
            ctx.fillText("Recarga la página para jugar de nuevo", 400, 360);
            return;
        }

        if (this.levelComplete) {
            ctx.fillStyle = "rgba(0,0,0,0.5)";
            ctx.fillRect(0, 0, 800, 600);
            const nextCfg = LEVEL_CONFIG[Math.min(this.level, LEVEL_CONFIG.length - 1)];
            ctx.fillStyle = "#ffd700";
            ctx.font = "bold 52px 'Courier New'";
            ctx.textAlign = "center";
            ctx.shadowColor = "#ffd700";
            ctx.shadowBlur = 25;
            ctx.fillText(`LEVEL ${this.level} CLEAR!`, 400, 260);
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#00ffcc";
            ctx.font = "22px 'Courier New'";
            ctx.fillText(`Próximo: ${nextCfg ? nextCfg.label : 'INFINITO'}`, 400, 310);
            return;
        }

        // Jugador
        ctx.fillStyle = "#00ffcc";
        ctx.shadowColor = "#00ffcc";
        ctx.shadowBlur = 15;
        ctx.fillRect(this.player.x, this.player.y, this.player.w, this.player.h);
        // Cañón
        ctx.fillRect(this.player.x + this.player.w / 2 - 3, this.player.y - 8, 6, 10);
        ctx.shadowBlur = 0;

        // Beam
        if (this.beamActive) {
            const bx = this.player.x + this.player.w / 2;
            const beamGrad = ctx.createLinearGradient(bx, 0, bx, this.player.y);
            beamGrad.addColorStop(0, "rgba(0,255,204,0)");
            beamGrad.addColorStop(1, "rgba(0,255,204,0.6)");
            ctx.fillStyle = beamGrad;
            ctx.fillRect(bx - 10, 0, 20, this.player.y);
        }

        // Enemigos
        this.enemies.forEach(en => {
            // Color según HP
            if (en.maxHp > 1 && en.hp < en.maxHp) {
                ctx.fillStyle = "#ff9900";
            } else {
                ctx.fillStyle = en.color || cfg.color;
            }
            ctx.shadowColor = en.color || cfg.color;
            ctx.shadowBlur = 8;
            ctx.fillRect(en.x, en.y, en.w, en.h);
            // Antenas
            ctx.fillRect(en.x + 5, en.y - 5, 3, 6);
            ctx.fillRect(en.x + en.w - 8, en.y - 5, 3, 6);
            ctx.shadowBlur = 0;
        });

        // Proyectiles jugador
        this.projectiles.forEach(p => p.draw(ctx));

        // Proyectiles enemigos
        ctx.shadowBlur = 0;
        this.enemyProjectiles.forEach(p => p.draw(ctx));

        // Textos flotantes
        this.floatingTexts.forEach(t => t.draw(ctx));
    }

    loop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.loop());
    }
}

const game = new Game();