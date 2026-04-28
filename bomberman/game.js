/**
 * JS BOMBER — versión completa
 * ✔ Vidas y Escudos en tienda
 * ✔ Letreros BOOOM animados en cada explosión
 * ✔ Las bombas NO se borran cuando otra explota (solo reacción en cadena)
 * ✔ Escudo absorbe un golpe y parpadea en azul
 * ✔ WASD + flechas, potencia = alcance real, múltiples niveles
 */

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

const TILE = 40, ROWS = 13, COLS = 15;
canvas.width  = COLS * TILE;
canvas.height = ROWS * TILE;

const EMPTY = 0, WALL = 1, BLOCK = 2;

const LEVEL_THEMES = [
    { g1:'#1a3a1a', g2:'#1e4020', wall:'#2d2d4a', wA:'#3d3d6a', blk:'#6b4c2a', bA:'#8d6e63' },
    { g1:'#1a1a3a', g2:'#20203e', wall:'#4a2d2d', wA:'#6a3d3d', blk:'#2a4c6b', bA:'#3d6e8d' },
    { g1:'#1a2a1a', g2:'#1e3020', wall:'#4a3a2d', wA:'#6a5a3d', blk:'#4c2a6b', bA:'#6e3d8d' },
    { g1:'#2a1a1a', g2:'#301e1e', wall:'#1a3a3a', wA:'#2a5a5a', blk:'#6b2a2a', bA:'#8d3d3d' },
    { g1:'#0a0a1a', g2:'#0e0e20', wall:'#3a2d4a', wA:'#5a3d6a', blk:'#4a6b2a', bA:'#6e8d3d' },
];

// ── Variantes del letrero ──────────────────────────────────────────────────
const BOOM_TEXTS  = ['BOOOM!', 'KABOOM!', 'WHAM!', '💥 BOOM!', 'POW!', 'BAAANG!', 'KA-POW!'];
const BOOM_COLORS = ['#ff6600','#ffcc00','#ff3300','#ff9900','#ffee00','#ff4488'];

// ── Estado global ──────────────────────────────────────────────────────────
let gameState, player, map, explosionCells, keysHeld, lastMoveTime;
let overlayNextAction = null;

function defaultGameState() {
    return {
        money:         0,
        maxBombs:      1,
        bombPower:     1,
        speedLevel:    1,
        shields:       0,
        activeBombs:   [],
        level:         1,
        lives:         3,
        gameOver:      false,
        levelComplete: false,
    };
}

function defaultPlayer() {
    return { x:1, y:1, alive:true, shieldFlash:0 };
}

// ── Mapa ───────────────────────────────────────────────────────────────────
function initMap(level) {
    const chance = Math.min(0.35 + (level - 1) * 0.04, 0.60);
    map = [];
    for (let r = 0; r < ROWS; r++) {
        map[r] = [];
        for (let c = 0; c < COLS; c++) {
            if (r===0 || r===ROWS-1 || c===0 || c===COLS-1 || (r%2===0 && c%2===0)) {
                map[r][c] = WALL;
            } else if (Math.random() < chance && !(r<=2 && c<=2)) {
                map[r][c] = BLOCK;
            } else {
                map[r][c] = EMPTY;
            }
        }
    }
}

function countBlocks() {
    let n = 0;
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) if (map[r][c]===BLOCK) n++;
    return n;
}

// ── Init ───────────────────────────────────────────────────────────────────
function init(fromSave = false) {
    if (!fromSave) gameState = defaultGameState();
    player        = defaultPlayer();
    explosionCells = [];
    keysHeld      = {};
    lastMoveTime  = 0;
    gameState.activeBombs  = [];
    gameState.gameOver     = false;
    gameState.levelComplete = false;
    initMap(gameState.level);
    updateUI();
    hideOverlay();
}

// ── Bombas ─────────────────────────────────────────────────────────────────
function placeBomb() {
    if (gameState.activeBombs.length >= gameState.maxBombs) return;
    if (gameState.activeBombs.some(b => b.x===player.x && b.y===player.y)) return;

    const bomb = {
        x:      player.x,
        y:      player.y,
        timer:  2000,
        power:  gameState.bombPower,
        placed: performance.now(),
        exploding: false,
    };
    gameState.activeBombs.push(bomb);
    updateUI();
    bomb._timeout = setTimeout(() => triggerExplode(bomb), bomb.timer);
}

function triggerExplode(bomb) {
    if (bomb.exploding) return;   // evitar doble disparo
    bomb.exploding = true;
    clearTimeout(bomb._timeout);
    // NO filtramos las demás bombas aquí — solo quitamos ESTA
    gameState.activeBombs = gameState.activeBombs.filter(b => b !== bomb);

    const dirs = [[0,0],[0,1],[0,-1],[1,0],[-1,0]];
    let hitSomething = false;

    dirs.forEach(([dr,dc]) => {
        const maxSteps = (dr===0 && dc===0) ? 0 : bomb.power;
        for (let i=0; i<=maxSteps; i++) {
            const tx = bomb.x + dc*i;
            const ty = bomb.y + dr*i;
            if (ty<0||ty>=ROWS||tx<0||tx>=COLS) break;
            if (map[ty][tx]===WALL) break;

            addExplosion(tx, ty, i*40);

            if (map[ty][tx]===BLOCK) {
                map[ty][tx] = EMPTY;
                gameState.money += 10 + (gameState.level-1)*3;
                hitSomething = true;
                updateUI();
                break;
            }

            // ¿Golpea al jugador?
            if (tx===player.x && ty===player.y && player.alive) {
                hitSomething = true;
                handlePlayerHit();
            }

            // Reacción en cadena: detonar otra bomba (pero NO borrarla aquí)
            const chainBomb = gameState.activeBombs.find(b => b.x===tx && b.y===ty && !b.exploding);
            if (chainBomb) {
                setTimeout(() => triggerExplode(chainBomb), 80);
            }
        }
    });

    // Letrero BOOOM en la posición de la bomba
    spawnBoom(bomb.x * TILE + TILE/2, bomb.y * TILE + TILE/2);

    if (countBlocks()===0 && !gameState.levelComplete) {
        setTimeout(levelUp, 800);
    }
    updateUI();
}

// ── Explosión visual ───────────────────────────────────────────────────────
function addExplosion(x, y, delay=0) {
    setTimeout(() => {
        explosionCells.push({
            x, y,
            alpha: 1.0,
            born: performance.now(),
            duration: 520 + Math.random()*180,
        });
    }, delay);
}

function updateExplosions(now) {
    explosionCells = explosionCells.filter(e => {
        e.alpha = Math.max(0, 1 - (now - e.born) / e.duration);
        return e.alpha > 0;
    });
}

// ── BOOM labels ────────────────────────────────────────────────────────────
function spawnBoom(canvasX, canvasY) {
    const rect   = canvas.getBoundingClientRect();
    const cont   = document.getElementById('boom-container');

    // Convertir coordenadas canvas → viewport
    const scaleX = rect.width  / canvas.width;
    const scaleY = rect.height / canvas.height;
    const vx = rect.left + canvasX * scaleX;
    const vy = rect.top  + canvasY * scaleY;

    const el = document.createElement('div');
    el.className  = 'boom-label';

    const txt   = BOOM_TEXTS [Math.floor(Math.random() * BOOM_TEXTS.length)];
    const color = BOOM_COLORS[Math.floor(Math.random() * BOOM_COLORS.length)];
    const size  = 18 + Math.floor(Math.random() * 14); // 18–32 px
    const angle = (Math.random() - 0.5) * 30;          // ±15°

    el.textContent    = txt;
    el.style.color    = color;
    el.style.fontSize = size + 'px';
    el.style.left     = (vx - 60) + 'px';
    el.style.top      = (vy - 30) + 'px';
    el.style.transform = `rotate(${angle}deg)`;

    cont.appendChild(el);
    setTimeout(() => el.remove(), 1200);
}

// ── Muerte / Escudo ────────────────────────────────────────────────────────
function handlePlayerHit() {
    if (!player.alive) return;

    if (gameState.shields > 0) {
        // Escudo absorbe el golpe
        gameState.shields--;
        player.shieldFlash = performance.now() + 800; // parpadeo azul 0.8s
        showToast('🛡️ ¡Escudo absorbió el golpe!');
        updateUI();
        return;
    }
    killPlayer();
}

function killPlayer() {
    if (!player.alive) return;
    player.alive = false;
    gameState.lives--;
    updateUI();

    if (gameState.lives <= 0) {
        gameState.gameOver = true;
        setTimeout(() => showOverlay(
            '💥 GAME OVER',
            `Llegaste al nivel ${gameState.level}\nDinero: $${gameState.money}`,
            '🔄 JUGAR DE NUEVO',
            'restart'
        ), 700);
    } else {
        setTimeout(() => { player = defaultPlayer(); }, 1200);
    }
}

// ── Nivel ──────────────────────────────────────────────────────────────────
function levelUp() {
    gameState.levelComplete = true;
    gameState.level++;
    const bonus = gameState.level * 20;
    gameState.money += bonus;

    setTimeout(() => showOverlay(
        `🎉 NIVEL ${gameState.level-1} COMPLETO`,
        `Avanzas al nivel ${gameState.level}\n+$${bonus} de bonus`,
        '▶ SIGUIENTE NIVEL',
        'nextlevel'
    ), 300);
}

function startNextLevel() {
    gameState.activeBombs   = [];
    player                  = defaultPlayer();
    explosionCells          = [];
    gameState.gameOver      = false;
    gameState.levelComplete = false;
    initMap(gameState.level);
    updateUI();
    hideOverlay();
}

// ── Controles ──────────────────────────────────────────────────────────────
window.addEventListener('keydown', e => {
    keysHeld[e.key] = true;
    if (e.key===' ' || e.key==='Spacebar') { e.preventDefault(); placeBomb(); }
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
});
window.addEventListener('keyup',  e => { keysHeld[e.key] = false; });

function handleMovement(now) {
    if (!player.alive || gameState.gameOver || gameState.levelComplete) return;
    const delay = Math.max(60, 150 - (gameState.speedLevel-1)*25);
    if (now - lastMoveTime < delay) return;

    let dx=0, dy=0;
    if      (keysHeld['ArrowUp']   ||keysHeld['w']||keysHeld['W']) dy=-1;
    else if (keysHeld['ArrowDown'] ||keysHeld['s']||keysHeld['S']) dy= 1;
    else if (keysHeld['ArrowLeft'] ||keysHeld['a']||keysHeld['A']) dx=-1;
    else if (keysHeld['ArrowRight']||keysHeld['d']||keysHeld['D']) dx= 1;
    if (!dx && !dy) return;

    const nx=player.x+dx, ny=player.y+dy;
    if (ny>=0&&ny<ROWS&&nx>=0&&nx<COLS) {
        const hasBomb = gameState.activeBombs.some(b=>b.x===nx&&b.y===ny);
        if (map[ny][nx]===EMPTY && !hasBomb) {
            player.x=nx; player.y=ny;
            lastMoveTime=now;
            // Caminar sobre explosión activa
            if (explosionCells.some(e=>e.x===nx&&e.y===ny&&e.alpha>0.3) && player.alive) {
                handlePlayerHit();
            }
        }
    }
}

// ── Tienda ─────────────────────────────────────────────────────────────────
window.buyUpgrade = function(type) {
    const prices = { count:50, power:75, speed:60, life:100, shield:80 };
    const price  = prices[type];
    if (gameState.money < price) { showToast('💰 Dinero insuficiente'); return; }

    gameState.money -= price;
    switch(type) {
        case 'count':  gameState.maxBombs++;                                showToast(`💣 Bombas máx: ${gameState.maxBombs}`);     break;
        case 'power':  gameState.bombPower++;                               showToast(`💥 Potencia: ${gameState.bombPower}`);       break;
        case 'speed':  gameState.speedLevel=Math.min(gameState.speedLevel+1,5); showToast(`⚡ Velocidad: ${gameState.speedLevel}`); break;
        case 'life':   gameState.lives++;                                   showToast(`❤️ Vida extra!`);                            break;
        case 'shield': gameState.shields++;                                 showToast(`🛡️ Escudo activo!`);                        break;
    }
    updateUI();
};

// ── Guardar / Cargar ───────────────────────────────────────────────────────
window.saveGame = function() {
    try {
        localStorage.setItem('jsbomber_save', JSON.stringify({
            gameState: { ...gameState, activeBombs:[] },
            map,
            ts: Date.now()
        }));
        showToast('💾 Partida guardada');
    } catch(e) { showToast('❌ Error al guardar'); }
};

window.loadGame = function() {
    try {
        const raw = localStorage.getItem('jsbomber_save');
        if (!raw) { showToast('📂 No hay partida guardada'); return; }
        const save = JSON.parse(raw);
        gameState = { ...save.gameState, activeBombs:[] };
        map = save.map;
        player = defaultPlayer();
        explosionCells = [];
        keysHeld = {};
        lastMoveTime = 0;
        updateUI();
        showToast(`📂 Nivel ${gameState.level} cargado`);
    } catch(e) { showToast('❌ Error al cargar'); }
};

window.restartGame = function() {
    showOverlay('🔄 REINICIAR','¿Estás seguro?\nSe perderá el progreso actual.','✓ SÍ, REINICIAR','restart');
};

// ── UI ─────────────────────────────────────────────────────────────────────
function updateUI() {
    document.getElementById('money').textContent          = gameState.money;
    document.getElementById('level-display').textContent  = gameState.level;
    document.getElementById('lives').textContent          = gameState.lives;
    document.getElementById('shields').textContent        = gameState.shields;
    document.getElementById('active-bombs-val').textContent = `${gameState.activeBombs.length}/${gameState.maxBombs}`;
    document.getElementById('power-val').textContent      = gameState.bombPower;
    document.getElementById('speed-val').textContent      = gameState.speedLevel;
    document.getElementById('shields-val').textContent    = gameState.shields;
}

// ── Overlay ────────────────────────────────────────────────────────────────
function showOverlay(title, sub, btn, action) {
    overlayNextAction = action;
    document.getElementById('overlay-title').textContent    = title;
    document.getElementById('overlay-subtitle').textContent = sub;
    document.getElementById('overlay-btn').textContent      = btn;
    document.getElementById('overlay').classList.remove('hidden');
}
function hideOverlay() {
    document.getElementById('overlay').classList.add('hidden');
    overlayNextAction = null;
}
window.overlayAction = function() {
    if (overlayNextAction==='restart')   init(false);
    else if (overlayNextAction==='nextlevel') startNextLevel();
    hideOverlay();
};

// ── Toast ──────────────────────────────────────────────────────────────────
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(t._tid);
    t._tid = setTimeout(()=>t.classList.add('hidden'), 2000);
}

// ── Renderizado ────────────────────────────────────────────────────────────
function getTheme() { return LEVEL_THEMES[(gameState.level-1) % LEVEL_THEMES.length]; }

function drawBoard(theme) {
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
        ctx.fillStyle = ((r+c)%2===0) ? theme.g1 : theme.g2;
        ctx.fillRect(c*TILE, r*TILE, TILE, TILE);
    }
}

function drawTiles(theme) {
    for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++) {
        const x=c*TILE, y=r*TILE;
        if (map[r][c]===WALL) {
            ctx.fillStyle = theme.wall;
            ctx.fillRect(x,y,TILE,TILE);
            ctx.fillStyle = theme.wA;
            ctx.fillRect(x+4,y+4,TILE-8,6);
            ctx.fillRect(x+4,y+TILE-10,TILE-8,6);
            ctx.fillStyle='rgba(255,255,255,0.05)';
            ctx.fillRect(x,y,3,3);
            ctx.fillRect(x+TILE-3,y+TILE-3,3,3);
        } else if (map[r][c]===BLOCK) {
            ctx.fillStyle = theme.blk;
            ctx.fillRect(x,y,TILE,TILE);
            ctx.fillStyle = theme.bA;
            ctx.fillRect(x+3,y+3,TILE-6,4);
            ctx.fillRect(x+3,y+3,4,TILE-6);
            ctx.fillStyle='rgba(0,0,0,0.3)';
            ctx.fillRect(x+TILE-7,y+3,4,TILE-6);
            ctx.fillRect(x+3,y+TILE-7,TILE-6,4);
            ctx.fillStyle='rgba(255,255,255,0.12)';
            ctx.fillRect(x+TILE/2-1,y+4,2,TILE-8);
            ctx.fillRect(x+4,y+TILE/2-1,TILE-8,2);
        }
    }
}

function drawExplosions() {
    explosionCells.forEach(e => {
        const x=e.x*TILE, y=e.y*TILE, a=e.alpha;
        ctx.save();
        ctx.globalAlpha = a*0.95;
        const g = ctx.createRadialGradient(x+TILE/2,y+TILE/2,2,x+TILE/2,y+TILE/2,TILE/2);
        g.addColorStop(0,   '#ffffff');
        g.addColorStop(0.2, '#ffe066');
        g.addColorStop(0.5, '#ff8800');
        g.addColorStop(1,   'rgba(200,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x,y,TILE,TILE);
        if (a>0.6) {
            ctx.globalAlpha = (a-0.6)*2.5;
            ctx.fillStyle = 'white';
            ctx.fillRect(x+TILE*0.25,y+TILE*0.25,TILE*0.5,TILE*0.5);
        }
        ctx.globalAlpha = a*0.7;
        for (let i=0;i<4;i++) {
            const px = x+(Math.sin(i*1.57+e.born*0.01)*0.4+0.3)*TILE;
            const py = y+(Math.cos(i*1.57+e.born*0.01)*0.4+0.3)*TILE;
            ctx.fillStyle = i%2===0?'#ffcc00':'#ff4400';
            ctx.fillRect(px,py,4,4);
        }
        ctx.restore();
    });
}

function drawBombs(now) {
    gameState.activeBombs.forEach(b => {
        const progress = Math.min((now-b.placed)/b.timer, 1);
        const pulse    = 0.85 + Math.sin(progress*Math.PI*6)*0.15;
        const cx = b.x*TILE+TILE/2, cy = b.y*TILE+TILE/2;
        const r  = (TILE/2.5)*pulse;

        ctx.save();
        ctx.shadowColor = 'rgba(255,80,0,0.8)';
        ctx.shadowBlur  = 15*progress+5;

        // sombra
        ctx.fillStyle='#1a1a1a';
        ctx.beginPath(); ctx.arc(cx,cy+2,r,0,Math.PI*2); ctx.fill();

        // cuerpo
        const grd = ctx.createRadialGradient(cx-4,cy-4,2,cx,cy,r);
        grd.addColorStop(0,'#666'); grd.addColorStop(1,'#1a1a1a');
        ctx.fillStyle=grd;
        ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();

        // brillo
        ctx.fillStyle='rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.ellipse(cx-r*0.3,cy-r*0.3,r*0.3,r*0.2,-0.5,0,Math.PI*2); ctx.fill();

        // mecha
        ctx.strokeStyle='#8B4513'; ctx.lineWidth=2;
        ctx.beginPath();
        ctx.moveTo(cx+r*0.5,cy-r*0.6);
        ctx.quadraticCurveTo(cx+r,cy-r*1.2,cx+r*0.7,cy-r*1.5);
        ctx.stroke();

        // chispa
        if (progress>0.1) {
            ctx.fillStyle  = progress>0.7?'#ff4400':'#ffcc00';
            ctx.shadowColor= progress>0.7?'#ff0000':'#ffaa00';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(cx+r*0.7,cy-r*1.5,3+Math.random()*2,0,Math.PI*2);
            ctx.fill();
        }
        ctx.restore();
    });
}

function drawPlayer(now) {
    if (!player.alive) return;
    const shielded   = gameState.shields > 0;
    const flashingShield = player.shieldFlash && now < player.shieldFlash;
    const blinkShield = flashingShield && (Math.floor(now/80)%2===0);

    ctx.save();

    // Parpadeo tras perder vida (invincibility frames sencillos)
    // No implementado aquí para claridad, el jugador reaparece tras 1.2s

    const x=player.x*TILE, y=player.y*TILE, pad=4;

    if (shielded || blinkShield) {
        // Halo de escudo
        ctx.shadowColor = blinkShield ? '#ffffff' : '#7ca6ff';
        ctx.shadowBlur  = blinkShield ? 24 : 14;
    }

    // Sombra del jugador
    ctx.fillStyle='rgba(0,0,0,0.4)';
    ctx.fillRect(x+pad+2,y+pad+4,TILE-pad*2,TILE-pad*2);

    // Cuerpo (azul o plateado con escudo)
    const c0 = shielded ? '#aaccff' : '#6ee0ff';
    const c1 = shielded ? '#3366bb' : '#0077cc';
    const bg = ctx.createLinearGradient(x+pad,y+pad,x+pad,y+TILE-pad);
    bg.addColorStop(0,c0); bg.addColorStop(1,c1);
    ctx.fillStyle=bg;
    ctx.fillRect(x+pad,y+pad,TILE-pad*2,TILE-pad*2);

    // Cara
    ctx.fillStyle='#ffe0b0';
    ctx.fillRect(x+pad+2,y+pad+2,TILE-pad*2-4,14);

    // Ojos
    ctx.fillStyle='#222';
    ctx.fillRect(x+pad+4,y+pad+4,4,4);
    ctx.fillRect(x+TILE-pad-10,y+pad+4,4,4);

    // Icono de escudo encima si activo
    if (shielded) {
        ctx.font      = '12px serif';
        ctx.textAlign = 'center';
        ctx.fillText('🛡️', x+TILE/2, y+pad-2);
    }

    // Brillo traje
    ctx.fillStyle='rgba(255,255,255,0.28)';
    ctx.fillRect(x+pad+2,y+pad+18,4,8);

    ctx.restore();
}

// ── Loop ───────────────────────────────────────────────────────────────────
function loop(now) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    handleMovement(now);
    updateExplosions(now);

    const theme = getTheme();
    drawBoard(theme);
    drawTiles(theme);
    drawExplosions();
    drawBombs(now);
    drawPlayer(now);

    requestAnimationFrame(loop);
}

// ── Arrancar ───────────────────────────────────────────────────────────────
init(false);
requestAnimationFrame(loop);