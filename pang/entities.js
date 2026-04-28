// =============================================
// ENTIDADES DEL JUEGO
// =============================================

export class Player {
    constructor(gameWidth, gameHeight) {
        this.width = 40;
        this.height = 20;
        this.x = gameWidth / 2;
        this.y = gameHeight - 40;
        this.color = '#00d4ff';
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Cañón
        ctx.fillStyle = '#aaa';
        ctx.fillRect(this.x - 3, this.y - 18, 6, 10);
    }
}

export class Bubble {
    constructor(x, y, radius, sizeLevel, vx, vy) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.sizeLevel = sizeLevel;
        this.vx = vx;
        this.vy = vy;
        this.gravity = 350; // Gravedad constante
        this.colors = { 2: '#ff4d4d', 1: '#ffaa33', 0: '#66ff66' };
    }

    update(deltaTime, width, height) {
        this.vy += this.gravity * deltaTime;
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;

        // Rebotes en paredes (0.95 para suavizar, pero casi elástico)
        if (this.x - this.radius < 0 || this.x + this.radius > width) {
            this.vx *= -1;
            this.x = this.x < width / 2 ? this.radius : width - this.radius;
        }

        // Rebote en suelo: ELÁSTICO (siempre vuelve a subir con la misma fuerza)
        if (this.y + this.radius > height) {
            this.y = height - this.radius;
            // Forzamos una velocidad mínima de rebote según el tamaño
            const bounceForce = this.sizeLevel === 2 ? -400 : this.sizeLevel === 1 ? -350 : -300;
            this.vy = bounceForce; 
        }
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.colors[this.sizeLevel];
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

export class Projectile {
    constructor(x, y, vx, vy) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.radius = 3;
    }

    update(deltaTime) {
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;
    }

    draw(ctx) {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}