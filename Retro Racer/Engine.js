// Engine.js - VERSIÓN MEJORADA CON ENEMIGOS Y GRÁFICOS AVANZADOS
// =============================================================================
// MOTOR DE RENDERIZADO PSEUDO-3D Y LÓGICA DEL JUEGO
// 
// Implementa:
//   - Proyección de carretera 2.5D (perspectiva simulada)
//   - Renderizado de segmentos con curvatura y elevación
//   - Física básica del vehículo (inercia, fricción, off-road)
//   - Sistema de enemigos con IA básica
//   - Colisiones y efectos visuales mejorados
//   - HUD mejorado con radar y estadísticas
// =============================================================================

const GameEngine = (function () {
    'use strict';

    // =========================================================================
    // CONFIGURACIÓN
    // =========================================================================
    const CONFIG = {
        canvasWidth: 800,
        canvasHeight: 500,
        horizonY: 120,               // Línea del horizonte (píxeles desde arriba)
        focalLength: 200,            // Distancia focal para proyección de perspectiva
        cameraHeight: 85,            // Altura de la cámara sobre la carretera
        renderDistance: 150,         // Segmentos visibles hacia adelante
        maxSpeed: 380,               // Velocidad máxima (km/h)
        acceleration: 180,           // Aceleración (km/h por segundo)
        brakingForce: 300,           // Fuerza de frenado
        friction: 40,                // Fricción natural (desaceleración)
        offRoadFriction: 120,        // Fricción adicional fuera de carretera
        steerSpeed: 2800,            // Velocidad de giro (unidades/segundo)
        steerReturn: 4.5,            // Retorno del volante al centro
        maxSteerOffset: 3500,        // Máximo desplazamiento lateral
        carScaleBase: 1.0,           // Escala base del sprite del coche
        carScaleHeightFactor: 0.04,  // Cuánto afecta la altura a la escala del coche
    };

    // =========================================================================
    // ESTADO DEL JUEGO
    // =========================================================================
    let canvas, ctx;
    let playerZ = 0;                // Posición del jugador a lo largo de la pista (unidades)
    let playerX = 0;                // Posición lateral relativa al centro de la carretera
    let playerSpeed = 0;            // Velocidad actual en km/h
    let playerSegmentIndex = 0;     // Índice del segmento actual
    let gameTime = 0;               // Tiempo transcurrido en segundos
    let lastTimestamp = 0;          // Último timestamp para deltaTime
    let animationId = null;         // ID de requestAnimationFrame
    let isGameRunning = false;
    let collisionsCount = 0;        // Contador de colisiones

    // Datos precalculados para renderizado
    const segmentScreenData = [];   // Cache de proyecciones por frame
    
    // Sistema de enemigos
    const enemies = [];
    const MAX_ENEMIES = 4;
    const ENEMY_SPAWN_DISTANCE = 15000;

    // Efectos visuales
    let screenShake = 0;
    let damageLevel = 0; // 0-100

    // =========================================================================
    // SISTEMA DE ENEMIGOS
    // =========================================================================

    function createEnemy(position, laneOffset, speed) {
        return {
            z: position,
            x: laneOffset,
            speed: speed,
            color: ['#FF3333', '#FF6633', '#FF9933', '#FFAA00'][Math.floor(Math.random() * 4)],
            width: 600,
            height: 400,
            type: ['sedan', 'truck', 'sports'][Math.floor(Math.random() * 3)],
        };
    }

    function updateEnemies(dt) {
        const track = TrackData;
        const trackLength = track.totalSegments * track.segmentLength;

        // Generar nuevos enemigos
        if (enemies.length < MAX_ENEMIES && gameTime % 3 < dt) {
            const randomLane = (Math.random() - 0.5) * 2000;
            const newEnemy = createEnemy(
                playerZ + ENEMY_SPAWN_DISTANCE,
                randomLane,
                playerSpeed * (0.8 + Math.random() * 0.6)
            );
            enemies.push(newEnemy);
        }

        // Actualizar posiciones
        for (let i = enemies.length - 1; i >= 0; i--) {
            const enemy = enemies[i];
            const speedUnitsPerSec = (enemy.speed * 1000) / 3600;
            enemy.z += speedUnitsPerSec * dt;

            // Variación de carril (IA simple)
            const distanceToPlayer = Math.abs(enemy.z - playerZ);
            if (distanceToPlayer < 5000) {
                // IA: intentar cambiar de carril si hay colisión inminente
                const lateralDistance = Math.abs(enemy.x - playerX);
                if (lateralDistance < 1500) {
                    enemy.x += (enemy.x > playerX ? 1 : -1) * 50 * dt;
                }
            }

            // Remover enemigos que pasaron
            if (enemy.z > playerZ + ENEMY_SPAWN_DISTANCE || enemy.z < playerZ - 5000) {
                enemies.splice(i, 1);
            }
        }
    }

    function checkCollisions() {
        const track = TrackData;
        const segmentLength = track.segmentLength;
        const roadWidth = track.roadWidth;

        // Distancia de colisión (con margen)
        const collisionDistance = 1500;

        for (let i = enemies.length - 1; i >= 0; i--) {
            const enemy = enemies[i];
            const distZ = Math.abs(enemy.z - playerZ);
            const distX = Math.abs(enemy.x - playerX);

            if (distZ < collisionDistance && distX < 1000) {
                // ¡COLISIÓN!
                collisionsCount++;
                damageLevel = Math.min(100, damageLevel + 15);
                screenShake = 0.3;
                
                // Empujar enemigo
                const pushDirection = enemy.x > playerX ? 1 : -1;
                enemy.x += pushDirection * 500;
                
                // Desacelerar jugador
                playerSpeed *= 0.85;

                // Remover enemigo si está dañado
                if (Math.random() < 0.4) {
                    enemies.splice(i, 1);
                }
            }
        }
    }

    // =========================================================================
    // PROYECCIÓN 3D → 2.5D
    // =========================================================================

    function project(worldZ, worldX, worldY) {
        const safeZ = Math.max(worldZ, 0.5);
        const scale = CONFIG.focalLength / safeZ;
        const screenY = CONFIG.horizonY + (CONFIG.cameraHeight - worldY) * scale;
        const screenX = CONFIG.canvasWidth / 2 + worldX * scale;

        return { screenX, screenY, scale };
    }

    // =========================================================================
    // RENDERIZADO
    // =========================================================================

    function renderSky() {
        // Cielo gradiente dinámico
        const skyGradient = ctx.createLinearGradient(0, 0, 0, CONFIG.horizonY);
        
        // Variar el cielo basado en la velocidad
        const speedFactor = playerSpeed / CONFIG.maxSpeed;
        const hueShift = 200 + speedFactor * 20;
        
        skyGradient.addColorStop(0, `hsl(${hueShift}, 60%, 35%)`);
        skyGradient.addColorStop(0.5, `hsl(${hueShift}, 70%, 55%)`);
        skyGradient.addColorStop(1, `hsl(${hueShift - 20}, 80%, 75%)`);
        
        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.horizonY);

        // Efecto de velocidad (líneas de movimiento)
        if (playerSpeed > 100) {
            ctx.strokeStyle = `rgba(255, 255, 200, ${(playerSpeed / CONFIG.maxSpeed) * 0.15})`;
            ctx.lineWidth = 2;
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.moveTo(0, CONFIG.horizonY * 0.5 + i * 30);
                ctx.lineTo(CONFIG.canvasWidth, CONFIG.horizonY * 0.5 + i * 30);
                ctx.stroke();
            }
        }
    }

    function renderRoad() {
        const track = TrackData;
        const segments = track.segments;
        const segmentLength = track.segmentLength;
        const roadWidth = track.roadWidth;
        const totalSegments = track.totalSegments;

        playerSegmentIndex = Math.floor(playerZ / segmentLength) % totalSegments;
        const playerOffset = playerZ % segmentLength;

        let accumulatedCurve = 0;
        const currentSeg = segments[playerSegmentIndex];
        const nextSeg = segments[(playerSegmentIndex + 1) % totalSegments];
        const t = playerOffset / segmentLength;
        let baseHeight = currentSeg.height + (nextSeg.height - currentSeg.height) * t;

        segmentScreenData.length = 0;

        for (let i = 0; i <= CONFIG.renderDistance; i++) {
            const segIdx = (playerSegmentIndex + i) % totalSegments;
            const segment = segments[segIdx];
            const worldZ = i * segmentLength - playerOffset;
            accumulatedCurve += segment.curve;
            const worldY = segment.height;
            const totalXOffset = accumulatedCurve * 18 + playerX;
            const projection = project(worldZ, totalXOffset, worldY);

            segmentScreenData.push({
                screenY: projection.screenY,
                screenX: projection.screenX,
                scale: projection.scale,
                color: segment.color,
                worldZ: worldZ,
                height: worldY,
            });
        }

        // Dibujar segmentos de atrás a adelante
        for (let i = CONFIG.renderDistance; i >= 1; i--) {
            const far = segmentScreenData[i];
            const near = segmentScreenData[i - 1];

            if (far.screenY < -50 && near.screenY < -50) continue;
            if (far.screenY > CONFIG.canvasHeight + 50 && near.screenY > CONFIG.canvasHeight + 50) continue;

            const roadWidthFar = roadWidth * far.scale;
            const roadWidthNear = roadWidth * near.scale;
            const curbWidthFar = roadWidthFar * 0.12;
            const curbWidthNear = roadWidthNear * 0.12;

            // Carretera principal
            ctx.fillStyle = far.color;
            ctx.beginPath();
            ctx.moveTo(far.screenX - roadWidthFar / 2, far.screenY);
            ctx.lineTo(far.screenX + roadWidthFar / 2, far.screenY);
            ctx.lineTo(near.screenX + roadWidthNear / 2, near.screenY);
            ctx.lineTo(near.screenX - roadWidthNear / 2, near.screenY);
            ctx.closePath();
            ctx.fill();

            // Línea central (rayitas)
            if (i % 3 === 0) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.lineWidth = Math.max(1, far.scale * 2);
                ctx.beginPath();
                ctx.moveTo(far.screenX, far.screenY);
                ctx.lineTo(near.screenX, near.screenY);
                ctx.stroke();
            }

            // Bordillos
            ctx.fillStyle = '#FFFF00';
            // Bordillo izquierdo
            ctx.beginPath();
            ctx.moveTo(far.screenX - roadWidthFar / 2, far.screenY);
            ctx.lineTo(far.screenX - roadWidthFar / 2 - curbWidthFar, far.screenY);
            ctx.lineTo(near.screenX - roadWidthNear / 2 - curbWidthNear, near.screenY);
            ctx.lineTo(near.screenX - roadWidthNear / 2, near.screenY);
            ctx.closePath();
            ctx.fill();

            // Bordillo derecho
            ctx.beginPath();
            ctx.moveTo(far.screenX + roadWidthFar / 2, far.screenY);
            ctx.lineTo(far.screenX + roadWidthFar / 2 + curbWidthFar, far.screenY);
            ctx.lineTo(near.screenX + roadWidthNear / 2 + curbWidthNear, near.screenY);
            ctx.lineTo(near.screenX + roadWidthNear / 2, near.screenY);
            ctx.closePath();
            ctx.fill();

            // Césped (efecto de perspectiva)
            ctx.fillStyle = 'rgba(34, 100, 34, 0.8)';
            // Izquierda
            ctx.fillRect(0, far.screenY, far.screenX - roadWidthFar / 2 - curbWidthFar, near.screenY - far.screenY);
            // Derecha
            ctx.fillRect(far.screenX + roadWidthFar / 2 + curbWidthFar, far.screenY, 
                         CONFIG.canvasWidth - (far.screenX + roadWidthFar / 2 + curbWidthFar), near.screenY - far.screenY);
        }
    }

    function renderEnemyCar(enemy, worldZ, worldX, worldY) {
        const projection = project(worldZ, worldX, worldY);
        const screenX = projection.screenX;
        const screenY = projection.screenY;
        const scale = projection.scale;

        if (screenY < -100 || screenY > CONFIG.canvasHeight + 100) return;

        const carWidth = enemy.width * scale * 0.8;
        const carHeight = enemy.height * scale * 0.6;

        // Sombra
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(screenX - carWidth / 2, screenY + carHeight * 0.8, carWidth, carHeight * 0.3);

        // Cuerpo del coche
        ctx.fillStyle = enemy.color;
        ctx.fillRect(screenX - carWidth / 2, screenY, carWidth, carHeight);

        // Ventanas
        ctx.fillStyle = 'rgba(100, 150, 255, 0.6)';
        ctx.fillRect(screenX - carWidth * 0.35, screenY + carHeight * 0.15, carWidth * 0.3, carHeight * 0.35);
        ctx.fillRect(screenX + carWidth * 0.05, screenY + carHeight * 0.15, carWidth * 0.3, carHeight * 0.35);

        // Luces
        ctx.fillStyle = '#FFAA00';
        ctx.fillRect(screenX - carWidth * 0.45, screenY + carHeight * 0.7, carWidth * 0.15, carHeight * 0.15);
        ctx.fillRect(screenX + carWidth * 0.3, screenY + carHeight * 0.7, carWidth * 0.15, carHeight * 0.15);
    }

    function renderEnemies() {
        for (const enemy of enemies) {
            const worldZ = enemy.z - playerZ;
            if (worldZ > 0 && worldZ < CONFIG.renderDistance * TrackData.segmentLength) {
                renderEnemyCar(enemy, worldZ, enemy.x, 0);
            }
        }
    }

    function renderPlayerCar() {
        const screenCenterX = CONFIG.canvasWidth / 2;
        const screenCenterY = CONFIG.canvasHeight * 0.75;

        const carScale = CONFIG.carScaleBase + CONFIG.carScaleHeightFactor * Math.abs(playerX) / 1000;
        const carWidth = 80 * carScale;
        const carHeight = 120 * carScale;

        // Aplicar screen shake
        let shakeX = 0;
        if (screenShake > 0) {
            shakeX = (Math.random() - 0.5) * screenShake * 20;
        }

        const posX = screenCenterX + shakeX;
        const posY = screenCenterY;

        // Sombra
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(posX - carWidth / 2, posY + carHeight * 0.85, carWidth, carHeight * 0.3);

        // Cuerpo principal (azul)
        ctx.fillStyle = '#0066FF';
        ctx.fillRect(posX - carWidth / 2, posY, carWidth, carHeight * 0.6);

        // Techo (más oscuro)
        ctx.fillStyle = '#004499';
        ctx.fillRect(posX - carWidth * 0.35, posY + carHeight * 0.4, carWidth * 0.7, carHeight * 0.25);

        // Ventanas delanteras
        ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
        ctx.fillRect(posX - carWidth * 0.3, posY + carHeight * 0.45, carWidth * 0.25, carHeight * 0.15);
        ctx.fillRect(posX + carWidth * 0.05, posY + carHeight * 0.45, carWidth * 0.25, carHeight * 0.15);

        // Faros delanteros
        ctx.fillStyle = '#FFFFAA';
        ctx.fillRect(posX - carWidth * 0.4, posY + carHeight * 0.55, carWidth * 0.15, carHeight * 0.1);
        ctx.fillRect(posX + carWidth * 0.25, posY + carHeight * 0.55, carWidth * 0.15, carHeight * 0.1);

        // Efecto de velocidad (líneas aerodinámicas)
        if (playerSpeed > 80) {
            ctx.strokeStyle = `rgba(255, 255, 100, ${(playerSpeed / CONFIG.maxSpeed) * 0.4})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(posX - carWidth / 2, posY + carHeight * 0.3);
            ctx.lineTo(posX - carWidth / 2 - 30, posY + carHeight * 0.3);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(posX + carWidth / 2, posY + carHeight * 0.3);
            ctx.lineTo(posX + carWidth / 2 + 30, posY + carHeight * 0.3);
            ctx.stroke();
        }

        // Indicador de daño visual
        if (damageLevel > 20) {
            ctx.fillStyle = `rgba(255, 0, 0, ${(damageLevel / 100) * 0.5})`;
            ctx.fillRect(posX - carWidth / 2, posY, carWidth, carHeight);
        }
    }

    function renderHUD() {
        // Fondo del HUD mejorado
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, CONFIG.canvasWidth, 50);

        // Velocidad
        ctx.fillStyle = '#FFCC00';
        ctx.font = 'bold 16px Courier New';
        ctx.fillText(`SPEED: ${Math.round(playerSpeed)} KM/H`, 20, 25);

        // Tiempo
        ctx.fillStyle = '#FFFFFF';
        const mins = Math.floor(gameTime / 60);
        const secs = Math.floor(gameTime % 60);
        const tenths = Math.floor((gameTime % 1) * 10);
        const timeStr = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0') + '.' + tenths;
        ctx.fillText(`TIME: ${timeStr}`, 300, 25);

        // Enemigos cercanos
        ctx.fillStyle = '#FF3333';
        ctx.fillText(`CARS: ${enemies.length}`, 550, 25);

        // Daño
        if (damageLevel > 0) {
            ctx.fillStyle = `rgb(255, ${Math.max(0, 150 - damageLevel)}, 0)`;
            ctx.fillText(`DMG: ${Math.round(damageLevel)}%`, 700, 25);
        }

        // Mini-radar
        renderRadar();
    }

    function renderRadar() {
        const radarX = CONFIG.canvasWidth - 110;
        const radarY = 20;
        const radarSize = 90;

        // Marco del radar
        ctx.strokeStyle = '#00FF00';
        ctx.lineWidth = 2;
        ctx.strokeRect(radarX, radarY, radarSize, radarSize);

        // Fondo del radar
        ctx.fillStyle = 'rgba(0, 30, 0, 0.8)';
        ctx.fillRect(radarX, radarY, radarSize, radarSize);

        // Punto del jugador (centro)
        ctx.fillStyle = '#0066FF';
        ctx.fillRect(radarX + radarSize / 2 - 3, radarY + radarSize / 2 - 3, 6, 6);

        // Puntos de enemigos
        for (const enemy of enemies) {
            const relZ = (enemy.z - playerZ) / 10000;
            const relX = enemy.x / 5000;

            const px = radarX + radarSize / 2 + relX * radarSize / 2;
            const py = radarY + radarSize / 2 - relZ * radarSize / 2;

            if (px > radarX && px < radarX + radarSize && py > radarY && py < radarY + radarSize) {
                ctx.fillStyle = '#FF3333';
                ctx.fillRect(px - 2, py - 2, 4, 4);
            }
        }
    }

    // =========================================================================
    // FÍSICA
    // =========================================================================

    function updatePhysics(dt) {
        const track = TrackData;
        const steerInput = Input.getSteering();
        const accelerating = Input.isAccelerating();
        const braking = Input.isBraking();

        // Aceleración y frenado
        if (accelerating) {
            playerSpeed += CONFIG.acceleration * dt;
        }
        if (braking) {
            playerSpeed -= CONFIG.brakingForce * dt;
        }

        // Fricción
        const frictionFactor = Math.abs(playerX) > track.roadWidth / 2 ? CONFIG.offRoadFriction : CONFIG.friction;
        playerSpeed -= frictionFactor * (playerSpeed / CONFIG.maxSpeed) * dt;
        playerSpeed = Math.max(0, Math.min(CONFIG.maxSpeed, playerSpeed));

        // Dirección
        const speedFactor = Math.abs(playerSpeed) / CONFIG.maxSpeed;
        const steerAmount = steerInput * CONFIG.steerSpeed * speedFactor * dt;
        playerX += steerAmount;

        if (steerInput === 0 && Math.abs(playerX) > 1) {
            const returnForce = playerX * CONFIG.steerReturn * dt;
            playerX -= returnForce;
        }

        playerX = Math.max(-CONFIG.maxSteerOffset, Math.min(CONFIG.maxSteerOffset, playerX));

        // Avanzar
        const speedUnitsPerSec = (playerSpeed * 1000) / 3600;
        playerZ += speedUnitsPerSec * dt;

        const trackLength = track.totalSegments * track.segmentLength;
        if (playerZ >= trackLength) {
            playerZ -= trackLength;
        }

        playerSegmentIndex = Math.floor(playerZ / track.segmentLength) % track.totalSegments;

        // Actualizar screen shake
        if (screenShake > 0) {
            screenShake -= dt;
        }

        // Reducir daño lentamente
        if (damageLevel > 0) {
            damageLevel -= dt * 5;
        }
    }

    // =========================================================================
    // BUCLE PRINCIPAL
    // =========================================================================

    function gameLoop(timestamp) {
        if (!isGameRunning) return;

        if (!lastTimestamp) lastTimestamp = timestamp;
        let dt = (timestamp - lastTimestamp) / 1000;
        if (dt > 0.1) dt = 0.1;
        if (dt <= 0) dt = 0.016;
        lastTimestamp = timestamp;

        gameTime += dt;

        updatePhysics(dt);
        updateEnemies(dt);
        checkCollisions();

        ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

        renderSky();
        renderRoad();
        renderEnemies();
        renderPlayerCar();
        renderHUD();

        animationId = requestAnimationFrame(gameLoop);
    }

    // =========================================================================
    // INICIALIZACIÓN
    // =========================================================================

    function init() {
        canvas = document.getElementById('gameCanvas');
        if (!canvas) {
            console.error('❌ No se encontró el elemento canvas #gameCanvas');
            return;
        }

        canvas.width = CONFIG.canvasWidth;
        canvas.height = CONFIG.canvasHeight;
        ctx = canvas.getContext('2d');

        Input.init();

        playerZ = 0;
        playerX = 0;
        playerSpeed = 0;
        playerSegmentIndex = 0;
        gameTime = 0;
        lastTimestamp = 0;
        collisionsCount = 0;
        damageLevel = 0;

        isGameRunning = true;
        console.log('🏎️  Motor de juego MEJORADO iniciado');
        console.log('   Controles: ↑ Acelerar | ↓ Frenar | ← → Girar');
        console.log('   ¡A evitar enemigos en la carretera!');

        animationId = requestAnimationFrame(gameLoop);
    }

    function stop() {
        isGameRunning = false;
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
        console.log('🛑 Motor de juego detenido');
    }

    return {
        init,
        stop,
        getPlayerSpeed: () => playerSpeed,
        getGameTime: () => gameTime,
        getCollisions: () => collisionsCount,
    };
})();

// =============================================================================
// ARRANQUE AUTOMÁTICO AL CARGAR LA PÁGINA
// =============================================================================
window.addEventListener('DOMContentLoaded', () => {
    GameEngine.init();
});

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameEngine;
}