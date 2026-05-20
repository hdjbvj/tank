// 游戏主逻辑
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 游戏状态
let gameState = 'start'; // start, playing, gameover
let score = 0;
let lives = 3;
let level = 1;

// 游戏对象
let player = null;
let enemies = [];
let bullets = [];
let walls = [];
let powerUps = [];

// 游戏配置
const GRID_SIZE = 40;
const PLAYER_SPEED = 3;
const ENEMY_SPEED = 2;
const BULLET_SPEED = 6;

// 颜色配置
const COLORS = {
    player: '#4CAF50',
    enemy: '#f44336',
    bullet: '#FFD700',
    wall: '#8B4513',
    powerUp: '#9C27B0'
};

// 玩家类
class Tank {
    constructor(x, y, color, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.width = 35;
        this.height = 35;
        this.color = color;
        this.isPlayer = isPlayer;
        this.direction = 'up';
        this.speed = isPlayer ? PLAYER_SPEED : ENEMY_SPEED;
        this.shootCooldown = 0;
        this.isAlive = true;
        this.moveTimer = 0;
        this.moveDirection = 'up';
    }

    draw() {
        if (!this.isAlive) return;

        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);

        // 根据方向旋转
        const rotations = {
            'up': 0,
            'right': Math.PI / 2,
            'down': Math.PI,
            'left': -Math.PI / 2
        };
        ctx.rotate(rotations[this.direction]);

        // 绘制坦克身体
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

        // 绘制坦克炮塔
        ctx.fillStyle = this.isPlayer ? '#2E7D32' : '#C62828';
        ctx.fillRect(-10, -10, 20, 20);

        // 绘制坦克炮管
        ctx.fillStyle = '#333';
        ctx.fillRect(-3, -this.height / 2 - 5, 6, this.height / 2 + 5);

        // 添加阴影效果
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);

        ctx.restore();
    }

    move(dx, dy) {
        if (!this.isAlive) return;

        const newX = this.x + dx * this.speed;
        const newY = this.y + dy * this.speed;

        // 边界检测
        if (newX >= 0 && newX <= canvas.width - this.width &&
            newY >= 0 && newY <= canvas.height - this.height) {
            // 墙壁碰撞检测
            if (!checkWallCollision(newX, newY, this.width, this.height)) {
                // 坦克之间的碰撞检测
                if (!checkTankCollision(newX, newY, this.width, this.height, this)) {
                    this.x = newX;
                    this.y = newY;
                }
            }
        }
    }

    shoot() {
        if (!this.isAlive || this.shootCooldown > 0) return;

        const bulletX = this.x + this.width / 2 - 3;
        const bulletY = this.y + this.height / 2 - 3;

        const bullet = new Bullet(bulletX, bulletY, this.direction, this.isPlayer);
        bullets.push(bullet);

        this.shootCooldown = this.isPlayer ? 15 : 30;
    }

    update() {
        if (this.shootCooldown > 0) {
            this.shootCooldown--;
        }

        if (!this.isPlayer && this.isAlive) {
            // AI 移动逻辑
            this.moveTimer++;

            if (this.moveTimer > 60) {
                this.moveTimer = 0;
                const directions = ['up', 'down', 'left', 'right'];
                this.moveDirection = directions[Math.floor(Math.random() * directions.length)];
            }

            const movements = {
                'up': { dx: 0, dy: -1 },
                'down': { dx: 0, dy: 1 },
                'left': { dx: -1, dy: 0 },
                'right': { dx: 1, dy: 0 }
            };

            const move = movements[this.moveDirection];
            this.move(move.dx, move.dy);

            // 随机射击
            if (Math.random() < 0.02) {
                this.shoot();
            }
        }
    }
}

// 子弹类
class Bullet {
    constructor(x, y, direction, isPlayerBullet) {
        this.x = x;
        this.y = y;
        this.width = 6;
        this.height = 6;
        this.direction = direction;
        this.isPlayerBullet = isPlayerBullet;
        this.speed = BULLET_SPEED;
        this.isAlive = true;
    }

    draw() {
        if (!this.isAlive) return;

        ctx.fillStyle = COLORS.bullet;
        ctx.beginPath();
        ctx.arc(this.x + 3, this.y + 3, 3, 0, Math.PI * 2);
        ctx.fill();

        // 添加光晕效果
        ctx.shadowColor = COLORS.bullet;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    update() {
        const movements = {
            'up': { dx: 0, dy: -1 },
            'down': { dx: 0, dy: 1 },
            'left': { dx: -1, dy: 0 },
            'right': { dx: 1, dy: 0 }
        };

        const move = movements[this.direction];
        this.x += move.dx * this.speed;
        this.y += move.dy * this.speed;

        // 边界检测
        if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
            this.isAlive = false;
        }

        // 墙壁碰撞检测
        if (checkWallCollision(this.x, this.y, this.width, this.height)) {
            this.isAlive = false;
        }

        // 坦克碰撞检测
        if (this.isPlayerBullet) {
            // 检测是否击中敌人
            enemies.forEach(enemy => {
                if (enemy.isAlive && checkCollision(this, enemy)) {
                    enemy.isAlive = false;
                    this.isAlive = false;
                    score += 100;
                    updateUI();
                    checkLevelComplete();
                }
            });
        } else {
            // 检测是否击中玩家
            if (player.isAlive && checkCollision(this, player)) {
                player.isAlive = false;
                this.isAlive = false;
                lives--;
                updateUI();

                if (lives > 0) {
                    setTimeout(respawnPlayer, 1000);
                } else {
                    gameOver();
                }
            }
        }
    }
}

// 墙壁类
class Wall {
    constructor(x, y, isDestructible = true) {
        this.x = x;
        this.y = y;
        this.width = GRID_SIZE;
        this.height = GRID_SIZE;
        this.isDestructible = isDestructible;
        this.isAlive = true;
    }

    draw() {
        if (!this.isAlive) return;

        if (this.isDestructible) {
            // 可破坏的墙壁（砖块）
            ctx.fillStyle = COLORS.wall;
            ctx.fillRect(this.x, this.y, this.width, this.height);

            // 砖块纹理
            ctx.strokeStyle = '#6B3610';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x, this.y, this.width, this.height);

            ctx.beginPath();
            ctx.moveTo(this.x + this.width / 2, this.y);
            ctx.lineTo(this.x + this.width / 2, this.y + this.height);
            ctx.moveTo(this.x, this.y + this.height / 2);
            ctx.lineTo(this.x + this.width, this.y + this.height / 2);
            ctx.stroke();
        } else {
            // 不可破坏的墙壁（钢铁）
            ctx.fillStyle = '#666';
            ctx.fillRect(this.x, this.y, this.width, this.height);

            // 钢铁纹理
            ctx.strokeStyle = '#888';
            ctx.lineWidth = 3;
            ctx.strokeRect(this.x + 5, this.y + 5, this.width - 10, this.height - 10);
        }
    }
}

// 碰撞检测函数
function checkCollision(obj1, obj2) {
    return obj1.x < obj2.x + obj2.width &&
           obj1.x + obj1.width > obj2.x &&
           obj1.y < obj2.y + obj2.height &&
           obj1.y + obj1.height > obj2.y;
}

function checkWallCollision(x, y, width, height) {
    return walls.some(wall => wall.isAlive && checkCollision({ x, y, width, height }, wall));
}

function checkTankCollision(x, y, width, height, excludeTank) {
    const allTanks = [player, ...enemies].filter(tank => tank && tank.isAlive && tank !== excludeTank);
    return allTanks.some(tank => checkCollision({ x, y, width, height }, tank));
}

// 生成地图
function generateMap() {
    walls = [];

    // 生成固定墙
    const wallPositions = [
        // 边界墙
        ...Array(15).fill(0).map((_, i) => ({ x: i * GRID_SIZE, y: 0, destructible: false })),
        ...Array(15).fill(0).map((_, i) => ({ x: i * GRID_SIZE, y: 14 * GRID_SIZE, destructible: false })),
        ...Array(15).fill(0).map((_, i) => ({ x: 0, y: i * GRID_SIZE, destructible: false })),
        ...Array(15).fill(0).map((_, i) => ({ x: 14 * GRID_SIZE, y: i * GRID_SIZE, destructible: false })),

        // 中间障碍物
        { x: 3 * GRID_SIZE, y: 3 * GRID_SIZE, destructible: true },
        { x: 4 * GRID_SIZE, y: 3 * GRID_SIZE, destructible: true },
        { x: 7 * GRID_SIZE, y: 5 * GRID_SIZE, destructible: false },
        { x: 7 * GRID_SIZE, y: 6 * GRID_SIZE, destructible: false },
        { x: 10 * GRID_SIZE, y: 3 * GRID_SIZE, destructible: true },
        { x: 10 * GRID_SIZE, y: 4 * GRID_SIZE, destructible: true },

        { x: 3 * GRID_SIZE, y: 10 * GRID_SIZE, destructible: true },
        { x: 4 * GRID_SIZE, y: 10 * GRID_SIZE, destructible: true },
        { x: 7 * GRID_SIZE, y: 8 * GRID_SIZE, destructible: false },
        { x: 7 * GRID_SIZE, y: 9 * GRID_SIZE, destructible: false },
        { x: 10 * GRID_SIZE, y: 10 * GRID_SIZE, destructible: true },
        { x: 10 * GRID_SIZE, y: 9 * GRID_SIZE, destructible: true },
    ];

    wallPositions.forEach(pos => {
        walls.push(new Wall(pos.x, pos.y, pos.destructible));
    });
}

// 生成敌人
function spawnEnemies(count) {
    enemies = [];
    for (let i = 0; i < count; i++) {
        const x = Math.floor(Math.random() * 10 + 2) * GRID_SIZE;
        const y = Math.floor(Math.random() * 2 + 1) * GRID_SIZE;
        enemies.push(new Tank(x, y, COLORS.enemy, false));
    }
}

// 重生玩家
function respawnPlayer() {
    if (!player || lives <= 0) return;
    player.x = GRID_SIZE;
    player.y = 13 * GRID_SIZE;
    player.isAlive = true;
    player.direction = 'up';
}

// 检查关卡完成
function checkLevelComplete() {
    const aliveEnemies = enemies.filter(e => e.isAlive);
    if (aliveEnemies.length === 0) {
        level++;
        updateUI();
        setTimeout(() => {
            spawnEnemies(Math.min(3 + level, 8));
        }, 1000);
    }
}

// 更新UI
function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('lives').textContent = lives;
    document.getElementById('level').textContent = level;
}

// 游戏结束
function gameOver() {
    gameState = 'gameover';
    document.getElementById('gameOverScreen').style.display = 'flex';
    document.getElementById('finalScore').textContent = score;
}

// 开始游戏
function startGame() {
    gameState = 'playing';
    score = 0;
    lives = 3;
    level = 1;

    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';

    player = new Tank(GRID_SIZE, 13 * GRID_SIZE, COLORS.player, true);
    bullets = [];

    generateMap();
    spawnEnemies(3);
    updateUI();
}

// 键盘控制
const keys = {};

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    if (e.key === ' ' && gameState === 'playing') {
        e.preventDefault();
        player.shoot();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// 处理玩家移动
function handlePlayerInput() {
    if (gameState !== 'playing' || !player || !player.isAlive) return;

    let moved = false;

    if (keys['ArrowUp'] || keys['w']) {
        player.direction = 'up';
        player.move(0, -1);
        moved = true;
    } else if (keys['ArrowDown'] || keys['s']) {
        player.direction = 'down';
        player.move(0, 1);
        moved = true;
    } else if (keys['ArrowLeft'] || keys['a']) {
        player.direction = 'left';
        player.move(-1, 0);
        moved = true;
    } else if (keys['ArrowRight'] || keys['d']) {
        player.direction = 'right';
        player.move(1, 0);
        moved = true;
    }

    if (!moved) {
        // 如果没有移动，保持当前方向
    }
}

// 绘制背景
function drawBackground() {
    ctx.fillStyle = '#0f3460';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制网格
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;

    for (let i = 0; i <= canvas.width; i += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
    }

    for (let i = 0; i <= canvas.height; i += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }
}

// 游戏主循环
function gameLoop() {
    if (gameState === 'playing') {
        handlePlayerInput();

        // 更新所有对象
        if (player) player.update();
        enemies.forEach(enemy => enemy.update());
        bullets.forEach(bullet => bullet.update());

        // 清理死亡的子弹
        bullets = bullets.filter(bullet => bullet.isAlive);

        // 清理死亡的敌人
        enemies = enemies.filter(enemy => enemy.isAlive);
    }

    // 绘制
    drawBackground();

    // 绘制墙壁
    walls.forEach(wall => wall.draw());

    // 绘制坦克
    if (player) player.draw();
    enemies.forEach(enemy => enemy.draw());

    // 绘制子弹
    bullets.forEach(bullet => bullet.draw());

    requestAnimationFrame(gameLoop);
}

// 启动游戏循环
gameLoop();