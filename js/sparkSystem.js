/* ============================================
   SPARKSYSTEM.JS
   Sistema de partículas que simula a centelha
   gerada na análise OES, com variação por
   material e tipo de centelha.
   ============================================ */

const SparkSystem = {
    scene: null,
    mainEmitter: null,
    branchEmitter: null,
    flashLight: null,
    activeAnimations: [],

    /**
     * Inicializa os sistemas de partículas (emissor principal e ramificações).
     */
    init(scene) {
        this.scene = scene;

        // Textura procedural simples (faísca brilhante)
        const sparkTexture = this._createSparkTexture();

        // ---- EMISSOR PRINCIPAL (escala AUMENTADA ~3x) ----
        this.mainEmitter = new BABYLON.ParticleSystem("mainSpark", 4000, scene);
        this.mainEmitter.particleTexture = sparkTexture;
        this.mainEmitter.emitter = SceneBuilder.getSparkOrigin();

        // Direção de emissão (cone amplo que sobe e abre)
        this.mainEmitter.minEmitBox = new BABYLON.Vector3(-0.12, 0, -0.12);
        this.mainEmitter.maxEmitBox = new BABYLON.Vector3(0.12, 0.05, 0.12);

        this.mainEmitter.direction1 = new BABYLON.Vector3(-6, 12, -6);
        this.mainEmitter.direction2 = new BABYLON.Vector3(6, 20, 6);

        // Tamanho de partícula MAIOR
        this.mainEmitter.minSize = 0.12;
        this.mainEmitter.maxSize = 0.32;

        this.mainEmitter.minLifeTime = 0.8;
        this.mainEmitter.maxLifeTime = 2.2;

        this.mainEmitter.emitRate = 0;
        this.mainEmitter.gravity = new BABYLON.Vector3(0, -9.8, 0);

        this.mainEmitter.minEmitPower = 10;
        this.mainEmitter.maxEmitPower = 22;

        this.mainEmitter.updateSpeed = 0.012;
        this.mainEmitter.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;

        // ---- EMISSOR DE RAMIFICAÇÕES (também maior) ----
        this.branchEmitter = new BABYLON.ParticleSystem("branchSpark", 3000, scene);
        this.branchEmitter.particleTexture = sparkTexture;
        this.branchEmitter.emitter = SceneBuilder.getSparkOrigin();

        this.branchEmitter.minEmitBox = new BABYLON.Vector3(-0.25, 0, -0.25);
        this.branchEmitter.maxEmitBox = new BABYLON.Vector3(0.25, 0.10, 0.25);

        this.branchEmitter.direction1 = new BABYLON.Vector3(-12, 2, -12);
        this.branchEmitter.direction2 = new BABYLON.Vector3(12, 10, 12);

        this.branchEmitter.minSize = 0.06;
        this.branchEmitter.maxSize = 0.18;

        this.branchEmitter.minLifeTime = 0.5;
        this.branchEmitter.maxLifeTime = 1.4;

        this.branchEmitter.emitRate = 0;
        this.branchEmitter.gravity = new BABYLON.Vector3(0, -6, 0);

        this.branchEmitter.minEmitPower = 8;
        this.branchEmitter.maxEmitPower = 18;

        this.branchEmitter.updateSpeed = 0.012;
        this.branchEmitter.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;

        // ---- LUZ DE FLASH (alcance estendido) ----
        this.flashLight = new BABYLON.PointLight(
            "sparkFlash",
            SceneBuilder.getSparkOrigin(),
            scene
        );
        this.flashLight.diffuse = new BABYLON.Color3(1, 0.9, 0.5);
        this.flashLight.intensity = 0;
        this.flashLight.range = 25;
    },

    /**
     * Cria uma textura dinâmica para a partícula (gradiente radial).
     */
    _createSparkTexture() {
        const tex = new BABYLON.DynamicTexture(
            "sparkTex", { width: 64, height: 64 }, this.scene, false
        );
        const ctx = tex.getContext();

        const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0,    "rgba(255,255,255,1)");
        grad.addColorStop(0.25, "rgba(255,255,200,0.85)");
        grad.addColorStop(0.55, "rgba(255,200,100,0.45)");
        grad.addColorStop(1,    "rgba(255,100,0,0)");

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
        tex.update();
        tex.hasAlpha = true;
        return tex;
    },

    /**
     * Aplica as cores da centelha conforme material + modificador de tipo.
     */
    _applyColors(materialData, typeModifier) {
        const colors = [...materialData.sparkColors];

        // Adiciona contaminação se necessário
        if (typeModifier.contamination) {
            CONTAMINATION_COLORS.forEach(c => colors.push(c));
        }

        // Aplica até 2 cores diferentes nos gradientes (limitação do Babylon)
        const c1 = colors[0];
        const c2 = colors[Math.min(1, colors.length - 1)];

        this.mainEmitter.color1 = new BABYLON.Color4(c1.r, c1.g, c1.b, 1);
        this.mainEmitter.color2 = new BABYLON.Color4(c2.r, c2.g, c2.b, 1);
        this.mainEmitter.colorDead = new BABYLON.Color4(0.1, 0.05, 0, 0);

        // Branch usa cor secundária
        const c3 = colors[Math.min(2, colors.length - 1)];
        this.branchEmitter.color1 = new BABYLON.Color4(c2.r, c2.g, c2.b, 1);
        this.branchEmitter.color2 = new BABYLON.Color4(c3.r, c3.g, c3.b, 1);
        this.branchEmitter.colorDead = new BABYLON.Color4(0.1, 0.05, 0, 0);

        // Cor da luz de flash baseada na primeira cor
        this.flashLight.diffuse = new BABYLON.Color3(c1.r, c1.g, c1.b);
    },

    /**
     * Dispara uma centelha com base em material, tipo, energia e tensão.
     * @param {string} materialKey - chave do material (aco, aluminio...)
     * @param {string} sparkType - chave do tipo (estavel, baixa, alta...)
     * @param {number} energy - 10..100
     * @param {number} voltage - 100..600
     */
    fire(materialKey, sparkType, energy, voltage) {
        const material = MATERIALS_DB[materialKey];
        const typeMod = SPARK_TYPE_MODIFIERS[sparkType];
        if (!material || !typeMod) return;

        // Para qualquer animação anterior
        this.stop();

        // Multiplicadores combinados
        const energyFactor = energy / 100;
        const voltageFactor = voltage / 600;
        const totalIntensity = material.sparkBehavior.intensity *
                               typeMod.intensityMul *
                               (0.5 + energyFactor * 0.8);

        // Configura tamanho conforme intensidade (escala AUMENTADA ~3x)
        this.mainEmitter.minSize = 0.12 * totalIntensity;
        this.mainEmitter.maxSize = 0.34 * totalIntensity;

        // Configura velocidade conforme tensão (escala AUMENTADA)
        const speedBase = material.sparkBehavior.speed * (0.6 + voltageFactor);
        this.mainEmitter.minEmitPower = speedBase * 1.4;
        this.mainEmitter.maxEmitPower = speedBase * 3.0;

        // Tempo de vida das partículas
        const life = material.sparkBehavior.life * typeMod.lifeMul;
        this.mainEmitter.minLifeTime = 0.3 * life;
        this.mainEmitter.maxLifeTime = 1.0 * life;

        // Emit rate baseado em count e ramificação
        const emitRate = material.sparkBehavior.count *
                         typeMod.countMul *
                         (0.5 + energyFactor);

        this._applyColors(material, typeMod);

        // Configura ramificação (escala AUMENTADA ~3x)
        const branchAmount = material.sparkBehavior.branching;
        this.branchEmitter.emitRate = emitRate * branchAmount * 0.7;
        this.branchEmitter.minSize = 0.06 * totalIntensity;
        this.branchEmitter.maxSize = 0.20 * totalIntensity;
        this.branchEmitter.minLifeTime = 0.30 * life;
        this.branchEmitter.maxLifeTime = 0.95 * life;

        // Inicia emissores
        this.mainEmitter.emitRate = emitRate;
        this.mainEmitter.start();
        this.branchEmitter.start();

        // Flash de luz inicial
        this._animateFlash(totalIntensity);

        // Duração da centelha
        const duration = 1500 + energy * 12;

        // Aplica flicker se for instável
        let flickerInterval = null;
        if (typeMod.flicker > 0) {
            const baseRate = emitRate;
            flickerInterval = setInterval(() => {
                if (Math.random() < typeMod.flicker) {
                    this.mainEmitter.emitRate = baseRate * (Math.random() * 0.3);
                    this.branchEmitter.emitRate = 0;
                } else {
                    this.mainEmitter.emitRate = baseRate;
                    this.branchEmitter.emitRate = baseRate * branchAmount * 0.7;
                }
            }, 80);
        }

        // Para após a duração
        setTimeout(() => {
            if (flickerInterval) clearInterval(flickerInterval);
            this.stop();
        }, duration);

        return duration;
    },

    /**
     * Anima o flash de luz no momento do disparo.
     */
    _animateFlash(intensity) {
        const peak = 4.0 + intensity * 4.0;
        let t = 0;
        const interval = setInterval(() => {
            t += 0.05;
            // Curva: sobe rápido, desce lento
            const env = Math.exp(-t * 3) * Math.sin(t * 30) * 0.3 + Math.exp(-t * 1.5);
            this.flashLight.intensity = peak * Math.max(0, env);
            if (t > 2.5) {
                clearInterval(interval);
                this.flashLight.intensity = 0;
            }
        }, 30);
    },

    /**
     * Para a emissão de partículas.
     */
    stop() {
        if (this.mainEmitter) this.mainEmitter.stop();
        if (this.branchEmitter) this.branchEmitter.stop();
    }
};
