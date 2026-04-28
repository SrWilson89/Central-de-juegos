class Die {
    constructor(faces) {
        this.faces = faces;
        this.id = Date.now() + Math.random();
    }
    
    // 🎲 late game: dados con 8 o más caras solo usan los 6 NÚMEROS MÁS ALTOS
    roll() {
        let raw = Math.floor(Math.random() * this.faces) + 1;
        if (this.faces >= 8) {
            const lowestHigh = this.faces - 5;
            raw = lowestHigh + Math.floor(Math.random() * 6);
        }
        return raw;
    }
    
    get type() { return `d${this.faces}`; }
    
    get emoji() {
        if (this.faces <= 4) return '⬡';
        if (this.faces <= 6) return '🔷';
        if (this.faces <= 10) return '🟦';
        if (this.faces <= 20) return '🟪';
        if (this.faces <= 50) return '🔶';
        return '⭐';
    }
}

class GameEngine {
    constructor() {
        this.player = {
            hp: 100, hpMax: 250, shield: 0,
            backpack: [],
            board: Array(12).fill(null),
            unlockedSlots: 4,
            autoActive: false,
            gold: 50,
            level: 1,
            maxBackpackSize: 50
        };
        this.enemy = null;
        this.currentTotalRoll = 0;
        this.currentRolls = [];
        this.combatActive = false;
        this.filterMode = 'all';
        this.init();
    }

    init() {
        for (let i = 0; i < 6; i++) this.player.backpack.push(new Die(4));
        this.loadGame();
        this.setupEvents();
        this.updateUI();
        if (this.player.autoActive) this.autoEvolve(true);
        this.log('✨ ¡Bienvenido! Tienes 6d4 + 50 oro inicial. Los 4 primeros espacios están listos.', 'system');
        this.log('⚡ ATACAR/DEFENDER/CURAR usa la SUMA TOTAL de TODOS los dados en el tablero.', 'system');
        this.log('📈 EVOLUCIÓN PROGRESIVA: 4 dados iguales → +1 cara (máximo d100)', 'system');
        this.log('🎁 RECOMPENSAS: Los enemigos dropean dados según su dificultad (nunca más de +5 que tu nivel)', 'system');
        this.log('⌨️ ATAJOS: [Q] Buscar combate | [A] Atacar | [S] Defender | [D] Curar | [B] Comprar dado', 'system');
    }

    setupEvents() {
        document.querySelectorAll('.btn-small').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.btn-small').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filterMode = btn.dataset.filter;
                this.updateUI();
            });
        });
        
        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            
            if (key === 'b') {
                e.preventDefault();
                this.buyRandomDie();
                return;
            }
            
            if (key === 'q') {
                e.preventDefault();
                if (!this.combatActive && !this.enemy) {
                    this.startCombat();
                } else if (this.combatActive) {
                    this.log('⚠️ Ya estás en combate. ¡Derrota al enemigo primero!', 'system');
                }
                return;
            }
            
            if (this.combatActive && this.enemy) {
                switch(key) {
                    case 'a':
                        e.preventDefault();
                        this.playerAction('ATTACK');
                        break;
                    case 's':
                        e.preventDefault();
                        this.playerAction('DEFEND');
                        break;
                    case 'd':
                        e.preventDefault();
                        this.playerAction('HEAL');
                        break;
                }
            }
        });
    }

    autoEvolve(silent = false) {
        let evolved = false;
        const maxFaces = 100;
        
        const facesList = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 
                           21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
                           41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60,
                           61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80,
                           81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100];
        
        for (let faces of facesList) {
            const count = this.player.backpack.filter(d => d.faces === faces).length;
            if (count >= 4 && faces < maxFaces) {
                let removed = 0;
                this.player.backpack = this.player.backpack.filter(d => {
                    if (d.faces === faces && removed < 4) {
                        removed++;
                        return false;
                    }
                    return true;
                });
                const newFaces = Math.min(faces + 1, maxFaces);
                this.player.backpack.push(new Die(newFaces));
                if (!silent) this.log(`🌀 ¡EVOLUCIÓN! 4x d${faces} → 1x d${newFaces} (+1 cara)`, 'evolve');
                evolved = true;
                break;
            }
        }
        
        if (evolved) {
            this.updateUI();
            this.autoEvolve(silent);
        } else {
            this.updateUI();
        }
    }

    startCombat() {
        const hasActiveDie = this.player.board.some((d, idx) => d !== null && idx < this.player.unlockedSlots);
        if (!hasActiveDie) {
            this.log('⚠️ ¡Coloca al menos un dado en el tablero (huecos desbloqueados)!', 'system');
            this.shakeElement(document.getElementById('board'));
            return;
        }
        
        const lvl = this.player.level;
        const rawHp = 20 + (lvl * 5);
        let atk = 6 + Math.floor(lvl * 2);
        let name, emoji;
        
        if (lvl <= 3) { name = 'Slime Ácido'; emoji = '🟢'; }
        else if (lvl <= 6) { name = 'Esqueleto Maldito'; emoji = '💀'; }
        else if (lvl <= 10) { name = 'Gólem Rúnico'; emoji = '🗿'; }
        else if (lvl <= 15) { name = 'Dragón Ancestral'; emoji = '🐉'; }
        else if (lvl <= 25) { name = 'Demonio Supremo'; emoji = '👹'; }
        else { name = 'Dios del Caos'; emoji = '🌋'; }
        
        this.enemy = {
            name: `${emoji} ${name}`,
            hp: rawHp,
            maxHp: rawHp,
            atk: atk,
            level: lvl
        };
        
        this.combatActive = true;
        document.getElementById('menu-view').style.display = 'none';
        document.getElementById('enemy-view').style.display = 'block';
        document.getElementById('enemy-name').innerHTML = `${this.enemy.name} (Nv.${lvl})`;
        document.getElementById('enemy-atk-txt').innerText = this.enemy.atk;
        this.log(`⚔️ ¡${this.enemy.name} aparece! Dificultad: HP ${this.enemy.maxHp} | ATK ${this.enemy.atk}`, 'combat');
        this.rollAllDice();
        this.updateUI();
    }

    rollAllDice() {
        const activeDice = [];
        const rolls = [];
        
        for (let i = 0; i < this.player.unlockedSlots; i++) {
            const die = this.player.board[i];
            if (die !== null) {
                const rollValue = die.roll();
                activeDice.push({ die: die, value: rollValue, position: i });
                rolls.push(rollValue);
            }
        }
        
        this.currentRolls = rolls;
        this.currentTotalRoll = rolls.reduce((sum, val) => sum + val, 0);
        
        document.querySelector('.dice-result').innerText = this.currentTotalRoll;
        
        if (activeDice.length > 0) {
            let summary = activeDice.map(d => `${d.die.type}=${d.value}`).join(' + ');
            if (summary.length > 60) summary = summary.substring(0, 57) + '...';
            document.querySelector('.dice-icon').innerHTML = `🎲 ${activeDice.length}`;
            this.log(`🎲 TIRADA TOTAL: ${summary} = ${this.currentTotalRoll}`, 'combat');
        } else {
            document.querySelector('.dice-icon').innerHTML = '💀';
            this.log('⚠️ No hay dados disponibles en el tablero.', 'combat');
        }
        
        const slots = document.querySelectorAll('#board .slot');
        slots.forEach((slot, idx) => {
            if (idx < this.player.unlockedSlots && this.player.board[idx] !== null) {
                slot.style.boxShadow = '0 0 0 2px #f9ca24';
                slot.style.borderColor = '#f9ca24';
            } else {
                slot.style.boxShadow = '';
                slot.style.borderColor = '';
            }
        });
        
        this.updateUI();
    }

    playerAction(type) {
        if (!this.enemy || !this.combatActive) return;
        
        const totalValue = this.currentTotalRoll;
        const activeCount = this.currentRolls.length;
        
        if (activeCount === 0) {
            this.log('No tienes dados activos. ¡El enemigo te golpea!', 'combat');
        } else {
            if (type === 'ATTACK') {
                this.enemy.hp -= totalValue;
                this.log(`⚔️ ATAQUE TOTAL con ${activeCount} dados: ${totalValue} de daño.`, 'combat');
            } else if (type === 'DEFEND') {
                this.player.shield += totalValue;
                this.log(`🛡️ DEFENSA TOTAL con ${activeCount} dados: +${totalValue} de escudo.`, 'combat');
            } else if (type === 'HEAL') {
                const healed = Math.min(this.player.hpMax - this.player.hp, totalValue);
                this.player.hp = Math.min(this.player.hpMax, this.player.hp + totalValue);
                this.log(`💚 CURACIÓN TOTAL con ${activeCount} dados: +${healed} HP.`, 'heal');
            }
        }
        
        const slots = document.querySelectorAll('#board .slot');
        slots.forEach(slot => {
            slot.style.boxShadow = '';
            slot.style.borderColor = '';
        });
        
        if (this.enemy && this.enemy.hp <= 0) {
            this.win();
        } else if (this.enemy) {
            setTimeout(() => this.enemyTurn(), 600);
        }
        this.updateUI();
    }

    enemyTurn() {
        if (!this.enemy) return;
        let dmg = Math.max(0, this.enemy.atk - this.player.shield);
        this.player.shield = Math.max(0, this.player.shield - this.enemy.atk);
        this.player.hp -= dmg;
        this.log(`👾 ${this.enemy.name} ataca: ${dmg} daño real. Escudo restante: ${this.player.shield}`, 'combat');
        
        if (this.player.hp <= 0) {
            this.player.hp = 0;
            this.gameOver();
            return;
        }
        
        this.rotateBoardOrder();
        this.rollAllDice();
        this.updateUI();
    }

    rotateBoardOrder() {
        const unlocked = this.player.unlockedSlots;
        const activeDice = [];
        
        for (let i = 0; i < unlocked; i++) {
            if (this.player.board[i] !== null) {
                activeDice.push(this.player.board[i]);
            }
        }
        
        if (activeDice.length <= 1) return;
        
        const first = activeDice.shift();
        activeDice.push(first);
        
        const newBoard = Array(12).fill(null);
        let pos = 0;
        for (let die of activeDice) {
            while (pos < unlocked && newBoard[pos] !== null) pos++;
            if (pos < unlocked) newBoard[pos] = die;
        }
        
        for (let i = unlocked; i < this.player.board.length; i++) {
            newBoard[i] = this.player.board[i];
        }
        
        this.player.board = newBoard;
        this.log(`🔄 Dados rotados: nuevo orden en el tablero.`, 'system');
        this.updateUI();
    }

    // 🎁 NUEVO: Sistema de recompensas balanceado por nivel
    getRewardDieFaces() {
        const playerLevel = this.player.level;
        const enemyMaxHp = this.enemy.maxHp;
        
        // Calcular dificultad base del enemigo (1-10)
        let difficulty = 1;
        if (enemyMaxHp >= 200) difficulty = 10;
        else if (enemyMaxHp >= 160) difficulty = 9;
        else if (enemyMaxHp >= 130) difficulty = 8;
        else if (enemyMaxHp >= 105) difficulty = 7;
        else if (enemyMaxHp >= 85) difficulty = 6;
        else if (enemyMaxHp >= 65) difficulty = 5;
        else if (enemyMaxHp >= 50) difficulty = 4;
        else if (enemyMaxHp >= 38) difficulty = 3;
        else if (enemyMaxHp >= 28) difficulty = 2;
        else difficulty = 1;
        
        // El dado máximo que puede dropear está limitado por el nivel del jugador
        // Nivel 1-5: máximo d12
        // Nivel 6-10: máximo d20
        // Nivel 11-15: máximo d30
        // Nivel 16-20: máximo d50
        // Nivel 21-30: máximo d80
        // Nivel 31+: máximo d100
        
        let maxAllowedByLevel = 12;
        if (playerLevel >= 31) maxAllowedByLevel = 100;
        else if (playerLevel >= 26) maxAllowedByLevel = 90;
        else if (playerLevel >= 21) maxAllowedByLevel = 80;
        else if (playerLevel >= 18) maxAllowedByLevel = 60;
        else if (playerLevel >= 15) maxAllowedByLevel = 50;
        else if (playerLevel >= 12) maxAllowedByLevel = 35;
        else if (playerLevel >= 9) maxAllowedByLevel = 25;
        else if (playerLevel >= 6) maxAllowedByLevel = 20;
        else if (playerLevel >= 4) maxAllowedByLevel = 15;
        else maxAllowedByLevel = 12;
        
        // El dado base según dificultad
        let baseFaces = 4;
        if (difficulty >= 10) baseFaces = 40;
        else if (difficulty >= 9) baseFaces = 35;
        else if (difficulty >= 8) baseFaces = 30;
        else if (difficulty >= 7) baseFaces = 25;
        else if (difficulty >= 6) baseFaces = 20;
        else if (difficulty >= 5) baseFaces = 14;
        else if (difficulty >= 4) baseFaces = 10;
        else if (difficulty >= 3) baseFaces = 8;
        else if (difficulty >= 2) baseFaces = 6;
        else baseFaces = 4;
        
        // Aplicar el límite por nivel (nunca superar lo permitido)
        let finalFaces = Math.min(baseFaces, maxAllowedByLevel);
        
        // Bonus pequeño si el jugador tiene bajo nivel pero mató algo fuerte (máximo +2)
        if (difficulty >= 4 && playerLevel <= 3 && finalFaces < 10) {
            finalFaces = Math.min(finalFaces + 2, 10);
        }
        
        // Nunca menos de 4 caras
        return Math.max(4, finalFaces);
    }

    win() {
        const goldReward = 8 + Math.floor(this.enemy.maxHp / 6);
        this.player.gold += goldReward;
        this.player.level++;
        
        // Obtener recompensa balanceada
        const rewardFaces = this.getRewardDieFaces();
        const dropDie = new Die(rewardFaces);
        this.player.backpack.push(dropDie);
        
        while (this.player.backpack.length > this.player.maxBackpackSize) {
            const removed = this.player.backpack.shift();
            this.log(`📦 Mochila llena, se descartó un dado d${removed.faces}.`, 'system');
        }
        
        this.log(`🏆 VICTORIA! +${goldReward}💰 +d${rewardFaces} (Nivel ${this.player.level-1} → Nivel ${this.player.level})`, 'reward');
        
        if (rewardFaces >= 30) {
            this.log(`✨ ¡Has obtenido un dado ÉPICO de ${rewardFaces} caras!`, 'evolve');
        } else if (rewardFaces >= 20) {
            this.log(`🌟 ¡Dado LEGENDARIO de ${rewardFaces} caras!`, 'evolve');
        }
        
        if (this.player.autoActive) this.autoEvolve();
        
        this.enemy = null;
        this.combatActive = false;
        document.getElementById('menu-view').style.display = 'block';
        document.getElementById('enemy-view').style.display = 'none';
        this.updateUI();
        this.saveGame();
    }

    gameOver() {
        this.combatActive = false;
        this.enemy = null;
        document.getElementById('menu-view').style.display = 'block';
        document.getElementById('enemy-view').style.display = 'none';
        document.getElementById('gameover-msg').innerHTML = `Nivel alcanzado: ${this.player.level}<br>Oro: ${this.player.gold}<br>Mejor dado: d${this.getBestDie()}<br>¡Vuelve a intentarlo!`;
        document.getElementById('gameover-modal').style.display = 'flex';
        this.log(`💀 Derrota en nivel ${this.player.level}.`, 'combat');
    }
    
    getBestDie() {
        let best = 4;
        for (let die of this.player.backpack) {
            if (die.faces > best) best = die.faces;
        }
        for (let die of this.player.board) {
            if (die && die.faces > best) best = die.faces;
        }
        return best;
    }

    placeDieOnBoard(bagIndex) {
        if (bagIndex < 0 || bagIndex >= this.player.backpack.length) return;
        const emptyIdx = this.player.board.findIndex((s, idx) => s === null && idx < this.player.unlockedSlots);
        
        if (emptyIdx !== -1) {
            const die = this.player.backpack.splice(bagIndex, 1)[0];
            this.player.board[emptyIdx] = die;
            this.updateUI();
            this.saveGame();
            if (this.combatActive) {
                this.rollAllDice();
            }
        } else {
            this.log('⚠️ No hay huecos disponibles en el tablero.', 'system');
            this.shakeElement(document.getElementById('board'));
        }
    }

    removeDieFromBoard(boardIdx) {
        if (boardIdx < 0 || boardIdx >= this.player.board.length || !this.player.board[boardIdx]) return;
        if (this.player.backpack.length >= this.player.maxBackpackSize) {
            this.log('📦 Mochila llena!', 'system');
            return;
        }
        this.player.backpack.push(this.player.board[boardIdx]);
        this.player.board[boardIdx] = null;
        this.updateUI();
        this.saveGame();
        if (this.combatActive) {
            this.rollAllDice();
        }
    }

    unlockSlot() {
        let cost = 8 + (this.player.unlockedSlots - 4) * 4;
        if (cost < 8) cost = 8;
        
        if (this.player.gold >= cost && this.player.unlockedSlots < 12) {
            this.player.gold -= cost;
            this.player.unlockedSlots++;
            this.log(`🔓 Hueco desbloqueado! Total: ${this.player.unlockedSlots}/12`, 'system');
            this.updateUI();
            this.saveGame();
            if (this.combatActive) {
                this.rollAllDice();
            }
        } else if (this.player.unlockedSlots >= 12) {
            this.log('⚠️ Ya tienes todos los huecos desbloqueados.', 'system');
        } else {
            this.log(`💰 Falta ${cost} oro para desbloquear.`, 'system');
            this.shakeElement(document.getElementById('unlock-btn'));
        }
    }

    activateAuto() {
        const cost = 15;
        if (this.player.gold >= cost && !this.player.autoActive) {
            this.player.gold -= cost;
            this.player.autoActive = true;
            document.getElementById('auto-btn').innerText = '🤖 AUTO ✅ ACTIVO';
            document.getElementById('auto-btn').disabled = true;
            document.getElementById('auto-btn').style.opacity = '0.6';
            this.autoEvolve();
            this.log('🤖 Auto-evolución ACTIVADA (cada 4 dados iguales → +1 cara)', 'system');
            this.updateUI();
            this.saveGame();
        } else if (this.player.autoActive) {
            this.log('Auto-evolución ya está activa.', 'system');
        } else {
            this.log(`💰 Necesitas ${cost} de oro.`, 'system');
            this.shakeElement(document.getElementById('auto-btn'));
        }
    }

    buyRandomDie() {
        let cost = 6;
        if (this.player.gold >= cost && this.player.backpack.length < this.player.maxBackpackSize) {
            this.player.gold -= cost;
            // Dados de compra limitados según nivel (máximo d20 hasta nivel 10)
            let maxBuyFaces = 12;
            if (this.player.level >= 15) maxBuyFaces = 30;
            else if (this.player.level >= 10) maxBuyFaces = 20;
            else if (this.player.level >= 5) maxBuyFaces = 15;
            else maxBuyFaces = 12;
            
            const possible = [2, 4, 4, 6, 6, 8, 10];
            let faces = possible[Math.floor(Math.random() * possible.length)];
            faces = Math.min(faces, maxBuyFaces);
            
            this.player.backpack.push(new Die(faces));
            this.log(`🛒 Compraste un dado d${faces}.`, 'system');
            if (this.player.autoActive) this.autoEvolve();
            this.updateUI();
            this.saveGame();
        } else if (this.player.backpack.length >= this.player.maxBackpackSize) {
            this.log('📦 Mochila llena!', 'system');
            this.shakeElement(document.getElementById('buy-die-btn'));
        } else {
            this.log(`💰 Necesitas ${cost} de oro.`, 'system');
            this.shakeElement(document.getElementById('buy-die-btn'));
        }
    }

    saveGame() {
        const data = {
            player: {
                hp: this.player.hp, hpMax: this.player.hpMax, shield: this.player.shield,
                backpack: this.player.backpack.map(d => ({ faces: d.faces })),
                board: this.player.board.map(d => d ? { faces: d.faces } : null),
                unlockedSlots: this.player.unlockedSlots, autoActive: this.player.autoActive,
                gold: this.player.gold, level: this.player.level, maxBackpackSize: this.player.maxBackpackSize
            }
        };
        localStorage.setItem('diceEvoRPG', JSON.stringify(data));
        this.log('💾 Partida guardada.', 'system');
    }

    loadGame() {
        let save = localStorage.getItem('diceEvoRPG');
        if (save) {
            try {
                let data = JSON.parse(save);
                let p = data.player;
                this.player.hp = p.hp;
                this.player.hpMax = p.hpMax;
                this.player.shield = p.shield;
                this.player.backpack = (p.backpack || []).map(d => new Die(d.faces));
                this.player.board = (p.board || Array(12).fill(null)).map(d => d ? new Die(d.faces) : null);
                this.player.unlockedSlots = p.unlockedSlots || 4;
                this.player.autoActive = p.autoActive || false;
                this.player.gold = p.gold || 50;
                this.player.level = p.level || 1;
                if (this.player.autoActive) {
                    document.getElementById('auto-btn').innerText = '🤖 AUTO ✅ ACTIVO';
                    document.getElementById('auto-btn').disabled = true;
                    document.getElementById('auto-btn').style.opacity = '0.6';
                }
                this.log('📀 Partida cargada.', 'system');
            } catch (e) { console.log('Error al cargar:', e); }
        }
    }

    resetGame() {
        if (confirm('¿NUEVA AVENTURA? Todo progreso se perderá')) {
            localStorage.removeItem('diceEvoRPG');
            this.player = {
                hp: 100, hpMax: 100, shield: 0,
                backpack: [], board: Array(12).fill(null),
                unlockedSlots: 4, autoActive: false,
                gold: 50, level: 1, maxBackpackSize: 20
            };
            for (let i = 0; i < 6; i++) this.player.backpack.push(new Die(4));
            this.enemy = null;
            this.combatActive = false;
            this.currentTotalRoll = 0;
            this.currentRolls = [];
            document.getElementById('gameover-modal').style.display = 'none';
            document.getElementById('menu-view').style.display = 'block';
            document.getElementById('enemy-view').style.display = 'none';
            document.getElementById('auto-btn').innerText = '🤖 Auto-Evolución (15 💰)';
            document.getElementById('auto-btn').disabled = false;
            document.getElementById('auto-btn').style.opacity = '1';
            
            document.querySelectorAll('.btn-small').forEach(b => b.classList.remove('active'));
            document.querySelector('.btn-small[data-filter="all"]').classList.add('active');
            this.filterMode = 'all';
            
            this.updateUI();
            this.log('🌱 Nueva partida comenzada. 6d4 + 50 de oro.', 'system');
            this.log('📈 EVOLUCIÓN PROGRESIVA: 4 dados iguales → +1 cara (máximo d100)', 'system');
            this.log('🎁 RECOMPENSAS: Los enemigos dropean dados según su dificultad (limitado por nivel)', 'system');
            this.log('⌨️ ATAJOS: [Q] Buscar combate | [A] Atacar | [S] Defender | [D] Curar | [B] Comprar dado', 'system');
        }
    }

    shakeElement(el) {
        if (el) {
            el.style.animation = 'shake 0.4s ease';
            setTimeout(() => el.style.animation = '', 400);
        }
    }

    log(msg, type = '') {
        let logDiv = document.getElementById('log');
        let entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.innerText = msg;
        logDiv.insertBefore(entry, logDiv.firstChild);
        while (logDiv.children.length > 45) logDiv.removeChild(logDiv.lastChild);
    }

    updateUI() {
        document.getElementById('hp-txt').innerText = `${this.player.hp}/${this.player.hpMax}`;
        document.getElementById('hp-fill').style.width = `${(this.player.hp / this.player.hpMax) * 100}%`;
        document.getElementById('shield-txt').innerText = this.player.shield;
        document.getElementById('level-txt').innerText = this.player.level;
        document.getElementById('gold-txt').innerText = this.player.gold;
        document.getElementById('bag-count').innerText = this.player.backpack.length;
        document.getElementById('bag-max').innerText = this.player.maxBackpackSize;
        
        let cost = 8 + (this.player.unlockedSlots - 4) * 4;
        if (cost < 8) cost = 8;
        document.getElementById('unlock-cost').innerText = cost;
        document.getElementById('board-slots-txt').innerText = `${this.player.unlockedSlots}/12`;
        
        let filtro = this.filterMode;
        let filtered = this.player.backpack.filter(d => {
            if (filtro === 'd2') return d.faces === 2;
            if (filtro === 'd4') return d.faces <= 4;
            if (filtro === 'd6') return d.faces >= 5 && d.faces <= 6;
            if (filtro === 'd8+') return d.faces >= 8;
            return true;
        });
        
        let bagDiv = document.getElementById('backpack');
        bagDiv.innerHTML = '';
        filtered.slice(0, 28).forEach(die => {
            let idx = this.player.backpack.indexOf(die);
            let div = document.createElement('div');
            div.className = 'slot';
            let specialClass = die.faces >= 30 ? 'epic' : (die.faces >= 20 ? 'legendary' : '');
            div.innerHTML = `<div class="die ${specialClass}">${die.faces}<span class="die-type">d${die.faces}</span></div>`;
            div.onclick = () => this.placeDieOnBoard(idx);
            div.title = `Dado de ${die.faces} caras | Click para colocar en tablero`;
            bagDiv.appendChild(div);
        });
        
        let boardDiv = document.getElementById('board');
        boardDiv.innerHTML = '';
        this.player.board.forEach((slot, i) => {
            let div = document.createElement('div');
            div.className = 'slot';
            if (i >= this.player.unlockedSlots) {
                div.classList.add('locked');
                div.innerHTML = '';
                div.title = 'Hueco bloqueado - Desbloquéalo con oro';
            } else if (!slot) {
                div.classList.add('empty-slot');
                div.innerHTML = '<span style="opacity:0.5; font-size:1.2rem;">➕</span>';
                div.title = 'Hueco vacío';
            } else {
                let specialClass = slot.faces >= 30 ? 'epic' : (slot.faces >= 20 ? 'legendary' : '');
                div.innerHTML = `<div class="die ${specialClass}">${slot.faces}<span class="die-type">d${slot.faces}</span></div>`;
                div.title = 'Click para devolver a la mochila';
                div.onclick = () => this.removeDieFromBoard(i);
            }
            boardDiv.appendChild(div);
        });
        
        if (this.enemy) {
            document.getElementById('enemy-hp-txt').innerText = `HP: ${Math.max(0, this.enemy.hp)}/${this.enemy.maxHp}`;
            document.getElementById('enemy-hp-fill').style.width = `${(Math.max(0, this.enemy.hp) / this.enemy.maxHp) * 100}%`;
        }
        
        if (this.combatActive && document.getElementById('enemy-view').style.display !== 'none') {
            document.querySelector('.dice-result').innerText = this.currentTotalRoll;
            const activeCount = this.currentRolls.length;
            document.querySelector('.dice-icon').innerHTML = activeCount > 0 ? `🎲 ${activeCount}` : '💀';
        }
    }
}

const game = new GameEngine();

if (!document.querySelector('#special-styles')) {
    const style = document.createElement('style');
    style.id = 'special-styles';
    style.textContent = `
        @keyframes shake {
            0%,100%{transform:translateX(0);}
            25%{transform:translateX(-5px);}
            75%{transform:translateX(5px);}
        }
        .die.legendary {
            background: linear-gradient(145deg, #ffd700, #ffaa00);
            box-shadow: 0 0 15px rgba(255, 215, 0, 0.5);
        }
        .die.epic {
            background: linear-gradient(145deg, #c0c0c0, #a0a0a0);
            box-shadow: 0 0 10px rgba(192, 192, 192, 0.5);
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.8; }
        }
    `;
    document.head.appendChild(style);
}