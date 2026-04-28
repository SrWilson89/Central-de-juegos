/**
 * MICRO RACING PRO - EDICIÓN DEFINITIVA (CORREGIDO)
 * - Maneja correctamente elementos null
 * - Botones deshabilitados con estilo grisáceo
 * - Todas las mejoras implementadas
 */

// ----------------------------------------------
// 1. CONFIGURACIÓN GLOBAL
// ----------------------------------------------
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CAR_COLORS = ['#ff2d6b', '#2de0ff', '#ffe600', '#7fff00', '#ff8c00', '#ff44cc', '#44ffaa', '#aa44ff'];
const UPGRADE_BASE_COSTS = [0, 150, 300, 600];
const SPECIAL_UPGRADES = {
    nitro_duration: { baseCost: 300, max: 3, desc: 'Duración Nitro +30%' },
    rain_tires: { baseCost: 250, max: 1, desc: 'Agarre lluvia +20%' },
    fuel_tank: { baseCost: 400, max: 1, desc: 'Capacidad combustible +50%' }
};

const TRACKS = {
    oval: (cx,cy) => buildOval(cx,cy, 260,180, 12),
    curvy: (cx,cy) => buildCurvy(cx,cy, 14),
    long: (cx,cy) => buildLongStraight(cx,cy, 12)
};

// ----------------------------------------------
// 2. ESTADO DEL JUEGO Y GUARDADO
// ----------------------------------------------
let gs = loadGame();

function loadGame() {
    const saved = localStorage.getItem('micro_racing_pro_save');
    if (saved) return JSON.parse(saved);
    return {
        money: 800,
        activeCar: 0,
        unlockedCars: 3,
        wins: 0,
        winStreak: 0,
        enemyLevel: 1,
        difficulty: 'medium',
        upgrades: { engine: 1, tires: 1, nitro: 1, chassis: 1 },
        special: { nitro_duration: 0, rain_tires: 0, fuel_tank: 0, driving_assist: false },
        customization: { color: CAR_COLORS[0], vinyl: 'none', licensePlate: 'PRO' },
        achievements: [],
        trackRecords: { oval: null, curvy: null, long: null },
        workshopDiscount: 0,
        lastDaily: null,
        assistEnabled: false
    };
}

function saveGame() {
    gs._savedAt = new Date().toISOString();
    localStorage.setItem('micro_racing_pro_save', JSON.stringify(gs));
}

window.manualSave = function() {
    saveGame();
    const status = document.getElementById('save-status');
    if (status) {
        const t = new Date().toLocaleTimeString();
        status.textContent = `✅ Guardado a las ${t}`;
        setTimeout(() => { status.textContent = ''; }, 3000);
    }
};

window.manualLoad = function() {
    const saved = localStorage.getItem('micro_racing_pro_save');
    if (!saved) {
        const status = document.getElementById('save-status');
        if (status) { status.textContent = '⚠️ No hay partida guardada'; setTimeout(()=>{status.textContent='';},3000); }
        return;
    }
    gs = JSON.parse(saved);
    updateAllUI();
    const status = document.getElementById('save-status');
    if (status) {
        const t = gs._savedAt ? new Date(gs._savedAt).toLocaleTimeString() : '?';
        status.textContent = `📂 Cargado (${t})`;
        setTimeout(() => { status.textContent = ''; }, 3000);
    }
};

window.resetGame = function() {
    if (!confirm('¿Seguro que quieres borrar la partida y empezar de nuevo?')) return;
    localStorage.removeItem('micro_racing_pro_save');
    localStorage.removeItem('tutorial_shown');
    gs = loadGame();
    updateAllUI();
    const status = document.getElementById('save-status');
    if (status) { status.textContent = '🗑️ Partida reiniciada'; setTimeout(()=>{status.textContent='';},3000); }
};

function getDiscountedCost(baseCost) {
    return gs.workshopDiscount ? Math.floor(baseCost * 0.9) : baseCost;
}

// ----------------------------------------------
// 3. CLASE VEHÍCULO (resumida pero completa)
// ----------------------------------------------
class Car {
    constructor(carIndex, upgrades, special, isPlayer = false, customColor = null, vinyl = 'none', plate = '') {
        this.isPlayer = isPlayer;
        this.color = customColor || CAR_COLORS[carIndex % CAR_COLORS.length];
        this.vinyl = vinyl;
        this.licensePlate = plate;
        this.upgrades = { ...upgrades };
        this.special = { ...special };
        this.x = 0; this.y = 0; this.angle = 0; this.speed = 0;
        this.nitroEnergy = 100; this.fuel = 100;
        this.lap = 0; this.wpIdx = 0; this.hasPassedCheckpoint = false;
        this.lapJustCompleted = false; this.finished = false;
        this.lapTime = 0; this.bestLapTime = Infinity; this.totalRaceTime = 0;
        this.slipstreamBoost = 0;
    }
    get stats() {
        const u = this.upgrades;
        const special = this.special;
        let enemyMult = 1;
        if (!this.isPlayer) {
            if (gs.difficulty === 'easy') enemyMult = 0.85;
            if (gs.difficulty === 'hard') enemyMult = 1.25;
        }
        let rainGrip = 1;
        if (currentWeather === 'rain' && special.rain_tires) rainGrip = 1.2;
        else if (currentWeather === 'rain') rainGrip = 0.8;
        return {
            maxSpeed: (3.5 + (u.engine-1)*0.7) * enemyMult,
            turnSpeed: (0.04 + (u.tires-1)*0.01) * rainGrip * enemyMult,
            accel: (0.12 + (u.chassis-1)*0.03) * enemyMult,
            friction: 0.94 + (u.chassis-1)*0.005,
            nitroPower: 1.5 + (u.nitro-1)*0.2,
            nitroDuration: 1 + special.nitro_duration * 0.3,
            fuelCapacity: special.fuel_tank ? 150 : 100
        };
    }
    update(keys, deltaTime = 1/60, weather = 'sunny', isAssist = false, enemies = []) {
        if (this.finished) return;
        const s = this.stats;
        let currentMax = s.maxSpeed;
        if (this.fuel <= 0) this.speed *= 0.98;
        else {
            if (this.isPlayer && (keys['Space'] || keys['Space'] === 'Space') && this.nitroEnergy > 5 && this.fuel > 0) {
                currentMax *= s.nitroPower;
                this.speed += 0.25;
                this.nitroEnergy -= 1.2 / s.nitroDuration;
                this.fuel -= 0.12;
            } else {
                this.nitroEnergy = Math.min(100, this.nitroEnergy + 0.15);
                if (this.speed > 1) this.fuel -= 0.03;
            }
            this.fuel = Math.max(0, Math.min(this.fuel, s.fuelCapacity));
        }
        if (this.isPlayer) {
            if (keys['KeyW'] || keys['ArrowUp']) this.speed += s.accel;
            if (keys['KeyS'] || keys['ArrowDown']) this.speed -= s.accel * 0.5;
            if (Math.abs(this.speed) > 0.5) {
                const dir = this.speed > 0 ? 1 : -1;
                if (keys['KeyA'] || keys['ArrowLeft']) this.angle -= s.turnSpeed * dir;
                if (keys['KeyD'] || keys['ArrowRight']) this.angle += s.turnSpeed * dir;
            }
            if (isAssist && WAYPOINTS) {
                const closest = WAYPOINTS.reduce((prev, curr) => 
                    Math.hypot(curr.x - this.x, curr.y - this.y) < Math.hypot(prev.x - this.x, prev.y - this.y) ? curr : prev);
                let diff = Math.atan2(closest.y - this.y, closest.x - this.x) - this.angle;
                diff = Math.min(Math.max(diff, -0.1), 0.1);
                this.angle += diff;
            }
        } else {
            this.handleAI(s, enemies);
        }
        // Rebufo
        if (this.isPlayer && enemies.length) {
            let closestDist = Infinity;
            for (let e of enemies) {
                const dist = Math.hypot(this.x - e.x, this.y - e.y);
                if (dist < 40 && dist < closestDist && this.speed < e.speed + 0.5) {
                    closestDist = dist;
                    this.slipstreamBoost = 0.8;
                }
            }
            if (closestDist === Infinity) this.slipstreamBoost = 0;
            if (this.slipstreamBoost > 0) this.speed += 0.08;
        }
        this.speed = Math.max(-2.5, Math.min(this.speed, currentMax));
        this.speed *= s.friction;
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;
        this.checkRaceProgress();
        if (!this.finished && this.lap < 3) {
            this.lapTime += deltaTime;
            this.totalRaceTime += deltaTime;
        }
    }
    handleAI(s, enemies) {
        const target = WAYPOINTS[this.wpIdx];
        const angleToTarget = Math.atan2(target.y - this.y, target.x - this.x);
        let diff = angleToTarget - this.angle;
        while (diff > Math.PI) diff -= Math.PI*2;
        while (diff < -Math.PI) diff += Math.PI*2;
        this.angle += diff * 0.12;
        this.speed += s.accel * 0.9;
        if (Math.hypot(target.x - this.x, target.y - this.y) < 55) {
            this.wpIdx = (this.wpIdx + 1) % WAYPOINTS.length;
        }
        for (let other of enemies) {
            if (other !== this && Math.hypot(this.x-other.x, this.y-other.y) < 35) {
                const angle = Math.atan2(this.y-other.y, this.x-other.x);
                this.x += Math.cos(angle)*3;
                this.y += Math.sin(angle)*3;
                this.speed *= 0.95;
            }
        }
    }
    checkRaceProgress() {
        if (this.finished) return;
        const cp = WAYPOINTS[CHECKPOINT_INDEX];
        if (Math.hypot(this.x - cp.x, this.y - cp.y) < 80) this.hasPassedCheckpoint = true;
        const finish = WAYPOINTS[0];
        if (Math.hypot(this.x - finish.x, this.y - finish.y) < 50 && this.hasPassedCheckpoint && !this.lapJustCompleted) {
            if (this.lap > 0 && this.lapTime < this.bestLapTime) {
                this.bestLapTime = this.lapTime;
                if (this.isPlayer) updateBestLapDisplay(this.bestLapTime);
            }
            this.lap++;
            this.lapJustCompleted = true;
            this.hasPassedCheckpoint = false;
            this.lapTime = 0;
            if (this.isPlayer) {
                const lapElem = document.getElementById('lap-display');
                if (lapElem) lapElem.innerText = `${Math.min(this.lap+1,3)}/3`;
                if (this.lap >= 3) { this.finished = true; finishRace(true); }
            }
        } else if (Math.hypot(this.x - finish.x, this.y - finish.y) > 70) {
            this.lapJustCompleted = false;
        }
    }
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = this.color;
        ctx.fillRect(-15, -10, 30, 20);
        if (this.vinyl === 'stripes') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-15, -5, 30, 3);
            ctx.fillRect(-15, 2, 30, 3);
        } else if (this.vinyl === 'flames') {
            ctx.fillStyle = '#ff6600';
            ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(18, -4); ctx.lineTo(12, -2); ctx.fill();
            ctx.beginPath(); ctx.moveTo(12, 5); ctx.lineTo(18, 2); ctx.lineTo(12, 0); ctx.fill();
        } else if (this.vinyl === 'grid') {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            for (let i=-12; i<=12; i+=6) { ctx.fillRect(i, -8, 2, 16); ctx.fillRect(-14, i, 28, 2); }
        }
        if (this.licensePlate) {
            ctx.fillStyle = '#fff';
            ctx.font = "bold 8px monospace";
            ctx.fillText(this.licensePlate.slice(0,5), -8, -12);
        }
        ctx.restore();
    }
}

// ----------------------------------------------
// 4. CONSTRUCCIÓN DE PISTAS
// ----------------------------------------------
function buildOval(cx, cy, rx, ry, pts) {
    let arr = [];
    for (let i=0; i<pts; i++) {
        let a = (i/pts)*Math.PI*2 - Math.PI/2;
        arr.push({x: cx + Math.cos(a)*rx, y: cy + Math.sin(a)*ry});
    }
    return arr;
}
function buildCurvy(cx, cy, pts) {
    let arr = [];
    for (let i=0; i<pts; i++) {
        let t = i/pts;
        let angle = t * Math.PI * 2;
        let r = 200 + Math.sin(angle*4)*40;
        arr.push({x: cx + Math.cos(angle)*r, y: cy + Math.sin(angle*1.5)*r*0.7});
    }
    return arr;
}
function buildLongStraight(cx, cy, pts) {
    let arr = [];
    for (let i=0; i<pts; i++) {
        let t = i/pts;
        let x = cx - 200 + t*400;
        let y = cy + Math.sin(t*Math.PI*2)*120;
        arr.push({x, y});
    }
    return arr;
}

let WAYPOINTS = [];
let CHECKPOINT_INDEX = 6;
let currentTrack = 'oval';
let currentWeather = 'sunny';
let currentMode = 'race';
let championshipActive = false;
let championshipRacesLeft = 0;
let championshipPoints = 0;
let championshipCurrentRace = 0;

let playerCar = null, enemyCars = [], raceActive = false, raceFinishedFlag = false;
let animationId = null, lastFrameTime = 0;
let keysPressed = {};
let bestLapOverall = Infinity;

// ----------------------------------------------
// 5. FUNCIONES DE CARRERA
// ----------------------------------------------
function buildEnemies() {
    let count = Math.floor(Math.random() * 3) + 2;
    let enemies = [];
    for (let i=0; i<count; i++) {
        let level = gs.enemyLevel + Math.floor(Math.random()*2);
        level = Math.min(4, Math.max(1, level));
        let upgrades = { engine: level, tires: level-1||1, nitro: level-1||1, chassis: level-1||1 };
        let special = { nitro_duration: 0, rain_tires: 0, fuel_tank: 0 };
        let car = new Car((gs.activeCar + i + 1) % CAR_COLORS.length, upgrades, special, false);
        let angleOffset = (i+1) * 0.5;
        car.x = WAYPOINTS[0].x + Math.cos(angleOffset)*40;
        car.y = WAYPOINTS[0].y + Math.sin(angleOffset)*40;
        car.angle = Math.atan2(WAYPOINTS[1].y - car.y, WAYPOINTS[1].x - car.x);
        enemies.push(car);
    }
    return enemies;
}

function startRaceWrapper() {
    if (raceActive) return;
    currentTrack = document.getElementById('track-select').value;
    gs.difficulty = document.getElementById('difficulty-select').value;
    currentWeather = document.getElementById('weather-select').value;
    currentMode = document.getElementById('mode-select').value;
    
    if (currentMode === 'championship') {
        if (!championshipActive) {
            championshipActive = true;
            championshipRacesLeft = 5;
            championshipPoints = 0;
            championshipCurrentRace = 0;
        }
        if (championshipRacesLeft <= 0) {
            alert("Campeonato finalizado. Puntos: "+championshipPoints);
            championshipActive = false;
            return;
        }
        championshipRacesLeft--;
        championshipCurrentRace++;
    }
    
    WAYPOINTS = TRACKS[currentTrack](400, 300);
    CHECKPOINT_INDEX = Math.floor(WAYPOINTS.length/2);
    
    document.getElementById('workshop-panel').classList.add('hidden');
    document.getElementById('race-ui').classList.remove('hidden');
    if (gs.special.fuel_tank) document.getElementById('fuel-hud').style.display = 'block';
    else document.getElementById('fuel-hud').style.display = 'none';
    const weatherIcon = { sunny:'☀️', rain:'🌧️', night:'🌙' };
    const iconElem = document.getElementById('weather-icon');
    if (iconElem) iconElem.innerHTML = weatherIcon[currentWeather] || '☀️';
    
    playerCar = new Car(gs.activeCar, gs.upgrades, gs.special, true, gs.customization.color, gs.customization.vinyl, gs.customization.licensePlate);
    playerCar.x = WAYPOINTS[0].x;
    playerCar.y = WAYPOINTS[0].y;
    playerCar.angle = Math.atan2(WAYPOINTS[1].y - playerCar.y, WAYPOINTS[1].x - playerCar.x);
    playerCar.nitroEnergy = 100;
    playerCar.fuel = gs.special.fuel_tank ? 150 : 100;
    
    enemyCars = buildEnemies();
    let total = enemyCars.length + 1;
    const totalSpan = document.getElementById('total-racers');
    if (totalSpan) totalSpan.innerText = total;
    
    raceActive = true;
    raceFinishedFlag = false;
    bestLapOverall = Infinity;
    const bestSpan = document.getElementById('best-lap-time');
    if (bestSpan) bestSpan.innerText = '0.00';
    
    if (animationId) cancelAnimationFrame(animationId);
    gameLoop();
}

function finishRace(playerWon) {
    if (raceFinishedFlag) return;
    raceFinishedFlag = true;
    raceActive = false;
    
    let reward = 0;
    let allRacers = [playerCar, ...enemyCars];
    allRacers.sort((a,b) => (b.lap - a.lap) * 1000 + (a.totalRaceTime - b.totalRaceTime));
    let position = allRacers.findIndex(c => c.isPlayer) + 1;
    
    if (playerWon) {
        switch(position) {
            case 1: reward = 500; break;
            case 2: reward = 250; break;
            case 3: reward = 100; break;
            default: reward = 50;
        }
        if (playerCar.bestLapTime < bestLapOverall && playerCar.bestLapTime < Infinity) {
            reward += 100;
            addAchievement("VUELTA_RAPIDA");
        }
        gs.winStreak++;
        reward += gs.winStreak * 20;
        if (gs.winStreak >= 3) addAchievement("RACHA_3");
        if (gs.winStreak >= 5) addAchievement("RACHA_5");
        gs.wins++;
        if (gs.wins % 3 === 0 && gs.enemyLevel < 4) gs.enemyLevel++;
    } else {
        gs.winStreak = 0;
    }
    gs.money += reward;
    if (playerCar.bestLapTime < (gs.trackRecords[currentTrack] || Infinity)) {
        gs.trackRecords[currentTrack] = playerCar.bestLapTime;
        addAchievement("RECORD_PISTA");
    }
    
    if (currentMode === 'championship' && championshipActive) {
        let points = [10,6,4,3,2,1][position-1] || 0;
        championshipPoints += points;
        alert(`Carrera ${championshipCurrentRace} - Posición ${position} → +${points} pts. Total: ${championshipPoints}`);
        if (championshipRacesLeft === 0) {
            alert(`¡CAMPEONATO FINALIZADO! PUNTOS: ${championshipPoints}`);
            championshipActive = false;
        } else {
            setTimeout(() => { regresarTaller(); }, 2000);
            return;
        }
    }
    saveGame();
    updateAllUI();
    setTimeout(() => regresarTaller(), 2000);
}

function regresarTaller() {
    document.getElementById('race-ui').classList.add('hidden');
    document.getElementById('workshop-panel').classList.remove('hidden');
    updateAllUI();
    raceActive = false;
}

function updateBestLapDisplay(time) {
    if (time < bestLapOverall) bestLapOverall = time;
    const elem = document.getElementById('best-lap-time');
    if (elem) elem.innerText = time.toFixed(2);
}

function drawTrack() {
    ctx.beginPath();
    WAYPOINTS.forEach((p,i) => i===0 ? ctx.moveTo(p.x,p.y) : ctx.lineTo(p.x,p.y));
    ctx.closePath();
    ctx.strokeStyle = currentWeather === 'night' ? '#aaccff' : '#2a2a5a';
    ctx.lineWidth = 110;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#00f2ff';
    ctx.stroke();
}

function gameLoop() {
    if (!raceActive) return;
    let now = performance.now();
    let delta = Math.min(0.033, (now - (lastFrameTime || now)) / 1000);
    lastFrameTime = now;
    ctx.clearRect(0,0,800,600);
    if (currentWeather === 'night') ctx.fillStyle = 'rgba(0,0,30,0.4)';
    else if (currentWeather === 'rain') ctx.fillStyle = 'rgba(100,100,150,0.2)';
    else ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillRect(0,0,800,600);
    drawTrack();
    playerCar.update(keysPressed, delta, currentWeather, gs.special.driving_assist, enemyCars);
    for (let e of enemyCars) e.update(keysPressed, delta, currentWeather, false, enemyCars);
    playerCar.draw();
    for (let e of enemyCars) e.draw();
    const nitroBar = document.getElementById('nitro-bar');
    if (nitroBar) nitroBar.style.width = playerCar.nitroEnergy + "%";
    if (gs.special.fuel_tank) {
        const fuelBar = document.getElementById('fuel-bar');
        if (fuelBar) fuelBar.style.width = (playerCar.fuel / playerCar.stats.fuelCapacity * 100) + "%";
    }
    let all = [playerCar, ...enemyCars];
    all.sort((a,b) => (b.lap - a.lap) * 1000 + (a.totalRaceTime - b.totalRaceTime));
    let pos = all.findIndex(c => c.isPlayer) + 1;
    const posElem = document.getElementById('position-display');
    if (posElem) posElem.innerText = pos;
    animationId = requestAnimationFrame(gameLoop);
}

// ----------------------------------------------
// 6. INTERFAZ Y MEJORAS (con comprobación de null)
// ----------------------------------------------
function updateAllUI() {
    const moneySpan = document.getElementById('money-display');
    if (moneySpan) moneySpan.innerText = gs.money;
    
    // Mejoras básicas
    ['engine','tires','nitro','chassis'].forEach(type => {
        const lvl = gs.upgrades[type];
        const pipsDiv = document.getElementById(`pips-${type}`);
        if (pipsDiv) {
            pipsDiv.innerHTML = '';
            for (let i=1; i<=4; i++) {
                const pip = document.createElement('div');
                pip.className = `pip ${i<=lvl ? 'active' : ''}`;
                pipsDiv.appendChild(pip);
            }
        }
        const btn = document.getElementById(`btn-${type}`);
        if (btn) {
            if (lvl >= 4) {
                btn.innerText = 'MAX';
                btn.disabled = true;
            } else {
                const cost = getDiscountedCost(UPGRADE_BASE_COSTS[lvl]);
                btn.innerText = `MEJORAR $${cost}`;
                btn.disabled = gs.money < cost;
            }
        }
    });
    
    // Tienda especial
    for (let key of Object.keys(SPECIAL_UPGRADES)) {
        const current = gs.special[key] || 0;
        const btn = document.getElementById(`btn-${key}`);
        if (btn) {
            const max = SPECIAL_UPGRADES[key].max || 1;
            if (current >= max) {
                btn.innerText = 'MAX';
                btn.disabled = true;
            } else {
                const cost = getDiscountedCost(SPECIAL_UPGRADES[key].baseCost);
                btn.innerText = `COMPRAR $${cost}`;
                btn.disabled = gs.money < cost;
            }
        }
    }
    
    const assistBtn = document.getElementById('assist-btn');
    if (assistBtn) {
        if (gs.special.driving_assist) {
            assistBtn.innerText = 'ASISTENCIA ACTIVADA';
            assistBtn.disabled = true;
        } else {
            assistBtn.innerText = 'COMPRAR ($150)';
            assistBtn.disabled = gs.money < 150;
        }
    }
    
    // Estadísticas
    const winsSpan = document.getElementById('total-wins');
    if (winsSpan) winsSpan.innerText = gs.wins;
    const streakSpan = document.getElementById('current-streak');
    if (streakSpan) streakSpan.innerText = gs.winStreak;
    const achList = document.getElementById('achievements-list');
    if (achList) achList.innerHTML = gs.achievements.map(a => `<li>✅ ${a}</li>`).join('');
    const recList = document.getElementById('track-records-list');
    if (recList) {
        recList.innerHTML = Object.entries(gs.trackRecords).map(([t,time]) => 
            `<li>${t}: ${time ? time.toFixed(2)+'s' : '--'}</li>`
        ).join('');
    }
    
    // Recompensa diaria
    const today = new Date().toDateString();
    const dailyDiv = document.getElementById('daily-reward-info');
    if (dailyDiv) {
        if (gs.lastDaily !== today) {
            const bonus = 200;
            gs.money += bonus;
            gs.lastDaily = today;
            dailyDiv.innerHTML = `🎁 Bono diario: +$${bonus}`;
            saveGame();
            if (moneySpan) moneySpan.innerText = gs.money;
        } else {
            dailyDiv.innerHTML = `⏳ Ya reclamaste hoy (+$${200} mañana)`;
        }
    }
}

function buyUpgrade(type) {
    const lvl = gs.upgrades[type];
    if (lvl >= 4) return;
    const cost = getDiscountedCost(UPGRADE_BASE_COSTS[lvl]);
    if (gs.money >= cost) {
        gs.money -= cost;
        gs.upgrades[type]++;
        saveGame();
        updateAllUI();
    }
}

function buySpecialUpgrade(key) {
    const current = gs.special[key] || 0;
    const max = SPECIAL_UPGRADES[key].max || 1;
    if (current >= max) return;
    const cost = getDiscountedCost(SPECIAL_UPGRADES[key].baseCost);
    if (gs.money >= cost) {
        gs.money -= cost;
        gs.special[key] = current + 1;
        saveGame();
        updateAllUI();
    }
}

// Exponer funciones globales
window.buyUpgrade = buyUpgrade;
window.buySpecialUpgrade = buySpecialUpgrade;
window.investWorkshop = function() {
    if (gs.money >= 1000 && gs.workshopDiscount === 0) {
        gs.money -= 1000;
        gs.workshopDiscount = 1;
        saveGame();
        updateAllUI();
        alert("¡Costes de mejora reducidos un 10%!");
    }
};
window.toggleAssist = function() {
    if (!gs.special.driving_assist && gs.money >= 150) {
        gs.money -= 150;
        gs.special.driving_assist = true;
        saveGame();
        updateAllUI();
    }
};
window.setVinyl = function(type) {
    gs.customization.vinyl = type;
    saveGame();
};
window.updateLicensePlate = function() {
    const input = document.getElementById('license-plate');
    if (input) {
        gs.customization.licensePlate = input.value.toUpperCase().slice(0,6);
        saveGame();
    }
};
window.startRaceWrapper = startRaceWrapper;
window.closeTutorial = function() {
    const tut = document.getElementById('tutorial-overlay');
    if (tut) tut.classList.add('hidden');
    localStorage.setItem('tutorial_shown', 'true');
};

function buildColorPalette() {
    const container = document.getElementById('color-palette');
    if (!container) return;
    container.innerHTML = '';
    CAR_COLORS.forEach(col => {
        const swatch = document.createElement('div');
        swatch.className = 'color-swatch';
        swatch.style.backgroundColor = col;
        swatch.onclick = () => {
            gs.customization.color = col;
            saveGame();
        };
        container.appendChild(swatch);
    });
}

function addAchievement(ach) {
    if (!gs.achievements.includes(ach)) {
        gs.achievements.push(ach);
        saveGame();
        updateAllUI();
    }
}

// Inicialización al cargar DOM
document.addEventListener('DOMContentLoaded', () => {
    updateAllUI();
    buildColorPalette();
    // Pestañas
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            const tabId = `tab-${btn.dataset.tab}`;
            const tabContent = document.getElementById(tabId);
            if (tabContent) tabContent.classList.add('active');
        });
    });
    // Tutorial primera vez
    if (!localStorage.getItem('tutorial_shown')) {
        const tutorial = document.getElementById('tutorial-overlay');
        if (tutorial) tutorial.classList.remove('hidden');
    }
    document.getElementById('difficulty-select').value = gs.difficulty;
    // Mostrar tiempo del último guardado
    if (gs._savedAt) {
        const status = document.getElementById('save-status');
        if (status) {
            const t = new Date(gs._savedAt).toLocaleTimeString();
            status.textContent = `📂 Última partida: ${t}`;
        }
    }
    // Asignar eventos a botones de tienda
    for (let key of Object.keys(SPECIAL_UPGRADES)) {
        const btn = document.getElementById(`btn-${key}`);
        if (btn) btn.onclick = () => buySpecialUpgrade(key);
    }
    const assistBtn = document.getElementById('assist-btn');
    if (assistBtn) assistBtn.onclick = () => window.toggleAssist();
});

// Eventos de teclado
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    keysPressed[e.code] = true;
});
window.addEventListener('keyup', (e) => { keysPressed[e.code] = false; });