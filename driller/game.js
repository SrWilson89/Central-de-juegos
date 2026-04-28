/**
 * DEEP DRILL - Mining game
 * Oxígeno que se gasta con la profundidad, bloques con resistencia,
 * pickups de O2, tienda y aspecto visual mejorado.
 */

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const W = 720;
const H = 600;
const BLOCK_SIZE = 36;
const COLS = Math.floor(W / BLOCK_SIZE); // 20
const VISIBLE_ROWS = Math.floor(H / BLOCK_SIZE); // ~16
const WORLD_ROWS = 300; // total de filas del mundo
const SURFACE_ROWS = 3; // filas de cielo al inicio

// Tipos de bloque: { id, name, color, borderColor, hardness, score, gold, rarity, special }
const BLOCK_TYPES = {
    AIR:     { id: 'AIR',    color: null,      border: null,      hardness: 0,  score: 0,  gold: 0,   special: null },
    DIRT:    { id: 'DIRT',   color: '#6b4c2a', border: '#4a3319', hardness: 1,  score: 2,  gold: 0,   special: null },
    STONE:   { id: 'STONE',  color: '#7a7a8c', border: '#5a5a6a', hardness: 2,  score: 5,  gold: 0,   special: null },
    COAL:    { id: 'COAL',   color: '#3a3a3a', border: '#222',    hardness: 2,  score: 8,  gold: 3,   special: null },
    IRON:    { id: 'IRON',   color: '#b87333', border: '#7a4e22', hardness: 3,  score: 15, gold: 8,   special: null },
    GRANITE: { id: 'GRANITE',color: '#8b6f6f', border: '#6a4f4f', hardness: 4,  score: 20, gold: 0,   special: null },
    GOLD:    { id: 'GOLD',   color: '#ffd700', border: '#c8a800', hardness: 3,  score: 30, gold: 25,  special: null },
    DIAMOND: { id: 'DIAMOND',color: '#00e5ff', border: '#00b0cc', hardness: 5,  score: 80, gold: 50,  special: null },
    RUBY:    { id: 'RUBY',   color: '#ff2255', border: '#cc0033', hardness: 4,  score: 60, gold: 35,  special: null },
    LAVA:    { id: 'LAVA',   color: '#ff4400', border: '#cc2200', hardness: 0,  score: 0,  gold: 0,   special: 'lava' },
    OXYGEN:  { id: 'OXYGEN', color: '#00aaff', border: '#0088cc', hardness: 1,  score: 5,  gold: 0,   special: 'oxygen' },
};

// Distribución por profundidad (row): array de [tipo, peso]
function getBlockDistribution(row) {
    const depth = row - SURFACE_ROWS;
    if (depth < 0) return [['AIR', 1]];

    // Probabilidad de oxígeno: más frecuente al inicio, decrece
    const oxyChance = Math.max(0.008, 0.03 - depth * 0.0003);

    if (depth < 10) {
        // Capa superficial
        return [
            ['AIR', 0.15], ['DIRT', 0.7], ['STONE', 0.05],
            ['COAL', 0.06], ['OXYGEN', oxyChance]
        ];
    } else if (depth < 30) {
        return [
            ['DIRT', 0.35], ['STONE', 0.38], ['COAL', 0.12],
            ['IRON', 0.08], ['GRANITE', 0.03], ['OXYGEN', oxyChance]
        ];
    } else if (depth < 70) {
        return [
            ['STONE', 0.3], ['GRANITE', 0.25], ['COAL', 0.1],
            ['IRON', 0.15], ['GOLD', 0.07], ['RUBY', 0.04],
            ['LAVA', 0.04], ['OXYGEN', oxyChance]
        ];
    } else if (depth < 150) {
        return [
            ['STONE', 0.2], ['GRANITE', 0.28], ['IRON', 0.12],
            ['GOLD', 0.1], ['RUBY', 0.08], ['DIAMOND', 0.06],
            ['LAVA', 0.09], ['OXYGEN', oxyChance]
        ];
    } else {
        return [
            ['GRANITE', 0.25], ['IRON', 0.1], ['GOLD', 0.1],
            ['RUBY', 0.1], ['DIAMOND', 0.12], ['LAVA', 0.18],
            ['OXYGEN', oxyChance]
        ];
    }
}

function weightedRandom(dist) {
    let total = dist.reduce((s, d) => s + d[1], 0);
    let r = Math.random() * total;
    for (const [type, w] of dist) {
        r -= w;
        if (r <= 0) return type;
    }
    return dist[0][0];
}

// ─── FLOATING TEXT ─────────────────────────────────────────────────────────────
class FloatingText {
    constructor(x, y, text, color = '#ffd700') {
        this.x = x; this.y = y;
        this.text = text; this.color = color;
        this.alpha = 1; this.vy = -1.2;
        this.life = 70; this.maxLife = 70;
        this.active = true;
    }
    update() {
        this.y += this.vy;
        this.vy *= 0.97;
        this.life--;
        this.alpha = this.life / this.maxLife;
        if (this.life <= 0) this.active = false;
    }
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.font = "bold 13px 'Share Tech Mono', monospace";
        ctx.textAlign = 'center';
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = this.color;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

// ─── PARTICLE ─────────────────────────────────────────────────────────────────
class Particle {
    constructor(x, y, color) {
        this.x = x; this.y = y;
        this.color = color;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = (Math.random() - 0.5) * 4 - 1;
        this.r = Math.random() * 3 + 1;
        this.life = Math.random() * 30 + 20;
        this.maxLife = this.life;
        this.active = true;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.15; // gravity
        this.life--;
        if (this.life <= 0) this.active = false;
    }
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ─── MAIN GAME ─────────────────────────────────────────────────────────────────
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = W;
        this.canvas.height = H;

        // World
        this.world = []; // [row][col] = blockType string
        this.generateWorld();

        // Camera
        this.cameraY = 0; // in pixels, how many pixels scrolled down

        // Player
        this.player = {
            x: Math.floor(COLS / 2) * BLOCK_SIZE,
            y: SURFACE_ROWS * BLOCK_SIZE - BLOCK_SIZE,
            w: BLOCK_SIZE - 4,
            h: BLOCK_SIZE - 4,
            vx: 0,
            vy: 0,
            onGround: false,
            drillDir: null,    // 'left','right','down','up'
            drillTimer: 0,
            drillTarget: null, // {row, col}
            drillProgress: 0,
            invincible: 0,
        };

        // Stats
        this.score = 0;
        this.gold = 0;
        this.lives = 3;
        this.oxygen = 100;   // 0-100
        this.oxygenMax = 100;
        this.oxygenRate = 1; // base drain per second
        this.oxygenMultiplier = 1; // modified by depth & upgrades
        this.weapon = 'pick'; // pick, drill, laser, bomb
        this.bombs = 0;
        this.lungUpgrade = false;
        this.gameOver = false;

        // FX
        this.floatingTexts = [];
        this.particles = [];

        // Input
        this.keys = {};
        this.actionCooldown = 0;

        // Stars for sky
        this.stars = Array.from({ length: 60 }, () => ({
            x: Math.random() * W,
            y: Math.random() * (SURFACE_ROWS * BLOCK_SIZE),
            r: Math.random() * 1.2 + 0.3,
            a: Math.random() * 0.7 + 0.3
        }));

        // Lava shimmer
        this.lavaAnim = 0;

        // Oxygen pickup glow
        this.oxyGlow = 0;

        this.setupListeners();
        this.lastTime = performance.now();
        this.loop(this.lastTime);
    }

    // ─── WORLD GENERATION ────────────────────────────────────────────────────
    generateWorld() {
        for (let r = 0; r < WORLD_ROWS; r++) {
            this.world[r] = [];
            for (let c = 0; c < COLS; c++) {
                const dist = getBlockDistribution(r);
                let type = weightedRandom(dist);
                this.world[r][c] = type;
            }
        }
        // Carve tunnel de inicio
        const mid = Math.floor(COLS / 2);
        for (let r = 0; r < SURFACE_ROWS; r++) {
            this.world[r][mid] = 'AIR';
            this.world[r][mid - 1] = 'AIR';
        }
        this.world[SURFACE_ROWS][mid] = 'AIR';
    }

    setupListeners() {
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) {
                e.preventDefault();
            }
            if (e.code === 'Space' && !this.gameOver && this.bombs > 0) {
                this.useBomb();
            }
        });
        window.addEventListener('keyup', e => this.keys[e.code] = false);
    }

    // ─── SHOP ────────────────────────────────────────────────────────────────
    buy(item) {
        const prices = {
            drill: 80, laser: 250, bomb: 120,
            oxygen_small: 40, oxygen_large: 100, oxygen_full: 180,
            lung: 200, shield: 300
        };
        const cost = prices[item];
        if (this.gold < cost) {
            this.spawnFT(W / 2, H / 2 - 30, '¡Oro insuficiente!', '#ff3d5a');
            return;
        }
        this.gold -= cost;
        switch (item) {
            case 'drill':
                this.weapon = 'drill';
                this.spawnFT(W / 2, H / 2 - 30, '⚙ Taladro activado', '#f5a623');
                break;
            case 'laser':
                this.weapon = 'laser';
                this.spawnFT(W / 2, H / 2 - 30, '⚡ ¡Láser activado!', '#00e5ff');
                break;
            case 'bomb':
                this.bombs += 3;
                this.spawnFT(W / 2, H / 2 - 30, '💣 +3 Bombas', '#ff8c00');
                break;
            case 'oxygen_small':
                this.oxygen = Math.min(this.oxygenMax, this.oxygen + 25);
                this.spawnFT(W / 2, H / 2 - 30, '+25% O₂', '#00aaff');
                break;
            case 'oxygen_large':
                this.oxygen = Math.min(this.oxygenMax, this.oxygen + 75);
                this.spawnFT(W / 2, H / 2 - 30, '+75% O₂', '#00aaff');
                break;
            case 'oxygen_full':
                this.oxygen = this.oxygenMax;
                this.spawnFT(W / 2, H / 2 - 30, '✨ ¡O₂ completo!', '#00e5ff');
                break;
            case 'lung':
                this.lungUpgrade = true;
                this.spawnFT(W / 2, H / 2 - 30, '🫁 Pulmones mejorados', '#39ff14');
                break;
            case 'shield':
                this.lives++;
                this.spawnFT(W / 2, H / 2 - 30, '🛡 +1 Vida', '#ff3d5a');
                break;
        }
        this.updateUI();
    }

    // ─── HELPERS ─────────────────────────────────────────────────────────────
    spawnFT(x, y, text, color) {
        this.floatingTexts.push(new FloatingText(x, y, text, color));
    }

    spawnParticles(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(x, y, color));
        }
    }

    getBlock(row, col) {
        if (row < 0 || row >= WORLD_ROWS || col < 0 || col >= COLS) return 'STONE';
        return this.world[row][col];
    }

    setBlock(row, col, type) {
        if (row < 0 || row >= WORLD_ROWS || col < 0 || col >= COLS) return;
        this.world[row][col] = type;
    }

    // Pixel coords of block
    blockPx(row, col) {
        return {
            x: col * BLOCK_SIZE,
            y: row * BLOCK_SIZE - this.cameraY
        };
    }

    // Player's grid position
    playerGrid() {
        return {
            row: Math.floor((this.player.y + this.player.h / 2) / BLOCK_SIZE),
            col: Math.floor((this.player.x + this.player.w / 2) / BLOCK_SIZE)
        };
    }

    // Max depth the player has reached (in meters)
    get maxDepthM() {
        const pg = this.playerGrid();
        return Math.max(0, (pg.row - SURFACE_ROWS) * 3);
    }

    // Hardness of the block at (row, col) considering weapon
    effectiveHardness(row, col) {
        const bt = BLOCK_TYPES[this.getBlock(row, col)];
        if (!bt) return 99;
        let h = bt.hardness;
        if (this.weapon === 'laser') h = Math.max(0, h - 5);
        if (this.weapon === 'drill') h = Math.max(1, h - 1);
        return h;
    }

    drillTime(row, col) {
        // frames needed to mine the block
        const h = this.effectiveHardness(row, col);
        if (h === 0) return 0;
        const base = h * 12;
        return base;
    }

    // ─── BOMB ──────────────────────────────────────────────────────────────
    useBomb() {
        if (this.bombs <= 0) return;
        this.bombs--;
        const { row, col } = this.playerGrid();
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                const r = row + dr, c = col + dc;
                const bt = BLOCK_TYPES[this.getBlock(r, c)];
                if (!bt || bt.id === 'AIR') continue;
                if (bt.special === 'lava') { this.takeDamage(); continue; }
                const bpx = this.blockPx(r, c);
                this.spawnParticles(bpx.x + BLOCK_SIZE / 2, bpx.y + BLOCK_SIZE / 2, bt.color || '#ff8c00', 6);
                this.collectBlock(r, c);
                this.setBlock(r, c, 'AIR');
            }
        }
        this.spawnFT(this.player.x + this.player.w / 2, this.player.y - 20, '💣 BOOM!', '#ff8c00');
        this.updateUI();
    }

    collectBlock(row, col) {
        const bt = BLOCK_TYPES[this.getBlock(row, col)];
        if (!bt || bt.id === 'AIR') return;
        this.score += bt.score;
        this.gold += bt.gold;
        if (bt.special === 'oxygen') {
            const gain = 20 + Math.random() * 15 | 0;
            this.oxygen = Math.min(this.oxygenMax, this.oxygen + gain);
            const bpx = this.blockPx(row, col);
            this.spawnFT(bpx.x + BLOCK_SIZE / 2, bpx.y - 4, `+${gain}% O₂`, '#00e5ff');
            this.oxyGlow = 60;
        }
        if (bt.gold > 0) {
            const bpx = this.blockPx(row, col);
            this.spawnFT(bpx.x + BLOCK_SIZE / 2, bpx.y - 4, `+${bt.gold}g`, '#ffd700');
        }
    }

    takeDamage() {
        if (this.player.invincible > 0) return;
        this.lives--;
        this.player.invincible = 120;
        this.spawnFT(this.player.x + this.player.w / 2, this.player.y - 20, '-1 ♥', '#ff3d5a');
        if (this.lives <= 0) this.gameOver = true;
        this.updateUI();
    }

    // ─── UPDATE ───────────────────────────────────────────────────────────────
    update(dt) {
        if (this.gameOver) return;

        this.lavaAnim += dt * 2;
        if (this.oxyGlow > 0) this.oxyGlow--;
        if (this.player.invincible > 0) this.player.invincible--;
        if (this.actionCooldown > 0) this.actionCooldown--;

        this.updateOxygen(dt);
        this.updatePlayer(dt);
        this.updateDrilling(dt);

        // FX
        this.floatingTexts.forEach(t => t.update());
        this.floatingTexts = this.floatingTexts.filter(t => t.active);
        this.particles.forEach(p => p.update());
        this.particles = this.particles.filter(p => p.active);

        // Camera follows player
        const targetCamY = this.player.y - H / 2 + this.player.h / 2;
        this.cameraY += (targetCamY - this.cameraY) * 0.12;
        this.cameraY = Math.max(0, this.cameraY);

        this.updateUI();
    }

    updateOxygen(dt) {
    // El oxígeno solo se gasta al taladrar
    if (this.player.drillTarget) {
        const { row, col } = this.player.drillTarget;
        const block = BLOCK_TYPES[this.getBlock(row, col)];
        
        // 1. Base de consumo: Una piedra normal (hardness 2) gastará aprox 2%
        // 2. Multiplicador de profundidad: Más suave (2% extra por fila en lugar de 4%)
        const depthRows = Math.max(0, this.playerGrid().row - SURFACE_ROWS);
        const depthFactor = 1 + (depthRows * 0.02); 
        
        const lungFactor = this.lungUpgrade ? 0.6 : 1; // Mejora de pulmón ahora es más efectiva (40% ahorro)
        
        // Ajustamos el drain para que un bloque de dureza 2 consuma ~2%
        // Hardness 1 (Tierra) -> ~1% | Hardness 5 (Diamante) -> ~5%
        const hardnessFactor = block ? block.hardness : 1;
        const drain = 0.015 * hardnessFactor * depthFactor * lungFactor * dt;

        this.oxygen -= drain;
        this.oxygen = Math.max(0, this.oxygen);
        }

        if (this.oxygen <= 0) {
            if (!this._suffocateTimer) this._suffocateTimer = 0;
            this._suffocateTimer += dt;
            if (this._suffocateTimer >= 2) {
                this._suffocateTimer = 0;
                this.takeDamage();
                this.spawnFT(this.player.x + this.player.w / 2, this.player.y - 20, '¡SIN OXÍGENO!', '#ff3d5a');
            }
        } else {
            this._suffocateTimer = 0;
        }
    }

    updatePlayer(dt) {
        const p = this.player;
        const speed = 3;

        // Horizontal movement (only when not drilling)
        if (!p.drillTarget) {
            if (this.keys['ArrowLeft'])  p.vx = -speed;
            else if (this.keys['ArrowRight']) p.vx = speed;
            else p.vx = 0;
        } else {
            p.vx = 0;
        }

        // Gravity
        p.vy += 0.4;
        if (p.vy > 10) p.vy = 10;

        // Apply velocity with collision
        this.movePlayer(p.vx, p.vy);

        // Jump
        if ((this.keys['ArrowUp'] || this.keys['Space']) && p.onGround && !p.drillTarget) {
            p.vy = -9;
            p.onGround = false;
        }

        // Start drilling
        if (!p.drillTarget && this.actionCooldown <= 0) {
            let drow = null, dcol = null;
            const { row, col } = this.playerGrid();

            if (this.keys['ArrowDown']) {
                drow = row + 1; dcol = col;
            } else if (this.keys['ArrowLeft'] && p.onGround) {
                drow = row; dcol = col - 1;
            } else if (this.keys['ArrowRight'] && p.onGround) {
                drow = row; dcol = col + 1;
            }

            if (drow !== null && dcol !== null) {
                const bt = BLOCK_TYPES[this.getBlock(drow, dcol)];
                if (bt && bt.id !== 'AIR' && bt.hardness > 0) {
                    if (bt.special !== 'lava') {
                        p.drillTarget = { row: drow, col: dcol };
                        p.drillProgress = 0;
                    }
                }
            }
        }
    }

    movePlayer(vx, vy) {
        const p = this.player;
        p.onGround = false;

        // Move X
        p.x += vx;
        this.resolveCollisionsX();

        // Move Y
        p.y += vy;
        this.resolveCollisionsY();

        // Bounds
        if (p.x < 0) p.x = 0;
        if (p.x + p.w > W) p.x = W - p.w;
        if (p.y < 0) { p.y = 0; p.vy = 0; }
    }

    resolveCollisionsX() {
        const p = this.player;
        const rows = [
            Math.floor(p.y / BLOCK_SIZE),
            Math.floor((p.y + p.h - 1) / BLOCK_SIZE)
        ];
        const cols = [
            Math.floor(p.x / BLOCK_SIZE),
            Math.floor((p.x + p.w - 1) / BLOCK_SIZE)
        ];

        for (const r of rows) {
            for (const c of cols) {
                const bt = BLOCK_TYPES[this.getBlock(r, c)];
                if (!bt || bt.hardness === 0 && bt.id !== 'LAVA') continue;
                if (bt.special === 'lava') { this.takeDamage(); continue; }
                // Push out
                const bx = c * BLOCK_SIZE;
                if (p.vx > 0) p.x = bx - p.w;
                else if (p.vx < 0) p.x = bx + BLOCK_SIZE;
                p.vx = 0;
            }
        }
    }

    resolveCollisionsY() {
        const p = this.player;
        const rows = [
            Math.floor(p.y / BLOCK_SIZE),
            Math.floor((p.y + p.h - 1) / BLOCK_SIZE)
        ];
        const cols = [
            Math.floor(p.x / BLOCK_SIZE),
            Math.floor((p.x + p.w - 1) / BLOCK_SIZE)
        ];

        for (const r of rows) {
            for (const c of cols) {
                const bt = BLOCK_TYPES[this.getBlock(r, c)];
                if (!bt || (bt.hardness === 0 && bt.id !== 'LAVA')) continue;
                if (bt.special === 'lava') { this.takeDamage(); continue; }
                const by = r * BLOCK_SIZE;
                if (p.vy > 0) {
                    p.y = by - p.h;
                    p.vy = 0;
                    p.onGround = true;
                } else if (p.vy < 0) {
                    p.y = by + BLOCK_SIZE;
                    p.vy = 0;
                }
            }
        }
    }

    updateDrilling(dt) {
        const p = this.player;
        if (!p.drillTarget) return;

        const { row, col } = p.drillTarget;
        const needed = this.drillTime(row, col);
        p.drillProgress++;

        // Vibrate visually
        if (p.drillProgress % 4 < 2) {
            // small shake applied in draw
        }

        if (p.drillProgress >= needed) {
            // Mine the block
            const bt = BLOCK_TYPES[this.getBlock(row, col)];
            const bpx = this.blockPx(row, col);
            const cx = bpx.x + BLOCK_SIZE / 2;
            const cy = bpx.y + BLOCK_SIZE / 2;

            this.spawnParticles(cx, cy, bt.color || '#888', 10);
            if (bt.score > 0) this.spawnFT(cx, cy - 4, `+${bt.score}`, '#00e5ff');

            this.collectBlock(row, col);
            this.setBlock(row, col, 'AIR');

            p.drillTarget = null;
            p.drillProgress = 0;
            this.actionCooldown = 6;
            this.updateUI();
        }
    }

    // ─── UI ───────────────────────────────────────────────────────────────────
    updateUI() {
        document.getElementById('score').innerText = this.score;
        document.getElementById('gold').innerText = this.gold;
        document.getElementById('depth').innerText = this.maxDepthM + 'm';
        document.getElementById('lives').innerText = '♥'.repeat(Math.max(0, this.lives));

        const weaponNames = { pick: 'PICO', drill: 'TALADRO', laser: 'LÁSER', bomb: 'BOMBA' };
        let wname = weaponNames[this.weapon] || this.weapon;
        if (this.weapon === 'bomb') wname = `BOMBA(${this.bombs})`;
        document.getElementById('weapon-name').innerText = wname;

        const pct = Math.max(0, Math.min(100, this.oxygen));
        const bar = document.getElementById('oxygen-bar');
        const txt = document.getElementById('oxygen-text');
        bar.style.width = pct + '%';
        txt.innerText = Math.floor(pct) + '%';
        bar.className = 'oxygen-bar';
        if (pct < 25) bar.classList.add('critical');
        else if (pct < 50) bar.classList.add('warning');
    }

    // ─── DRAW ─────────────────────────────────────────────────────────────────
    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, W, H);

        this.drawBackground(ctx);
        this.drawWorld(ctx);
        this.drawPlayer(ctx);
        this.drawDrillProgress(ctx);

        // FX
        this.particles.forEach(p => p.draw(ctx));
        this.floatingTexts.forEach(t => t.draw(ctx));

        this.drawDepthHints(ctx);

        if (this.oxyGlow > 0) {
            ctx.save();
            ctx.globalAlpha = (this.oxyGlow / 60) * 0.35;
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(0, 0, W, H);
            ctx.restore();
        }

        if (this.gameOver) this.drawGameOver(ctx);
    }

    drawBackground(ctx) {
        // Sky gradient for top
        const surfacePx = SURFACE_ROWS * BLOCK_SIZE - this.cameraY;
        if (surfacePx > 0) {
            const sky = ctx.createLinearGradient(0, 0, 0, surfacePx);
            sky.addColorStop(0, '#0a0e2a');
            sky.addColorStop(1, '#1a2a50');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, W, surfacePx);
            // Stars
            ctx.save();
            this.stars.forEach(s => {
                ctx.globalAlpha = s.a;
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(s.x, s.y - this.cameraY * 0.2, s.r, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.restore();
        }
    }

    drawWorld(ctx) {
        const startRow = Math.max(0, Math.floor(this.cameraY / BLOCK_SIZE) - 1);
        const endRow = Math.min(WORLD_ROWS - 1, startRow + VISIBLE_ROWS + 2);

        for (let r = startRow; r <= endRow; r++) {
            for (let c = 0; c < COLS; c++) {
                const type = this.world[r][c];
                if (type === 'AIR') continue;
                const bt = BLOCK_TYPES[type];
                if (!bt || !bt.color) continue;

                const px = c * BLOCK_SIZE;
                const py = r * BLOCK_SIZE - this.cameraY;

                this.drawBlock(ctx, bt, px, py, r, c);
            }
        }
    }

    drawBlock(ctx, bt, px, py, row, col) {
        const s = BLOCK_SIZE;
        ctx.save();

        if (bt.special === 'lava') {
            // Animated lava
            const t = this.lavaAnim;
            const grad = ctx.createLinearGradient(px, py, px, py + s);
            grad.addColorStop(0, `hsl(${20 + Math.sin(t + col * 0.7) * 10}, 100%, 50%)`);
            grad.addColorStop(1, `hsl(${5 + Math.sin(t * 1.3 + row * 0.5) * 5}, 100%, 30%)`);
            ctx.fillStyle = grad;
            ctx.fillRect(px, py, s, s);
            // Glow
            ctx.shadowColor = '#ff4400';
            ctx.shadowBlur = 10 + Math.sin(t * 2) * 4;
            ctx.strokeStyle = '#ff6600';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
        } else if (bt.special === 'oxygen') {
            // Pulsing oxygen bubble
            const pulse = Math.sin(this.lavaAnim * 2 + col * 0.9) * 0.15 + 0.85;
            ctx.globalAlpha = pulse;
            ctx.fillStyle = '#001a33';
            ctx.fillRect(px, py, s, s);
            // Bubble
            const cx = px + s / 2, cy = py + s / 2;
            const r = s * 0.38;
            const bgrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
            bgrad.addColorStop(0, '#66d4ff');
            bgrad.addColorStop(0.6, '#0088cc');
            bgrad.addColorStop(1, '#004466');
            ctx.fillStyle = bgrad;
            ctx.shadowColor = '#00e5ff';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            // O₂ label
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 9px Share Tech Mono';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('O₂', cx, cy);
        } else {
            // Normal block with subtle texture
            ctx.fillStyle = bt.color;
            ctx.fillRect(px, py, s, s);

            // Top highlight
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(px, py, s, 3);
            ctx.fillRect(px, py, 3, s);

            // Bottom shadow
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(px, py + s - 3, s, 3);
            ctx.fillRect(px + s - 3, py, 3, s);

            // Border
            ctx.strokeStyle = bt.border || 'rgba(0,0,0,0.3)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);

            // Gem sparkle for valuable blocks
            if (bt.id === 'DIAMOND' || bt.id === 'RUBY' || bt.id === 'GOLD') {
                const t = this.lavaAnim;
                const sp = Math.sin(t * 3 + col * 1.3 + row * 0.7) * 0.5 + 0.5;
                ctx.globalAlpha = sp * 0.8;
                ctx.fillStyle = '#fff';
                ctx.shadowColor = bt.color;
                ctx.shadowBlur = 8;
                const mx = px + s / 2, my = py + s / 2;
                ctx.beginPath();
                ctx.moveTo(mx, my - 5);
                ctx.lineTo(mx + 2, my);
                ctx.lineTo(mx, my + 5);
                ctx.lineTo(mx - 2, my);
                ctx.closePath();
                ctx.fill();
            }
        }

        ctx.restore();
    }

    drawPlayer(ctx) {
        const p = this.player;
        const px = p.x;
        const py = p.y - this.cameraY;

        // Flicker if invincible
        if (p.invincible > 0 && Math.floor(p.invincible / 6) % 2 === 0) return;

        // Drilling shake
        let shakeX = 0, shakeY = 0;
        if (p.drillTarget) {
            shakeX = (Math.random() - 0.5) * 2;
            shakeY = (Math.random() - 0.5) * 2;
        }

        ctx.save();
        ctx.translate(shakeX, shakeY);

        // Glow
        ctx.shadowColor = '#f5a623';
        ctx.shadowBlur = 16;

        // Body
        const grad = ctx.createLinearGradient(px, py, px, py + p.h);
        grad.addColorStop(0, '#e8c87a');
        grad.addColorStop(1, '#b8832a');
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, p.w, p.h);

        // Helmet visor
        ctx.fillStyle = '#00aaff';
        ctx.globalAlpha = 0.9;
        ctx.fillRect(px + 4, py + 3, p.w - 8, p.h * 0.45);

        // Oxygen indicator on helmet
        const oxyPct = this.oxygen / this.oxygenMax;
        ctx.fillStyle = oxyPct > 0.5 ? '#00e5ff' : oxyPct > 0.25 ? '#ffd700' : '#ff3d5a';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(px + 4, py + 3, (p.w - 8) * oxyPct, p.h * 0.45);

        ctx.globalAlpha = 1;

        // Pick/drill icon
        ctx.fillStyle = '#ccc';
        ctx.shadowBlur = 4;
        if (p.drillTarget) {
            // Spinning drill
            ctx.save();
            ctx.translate(px + p.w / 2, py + p.h - 2);
            ctx.rotate(p.drillProgress * 0.3);
            ctx.fillStyle = '#aaa';
            ctx.fillRect(-1, -6, 2, 6);
            ctx.fillStyle = '#f5a623';
            ctx.fillRect(-3, -8, 6, 4);
            ctx.restore();
        } else {
            // Pickaxe
            ctx.fillRect(px + p.w / 2 - 1, py - 6, 2, 7);
            ctx.fillRect(px + p.w / 2 - 5, py - 7, 10, 3);
        }

        ctx.restore();
    }

    drawDrillProgress(ctx) {
        const p = this.player;
        if (!p.drillTarget) return;
        const { row, col } = p.drillTarget;
        const needed = this.drillTime(row, col);
        const pct = p.drillProgress / needed;
        const bpx = col * BLOCK_SIZE;
        const bpy = row * BLOCK_SIZE - this.cameraY;

        // Crack overlay
        ctx.save();
        ctx.globalAlpha = pct * 0.7;
        ctx.fillStyle = '#000';
        ctx.fillRect(bpx, bpy, BLOCK_SIZE, BLOCK_SIZE);

        // Crack lines
        ctx.globalAlpha = pct;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        const cx = bpx + BLOCK_SIZE / 2, cy = bpy + BLOCK_SIZE / 2;
        const maxLen = BLOCK_SIZE * 0.5 * pct;
        for (let i = 0; i < 5; i++) {
            const angle = (i / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(angle) * maxLen, cy + Math.sin(angle) * maxLen);
            ctx.stroke();
        }

        // Progress bar
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#222';
        ctx.fillRect(bpx, bpy + BLOCK_SIZE - 5, BLOCK_SIZE, 5);
        ctx.fillStyle = '#f5a623';
        ctx.fillRect(bpx, bpy + BLOCK_SIZE - 5, BLOCK_SIZE * pct, 5);
        ctx.restore();
    }

    drawDepthHints(ctx) {
        // Depth zone label
        const depth = this.maxDepthM;
        let zone = '', zcolor = '#aaa';
        if (depth < 30) { zone = '🌿 SUPERFICIE'; zcolor = '#7adb78'; }
        else if (depth < 90) { zone = '⛏ SUBSUELO'; zcolor = '#b87333'; }
        else if (depth < 210) { zone = '💎 CAVERNAS'; zcolor = '#00e5ff'; }
        else if (depth < 450) { zone = '🔥 PROFUNDIDADES'; zcolor = '#ff6600'; }
        else { zone = '💀 ABISMO'; zcolor = '#ff3d5a'; }

        ctx.save();
        ctx.font = "bold 11px 'Share Tech Mono', monospace";
        ctx.fillStyle = zcolor;
        ctx.globalAlpha = 0.7;
        ctx.textAlign = 'left';
        ctx.fillText(zone, 6, H - 8);

        // Controls hint (only at start)
        if (depth < 5) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = '#aaa';
            ctx.textAlign = 'right';
            ctx.fillText('← → mover  ↑ saltar  ↓ excavar  SPACE bomba', W - 6, H - 8);
        }
        ctx.restore();
    }

    drawGameOver(ctx) {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(0, 0, W, H);

        ctx.textAlign = 'center';
        ctx.shadowColor = '#ff3d5a';
        ctx.shadowBlur = 30;
        ctx.fillStyle = '#ff3d5a';
        ctx.font = "bold 60px 'Oswald', sans-serif";
        ctx.fillText('GAME OVER', W / 2, H / 2 - 60);

        ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffd700';
        ctx.font = "28px 'Oswald', sans-serif";
        ctx.fillText(`Profundidad: ${this.maxDepthM}m`, W / 2, H / 2 - 10);
        ctx.fillStyle = '#00e5ff';
        ctx.fillText(`Puntuación: ${this.score}`, W / 2, H / 2 + 30);
        ctx.fillStyle = '#aaa';
        ctx.font = "16px 'Share Tech Mono', monospace";
        ctx.shadowBlur = 0;
        ctx.fillText('Recarga la página para volver a jugar', W / 2, H / 2 + 75);
        ctx.restore();
    }

    // ─── LOOP ────────────────────────────────────────────────────────────────
    loop(now) {
        const dt = Math.min((now - this.lastTime) / 1000, 0.05) * 60; // normalized to 60fps
        this.lastTime = now;

        this.update(dt);
        this.draw();
        requestAnimationFrame(t => this.loop(t));
    }
}

const game = new Game();