// ============================================
// OPERATION C - JUEGO COMPLETO (CORREGIDO Y CON INVENTARIO PERSISTENTE)
// ============================================

// === CONFIGURACIÓN ===
const CONFIG = {
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 380,
  GRAVITY: 1400,
  GROUND_Y: 340,
  BASE_LEVEL_WIDTH: 3000,
  LEVEL_WIDTH_INCREMENT: 100,
  MAX_HP: 100,
  MAX_ARMOR: 80,
  INVINCIBILITY_DURATION: 0.8,
  MAX_DT: 0.1,
  TRANSITION_SPEED: 1.5,
  TRANSITION_DURATION: 2,
  BOSS_HP_PER_LEVEL: 200,
  BOSS_LEVEL_INTERVAL: 10,
  PICKUP_DROP_CHANCE: 0.35,
  
  BIOMES: [
    { name:'JUNGLA',     sky:'#051a05', horizon:'#0a2a0a', ground:'#1a3d1a', accent:'#2d5e2d', detail:'#4a8a4a' },
    { name:'BASE ENE.',  sky:'#0a0a1a', horizon:'#0d0d22', ground:'#1a1a2d', accent:'#2a2a40', detail:'#3d3d55' },
    { name:'CUEVA',      sky:'#0d0500', horizon:'#1a0a00', ground:'#2d1400', accent:'#3d1f00', detail:'#5c3300' },
    { name:'ZONA ALIEN', sky:'#001a1a', horizon:'#002626', ground:'#003333', accent:'#004040', detail:'#006060' },
    { name:'NÚCLEO',     sky:'#1a0000', horizon:'#2a0000', ground:'#3d0000', accent:'#550000', detail:'#800000' },
  ],
  
  ENEMY_TYPES: {
    SOLDADO:  { hp: 30,  speed: 70,  shootRate: 2.0, damage: 10, w: 20, h: 32, score: 10,  money: 5  },
    ELITE:    { hp: 60,  speed: 90,  shootRate: 1.2, damage: 15, w: 22, h: 36, score: 25,  money: 15 },
    PESADO:   { hp: 120, speed: 45,  shootRate: 2.5, damage: 25, w: 30, h: 38, score: 50,  money: 30 },
    SNIPER:   { hp: 25,  speed: 30,  shootRate: 3.5, damage: 30, w: 20, h: 32, score: 30,  money: 20 },
    SUICIDA:  { hp: 20,  speed: 140, shootRate: 99,  damage: 35, w: 20, h: 32, score: 15,  money: 8  },
  },
  
  WEAPONS: {
    PISTOLA:      { defaultAmmo: Infinity, cooldown: 0.35, bulletSpeed: 620, damage: 8,  spread: 0,    color: '#ffe080', isRocket: false, icon: '🔫', label: 'PISTOLA'      },
    METRA:        { defaultAmmo: 30,       cooldown: 0.10, bulletSpeed: 800, damage: 10, spread: 0,    color: '#40ffff', isRocket: false, icon: '⚡', label: 'METRA'        },
    ESCOPETA:     { defaultAmmo: 10,       cooldown: 0.60, bulletSpeed: 550, damage: 12, spread: 0.25, color: '#ff60ff', isRocket: false, icon: '💥', label: 'ESCOPETA'     },
    LANZACOHETES: { defaultAmmo: 3,        cooldown: 0.90, bulletSpeed: 400, damage: 20, spread: 0,    color: '#ff8000', isRocket: true,  icon: '🚀', label: 'LANZACOHETES' },
  },
  
  // Cuánta munición da cada recarga en la tienda
  AMMO_REFILL: {
    METRA: 30, ESCOPETA: 10, LANZACOHETES: 3
  },
  
  PICKUP_TYPES: ['METRA', 'ESCOPETA', 'LANZACOHETES', 'HP', 'ARMOR'],
  
  SHOP_ITEMS: [
    { id: 'medkit',      name: 'Botiquín',        desc: '+30 HP',            icon: '❤️', cost: 5,  type: 'heal'   },
    { id: 'armor',       name: 'Armadura',         desc: '+30 Blindaje',      icon: '🛡️', cost: 8,  type: 'armor'  },
    { id: 'ammo_metra',  name: 'Recarga Metra',    desc: '+30 balas',         icon: '⚡', cost: 10, type: 'ammo',  weapon: 'METRA'        },
    { id: 'ammo_esc',    name: 'Recarga Escopeta', desc: '+10 cartuchos',     icon: '💥', cost: 10, type: 'ammo',  weapon: 'ESCOPETA'     },
    { id: 'ammo_rocket', name: 'Recarga Cohetes',  desc: '+3 cohetes',        icon: '🚀', cost: 15, type: 'ammo',  weapon: 'LANZACOHETES' },
    { id: 'buy_metra',   name: 'Metralleta',       desc: 'Arma automática',   icon: '⚡', cost: 25, type: 'weapon', weapon: 'METRA'        },
    { id: 'buy_esc',     name: 'Escopeta',         desc: 'Disparo múltiple',  icon: '💥', cost: 35, type: 'weapon', weapon: 'ESCOPETA'     },
    { id: 'buy_rocket',  name: 'Lanzacohetes',     desc: 'Cohetes explosivos', icon: '🚀', cost: 50, type: 'weapon', weapon: 'LANZACOHETES' },
  ]
};

// === UTILIDADES ===
function getBiome(level) {
  return CONFIG.BIOMES[Math.min(Math.floor((level - 1) / 20), CONFIG.BIOMES.length - 1)];
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function checkCollision(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clampDeltaTime(dt) {
  return Math.min(dt, CONFIG.MAX_DT);
}

// Guarda stats del jugador + inventario + dinero
function saveProgress(level, kills, money, player) {
  try { 
    // Serializar inventario (Infinity -> string)
    const invSerial = {};
    for (const [k, v] of Object.entries(player.inventory)) {
      invSerial[k] = v === Infinity ? 'Infinity' : v;
    }
    localStorage.setItem('opC_save', JSON.stringify({ 
      level, 
      kills,
      money,
      hp: player.hp,
      armor: player.armor,
      weapon: player.weapon,
      inventory: invSerial,
    })); 
  } catch(e) {}
}

function loadProgress() {
  try {
    const data = localStorage.getItem('opC_save');
    return data ? JSON.parse(data) : null;
  } catch(e) { return null; }
}

// === CLASE BALA (CORREGIDA) ===
class Bullet {
  constructor(x, y, vx, vy, color, damage, isRocket = false, isEnemy = false) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.damage = damage;
    this.isRocket = isRocket;
    this.isEnemy = isEnemy;
    this.active = true;
    this.trail = [];
    this.maxTrail = isRocket ? 6 : 8;
  }

  getRect() {
    if (this.isRocket) {
      return { x: this.x - 4, y: this.y - 3, w: 10, h: 6 };
    } else {
      return { x: this.x - 3, y: this.y - 1, w: 8, h: 3 };
    }
  }

  update(dt) {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > this.maxTrail) this.trail.shift();
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  isOutOfBounds(cameraX) {
    const margin = 50;
    return this.x > cameraX + CONFIG.CANVAS_WIDTH + margin || 
           this.x < cameraX - margin || 
           this.y > CONFIG.CANVAS_HEIGHT + margin || 
           this.y < -margin;
  }

  hitGround() {
    const r = this.getRect();
    return r.y + r.h >= CONFIG.GROUND_Y;
  }

  hitPlatform(platforms) {
    const r = this.getRect();
    for (const p of platforms) {
      if (r.x < p.x + p.w && r.x + r.w > p.x && r.y + r.h > p.y && r.y < p.y + 12) {
        return true;
      }
    }
    return false;
  }

  hitPlayer(player) {
    return this.isEnemy && checkCollision(this.getRect(), player);
  }

  hitEnemy(enemy) {
    return !this.isEnemy && !enemy.dead && checkCollision(this.getRect(), enemy);
  }

  hitBoss(boss) {
    return !this.isEnemy && boss && !boss.dead && checkCollision(this.getRect(), boss);
  }
}

// === SISTEMA DE PARTÍCULAS ===
class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  createExplosion(x, y, color, count = 20) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = randomRange(50, 250);
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 100,
        color, life: 1, maxLife: 1, size: randomRange(1, 5),
        gravity: true, type: 'default'
      });
    }
    this.particles.push({ x, y, vx: 0, vy: 0, color: '#fff', life: 0.4, maxLife: 0.4, size: 35, gravity: false, type: 'ring' });
  }

  createBlood(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 180, vy: Math.random() * -150 - 50,
        color: '#c00', life: 0.8, maxLife: 0.8, size: randomRange(1, 4),
        gravity: true, type: 'default'
      });
    }
  }

  createMuzzleFlash(x, y) {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.5) * 300,
        color: '#ff0', life: 0.08, maxLife: 0.08, size: 3,
        gravity: false, type: 'default'
      });
    }
  }

  createDust(x, y) {
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 60,
        color: '#888', life: 0.5, maxLife: 0.5, size: 2,
        gravity: false, type: 'default'
      });
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += CONFIG.GRAVITY * 0.4 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  clear() {
    this.particles.length = 0;
  }

  getAll() {
    return this.particles;
  }
}

// === CLASE JUGADOR ===
class Player {
  constructor() {
    this.w = 22;
    this.h = 36;
    this.speed = 260;
    this.maxHp = CONFIG.MAX_HP;
    this.reset();
  }

  reset() {
    this.x = 150;
    this.y = 280;
    this.vx = 0;
    this.vy = 0;
    this.hp = CONFIG.MAX_HP;
    this.armor = 0;
    // Inventario: cada arma con su munición
    this.inventory = {
      PISTOLA: Infinity,
      METRA: 0,
      ESCOPETA: 0,
      LANZACOHETES: 0,
    };
    this.weapon = 'PISTOLA';
    this.onGround = false;
    this.facing = 1;
    this.shootCooldown = 0;
    this.invincible = 0;
  }

  // Solo resetea posición y estado físico (para pasar de nivel)
  resetPosition() {
    this.x = 150;
    this.y = 280;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.facing = 1;
    this.shootCooldown = 0;
    this.invincible = 0;
  }

  // Devuelve la lista de armas disponibles (con munición > 0)
  getAvailableWeapons() {
    return Object.entries(this.inventory)
      .filter(([, ammo]) => ammo === Infinity || ammo > 0)
      .map(([name]) => name);
  }

  // Cambia al siguiente/anterior arma con rueda del ratón
  cycleWeapon(direction) {
    const available = this.getAvailableWeapons();
    if (available.length <= 1) return;
    const idx = available.indexOf(this.weapon);
    const next = (idx + direction + available.length) % available.length;
    this.weapon = available[next];
  }

  // Selecciona un arma concreta si está disponible
  selectWeapon(name) {
    if (this.inventory[name] !== undefined && 
        (this.inventory[name] === Infinity || this.inventory[name] > 0)) {
      this.weapon = name;
    }
  }

  // Añade munición al inventario (desde pickup o tienda)
  addAmmo(weaponName, amount) {
    if (this.inventory[weaponName] !== undefined && this.inventory[weaponName] !== Infinity) {
      this.inventory[weaponName] += amount;
    }
  }

  // Añade un arma al inventario con su munición base
  addWeapon(weaponName) {
    const wcfg = CONFIG.WEAPONS[weaponName];
    if (!wcfg) return;
    if (this.inventory[weaponName] === 0) {
      this.inventory[weaponName] = wcfg.defaultAmmo;
      this.weapon = weaponName; // auto-equip si no la tenía
    } else {
      // Ya la tiene, añade munición bonus
      this.addAmmo(weaponName, Math.floor(wcfg.defaultAmmo * 0.5));
    }
  }

  get ammo() {
    return this.inventory[this.weapon] ?? 0;
  }

  takeDamage(amount) {
    if (this.invincible > 0) return;
    this.invincible = CONFIG.INVINCIBILITY_DURATION;
    
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount);
      this.armor -= absorbed;
      amount -= absorbed;
    }
    
    this.hp -= amount;
    if (this.hp < 0) this.hp = 0;
  }

  isDead() {
    return this.hp <= 0;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  addArmor(amount) {
    this.armor = Math.min(CONFIG.MAX_ARMOR, this.armor + amount);
  }

  shoot(bullets) {
    if (this.shootCooldown > 0) return false;
    
    const wcfg = CONFIG.WEAPONS[this.weapon];
    if (!wcfg) return false;
    
    // Verificar munición
    const currentAmmo = this.inventory[this.weapon];
    if (currentAmmo !== Infinity && currentAmmo <= 0) {
      // Sin bala — cambiar a siguiente arma disponible
      this.cycleWeapon(1);
      return false;
    }
    
    const bx = this.facing > 0 ? this.x + this.w + 2 : this.x - 6;
    const by = this.y + 14;
    
    if (this.weapon === 'ESCOPETA') {
      const step = wcfg.spread / 2;
      for (let a = -wcfg.spread; a <= wcfg.spread; a += step) {
        bullets.push(new Bullet(bx, by, this.facing * wcfg.bulletSpeed, a * 350, wcfg.color, wcfg.damage, wcfg.isRocket, false));
      }
    } else {
      bullets.push(new Bullet(bx, by, this.facing * wcfg.bulletSpeed, 0, wcfg.color, wcfg.damage, wcfg.isRocket, false));
    }
    
    // Consumir munición del inventario
    if (this.inventory[this.weapon] !== Infinity) {
      this.inventory[this.weapon]--;
      if (this.inventory[this.weapon] <= 0) {
        this.inventory[this.weapon] = 0;
        // Cambiar automáticamente a siguiente arma disponible
        const available = this.getAvailableWeapons();
        if (available.length > 0) this.weapon = available[0];
      }
    }
    
    this.shootCooldown = wcfg.cooldown;
    return true;
  }

  update(dt, input) {
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.invincible > 0) this.invincible -= dt;
    
    if (input.right) { this.vx = this.speed; this.facing = 1; }
    else if (input.left) { this.vx = -this.speed; this.facing = -1; }
    else this.vx = 0;
    
    if (input.jump && this.onGround) {
      this.vy = -580;
      this.onGround = false;
    }
    
    this.vy += CONFIG.GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    
    if (this.y + this.h >= CONFIG.GROUND_Y) {
      this.y = CONFIG.GROUND_Y - this.h;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
  }

  checkPlatformCollision(platforms) {
    if (this.vy < 0) return;
    
    for (const p of platforms) {
      if (this.x + this.w - 4 > p.x && this.x + 4 < p.x + p.w &&
          this.y + this.h >= p.y && this.y + this.h <= p.y + 16) {
        this.y = p.y - this.h;
        this.vy = 0;
        this.onGround = true;
        break;
      }
    }
  }

  getAmmoDisplay() {
    const a = this.inventory[this.weapon];
    return a === Infinity ? '∞' : String(a);
  }
}

// === CLASE ENEMIGO ===
class Enemy {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.facing = -1;
    this.state = 'PATROL';
    this.timer = 0;
    this.shootTimer = 0;
    this.alertTimer = 0;
    this.animFrame = 0;
    this.animTimer = 0;
    this.deathAnim = 0;
    this.dead = false;
    
    const cfg = CONFIG.ENEMY_TYPES[type] || CONFIG.ENEMY_TYPES.SOLDADO;
    this.hp = cfg.hp;
    this.maxHp = cfg.hp;
    this.speed = cfg.speed;
    this.shootRate = cfg.shootRate;
    this.bulletDamage = cfg.damage;
    this.score = cfg.score;
    this.w = cfg.w;
    this.h = cfg.h;
  }

  update(dt, bullets, player) {
    if (this.dead) {
      this.deathAnim += dt * 3;
      return;
    }
    
    this.timer += dt;
    this.shootTimer += dt;
    this.animTimer += dt;
    
    if (this.animTimer > 0.15) {
      this.animFrame = (this.animFrame + 1) % 4;
      this.animTimer = 0;
    }
    
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const visible = dist < 350 && Math.abs(dy) < 120;
    
    if (visible) {
      this.state = 'CHASE';
      this.alertTimer = 3;
    } else if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.state = 'PATROL';
    }
    
    if (this.state === 'CHASE' || this.alertTimer > 0) {
      const dir = dx > 0 ? 1 : -1;
      this.facing = dir;
      
      if (this.type === 'SUICIDA') {
        this.vx = dir * this.speed * 1.5;
        if (dist < 30) {
          this.hp = 0;
          this.dead = true;
          return;
        }
      } else if (this.type === 'SNIPER') {
        this.vx = 0;
      } else {
        this.vx = dir * this.speed;
      }
      
      if (this.type !== 'SUICIDA' && this.shootTimer > this.shootRate && dist < 320) {
        this.shootTimer = 0;
        const bullet = new Bullet(
          this.x + (dx > 0 ? this.w : 0), this.y + 12,
          (dx > 0 ? 1 : -1) * 500, (dy / (dist || 1)) * 300,
          '#f84', this.bulletDamage, false, true
        );
        bullets.push(bullet);
      }
    } else {
      this.vx = (Math.sin(this.timer * 0.8) > 0 ? 1 : -1) * this.speed * 0.5;
      this.facing = this.vx > 0 ? 1 : -1;
    }
    
    this.vy += CONFIG.GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    
    if (this.y + this.h >= CONFIG.GROUND_Y) {
      this.y = CONFIG.GROUND_Y - this.h;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
  }

  checkPlatformCollision(platforms) {
    if (this.vy < 0) return;
    
    for (const p of platforms) {
      if (this.x + this.w > p.x && this.x < p.x + p.w &&
          this.y + this.h >= p.y && this.y + this.h <= p.y + 14) {
        this.y = p.y - this.h;
        this.vy = 0;
        this.onGround = true;
        break;
      }
    }
  }

  takeDamage(damage) {
    this.hp -= damage;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      return true;
    }
    return false;
  }
}

// === CLASE BOSS ===
class Boss {
  constructor(cameraX, level) {
    this.x = cameraX + 580;
    this.y = 200;
    this.w = 70;
    this.h = 90;
    this.hp = level * CONFIG.BOSS_HP_PER_LEVEL;
    this.maxHp = this.hp;
    this.phase = 1;
    this.timer = 0;
    this.shootTimer = 0;
    this.vx = 40;
    this.vy = 0;
    this.dead = false;
    this.deathTimer = 0;
    this.level = level;
  }

  update(dt, bullets, player) {
    if (this.dead) {
      this.deathTimer += dt;
      return;
    }
    
    this.timer += dt;
    this.shootTimer += dt;
    
    if (this.hp < this.maxHp * 0.5) this.phase = 2;
    
    this.x += this.vx * dt;
    if (this.x < player.x - 400 || this.x > player.x + 400) this.vx *= -1;
    
    this.vy += CONFIG.GRAVITY * 0.3 * dt;
    this.y += this.vy * dt;
    
    if (this.y > CONFIG.GROUND_Y - this.h) {
      this.y = CONFIG.GROUND_Y - this.h;
      this.vy = 0;
    }
    
    if (this.timer > 3) {
      this.vy = -450;
      this.timer = 0;
    }
    
    const rate = this.phase === 2 ? 0.6 : 1.0;
    if (this.shootTimer > rate) {
      this.shootTimer = 0;
      this.shoot(bullets, player);
    }
  }

  shoot(bullets, player) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const shots = this.phase === 2 ? 5 : 3;
    
    for (let i = 0; i < shots; i++) {
      const angle = -Math.PI / 2 + (i - (shots - 1) / 2) * 0.35;
      bullets.push(new Bullet(cx, cy, Math.cos(angle) * 350, Math.sin(angle) * 350, '#f0f', 15, false, true));
    }
    
    if (this.phase === 2) {
      const dx = player.x - cx;
      const dy = player.y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      bullets.push(new Bullet(cx, cy, (dx / dist) * 500, (dy / dist) * 500, '#ff0', 20, false, true));
    }
  }

  takeDamage(damage) {
    this.hp -= damage;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      return true;
    }
    return false;
  }

  deathAnimationFinished() {
    return this.dead && this.deathTimer > 2;
  }
}

// === SISTEMA DE PICKUPS ===
class PickupSystem {
  constructor() {
    this.pickups = [];
  }

  spawn(x, y) {
    if (Math.random() < CONFIG.PICKUP_DROP_CHANCE) {
      const type = CONFIG.PICKUP_TYPES[Math.floor(Math.random() * CONFIG.PICKUP_TYPES.length)];
      this.pickups.push({ x, y, type, vy: -80, bob: 0 });
    }
  }

  update(dt) {
    for (const pk of this.pickups) {
      pk.bob += dt * 3;
      pk.vy += 300 * dt;
      pk.y += pk.vy * dt;
      
      if (pk.y > CONFIG.GROUND_Y - 16) {
        pk.y = CONFIG.GROUND_Y - 16;
        pk.vy = 0;
      }
      
      pk.y += Math.sin(pk.bob) * 0.3;
    }
  }

  checkPlayerCollision(player) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (Math.abs(pk.x - player.x - player.w / 2) < 20 && Math.abs(pk.y - player.y - player.h / 2) < 20) {
        this.applyPickup(pk, player);
        this.pickups.splice(i, 1);
      }
    }
  }

  applyPickup(pickup, player) {
    switch (pickup.type) {
      case 'HP': player.heal(30); break;
      case 'ARMOR': player.addArmor(30); break;
      default: player.addWeapon(pickup.type); break;
    }
  }

  getAll() { return this.pickups; }
  clear() { this.pickups.length = 0; }
}

// === CLASE MUNDO (NIVEL) ===
class World {
  constructor(level) {
    this.level = level;
    this.levelWidth = CONFIG.BASE_LEVEL_WIDTH + level * CONFIG.LEVEL_WIDTH_INCREMENT;
    this.platforms = [];
    this.enemies = [];
    this.finishX = this.levelWidth - 80;
    this.generate();
  }

  generate() {
    this.platforms = [];
    let px = 400;
    while (px < this.levelWidth - 300) {
      const w = randomRange(80, 180);
      const y = CONFIG.CANVAS_HEIGHT - 80 - randomRange(0, 120);
      this.platforms.push({ x: px, y, w, h: 12 });
      px += w + randomRange(60, 180);
    }
    
    const extraCount = Math.floor(this.level / 5) + 3;
    for (let i = 0; i < extraCount; i++) {
      this.platforms.push({
        x: randomRange(500, this.levelWidth - 800),
        y: CONFIG.CANVAS_HEIGHT - 100 - randomRange(0, 80),
        w: randomRange(60, 140),
        h: 10
      });
    }
    
    this.enemies = [];
    const count = 5 + this.level * 2;
    const types = ['SOLDADO', 'ELITE', 'PESADO', 'SNIPER', 'SUICIDA'];
    for (let i = 0; i < count; i++) {
      const x = randomRange(600, this.levelWidth - 900);
      const type = Math.random() < 0.5 ? 'SOLDADO' : types[Math.floor(Math.random() * types.length)];
      this.enemies.push(new Enemy(x, CONFIG.GROUND_Y - 32, type));
    }
  }

  getFinishX() { return this.finishX; }

  playerReachedFinish(player) {
    return player.x + player.w > this.finishX;
  }
}

// === RENDERER ===
class Renderer {
  constructor(ctx, width, height) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
  }

  drawBackground(biome, cameraX) {
    const ctx = this.ctx;
    const grd = ctx.createLinearGradient(0, 0, 0, this.height);
    grd.addColorStop(0, biome.sky);
    grd.addColorStop(1, biome.horizon);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, this.width, this.height);
    
    ctx.fillStyle = biome.detail + '44';
    for (let i = 0; i < 30; i++) {
      const sx = ((i * 137 + cameraX * 0.1) % this.width + this.width) % this.width;
      ctx.fillRect(sx, (i * 79) % 200 + 20, 2, 2);
    }
    
    ctx.fillStyle = biome.accent + '88';
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 260 - cameraX * 0.15) % this.width + this.width) % this.width;
      ctx.beginPath();
      ctx.moveTo(mx, this.height - 40);
      ctx.lineTo(mx + 120, this.height - 160 - i * 15);
      ctx.lineTo(mx + 240, this.height - 40);
      ctx.fill();
    }
    
    ctx.fillStyle = biome.ground + 'cc';
    for (let i = 0; i < 8; i++) {
      const tx = ((i * 180 - cameraX * 0.4) % this.width + this.width) % this.width;
      ctx.fillRect(tx, this.height - 100, 12, 60);
      ctx.fillRect(tx - 14, this.height - 105, 40, 30);
    }
  }

  drawGround(biome, cameraX, levelWidth) {
    const ctx = this.ctx;
    const gy = CONFIG.GROUND_Y;
    const grd = ctx.createLinearGradient(0, gy, 0, this.height);
    grd.addColorStop(0, biome.ground);
    grd.addColorStop(1, biome.detail + '44');
    ctx.fillStyle = grd;
    ctx.fillRect(cameraX, gy, levelWidth, this.height - gy);
    ctx.fillStyle = biome.detail;
    ctx.fillRect(cameraX, gy, levelWidth, 3);
    ctx.fillStyle = biome.accent;
    for (let i = 0; i < 20; i++) {
      ctx.fillRect(cameraX + i * 200 + 50, gy + 5, 40 + (i % 3) * 20, 2);
    }
  }

  drawPlatforms(platforms, biome) {
    const ctx = this.ctx;
    platforms.forEach(p => {
      const grd = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      grd.addColorStop(0, biome.detail);
      grd.addColorStop(1, biome.accent);
      ctx.fillStyle = grd;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = biome.detail + '80';
      ctx.fillRect(p.x, p.y, p.w, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(p.x + 4, p.y + p.h, p.w - 4, 4);
    });
  }

  drawFinish(finishX) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#0f0';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#0f0';
    ctx.beginPath();
    ctx.moveTo(finishX, this.height - 40);
    ctx.lineTo(finishX, this.height - 140);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0f0';
    ctx.fillRect(finishX, this.height - 140, 50, 24);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('SALIDA', finishX + 5, this.height - 125);
  }

  drawPlayer(player, isMoving) {
    const ctx = this.ctx;
    if (player.invincible > 0 && Math.floor(player.invincible * 10) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }
    
    const legOff = player.onGround && isMoving ? Math.sin(Date.now() * 0.02) * 5 : 0;
    
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(player.x + 3, CONFIG.GROUND_Y - 2, player.w - 6, 4);
    ctx.fillStyle = '#c00';
    ctx.fillRect(player.x + 2, player.y + 14, player.w - 4, player.h - 16);
    ctx.fillStyle = '#800';
    ctx.fillRect(player.x + 2, player.y + player.h - 12, 7, 12 + legOff);
    ctx.fillRect(player.x + player.w - 9, player.y + player.h - 12, 7, 12 - legOff);
    ctx.fillStyle = '#c8a060';
    ctx.fillRect(player.x + 4, player.y + 2, player.w - 8, 14);
    ctx.fillStyle = '#a00';
    ctx.fillRect(player.x + 2, player.y, player.w - 4, 8);
    ctx.fillStyle = '#0ff';
    ctx.shadowBlur = 4;
    ctx.shadowColor = '#0ff';
    ctx.fillRect(player.facing > 0 ? player.x + player.w - 8 : player.x + 4, player.y + 4, 6, 4);
    ctx.shadowBlur = 0;
    
    const wcolor = player.weapon === 'LANZACOHETES' ? '#8a5a00' : player.weapon === 'ESCOPETA' ? '#5a3a1a' : '#666';
    ctx.fillStyle = wcolor;
    if (player.facing > 0) ctx.fillRect(player.x + player.w, player.y + 16, 12, 5);
    else ctx.fillRect(player.x - 12, player.y + 16, 12, 5);
    
    ctx.globalAlpha = 1;
  }

  drawEnemies(enemies) {
    const ctx = this.ctx;
    const colors = {
      SOLDADO: { body:'#5a6e3a', head:'#8a7a60', helmet:'#3a4a2a' },
      ELITE:   { body:'#3a4a6e', head:'#8a7a60', helmet:'#1a2a4e' },
      PESADO:  { body:'#4a2a1a', head:'#8a7a60', helmet:'#2a1a0a' },
      SNIPER:  { body:'#2a3a2a', head:'#8a7a60', helmet:'#1a2a1a' },
      SUICIDA: { body:'#8a2a2a', head:'#c08060', helmet:'#600' },
    };
    
    enemies.forEach(enemy => {
      if (enemy.dead) {
        ctx.globalAlpha = Math.max(0, 1 - enemy.deathAnim * 0.5);
        ctx.fillStyle = '#600';
        ctx.fillRect(enemy.x, enemy.y + enemy.h - 4, enemy.w, 4);
        ctx.globalAlpha = 1;
        return;
      }
      
      const c = colors[enemy.type] || colors.SOLDADO;
      
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(enemy.x + 2, enemy.y + enemy.h, enemy.w, 4);
      
      const legOff = enemy.onGround ? Math.sin(enemy.animFrame * Math.PI / 2) * 3 : 0;
      ctx.fillStyle = c.body;
      ctx.fillRect(enemy.x + 2, enemy.y + 12, enemy.w - 4, enemy.h - 14);
      ctx.fillRect(enemy.x + 2, enemy.y + enemy.h - 10, 6, 10 + legOff);
      ctx.fillRect(enemy.x + enemy.w - 8, enemy.y + enemy.h - 10, 6, 10 - legOff);
      ctx.fillStyle = c.head;
      ctx.fillRect(enemy.x + 4, enemy.y + 2, enemy.w - 8, 12);
      ctx.fillStyle = c.helmet;
      ctx.fillRect(enemy.x + 2, enemy.y, enemy.w - 4, 8);
      ctx.fillStyle = '#f00';
      const eyeX = enemy.facing > 0 ? enemy.x + enemy.w - 6 : enemy.x + 4;
      ctx.fillRect(eyeX, enemy.y + 5, 3, 3);
      ctx.fillStyle = '#555';
      if (enemy.facing > 0) ctx.fillRect(enemy.x + enemy.w, enemy.y + 16, 10, 4);
      else ctx.fillRect(enemy.x - 10, enemy.y + 16, 10, 4);
      
      // BARRA DE VIDA DEL ENEMIGO
      if (enemy.hp < enemy.maxHp) {
        ctx.fillStyle = '#400';
        ctx.fillRect(enemy.x, enemy.y - 8, enemy.w, 4);
        ctx.fillStyle = '#0f0';
        const hpPercent = enemy.hp / enemy.maxHp;
        ctx.fillRect(enemy.x, enemy.y - 8, enemy.w * hpPercent, 4);
      }
      
      if (enemy.state === 'CHASE' && enemy.alertTimer > 2.5) {
        ctx.fillStyle = '#ff0';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('!', enemy.x + enemy.w / 2 - 3, enemy.y - 10);
      }
    });
  }

  drawBoss(boss, cameraX) {
    if (!boss || boss.dead) return;
    const ctx = this.ctx;
    const t = boss.phase === 2;
    
    ctx.fillStyle = t ? '#600' : '#3a4a6e';
    ctx.fillRect(boss.x, boss.y + 20, boss.w, boss.h - 20);
    ctx.fillStyle = t ? '#800' : '#2a3a5e';
    ctx.fillRect(boss.x - 8, boss.y + 20, 14, 24);
    ctx.fillRect(boss.x + boss.w - 6, boss.y + 20, 14, 24);
    ctx.fillStyle = t ? '#8a0000' : '#4a5a7e';
    ctx.fillRect(boss.x + 8, boss.y, boss.w - 16, 24);
    ctx.fillStyle = t ? '#ff0' : '#0ff';
    ctx.shadowBlur = 8;
    ctx.shadowColor = t ? '#ff0' : '#0ff';
    ctx.fillRect(boss.x + 14, boss.y + 7, 8, 6);
    ctx.fillRect(boss.x + boss.w - 22, boss.y + 7, 8, 6);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#888';
    ctx.fillRect(boss.x - 16, boss.y + 28, 12, 6);
    ctx.fillRect(boss.x + boss.w + 4, boss.y + 28, 12, 6);
    
    const bw = 200, bx = cameraX + this.width / 2 - bw / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(bx - 2, 12, bw + 4, 16);
    ctx.fillStyle = '#400';
    ctx.fillRect(bx, 14, bw, 12);
    ctx.fillStyle = t ? '#f00' : '#f80';
    ctx.fillRect(bx, 14, bw * (boss.hp / boss.maxHp), 12);
    ctx.strokeStyle = '#f00';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, 14, bw, 12);
    ctx.fillStyle = '#fff';
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`JEFE NIVEL ${boss.level} — ${Math.ceil(boss.hp)}/${boss.maxHp}`, cameraX + this.width / 2, 23);
    ctx.textAlign = 'left';
  }

  drawParticles(particles) {
    const ctx = this.ctx;
    particles.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      if (p.type === 'ring') {
        const r = (1 - p.life / p.maxLife) * p.size;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.shadowBlur = p.size * 2;
        ctx.shadowColor = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.shadowBlur = 0;
      }
    });
    ctx.globalAlpha = 1;
  }

  drawPickups(pickups) {
    const ctx = this.ctx;
    const pcolors = { METRA:'#0ff', ESCOPETA:'#f0f', LANZACOHETES:'#f80', HP:'#0f0', ARMOR:'#08f' };
    pickups.forEach(pk => {
      const col = pcolors[pk.type] || '#fff';
      ctx.fillStyle = col;
      ctx.shadowBlur = 8;
      ctx.shadowColor = col;
      ctx.fillRect(pk.x - 8, pk.y - 8, 16, 16);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#000';
      ctx.font = '7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pk.type.substring(0, 3), pk.x, pk.y + 3);
      ctx.textAlign = 'left';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.strokeRect(pk.x - 8, pk.y - 8, 16, 16);
    });
  }

  drawBullets(bullets) {
    const ctx = this.ctx;
    bullets.forEach(b => {
      for (let i = 0; i < b.trail.length; i++) {
        ctx.globalAlpha = (i / b.trail.length) * 0.5;
        ctx.fillStyle = b.color;
        const s = b.isRocket ? 4 : 2;
        ctx.fillRect(b.trail[i].x - s / 2, b.trail[i].y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      
      if (b.isRocket) {
        ctx.fillStyle = '#ff8000';
        ctx.fillRect(b.x - 4, b.y - 3, 10, 6);
        ctx.fillStyle = '#fff';
        ctx.fillRect(b.x - 4, b.y - 1, 6, 2);
        ctx.fillStyle = '#ff0';
        ctx.fillRect(b.x + (b.vx > 0 ? -8 : 6), b.y - 2, 4, 4);
      } else {
        ctx.fillStyle = b.color;
        ctx.shadowBlur = 6;
        ctx.shadowColor = b.color;
        ctx.fillRect(b.x - 3, b.y - 1, 8, 3);
        ctx.shadowBlur = 0;
      }
    });
  }

  drawGameOver(kills) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#f00';
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MISIÓN FALLIDA', this.width / 2, this.height / 2 - 30);
    ctx.fillStyle = '#f88';
    ctx.font = '16px monospace';
    ctx.fillText(`BAJAS ENEMIGAS: ${kills}`, this.width / 2, this.height / 2 + 10);
    ctx.fillStyle = '#888';
    ctx.font = '13px monospace';
    ctx.fillText('[ R ] REINTENTAR', this.width / 2, this.height / 2 + 50);
    ctx.textAlign = 'left';
  }

  drawInventoryBar(player) {
    const ctx = this.ctx;
    const weapons = ['PISTOLA', 'METRA', 'ESCOPETA', 'LANZACOHETES'];
    const icons = { PISTOLA: '🔫', METRA: '⚡', ESCOPETA: '💥', LANZACOHETES: '🚀' };
    const colors = { PISTOLA: '#ffe080', METRA: '#40ffff', ESCOPETA: '#ff60ff', LANZACOHETES: '#ff8000' };
    
    const slotW = 68, slotH = 46, gap = 4;
    const totalW = weapons.length * (slotW + gap) - gap;
    const startX = this.width - totalW - 8;
    const startY = this.height - slotH - 8;
    
    weapons.forEach((wname, i) => {
      const inv = player.inventory[wname];
      const hasWeapon = inv === Infinity || inv > 0;
      const isActive = player.weapon === wname;
      const x = startX + i * (slotW + gap);
      const y = startY;
      const col = colors[wname];
      
      // Fondo slot
      ctx.fillStyle = isActive ? 'rgba(0,40,0,0.92)' : 'rgba(0,15,0,0.75)';
      ctx.fillRect(x, y, slotW, slotH);
      
      // Borde
      ctx.strokeStyle = isActive ? col : (hasWeapon ? '#0a2a0a' : '#050a05');
      ctx.lineWidth = isActive ? 2 : 1;
      if (isActive) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = col;
      }
      ctx.strokeRect(x, y, slotW, slotH);
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;
      
      if (!hasWeapon) {
        ctx.globalAlpha = 0.25;
      }
      
      // Número de slot
      ctx.fillStyle = isActive ? col : '#2a4a2a';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`[${i + 1}]`, x + 4, y + 11);
      
      // Nombre arma
      ctx.fillStyle = isActive ? col : '#1a3a1a';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(wname === 'LANZACOHETES' ? 'COHETES' : wname, x + slotW / 2, y + 22);
      
      // Munición
      ctx.fillStyle = isActive ? '#fff' : '#2a5a2a';
      ctx.font = 'bold 11px monospace';
      const ammoTxt = inv === Infinity ? '∞' : (inv || '—');
      ctx.fillText(String(ammoTxt), x + slotW / 2, y + 38);
      
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    });
  }

  drawTransition(alpha, nextLevel) {
    const ctx = this.ctx;
    const a = Math.min(1, alpha);
    ctx.fillStyle = `rgba(0,0,0,${a})`;
    ctx.fillRect(0, 0, this.width, this.height);
    if (alpha > 0.5) {
      ctx.fillStyle = `rgba(0,255,0,${(alpha - 0.5) * 2})`;
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`ACCEDIENDO A ÁREA ${nextLevel}`, this.width / 2, this.height / 2 - 10);
      ctx.font = '12px monospace';
      ctx.fillStyle = '#0a0';
      ctx.fillText(getBiome(nextLevel).name, this.width / 2, this.height / 2 + 20);
      ctx.textAlign = 'left';
    }
  }
}

// === TIENDA ===
class Shop {
  constructor() {
    this.overlay = document.getElementById('shop-overlay');
    this.grid = document.getElementById('shop-grid');
    this.notif = document.getElementById('shop-notif');
    this.btnContinue = document.getElementById('btn-continue');
    this.onContinue = null;
    this.money = 0;
    
    this.btnContinue.addEventListener('click', () => {
      this.close();
      if (this.onContinue) this.onContinue();
    });
  }

  open(player, money) {
    this.player = player;
    this.money = money;
    this.render();
    this.overlay.classList.add('visible');
  }

  close() {
    this.overlay.classList.remove('visible');
  }

  render() {
    this.grid.innerHTML = '';
    this.notif.textContent = '';
    
    document.getElementById('shop-hp').textContent = Math.floor(this.player.hp);
    document.getElementById('shop-armor').textContent = Math.floor(this.player.armor);
    document.getElementById('shop-weapon').textContent = this.player.weapon;
    document.getElementById('shop-kills').textContent = '$' + this.money;
    
    CONFIG.SHOP_ITEMS.forEach(item => {
      let canBuy = false;
      let desc = item.desc;
      
      if (item.type === 'heal') {
        canBuy = this.money >= item.cost && this.player.hp < this.player.maxHp;
      } else if (item.type === 'armor') {
        canBuy = this.money >= item.cost && this.player.armor < CONFIG.MAX_ARMOR;
      } else if (item.type === 'ammo') {
        // Puede comprar munición si tiene el arma en el inventario
        const hasWeapon = this.player.inventory[item.weapon] !== undefined && 
                          this.player.inventory[item.weapon] !== Infinity;
        canBuy = this.money >= item.cost && hasWeapon;
        if (!hasWeapon) desc = 'Sin arma';
      } else if (item.type === 'weapon') {
        // Puede comprar arma si no la tiene (ammo === 0)
        const owned = this.player.inventory[item.weapon] > 0;
        canBuy = this.money >= item.cost && !owned;
        if (owned) desc = 'Ya equipada';
      }
      
      const div = document.createElement('div');
      div.className = 'shop-item' + (canBuy ? '' : ' shop-item--disabled');
      div.innerHTML = `
        <div class="shop-item__icon">${item.icon}</div>
        <div class="shop-item__name">${item.name}</div>
        <div class="shop-item__desc">${desc}</div>
        <div class="shop-item__cost">$${item.cost}</div>
      `;
      
      if (canBuy) {
        div.addEventListener('click', () => {
          this.money -= item.cost;
          // Aplicar efecto
          if (item.type === 'heal') {
            this.player.heal(30);
          } else if (item.type === 'armor') {
            this.player.addArmor(30);
          } else if (item.type === 'ammo') {
            this.player.addAmmo(item.weapon, CONFIG.AMMO_REFILL[item.weapon] || 10);
          } else if (item.type === 'weapon') {
            this.player.addWeapon(item.weapon);
          }
          this.notif.textContent = `✓ Comprado: ${item.name}`;
          setTimeout(() => { this.notif.textContent = ''; }, 2000);
          this.render();
        });
      }
      
      this.grid.appendChild(div);
    });
  }

  getRemainingMoney() {
    return this.money;
  }
}

// === JUEGO PRINCIPAL ===
class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.renderer = new Renderer(this.ctx, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
    this.particles = new ParticleSystem();
    this.pickups = new PickupSystem();
    this.shop = new Shop();
    this.player = new Player();
    
    this.state = 'PLAYING';
    this.level = 1;
    this.kills = 0;
    this.money = 0; // Dinero acumulado (se usa en tienda)
    this.cameraX = 0;
    this.transitionAlpha = 0;
    this.bossSpawned = false;
    
    this.world = null;
    this.boss = null;
    this.bullets = [];
    
    this.keys = {};
    this.input = { left: false, right: false, jump: false, shoot: false };
    this.camShake = { x: 0, y: 0, dur: 0, intensity: 0 };
    this.lastTime = 0;
    
    this.setupEvents();
    this.loadProgress();
    this.generateLevel();
    this.shop.onContinue = () => this.startTransition();
  }

  setupEvents() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      this.updateInput();
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'KeyR' && this.state === 'GAMEOVER') this.restart();
      // Teclas numéricas para seleccionar arma
      if (e.code === 'Digit1') this.player.selectWeapon('PISTOLA');
      if (e.code === 'Digit2') this.player.selectWeapon('METRA');
      if (e.code === 'Digit3') this.player.selectWeapon('ESCOPETA');
      if (e.code === 'Digit4') this.player.selectWeapon('LANZACOHETES');
    });
    
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      this.updateInput();
    });

    // Rueda del ratón: cambiar arma
    this.canvas.addEventListener('wheel', (e) => {
      if (this.state !== 'PLAYING') return;
      e.preventDefault();
      this.player.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    // También en window para no requerir hover sobre el canvas
    window.addEventListener('wheel', (e) => {
      if (this.state !== 'PLAYING') return;
      e.preventDefault();
      this.player.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }

  updateInput() {
    this.input.right = !!this.keys['ArrowRight'];
    this.input.left = !!this.keys['ArrowLeft'];
    this.input.jump = !!(this.keys['KeyX'] || this.keys['ArrowUp']);
    this.input.shoot = !!(this.keys['KeyZ'] || this.keys['Space']);
  }

  // Carga vida, armadura, inventario y dinero
  loadProgress() {
    const saved = loadProgress();
    if (saved && saved.level) {
      this.level = saved.level;
      this.kills = saved.kills || 0;
      this.money = saved.money || 0;
      
      if (saved.hp !== undefined) this.player.hp = saved.hp;
      if (saved.armor !== undefined) this.player.armor = saved.armor;
      if (saved.weapon !== undefined) this.player.weapon = saved.weapon;
      
      // Restaurar inventario
      if (saved.inventory) {
        for (const [key, val] of Object.entries(saved.inventory)) {
          if (this.player.inventory[key] !== undefined) {
            this.player.inventory[key] = val === 'Infinity' ? Infinity : val;
          }
        }
      }
    }
  }

  generateLevel() {
    this.world = new World(this.level);
    this.bullets = [];
    this.boss = null;
    this.bossSpawned = false;
    this.particles.clear();
    this.pickups.clear();
    this.cameraX = 0;
  }

  restart() {
    this.level = 1;
    this.kills = 0;
    this.money = 0;
    this.cameraX = 0;
    this.player.reset();
    this.generateLevel();
    this.state = 'PLAYING';
  }

  // Guarda el progreso con el dinero restante de la tienda
  startTransition() {
    this.money = this.shop.getRemainingMoney();
    this.state = 'TRANSITION';
    this.transitionAlpha = 0;
    saveProgress(this.level + 1, this.kills, this.money, this.player);
  }

  openShop() {
    this.state = 'SHOP';
    this.shop.open(this.player, this.money);
  }

  shakeCamera(intensity, duration) {
    this.camShake.intensity = intensity;
    this.camShake.dur = duration;
  }

  updateCamera(dt) {
    if (this.camShake.dur > 0) {
      this.camShake.dur -= dt;
      this.camShake.x = (Math.random() - 0.5) * this.camShake.intensity;
      this.camShake.y = (Math.random() - 0.5) * this.camShake.intensity;
    } else {
      this.camShake.x = 0;
      this.camShake.y = 0;
    }
    
    if (!this.boss) {
      const target = this.player.x - CONFIG.CANVAS_WIDTH * 0.3;
      if (target > this.cameraX) {
        this.cameraX = Math.min(target, this.world.levelWidth - CONFIG.CANVAS_WIDTH);
      }
    }
    
    if (this.player.x < this.cameraX) this.player.x = this.cameraX;
  }

  handleShooting() {
    if (!this.input.shoot) return;
    
    const bx = this.player.facing > 0 ? this.player.x + this.player.w + 2 : this.player.x - 6;
    const by = this.player.y + 14;
    
    if (this.player.shoot(this.bullets)) {
      this.particles.createMuzzleFlash(bx, by);
    }
  }

  handleBulletCollisions() {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b.active) continue;
      
      // Limites de pantalla
      if (b.isOutOfBounds(this.cameraX)) {
        b.active = false;
        continue;
      }
      
      // Suelo
      if (b.hitGround()) {
        if (b.isRocket) {
          this.particles.createExplosion(b.x, b.y, '#f80', 40);
          this.shakeCamera(8, 0.4);
        }
        b.active = false;
        continue;
      }
      
      // Plataformas
      if (b.hitPlatform(this.world.platforms)) {
        if (b.isRocket) {
          this.particles.createExplosion(b.x, b.y, '#f80', 40);
          this.shakeCamera(8, 0.4);
        }
        b.active = false;
        continue;
      }
      
      // Balas enemigas vs jugador
      if (b.isEnemy && b.hitPlayer(this.player)) {
        b.active = false;
        this.player.takeDamage(b.damage);
        if (this.player.isDead()) {
          this.state = 'GAMEOVER';
          return;
        }
        continue;
      }
      
      // Balas del jugador vs enemigos
      if (!b.isEnemy) {
        // Contra enemigos normales
        for (const enemy of this.world.enemies) {
          if (b.hitEnemy(enemy)) {
            b.active = false;
            const died = enemy.takeDamage(b.damage);
            
            if (died) {
              this.kills++;
              const enemyMoney = CONFIG.ENEMY_TYPES[enemy.type]?.money || 5;
              this.money += enemyMoney;
              this.pickups.spawn(enemy.x + enemy.w / 2, enemy.y);
              this.particles.createExplosion(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, '#f00', 15);
              this.shakeCamera(5, 0.3);
            } else {
              this.particles.createBlood(b.x, b.y, 4);
            }
            
            if (b.isRocket) {
              this.particles.createExplosion(b.x, b.y, '#f80', 25);
              this.shakeCamera(8, 0.4);
            }
            break;
          }
        }
        
        // Contra el boss
        if (b.active && b.hitBoss(this.boss)) {
          b.active = false;
          const died = this.boss.takeDamage(b.damage);
          
          if (died) {
            this.kills += this.level * 10;
            this.money += this.level * 50; // Recompensa grande por boss
            this.particles.createExplosion(this.boss.x + this.boss.w / 2, this.boss.y + this.boss.h / 2, '#f80', 60);
            this.shakeCamera(15, 0.8);
          } else {
            if (b.isRocket) {
              this.particles.createExplosion(b.x, b.y, '#f80', 30);
              this.shakeCamera(8, 0.4);
            } else {
              this.particles.createBlood(b.x, b.y, 3);
            }
          }
        }
      }
    }
  }

  handleEnemyPlayerContact() {
    for (const enemy of this.world.enemies) {
      if (enemy.dead) continue;
      
      if (checkCollision(this.player, enemy)) {
        if (enemy.type === 'SUICIDA') {
          this.particles.createExplosion(enemy.x, enemy.y, '#f80', 30);
          this.player.takeDamage(35);
          this.shakeCamera(8, 0.4);
          enemy.hp = 0;
          enemy.dead = true;
        } else {
          this.player.takeDamage(0.5);
        }
        
        if (this.player.isDead()) {
          this.state = 'GAMEOVER';
          return;
        }
      }
    }
    
    if (this.boss && !this.boss.dead && checkCollision(this.player, this.boss)) {
      this.player.takeDamage(1);
      if (this.player.isDead()) this.state = 'GAMEOVER';
    }
  }

  checkBossSpawn() {
    if (this.level % CONFIG.BOSS_LEVEL_INTERVAL === 0 && 
        !this.boss && 
        !this.bossSpawned && 
        this.world.enemies.filter(e => !e.dead).length === 0) {
      this.boss = new Boss(this.cameraX, this.level);
      this.bossSpawned = true;
    }
  }

  checkFinish() {
    if (this.world.playerReachedFinish(this.player) && !this.boss) {
      this.openShop();
    }
  }

  updateHUD() {
    document.getElementById('hp-val').textContent = Math.max(0, Math.floor(this.player.hp));
    document.getElementById('hp-bar').style.width = (this.player.hp / this.player.maxHp * 100) + '%';
    document.getElementById('armor-val').textContent = Math.floor(this.player.armor);
    document.getElementById('armor-bar').style.width = (this.player.armor / CONFIG.MAX_ARMOR * 100) + '%';
    document.getElementById('level-val').textContent = String(this.level).padStart(2, '0');
    document.getElementById('weapon-val').textContent = this.player.weapon;
    document.getElementById('ammo-val').textContent = this.player.getAmmoDisplay();
    document.getElementById('kills-val').textContent = '$' + this.money;
  }

  update(dt) {
    dt = clampDeltaTime(dt);
    
    if (this.state === 'TRANSITION') {
      this.transitionAlpha += dt * CONFIG.TRANSITION_SPEED;
      if (this.transitionAlpha >= CONFIG.TRANSITION_DURATION) {
        this.level++;
        // MODIFICADO: En lugar de reset() que borra todo, usa resetPosition()
        this.player.resetPosition(); 
        this.generateLevel();
        this.state = 'PLAYING';
      }
      return;
    }
    
    if (this.state !== 'PLAYING') return;
    
    this.updateCamera(dt);
    this.handleShooting();
    
    this.player.update(dt, this.input);
    this.player.checkPlatformCollision(this.world.platforms);
    
    if (this.input.jump && this.player.onGround && this.player.vy === -580) {
      this.particles.createDust(this.player.x + this.player.w / 2, CONFIG.GROUND_Y);
    }
    
    for (const b of this.bullets) b.update(dt);
    
    this.handleBulletCollisions();
    if (this.state === 'GAMEOVER') return;
    
    for (const enemy of this.world.enemies) {
      enemy.update(dt, this.bullets, this.player);
      if (!enemy.dead) {
        enemy.checkPlatformCollision(this.world.platforms);
      }
    }
    
    this.handleEnemyPlayerContact();
    if (this.state === 'GAMEOVER') return;
    
    if (this.boss) {
      this.boss.update(dt, this.bullets, this.player);
    }
    
    if (this.boss && this.boss.deathAnimationFinished()) {
      this.openShop();
    }
    
    this.bullets = this.bullets.filter(b => b.active);
    this.world.enemies = this.world.enemies.filter(e => !e.dead || e.deathAnim < 2);
    
    this.particles.update(dt);
    this.pickups.update(dt);
    this.pickups.checkPlayerCollision(this.player);
    
    this.checkBossSpawn();
    this.checkFinish();
    this.updateHUD();
  }

  render() {
    const biome = getBiome(this.level);
    
    this.ctx.save();
    this.ctx.translate(this.camShake.x, this.camShake.y);
    
    this.renderer.drawBackground(biome, this.cameraX);
    
    this.ctx.save();
    this.ctx.translate(-this.cameraX, 0);
    
    this.renderer.drawGround(biome, this.cameraX, this.world.levelWidth);
    this.renderer.drawPlatforms(this.world.platforms, biome);
    this.renderer.drawFinish(this.world.getFinishX());
    this.renderer.drawPickups(this.pickups.getAll());
    this.renderer.drawEnemies(this.world.enemies);
    
    if (this.boss) {
      this.renderer.drawBoss(this.boss, this.cameraX);
    }
    
    this.renderer.drawPlayer(this.player, this.input.left || this.input.right);
    this.renderer.drawParticles(this.particles.getAll());
    this.renderer.drawBullets(this.bullets);
    
    this.ctx.restore();
    
    if (this.state === 'GAMEOVER') {
      this.renderer.drawGameOver(this.kills);
    } else if (this.state === 'TRANSITION') {
      this.renderer.drawTransition(this.transitionAlpha, this.level + 1);
    } else {
      this.renderer.drawInventoryBar(this.player);
    }
    
    this.ctx.restore();
  }

  gameLoop(time) {
    const dt = (time - this.lastTime) / 1000;
    this.lastTime = time;
    
    this.update(dt);
    this.render();
    
    requestAnimationFrame((t) => this.gameLoop(t));
  }

  start() {
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.gameLoop(t));
  }
}

// Iniciar juego
document.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  game.start();
});
