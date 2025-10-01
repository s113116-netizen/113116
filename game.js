
// Get canvas and context
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// --- UI Elements ---
const energyDisplay = document.getElementById('energy-display');
const levelDisplay = document.getElementById('level-display');
const spawnScoutButton = document.getElementById('spawn-scout');
const spawnTankButton = document.getElementById('spawn-tank');
const actionButton = document.getElementById('action-button');
const upgradeEnergyButton = document.getElementById('upgrade-energy-button');

// --- Game Configuration ---
const canvasWidth = canvas.width;
const canvasHeight = canvas.height;

const unitTypes = {
    scout: { cost: 50, health: 80, maxHealth: 80, attack: 10, speed: 1.5, range: 5, size: 20, color: 'cyan', attackCooldown: 1 },
    tank: { cost: 150, health: 300, maxHealth: 300, attack: 25, speed: 0.8, range: 10, size: 35, color: 'navy', attackCooldown: 1.5 },
    grunt: { health: 100, maxHealth: 100, attack: 15, speed: 1, range: 5, size: 25, color: 'orange', attackCooldown: 1.2, energyOnKill: 25 },
    fastGrunt: { health: 70, maxHealth: 70, attack: 10, speed: 2, range: 5, size: 20, color: '#ff8c00', attackCooldown: 1, energyOnKill: 30 }
};

const levels = [
    { level: 1, enemyTypes: ['grunt'], spawnInterval: 5, baseHealth: 1000 },
    { level: 2, enemyTypes: ['grunt'], spawnInterval: 4, baseHealth: 1500 },
    { level: 3, enemyTypes: ['grunt', 'fastGrunt'], spawnInterval: 3.5, baseHealth: 2000 },
    { level: 4, enemyTypes: ['tank', 'fastGrunt'], spawnInterval: 5, baseHealth: 2500 }
];

const playerBase = { x: 0, y: canvasHeight - 100, width: 100, height: 100, maxHealth: 1000, color: 'blue' };
const enemyBase = { x: canvasWidth - 100, y: canvasHeight - 100, width: 100, height: 100, color: 'red' };

// Energy Upgrade Configuration
const MAX_ENERGY_LEVEL = 8;
const ENERGY_UPGRADE_COSTS = [150, 220, 300, 450, 600, 800, 1000]; // 7 costs to get to level 8
const ENERGY_GAIN_RATES = [15, 22, 30, 40, 52, 65, 80, 100]; // 8 levels of gain rate

// --- Game State ---
let energy, maxEnergy, energyGainRate, lastTime, gameOver, gameOverMessage, playerUnits, enemyUnits, unitIdCounter, enemySpawnTimer, currentLevelIndex, energyLevel;

// --- Game Flow ---
function setupGame() {
    spawnScoutButton.addEventListener('click', () => spawnUnit('scout', 'player'));
    spawnTankButton.addEventListener('click', () => spawnUnit('tank', 'player'));
    upgradeEnergyButton.addEventListener('click', upgradeEnergy);
    loadLevel(0);
}

function loadLevel(levelIndex) {
    currentLevelIndex = levelIndex;
    const level = levels[currentLevelIndex];

    energy = 100;
    maxEnergy = 1000;
    energyLevel = 1;
    energyGainRate = ENERGY_GAIN_RATES[energyLevel - 1];
    
    lastTime = null;
    gameOver = false;
    gameOverMessage = '';
    playerUnits = [];
    enemyUnits = [];
    unitIdCounter = 0;
    enemySpawnTimer = 0;

    playerBase.health = playerBase.maxHealth;
    enemyBase.health = level.baseHealth;
    enemyBase.maxHealth = level.baseHealth;

    levelDisplay.textContent = level.level;
    actionButton.classList.add('hidden');
    spawnScoutButton.disabled = false;
    spawnTankButton.disabled = false;
    upgradeEnergyButton.disabled = false;

    updateEnergyUpgradeButton();
    console.log(`Loading Level ${level.level}`);
    requestAnimationFrame(gameLoop);
}

function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    if (!gameOver) {
        updateEnergy(deltaTime);
        updateEnemySpawning(deltaTime);
        updateUnitLogic(deltaTime);
        checkGameOver();
    }
    
    draw();

    if (!gameOver) {
        requestAnimationFrame(gameLoop);
    }
}

function endGame(message) {
    gameOver = true;
    gameOverMessage = message;
    actionButton.classList.remove('hidden');
    spawnScoutButton.disabled = true;
    spawnTankButton.disabled = true;
    upgradeEnergyButton.disabled = true;

    if (playerBase.health <= 0) {
        actionButton.textContent = 'Restart Level';
        actionButton.onclick = () => loadLevel(currentLevelIndex);
    } else if (currentLevelIndex < levels.length - 1) {
        actionButton.textContent = 'Next Level';
        actionButton.onclick = () => loadLevel(currentLevelIndex + 1);
    } else {
        actionButton.textContent = 'Play Again?';
        actionButton.onclick = () => loadLevel(0);
    }
    draw();
}

// --- Update & Logic ---
function updateEnergy(deltaTime) {
    if (energy < maxEnergy) {
        energy += energyGainRate * deltaTime;
        energy = Math.min(energy, maxEnergy);
    }
    energyDisplay.textContent = Math.floor(energy);
    updateEnergyUpgradeButton(); // Update button state based on current energy
}

function upgradeEnergy() {
    if (gameOver || energyLevel >= MAX_ENERGY_LEVEL) return;
    const cost = ENERGY_UPGRADE_COSTS[energyLevel - 1];
    if (energy >= cost) {
        energy -= cost;
        energyLevel++;
        energyGainRate = ENERGY_GAIN_RATES[energyLevel - 1];
        console.log(`Energy upgraded to level ${energyLevel}. New gain rate: ${energyGainRate}`);
        updateEnergyUpgradeButton();
    }
}

function updateEnergyUpgradeButton() {
    if (energyLevel >= MAX_ENERGY_LEVEL) {
        upgradeEnergyButton.textContent = 'Energy Lvl Max';
        upgradeEnergyButton.disabled = true;
    } else {
        const cost = ENERGY_UPGRADE_COSTS[energyLevel - 1];
        upgradeEnergyButton.textContent = `Upgrade Lvl: ${energyLevel + 1} (${cost})`;
        upgradeEnergyButton.disabled = energy < cost;
    }
}

function updateEnemySpawning(deltaTime) {
    const level = levels[currentLevelIndex];
    enemySpawnTimer += deltaTime;
    if (enemySpawnTimer >= level.spawnInterval) {
        enemySpawnTimer = 0;
        const randomEnemyType = level.enemyTypes[Math.floor(Math.random() * level.enemyTypes.length)];
        spawnUnit(randomEnemyType, 'enemy');
    }
}

function updateUnitLogic(deltaTime) {
    [...playerUnits, ...enemyUnits].forEach(unit => {
        if (unit.isHit) {
            unit.hitTimer -= deltaTime;
            if (unit.hitTimer <= 0) unit.isHit = false;
        }
        const target = findTarget(unit, unit.team === 'player' ? enemyUnits : playerUnits, unit.team === 'player' ? enemyBase : playerBase);
        if (target) {
            unit.isAttacking = true;
            handleAttack(unit, target, deltaTime);
        } else {
            unit.isAttacking = false;
            unit.x += (unit.team === 'player' ? unit.speed : -unit.speed);
        }
    });
    playerUnits = playerUnits.filter(u => u.health > 0);
    enemyUnits = enemyUnits.filter(u => u.health > 0);
}

function findTarget(attacker, potentialTargets, base) {
    for (const target of potentialTargets) {
        const distance = Math.abs(target.x - attacker.x) - target.size;
        if (distance <= attacker.range) return target;
    }
    const baseEdge = (attacker.team === 'player') ? base.x : (base.x + base.width);
    if (Math.abs(baseEdge - attacker.x) <= attacker.range) return base;
    return null;
}

function handleAttack(attacker, target, deltaTime) {
    attacker.attackTimer += deltaTime;
    if (attacker.attackTimer >= attacker.attackCooldown) {
        attacker.attackTimer = 0;
        const previousHealth = target.health;
        target.health -= attacker.attack;
        if (target.size) {
            target.isHit = true;
            target.hitTimer = 0.15;
            if (previousHealth > 0 && target.health <= 0 && target.team === 'enemy') {
                energy += target.energyOnKill;
            }
        }
    }
}

function checkGameOver() {
    if (enemyBase.health <= 0) {
        if (currentLevelIndex < levels.length - 1) {
            endGame('Level Complete!');
        } else {
            endGame('You Win The Game!');
        }
    } else if (playerBase.health <= 0) {
        endGame('You Lose!');
    }
}

// --- Drawing ---
function draw() {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    drawBase(playerBase);
    drawBase(enemyBase);
    drawUnits();
    if (gameOver) {
        displayEndMessage(gameOverMessage);
    }
}

function drawBase(base) {
    ctx.fillStyle = base.color;
    ctx.fillRect(base.x, base.y, base.width, base.height);
    ctx.fillStyle = '#555';
    ctx.fillRect(base.x, base.y - 20, base.width, 10);
    ctx.fillStyle = 'lime';
    ctx.fillRect(base.x, base.y - 20, base.width * (base.health / base.maxHealth), 10);
}

function drawUnits() {
    [...playerUnits, ...enemyUnits].forEach(unit => {
        ctx.fillStyle = unit.color;
        ctx.fillRect(unit.x, unit.y, unit.size, unit.size);
        if (unit.isHit) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fillRect(unit.x, unit.y, unit.size, unit.size);
        }
        if (unit.health < unit.maxHealth) {
            ctx.fillStyle = '#555';
            ctx.fillRect(unit.x, unit.y - 10, unit.size, 5);
            ctx.fillStyle = 'red';
            ctx.fillRect(unit.x, unit.y - 10, unit.size * (unit.health / unit.maxHealth), 5);
        }
    });
}

function displayEndMessage(message) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    ctx.fillStyle = 'white';
    ctx.font = '60px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(message, canvasWidth / 2, canvasHeight / 2);
}

// --- Unit Spawning ---
function spawnUnit(type, team) {
    const unitData = unitTypes[type];
    if (team === 'player' && energy >= unitData.cost) {
        energy -= unitData.cost;
        playerUnits.push({ id: unitIdCounter++, team: 'player', x: playerBase.x + playerBase.width, y: canvasHeight - unitData.size, isAttacking: false, attackTimer: 0, isHit: false, hitTimer: 0, ...unitData });
    } else if (team === 'enemy') {
        enemyUnits.push({ id: unitIdCounter++, team: 'enemy', x: enemyBase.x - unitData.size, y: canvasHeight - unitData.size, isAttacking: false, attackTimer: 0, isHit: false, hitTimer: 0, ...unitData });
    }
}

// --- Start Game ---
setupGame();
