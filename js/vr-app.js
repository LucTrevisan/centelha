/* ============================================
   VR-APP.JS
   Aplicação VR completa para Meta Quest usando
   Babylon.js + WebXR. Inclui cena 3D, sistema
   de partículas, painéis 3D interativos e
   integração com controladores VR.
   ============================================ */

const VRApp = {
    canvas: null,
    engine: null,
    scene: null,
    xrHelper: null,
    sampleMeshes: {},
    currentMaterial: "aco",
    currentSparkType: "estavel",
    energy: 75,
    voltage: 400,
    sparkSystem: null,
    branchSystem: null,
    flashLight: null,
    spectrumPlane: null,
    spectrumTexture: null,
    analysisText: null,
    statusText: null,
    score: { correct: 0, wrong: 0, points: 0 },
    challengeActive: false,
    challengeTarget: null,
    challengeAnswered: false,

    /**
     * Inicializa a engine e verifica suporte WebXR.
     */
    async init() {
        this.canvas = document.getElementById("renderCanvas");
        this.engine = new BABYLON.Engine(this.canvas, true, {
            preserveDrawingBuffer: true,
            stencil: true,
            antialias: true,
            xrCompatible: true
        });

        this.scene = new BABYLON.Scene(this.engine);
        this.scene.clearColor = new BABYLON.Color4(0.012, 0.015, 0.028, 1.0);
        this.scene.ambientColor = new BABYLON.Color3(0.04, 0.05, 0.08);
        this.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
        this.scene.fogDensity = 0.012;
        this.scene.fogColor = new BABYLON.Color3(0.02, 0.025, 0.05);

        this._buildEnvironment();
        this._buildLab();
        this._buildSamples();
        this._buildSparkSystem();
        this._buildSpectrumPanel();
        this._buildControlPanel();
        this._buildScorePanel();
        this._buildGlow();

        // Verifica suporte WebXR
        const supported = await this._checkVRSupport();
        const statusEl = document.getElementById("vrStatus");
        const enterBtn = document.getElementById("enterVRBtn");

        if (supported) {
            statusEl.textContent = "✅ WebXR detectado! Conecte seu Meta Quest e clique em Entrar em VR.";
            statusEl.className = "success";
            enterBtn.disabled = false;
            enterBtn.addEventListener("click", () => this._enterVR());
        } else {
            statusEl.innerHTML =
                "⚠️ WebXR não detectado.<br>" +
                "Para usar no Meta Quest: abra esta página no navegador do Quest sob HTTPS.<br>" +
                "<small>Você ainda pode visualizar a cena no desktop.</small>";
            statusEl.className = "error";
            enterBtn.disabled = false;
            enterBtn.textContent = "🖥️ Visualizar (Desktop)";
            enterBtn.addEventListener("click", () => this._enterDesktopMode());
        }

        // Loop de render
        this.engine.runRenderLoop(() => this.scene.render());
        window.addEventListener("resize", () => this.engine.resize());
    },

    async _checkVRSupport() {
        if (!navigator.xr) return false;
        try {
            return await navigator.xr.isSessionSupported("immersive-vr");
        } catch (e) {
            return false;
        }
    },

    /**
     * Inicia sessão VR no Meta Quest.
     */
    async _enterVR() {
        document.getElementById("vrStatus").textContent = "Iniciando sessão VR...";

        try {
            this.xrHelper = await this.scene.createDefaultXRExperienceAsync({
                floorMeshes: [this.scene.getMeshByName("ground")],
                uiOptions: {
                    sessionMode: "immersive-vr",
                    referenceSpaceType: "local-floor"
                },
                optionalFeatures: true
            });

            // Posição inicial do jogador (em frente à bancada)
            this.xrHelper.baseExperience.camera.position = new BABYLON.Vector3(0, 1.6, 3.5);

            // Setup teleportação
            const featuresManager = this.xrHelper.baseExperience.featuresManager;
            featuresManager.enableFeature(BABYLON.WebXRFeatureName.TELEPORTATION, "stable", {
                xrInput: this.xrHelper.input,
                floorMeshes: [this.scene.getMeshByName("ground")]
            });

            // Setup controladores
            this._setupControllers();

            // Esconde overlay desktop
            document.getElementById("vrIntro").classList.add("hidden");

            this._setStatus("Bem-vindo ao OES VR Lab! Aponte para os painéis e use o gatilho.");
        } catch (err) {
            console.error(err);
            document.getElementById("vrStatus").textContent =
                "❌ Erro ao iniciar VR: " + err.message;
        }
    },

    /**
     * Modo de visualização desktop (sem VR).
     */
    _enterDesktopMode() {
        document.getElementById("vrIntro").classList.add("hidden");

        const cam = new BABYLON.ArcRotateCamera(
            "deskCam", -Math.PI / 2, Math.PI / 2.6, 6,
            new BABYLON.Vector3(0, 1.4, 0), this.scene
        );
        cam.attachControl(this.canvas, true);
        cam.lowerRadiusLimit = 2;
        cam.upperRadiusLimit = 15;
        this.scene.activeCamera = cam;

        // Permite clicar em meshes diretamente
        this.scene.onPointerDown = (evt, pickInfo) => {
            if (pickInfo.hit && pickInfo.pickedMesh) {
                this._handlePickedMesh(pickInfo.pickedMesh);
            }
        };
    },

    /**
     * Configura controladores do Meta Quest.
     */
    _setupControllers() {
        const input = this.xrHelper.input;

        input.onControllerAddedObservable.add((controller) => {
            controller.onMotionControllerInitObservable.add((motionController) => {
                // Botão de gatilho (trigger)
                const trigger = motionController.getComponent("xr-standard-trigger");
                if (trigger) {
                    trigger.onButtonStateChangedObservable.add(() => {
                        if (trigger.changes.pressed) {
                            if (trigger.pressed) {
                                this._handleTriggerPress(controller);
                            }
                        }
                    });
                }

                // Botão A/X (alterna modo)
                const buttonA = motionController.getComponent("a-button") ||
                                motionController.getComponent("x-button");
                if (buttonA) {
                    buttonA.onButtonStateChangedObservable.add(() => {
                        if (buttonA.changes.pressed && buttonA.pressed) {
                            this._toggleChallengeMode();
                        }
                    });
                }

                // Botão B/Y (reset de posição)
                const buttonB = motionController.getComponent("b-button") ||
                                motionController.getComponent("y-button");
                if (buttonB) {
                    buttonB.onButtonStateChangedObservable.add(() => {
                        if (buttonB.changes.pressed && buttonB.pressed) {
                            this.xrHelper.baseExperience.camera.position =
                                new BABYLON.Vector3(0, 1.6, 3.5);
                        }
                    });
                }
            });
        });
    },

    /**
     * Trata pressionar do gatilho: detecta o que o controlador aponta.
     */
    _handleTriggerPress(controller) {
        // Cria ray a partir do controlador
        const ray = new BABYLON.Ray(
            controller.pointer.position,
            controller.pointer.forward,
            10
        );
        const hit = this.scene.pickWithRay(ray);

        if (hit && hit.hit && hit.pickedMesh) {
            this._handlePickedMesh(hit.pickedMesh);
        }
    },

    /**
     * Roteador de cliques para meshes interativos.
     */
    _handlePickedMesh(mesh) {
        const name = mesh.name;

        // Clicou em uma amostra → seleciona material
        if (name.startsWith("sample_")) {
            const matKey = name.replace("sample_", "");
            this.selectMaterial(matKey);
            this._pulseSelection(mesh);
            return;
        }

        // Botão de disparo
        if (name === "fireButton") {
            this.fireSpark();
            return;
        }

        // Botões de tipo de centelha
        if (name.startsWith("typeBtn_")) {
            const type = name.replace("typeBtn_", "");
            this.currentSparkType = type;
            this._updateControlPanel();
            return;
        }

        // Botões de energia
        if (name === "energyUp") {
            this.energy = Math.min(100, this.energy + 10);
            this._updateControlPanel();
            return;
        }
        if (name === "energyDown") {
            this.energy = Math.max(10, this.energy - 10);
            this._updateControlPanel();
            return;
        }

        // Botão de modo desafio
        if (name === "challengeBtn") {
            this._toggleChallengeMode();
            return;
        }

        // Botões de resposta do desafio
        if (name.startsWith("answer_")) {
            const ans = name.replace("answer_", "");
            this._submitChallengeAnswer(ans);
            return;
        }

        if (name === "nextChallengeBtn") {
            this._startChallenge();
            return;
        }
    },

    /**
     * Pulso visual de seleção em um mesh.
     */
    _pulseSelection(mesh) {
        const orig = mesh.scaling.clone();
        BABYLON.Animation.CreateAndStartAnimation(
            "pulse", mesh, "scaling",
            30, 15,
            orig, orig.scale(1.15),
            BABYLON.Animation.ANIMATIONLOOPMODE_CYCLE,
            null,
            () => { mesh.scaling = orig; }
        );
    },

    /**
     * Constrói o ambiente de fundo (chão, paredes).
     */
    _buildEnvironment() {
        // Iluminação escura industrial (foco na centelha)
        const hemi = new BABYLON.HemisphericLight(
            "hemi", new BABYLON.Vector3(0, 1, 0), this.scene
        );
        hemi.intensity = 0.15;
        hemi.diffuse = new BABYLON.Color3(0.4, 0.45, 0.6);
        hemi.groundColor = new BABYLON.Color3(0.05, 0.05, 0.08);

        // Spotlight focada na amostra
        const spotSample = new BABYLON.SpotLight(
            "spotSample",
            new BABYLON.Vector3(0.8, 4.5, 1.5),
            new BABYLON.Vector3(0, -1, -0.3),
            Math.PI / 5, 4, this.scene
        );
        spotSample.intensity = 2.5;
        spotSample.diffuse = new BABYLON.Color3(0.6, 0.65, 0.8);

        // Luz pontual fraca no teto
        const ceilingLight = new BABYLON.PointLight(
            "ceilingLight", new BABYLON.Vector3(-3, 5.5, -2), this.scene
        );
        ceilingLight.intensity = 0.5;
        ceilingLight.diffuse = new BABYLON.Color3(1.0, 0.85, 0.6);
        ceilingLight.range = 12;

        // Luz vermelha de segurança
        const safetyLight = new BABYLON.PointLight(
            "safetyLight", new BABYLON.Vector3(6, 4, -7), this.scene
        );
        safetyLight.intensity = 0.4;
        safetyLight.diffuse = new BABYLON.Color3(1.0, 0.15, 0.05);
        safetyLight.range = 8;

        // Chão escuro
        const ground = BABYLON.MeshBuilder.CreateGround(
            "ground", { width: 40, height: 40 }, this.scene
        );
        const groundMat = new BABYLON.PBRMaterial("groundMat", this.scene);
        groundMat.albedoColor = new BABYLON.Color3(0.06, 0.06, 0.08);
        groundMat.metallic = 0.15;
        groundMat.roughness = 0.92;
        ground.material = groundMat;

        // Faixas de segurança no chão
        const stripe = BABYLON.MeshBuilder.CreateGround("stripe1", { width: 40, height: 0.12 }, this.scene);
        stripe.position = new BABYLON.Vector3(0, 0.005, 3.5);
        const sMat = new BABYLON.StandardMaterial("stripeMat", this.scene);
        sMat.diffuseColor = new BABYLON.Color3(0.8, 0.65, 0.0);
        sMat.emissiveColor = new BABYLON.Color3(0.15, 0.12, 0.0);
        stripe.material = sMat;

        // Skybox escuro
        const skybox = BABYLON.MeshBuilder.CreateBox("skybox", { size: 100 }, this.scene);
        const skyMat = new BABYLON.StandardMaterial("skyMat", this.scene);
        skyMat.backFaceCulling = false;
        skyMat.diffuseColor = new BABYLON.Color3(0, 0, 0);
        skyMat.specularColor = new BABYLON.Color3(0, 0, 0);
        skyMat.emissiveColor = new BABYLON.Color3(0.015, 0.02, 0.04);
        skybox.material = skyMat;
        skybox.infiniteDistance = true;

        // Paredes escuras
        const wallMat = new BABYLON.PBRMaterial("wallMat", this.scene);
        wallMat.albedoColor = new BABYLON.Color3(0.10, 0.10, 0.13);
        wallMat.metallic = 0.02;
        wallMat.roughness = 0.98;

        const wallBack = BABYLON.MeshBuilder.CreateBox("wallBack", { width: 40, height: 10, depth: 0.3 }, this.scene);
        wallBack.position = new BABYLON.Vector3(0, 5, -8);
        wallBack.material = wallMat;

        const wallLeft = BABYLON.MeshBuilder.CreateBox("wallLeft", { width: 0.3, height: 10, depth: 20 }, this.scene);
        wallLeft.position = new BABYLON.Vector3(-12, 5, -2);
        wallLeft.material = wallMat;

        const wallRight = wallLeft.clone("wallRight");
        wallRight.position.x = 12;

        // Teto com vigas
        const ceiling = BABYLON.MeshBuilder.CreateBox("ceiling", { width: 40, height: 0.2, depth: 20 }, this.scene);
        ceiling.position = new BABYLON.Vector3(0, 6.5, -2);
        const ceilMat = new BABYLON.PBRMaterial("ceilMat", this.scene);
        ceilMat.albedoColor = new BABYLON.Color3(0.08, 0.08, 0.10);
        ceilMat.metallic = 0.1;
        ceilMat.roughness = 0.95;
        ceiling.material = ceilMat;

        for (let i = -10; i <= 10; i += 5) {
            const beam = BABYLON.MeshBuilder.CreateBox("beam_" + i, { width: 0.2, height: 0.35, depth: 20 }, this.scene);
            beam.position = new BABYLON.Vector3(i, 6.2, -2);
            const bm = new BABYLON.PBRMaterial("bm_" + i, this.scene);
            bm.albedoColor = new BABYLON.Color3(0.22, 0.20, 0.18);
            bm.metallic = 0.7;
            bm.roughness = 0.55;
            beam.material = bm;
        }

        // Equipamentos de fundo
        this._buildBackgroundProps();

        // Placa SENAI na parede
        this._buildSENAISign();
    },

    _buildBackgroundProps() {
        // Cilindros de gás
        const gasMat = new BABYLON.PBRMaterial("gasMat", this.scene);
        gasMat.albedoColor = new BABYLON.Color3(0.15, 0.35, 0.15);
        gasMat.metallic = 0.6;
        gasMat.roughness = 0.45;

        const tank = BABYLON.MeshBuilder.CreateCylinder("gasTank", { diameter: 0.35, height: 1.5, tessellation: 24 }, this.scene);
        tank.position = new BABYLON.Vector3(5.5, 0.75, -6.5);
        tank.material = gasMat;

        // Extintor
        const ext = BABYLON.MeshBuilder.CreateCylinder("ext", { diameter: 0.22, height: 0.55, tessellation: 20 }, this.scene);
        ext.position = new BABYLON.Vector3(11, 1.4, -4);
        const extMat = new BABYLON.PBRMaterial("extMat", this.scene);
        extMat.albedoColor = new BABYLON.Color3(0.8, 0.1, 0.05);
        extMat.metallic = 0.4;
        extMat.roughness = 0.5;
        ext.material = extMat;
    },

    _buildSENAISign() {
        const signPlane = BABYLON.MeshBuilder.CreatePlane("senaiSign", { width: 4.0, height: 1.2 }, this.scene);
        signPlane.position = new BABYLON.Vector3(0, 5.0, -7.78);

        const signTex = new BABYLON.DynamicTexture("senaiSignTex", { width: 800, height: 240 }, this.scene, false);
        const ctx = signTex.getContext();

        ctx.fillStyle = "#0d1320";
        ctx.fillRect(0, 0, 800, 240);

        ctx.strokeStyle = "#1c5fa8";
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, 784, 224);

        ctx.fillStyle = "#5fb3f5";
        ctx.font = "900 50px Arial Black, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SENAI Antonio Adolpho Lobbe", 400, 95);

        ctx.fillStyle = "#ffc832";
        ctx.font = "900 56px Arial Black, Arial, sans-serif";
        ctx.fillText("São Carlos", 400, 165);

        ctx.fillStyle = "#8a96a8";
        ctx.font = "22px Arial, sans-serif";
        ctx.fillText("Laboratório de Espectrometria OES", 400, 210);

        signTex.update();

        const signMat = new BABYLON.StandardMaterial("senaiSignMat", this.scene);
        signMat.diffuseTexture = signTex;
        signMat.emissiveTexture = signTex;
        signMat.emissiveColor = new BABYLON.Color3(0.85, 0.85, 0.85);
        signMat.specularColor = new BABYLON.Color3(0, 0, 0);
        signMat.disableLighting = true;
        signPlane.material = signMat;
    },

    /**
     * Constrói a bancada e o equipamento OES.
     */
    _buildLab() {
        // Bancada escura de aço
        const top = BABYLON.MeshBuilder.CreateBox(
            "benchTop", { width: 6, height: 0.12, depth: 2.5 }, this.scene
        );
        top.position = new BABYLON.Vector3(0, 0.88, 0);
        const bMat = new BABYLON.PBRMaterial("bMat", this.scene);
        bMat.albedoColor = new BABYLON.Color3(0.12, 0.13, 0.16);
        bMat.metallic = 0.75;
        bMat.roughness = 0.35;
        top.material = bMat;

        // LED azul na borda da bancada
        const ledStrip = BABYLON.MeshBuilder.CreateBox("ledStrip", { width: 5.8, height: 0.02, depth: 0.02 }, this.scene);
        ledStrip.position = new BABYLON.Vector3(0, 0.84, 1.26);
        const ledMat = new BABYLON.StandardMaterial("ledStripMat", this.scene);
        ledMat.diffuseColor = new BABYLON.Color3(0.1, 0.4, 0.9);
        ledMat.emissiveColor = new BABYLON.Color3(0.1, 0.4, 0.9);
        ledStrip.material = ledMat;

        // Estrutura inferior (armário escuro)
        const cabinet = BABYLON.MeshBuilder.CreateBox("cabinet", { width: 5.8, height: 0.82, depth: 2.3 }, this.scene);
        cabinet.position = new BABYLON.Vector3(0, 0.42, 0);
        const cabMat = new BABYLON.PBRMaterial("cabMat", this.scene);
        cabMat.albedoColor = new BABYLON.Color3(0.06, 0.06, 0.09);
        cabMat.metallic = 0.5;
        cabMat.roughness = 0.6;
        cabinet.material = cabMat;

        // Equipamento OES
        const oes = BABYLON.MeshBuilder.CreateBox(
            "oesBody", { width: 2.5, height: 1.6, depth: 1.5 }, this.scene
        );
        oes.position = new BABYLON.Vector3(-1.5, 1.75, -0.2);
        const om = new BABYLON.PBRMaterial("om", this.scene);
        om.albedoColor = new BABYLON.Color3(0.72, 0.72, 0.76);
        om.metallic = 0.4;
        om.roughness = 0.45;
        oes.material = om;

        // Faixa azul no equipamento
        const oStripe = BABYLON.MeshBuilder.CreateBox("oStripe", { width: 2.52, height: 0.06, depth: 1.52 }, this.scene);
        oStripe.position = new BABYLON.Vector3(-1.5, 2.2, -0.2);
        const osMat = new BABYLON.StandardMaterial("osMat", this.scene);
        osMat.diffuseColor = new BABYLON.Color3(0.1, 0.35, 0.7);
        osMat.emissiveColor = new BABYLON.Color3(0.05, 0.15, 0.4);
        oStripe.material = osMat;

        // Câmara de análise escura
        const chamber = BABYLON.MeshBuilder.CreateCylinder(
            "chamber", { diameter: 1.0, height: 0.3, tessellation: 32 }, this.scene
        );
        chamber.position = new BABYLON.Vector3(0.8, 1.07, 0);
        const cm = new BABYLON.PBRMaterial("cm", this.scene);
        cm.albedoColor = new BABYLON.Color3(0.06, 0.06, 0.08);
        cm.metallic = 0.9;
        cm.roughness = 0.2;
        chamber.material = cm;

        // Anel luminoso ao redor da câmara
        const ring = BABYLON.MeshBuilder.CreateTorus("chamberRing", { diameter: 1.1, thickness: 0.03, tessellation: 64 }, this.scene);
        ring.position = new BABYLON.Vector3(0.8, 1.23, 0);
        const ringMat = new BABYLON.StandardMaterial("ringMat", this.scene);
        ringMat.diffuseColor = new BABYLON.Color3(0.1, 0.5, 1.0);
        ringMat.emissiveColor = new BABYLON.Color3(0.1, 0.5, 1.0);
        ring.material = ringMat;

        const electrode = BABYLON.MeshBuilder.CreateCylinder(
            "electrode",
            { diameterTop: 0.04, diameterBottom: 0.14, height: 0.4, tessellation: 16 },
            this.scene
        );
        electrode.position = new BABYLON.Vector3(0.8, 1.45, 0);
        const em = new BABYLON.PBRMaterial("em", this.scene);
        em.albedoColor = new BABYLON.Color3(0.35, 0.35, 0.40);
        em.metallic = 1.0;
        em.roughness = 0.12;
        electrode.material = em;
    },

    /**
     * Constrói as 4 amostras metálicas dispostas na bancada.
     */
    _buildSamples() {
        // Posição da amostra ativa (sob o eletrodo)
        this.activeSamplePos = new BABYLON.Vector3(0.8, 0.97, 0);

        // Posições das amostras em "prateleira"
        const positions = {
            aco:      new BABYLON.Vector3(-2.5, 1.0, 0.8),
            aluminio: new BABYLON.Vector3(-2.5, 1.0, -0.8),
            cobre:    new BABYLON.Vector3(2.5, 1.0, 0.8),
            latao:    new BABYLON.Vector3(2.5, 1.0, -0.8)
        };

        Object.entries(positions).forEach(([key, pos]) => {
            const data = MATERIALS_DB[key];
            const sample = BABYLON.MeshBuilder.CreateCylinder(
                "sample_" + key,
                { diameter: 0.5, height: 0.2, tessellation: 32 },
                this.scene
            );
            sample.position = pos;
            const mat = new BABYLON.PBRMaterial("smat_" + key, this.scene);
            mat.albedoColor = new BABYLON.Color3(
                data.bodyColor.r, data.bodyColor.g, data.bodyColor.b
            );
            mat.metallic = data.metallic;
            mat.roughness = data.roughness;
            sample.material = mat;

            // Etiqueta 3D acima da amostra
            const labelPlane = BABYLON.MeshBuilder.CreatePlane(
                "label_" + key, { width: 0.6, height: 0.2 }, this.scene
            );
            labelPlane.position = pos.add(new BABYLON.Vector3(0, 0.35, 0));
            labelPlane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;

            const labelTex = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(
                labelPlane, 256, 80
            );
            const labelText = new BABYLON.GUI.TextBlock();
            labelText.text = data.name;
            labelText.color = "#ffc832";
            labelText.fontSize = 36;
            labelText.fontWeight = "bold";
            labelText.outlineColor = "#000";
            labelText.outlineWidth = 4;
            labelTex.addControl(labelText);

            this.sampleMeshes[key] = sample;
        });

        // Amostra ativa (réplica visual sob o eletrodo)
        this.activeSample = BABYLON.MeshBuilder.CreateCylinder(
            "activeSample",
            { diameter: 0.55, height: 0.12, tessellation: 32 },
            this.scene
        );
        this.activeSample.position = this.activeSamplePos;
        this._updateActiveSampleMaterial();
    },

    _updateActiveSampleMaterial() {
        const data = MATERIALS_DB[this.currentMaterial];
        const mat = new BABYLON.PBRMaterial("activeMat_" + this.currentMaterial, this.scene);
        mat.albedoColor = new BABYLON.Color3(
            data.bodyColor.r, data.bodyColor.g, data.bodyColor.b
        );
        mat.metallic = data.metallic;
        mat.roughness = data.roughness;
        this.activeSample.material = mat;
    },

    selectMaterial(key) {
        this.currentMaterial = key;
        this._updateActiveSampleMaterial();
        if (!this.challengeActive) {
            this._setStatus("Material selecionado: " + MATERIALS_DB[key].name);
        }
    },

    /**
     * Sistema de partículas (centelha).
     */
    _buildSparkSystem() {
        const sparkOrigin = new BABYLON.Vector3(0.8, 1.18, 0);

        // Textura procedural
        const tex = new BABYLON.DynamicTexture(
            "sparkTex", { width: 64, height: 64 }, this.scene, false
        );
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, "rgba(255,255,255,1)");
        grad.addColorStop(0.3, "rgba(255,255,200,0.8)");
        grad.addColorStop(0.6, "rgba(255,180,80,0.4)");
        grad.addColorStop(1, "rgba(255,80,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
        tex.update();
        tex.hasAlpha = true;

        // ---- EMISSOR PRINCIPAL (escala AUMENTADA ~3x) ----
        this.sparkSystem = new BABYLON.ParticleSystem("spark", 4000, this.scene);
        this.sparkSystem.particleTexture = tex;
        this.sparkSystem.emitter = sparkOrigin;
        this.sparkSystem.minEmitBox = new BABYLON.Vector3(-0.12, 0, -0.12);
        this.sparkSystem.maxEmitBox = new BABYLON.Vector3(0.12, 0.05, 0.12);
        this.sparkSystem.direction1 = new BABYLON.Vector3(-6, 12, -6);
        this.sparkSystem.direction2 = new BABYLON.Vector3(6, 20, 6);
        this.sparkSystem.minSize = 0.12;
        this.sparkSystem.maxSize = 0.32;
        this.sparkSystem.minLifeTime = 0.8;
        this.sparkSystem.maxLifeTime = 2.2;
        this.sparkSystem.emitRate = 0;
        this.sparkSystem.gravity = new BABYLON.Vector3(0, -9.8, 0);
        this.sparkSystem.minEmitPower = 10;
        this.sparkSystem.maxEmitPower = 22;
        this.sparkSystem.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;

        // ---- EMISSOR DE RAMIFICAÇÕES ----
        this.branchSystem = new BABYLON.ParticleSystem("branch", 3000, this.scene);
        this.branchSystem.particleTexture = tex;
        this.branchSystem.emitter = sparkOrigin;
        this.branchSystem.minEmitBox = new BABYLON.Vector3(-0.25, 0, -0.25);
        this.branchSystem.maxEmitBox = new BABYLON.Vector3(0.25, 0.10, 0.25);
        this.branchSystem.direction1 = new BABYLON.Vector3(-12, 2, -12);
        this.branchSystem.direction2 = new BABYLON.Vector3(12, 10, 12);
        this.branchSystem.minSize = 0.06;
        this.branchSystem.maxSize = 0.18;
        this.branchSystem.minLifeTime = 0.5;
        this.branchSystem.maxLifeTime = 1.4;
        this.branchSystem.emitRate = 0;
        this.branchSystem.gravity = new BABYLON.Vector3(0, -6, 0);
        this.branchSystem.minEmitPower = 8;
        this.branchSystem.maxEmitPower = 18;
        this.branchSystem.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;

        this.flashLight = new BABYLON.PointLight("sparkFlash", sparkOrigin, this.scene);
        this.flashLight.diffuse = new BABYLON.Color3(1, 0.9, 0.5);
        this.flashLight.intensity = 0;
        this.flashLight.range = 25;
    },

    /**
     * Dispara a centelha aplicando todos os modificadores.
     */
    fireSpark() {
        const material = MATERIALS_DB[this.currentMaterial];
        const typeMod = SPARK_TYPE_MODIFIERS[this.currentSparkType];
        if (!material || !typeMod) return;

        this.sparkSystem.stop();
        this.branchSystem.stop();

        const energyFactor = this.energy / 100;
        const voltageFactor = this.voltage / 600;
        const totalIntensity = material.sparkBehavior.intensity *
                               typeMod.intensityMul *
                               (0.5 + energyFactor * 0.8);

        this.sparkSystem.minSize = 0.12 * totalIntensity;
        this.sparkSystem.maxSize = 0.34 * totalIntensity;

        const speedBase = material.sparkBehavior.speed * (0.6 + voltageFactor);
        this.sparkSystem.minEmitPower = speedBase * 1.4;
        this.sparkSystem.maxEmitPower = speedBase * 3.0;

        const life = material.sparkBehavior.life * typeMod.lifeMul;
        this.sparkSystem.minLifeTime = 0.3 * life;
        this.sparkSystem.maxLifeTime = 1.0 * life;

        const emitRate = material.sparkBehavior.count *
                         typeMod.countMul *
                         (0.5 + energyFactor);

        // Cores
        let colors = [...material.sparkColors];
        if (typeMod.contamination) {
            CONTAMINATION_COLORS.forEach(c => colors.push(c));
        }
        const c1 = colors[0];
        const c2 = colors[Math.min(1, colors.length - 1)];
        const c3 = colors[Math.min(2, colors.length - 1)];

        this.sparkSystem.color1 = new BABYLON.Color4(c1.r, c1.g, c1.b, 1);
        this.sparkSystem.color2 = new BABYLON.Color4(c2.r, c2.g, c2.b, 1);
        this.sparkSystem.colorDead = new BABYLON.Color4(0.1, 0.05, 0, 0);

        this.branchSystem.color1 = new BABYLON.Color4(c2.r, c2.g, c2.b, 1);
        this.branchSystem.color2 = new BABYLON.Color4(c3.r, c3.g, c3.b, 1);
        this.branchSystem.colorDead = new BABYLON.Color4(0.1, 0.05, 0, 0);

        this.flashLight.diffuse = new BABYLON.Color3(c1.r, c1.g, c1.b);

        const branchAmount = material.sparkBehavior.branching;
        this.branchSystem.emitRate = emitRate * branchAmount * 0.7;
        this.branchSystem.minSize = 0.06 * totalIntensity;
        this.branchSystem.maxSize = 0.20 * totalIntensity;
        this.branchSystem.minLifeTime = 0.30 * life;
        this.branchSystem.maxLifeTime = 0.95 * life;

        this.sparkSystem.emitRate = emitRate;
        this.sparkSystem.start();
        this.branchSystem.start();

        // Flash de luz (intenso no escuro)
        let t = 0;
        const peak = 4 + totalIntensity * 4;
        const flashInt = setInterval(() => {
            t += 0.05;
            const env = Math.exp(-t * 1.5);
            this.flashLight.intensity = peak * Math.max(0, env);
            if (t > 2.5) {
                clearInterval(flashInt);
                this.flashLight.intensity = 0;
            }
        }, 30);

        // Flicker para tipo instável
        let flickerInt = null;
        if (typeMod.flicker > 0) {
            flickerInt = setInterval(() => {
                if (Math.random() < typeMod.flicker) {
                    this.sparkSystem.emitRate = emitRate * 0.2;
                } else {
                    this.sparkSystem.emitRate = emitRate;
                }
            }, 80);
        }

        const duration = 1500 + this.energy * 12;

        setTimeout(() => {
            if (flickerInt) clearInterval(flickerInt);
            this.sparkSystem.stop();
            this.branchSystem.stop();
        }, duration);

        // Atualiza espectro e análise
        this._updateSpectrum();
        this._updateAnalysisDisplay();
    },

    /**
     * Painel 3D do espectro (canvas dinâmico em uma plane).
     */
    _buildSpectrumPanel() {
        this.spectrumPlane = BABYLON.MeshBuilder.CreatePlane(
            "spectrumPanel", { width: 3.0, height: 0.9 }, this.scene
        );
        this.spectrumPlane.position = new BABYLON.Vector3(-1.5, 2.7, -0.95);

        this.spectrumTexture = new BABYLON.DynamicTexture(
            "spectrumTex", { width: 1024, height: 320 }, this.scene, false
        );
        const mat = new BABYLON.StandardMaterial("specMat", this.scene);
        mat.diffuseTexture = this.spectrumTexture;
        mat.emissiveTexture = this.spectrumTexture;
        mat.disableLighting = true;
        mat.specularColor = new BABYLON.Color3(0, 0, 0);
        this.spectrumPlane.material = mat;

        this._drawSpectrumEmpty();
    },

    _wavelengthToRGB(nm) {
        let r = 0, g = 0, b = 0;
        if (nm < 380)        { r = 0.5; g = 0; b = 1; }
        else if (nm < 440)   { r = -(nm - 440) / 60; b = 1; }
        else if (nm < 490)   { g = (nm - 440) / 50; b = 1; }
        else if (nm < 510)   { g = 1; b = -(nm - 510) / 20; }
        else if (nm < 580)   { r = (nm - 510) / 70; g = 1; }
        else if (nm < 645)   { r = 1; g = -(nm - 645) / 65; }
        else if (nm <= 780)  { r = 1; }
        else                 { r = 0.6; }

        let f = 1.0;
        if (nm < 420)  f = 0.3 + 0.7 * (nm - 380) / 40;
        else if (nm > 700) f = 0.3 + 0.7 * (780 - nm) / 80;

        return {
            r: Math.round(r * f * 255),
            g: Math.round(g * f * 255),
            b: Math.round(b * f * 255)
        };
    },

    _drawSpectrumEmpty() {
        const ctx = this.spectrumTexture.getContext();
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, 1024, 320);
        ctx.fillStyle = "#5fb3f5";
        ctx.font = "bold 28px Arial";
        ctx.textAlign = "center";
        ctx.fillText("📈 Espectro de Emissão Óptica", 512, 50);
        ctx.fillStyle = "#445";
        ctx.font = "italic 22px Arial";
        ctx.fillText("Aguardando análise...", 512, 180);
        this.spectrumTexture.update();
    },

    _updateSpectrum() {
        const material = MATERIALS_DB[this.currentMaterial];
        const typeMod = SPARK_TYPE_MODIFIERS[this.currentSparkType];

        let lines = material.spectralLines.map(l => ({
            ...l,
            intensity: Math.min(1.0, l.intensity * typeMod.intensityMul *
                (0.85 + Math.random() * 0.3))
        }));
        if (typeMod.contamination) {
            lines = lines.concat([
                { wavelength: 589.0, intensity: 0.7, element: "Na" },
                { wavelength: 766.5, intensity: 0.5, element: "K" }
            ]);
        }

        const ctx = this.spectrumTexture.getContext();
        const W = 1024, H = 320;
        const minNm = 200, maxNm = 800;
        const wToX = (nm) => ((nm - minNm) / (maxNm - minNm)) * W;

        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, H);

        // Título
        ctx.fillStyle = "#ffc832";
        ctx.font = "bold 22px Arial";
        ctx.textAlign = "center";
        ctx.fillText(`${material.name} - ${typeMod.label}`, W / 2, 30);

        // Grade
        ctx.strokeStyle = "rgba(80,100,130,0.3)";
        ctx.lineWidth = 1;
        for (let nm = minNm; nm <= maxNm; nm += 50) {
            const x = wToX(nm);
            ctx.beginPath();
            ctx.moveTo(x, 50);
            ctx.lineTo(x, H - 30);
            ctx.stroke();
            ctx.fillStyle = "#667";
            ctx.font = "12px Arial";
            ctx.textAlign = "center";
            ctx.fillText(nm + "nm", x, H - 12);
        }

        // Linhas espectrais
        const baseY = H - 30;
        lines.forEach(line => {
            const x = wToX(line.wavelength);
            if (x < 0 || x > W) return;
            const ipx = line.intensity * (H - 100);
            const c = this._wavelengthToRGB(line.wavelength);

            const grad = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
            grad.addColorStop(0, `rgba(${c.r},${c.g},${c.b},0)`);
            grad.addColorStop(0.5, `rgba(${c.r},${c.g},${c.b},0.5)`);
            grad.addColorStop(1, `rgba(${c.r},${c.g},${c.b},0)`);
            ctx.fillStyle = grad;
            ctx.fillRect(x - 10, baseY - ipx, 20, ipx);

            ctx.strokeStyle = `rgb(${c.r},${c.g},${c.b})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            ctx.lineTo(x, baseY - ipx);
            ctx.stroke();

            if (line.intensity > 0.6) {
                ctx.fillStyle = "#fff";
                ctx.font = "bold 14px Arial";
                ctx.textAlign = "center";
                ctx.fillText(line.element, x, baseY - ipx - 8);
            }
        });

        this.spectrumTexture.update();
    },

    /**
     * Painel de controle 3D (botões flutuantes).
     */
    _buildControlPanel() {
        // Painel principal de controle (à direita da bancada)
        const panel = BABYLON.MeshBuilder.CreatePlane(
            "controlPanel", { width: 1.8, height: 1.5 }, this.scene
        );
        panel.position = new BABYLON.Vector3(2.8, 2.0, -0.5);
        panel.rotation.y = -Math.PI / 6;

        const tex = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(panel, 600, 500);

        // Background do painel
        const bg = new BABYLON.GUI.Rectangle();
        bg.background = "#131a26";
        bg.color = "#5fb3f5";
        bg.thickness = 3;
        bg.cornerRadius = 16;
        tex.addControl(bg);

        // Título
        const title = new BABYLON.GUI.TextBlock();
        title.text = "⚡ CONTROLES";
        title.color = "#ffc832";
        title.fontSize = 36;
        title.fontWeight = "bold";
        title.height = "60px";
        title.top = "-200px";
        tex.addControl(title);

        // Status / instruções
        this.statusText = new BABYLON.GUI.TextBlock();
        this.statusText.text = "Aponte para uma amostra e pressione o gatilho";
        this.statusText.color = "#b8c4d4";
        this.statusText.fontSize = 22;
        this.statusText.textWrapping = true;
        this.statusText.height = "70px";
        this.statusText.width = "560px";
        this.statusText.top = "-130px";
        tex.addControl(this.statusText);

        // Display de parâmetros
        this.paramText = new BABYLON.GUI.TextBlock();
        this._refreshParamText();
        this.paramText.color = "#5fb3f5";
        this.paramText.fontSize = 26;
        this.paramText.height = "80px";
        this.paramText.top = "-50px";
        tex.addControl(this.paramText);

        // ----- Botões 3D físicos (separados) -----
        // Botão de DISPARO grande na frente
        this._createButton3D(
            "fireButton", "⚡ DISPARAR",
            new BABYLON.Vector3(0.8, 1.85, 0.6),
            { width: 0.6, height: 0.18, depth: 0.08 },
            "#ff3030", "#ff6b00"
        );

        // Botões de Tipo de Centelha (à esquerda)
        const types = [
            { key: "estavel", label: "Estável", y: 2.4 },
            { key: "baixa", label: "Baixa Energia", y: 2.2 },
            { key: "alta", label: "Alta Energia", y: 2.0 },
            { key: "instavel", label: "Instável", y: 1.8 },
            { key: "contaminada", label: "Contaminada", y: 1.6 }
        ];
        types.forEach(t => {
            this._createButton3D(
                "typeBtn_" + t.key, t.label,
                new BABYLON.Vector3(-3.5, t.y, -0.5),
                { width: 0.7, height: 0.14, depth: 0.05 },
                "#1f2a3d", "#5fb3f5"
            );
        });

        // Botões de Energia +/-
        this._createButton3D(
            "energyDown", "− Energia",
            new BABYLON.Vector3(0.4, 1.85, 0.6),
            { width: 0.25, height: 0.14, depth: 0.05 },
            "#1f2a3d", "#5fb3f5"
        );
        this._createButton3D(
            "energyUp", "+ Energia",
            new BABYLON.Vector3(1.2, 1.85, 0.6),
            { width: 0.25, height: 0.14, depth: 0.05 },
            "#1f2a3d", "#5fb3f5"
        );

        // Botão de modo desafio
        this._createButton3D(
            "challengeBtn", "🎓 Modo Desafio",
            new BABYLON.Vector3(0.8, 2.7, 0.4),
            { width: 0.6, height: 0.14, depth: 0.05 },
            "#1f2a3d", "#ffc832"
        );

        // Painel de análise
        const analysisPanel = BABYLON.MeshBuilder.CreatePlane(
            "analysisPanel", { width: 1.8, height: 1.2 }, this.scene
        );
        analysisPanel.position = new BABYLON.Vector3(-3.5, 2.7, -0.5);
        analysisPanel.rotation.y = Math.PI / 6;

        const aTex = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(
            analysisPanel, 600, 400
        );
        const aBg = new BABYLON.GUI.Rectangle();
        aBg.background = "#131a26";
        aBg.color = "#ffc832";
        aBg.thickness = 3;
        aBg.cornerRadius = 16;
        aTex.addControl(aBg);

        const aTitle = new BABYLON.GUI.TextBlock();
        aTitle.text = "🧪 ANÁLISE";
        aTitle.color = "#ffc832";
        aTitle.fontSize = 32;
        aTitle.fontWeight = "bold";
        aTitle.height = "50px";
        aTitle.top = "-160px";
        aTex.addControl(aTitle);

        this.analysisText = new BABYLON.GUI.TextBlock();
        this.analysisText.text = "Selecione um material e dispare\na centelha para análise";
        this.analysisText.color = "#e0e6ed";
        this.analysisText.fontSize = 22;
        this.analysisText.textWrapping = true;
        this.analysisText.width = "560px";
        this.analysisText.height = "300px";
        this.analysisText.top = "20px";
        aTex.addControl(this.analysisText);
    },

    _refreshParamText() {
        const typeMod = SPARK_TYPE_MODIFIERS[this.currentSparkType];
        this.paramText.text =
            `Material: ${MATERIALS_DB[this.currentMaterial].name}\n` +
            `Tipo: ${typeMod.label}  |  Energia: ${this.energy}%`;
    },

    _updateControlPanel() {
        this._refreshParamText();
    },

    /**
     * Cria botão 3D físico clicável.
     */
    _createButton3D(name, label, position, size, bgColor, accentColor) {
        const btn = BABYLON.MeshBuilder.CreateBox(name, size, this.scene);
        btn.position = position;

        const mat = new BABYLON.StandardMaterial(name + "_mat", this.scene);
        mat.diffuseColor = BABYLON.Color3.FromHexString(bgColor);
        mat.emissiveColor = BABYLON.Color3.FromHexString(accentColor).scale(0.3);
        btn.material = mat;

        // Label flutuante na frente do botão
        const labelPlane = BABYLON.MeshBuilder.CreatePlane(
            name + "_label",
            { width: size.width * 1.5, height: size.height * 1.5 },
            this.scene
        );
        labelPlane.parent = btn;
        labelPlane.position.z = -size.depth / 2 - 0.005;
        labelPlane.rotation.y = Math.PI;

        const tex = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(labelPlane, 256, 80);
        const text = new BABYLON.GUI.TextBlock();
        text.text = label;
        text.color = accentColor;
        text.fontSize = 32;
        text.fontWeight = "bold";
        text.outlineColor = "#000";
        text.outlineWidth = 3;
        tex.addControl(text);

        // Borda neon
        const border = new BABYLON.GUI.Rectangle();
        border.thickness = 0;
        tex.addControl(border);

        return btn;
    },

    /**
     * Painel de pontuação (modo desafio).
     */
    _buildScorePanel() {
        const plane = BABYLON.MeshBuilder.CreatePlane(
            "scorePanel", { width: 1.5, height: 0.6 }, this.scene
        );
        plane.position = new BABYLON.Vector3(0, 3.5, -0.95);

        const tex = BABYLON.GUI.AdvancedDynamicTexture.CreateForMesh(plane, 600, 240);

        const bg = new BABYLON.GUI.Rectangle();
        bg.background = "rgba(19, 26, 38, 0.95)";
        bg.color = "#5fb3f5";
        bg.thickness = 2;
        bg.cornerRadius = 12;
        tex.addControl(bg);

        this.scoreText = new BABYLON.GUI.TextBlock();
        this.scoreText.text = "🎓 MODO LIVRE";
        this.scoreText.color = "#ffc832";
        this.scoreText.fontSize = 36;
        this.scoreText.fontWeight = "bold";
        tex.addControl(this.scoreText);

        // Painel de respostas do desafio (escondido inicialmente)
        this._buildChallengePanel();
    },

    _buildChallengePanel() {
        // Container de botões de resposta (4 botões em frente do jogador)
        this.challengeButtons = [];
        const materials = Object.keys(MATERIALS_DB);
        materials.forEach((key, i) => {
            const x = -1.8 + i * 1.2;
            const btn = this._createButton3D(
                "answer_" + key,
                MATERIALS_DB[key].name,
                new BABYLON.Vector3(x, 3.0, 0.5),
                { width: 1.0, height: 0.2, depth: 0.06 },
                "#1f2a3d", "#5fb3f5"
            );
            btn.setEnabled(false);
            this.challengeButtons.push(btn);
        });

        // Botão "próximo desafio"
        this.nextBtn = this._createButton3D(
            "nextChallengeBtn", "▶ Próximo Desafio",
            new BABYLON.Vector3(0, 2.6, 0.5),
            { width: 1.0, height: 0.18, depth: 0.06 },
            "#1f2a3d", "#ffc832"
        );
        this.nextBtn.setEnabled(false);
    },

    _toggleChallengeMode() {
        this.challengeActive = !this.challengeActive;
        if (this.challengeActive) {
            this._setStatus("🎓 MODO DESAFIO ATIVADO! Identifique o material pela centelha.");
            this.scoreText.text = "Acertos: 0  Erros: 0  Pts: 0";
            this._startChallenge();
        } else {
            this.challengeButtons.forEach(b => b.setEnabled(false));
            this.nextBtn.setEnabled(false);
            this.scoreText.text = "🎓 MODO LIVRE";
            this._setStatus("Modo livre. Toque em uma amostra para selecionar.");
        }
    },

    _startChallenge() {
        const materials = Object.keys(MATERIALS_DB);
        this.challengeTarget = materials[Math.floor(Math.random() * materials.length)];
        this.challengeAnswered = false;

        this.currentMaterial = this.challengeTarget;
        this._updateActiveSampleMaterial();

        // Reseta cores dos botões
        this.challengeButtons.forEach(b => {
            b.setEnabled(true);
            b.material.diffuseColor = BABYLON.Color3.FromHexString("#1f2a3d");
            b.material.emissiveColor = BABYLON.Color3.FromHexString("#5fb3f5").scale(0.3);
        });
        this.nextBtn.setEnabled(false);

        // Dispara automaticamente
        const types = ["estavel", "alta"];
        this.currentSparkType = types[Math.floor(Math.random() * types.length)];
        this.energy = 50 + Math.floor(Math.random() * 50);
        this.voltage = 250 + Math.floor(Math.random() * 250);

        setTimeout(() => {
            this.fireSpark();
        }, 500);

        this._setStatus("🔍 Observe a centelha! Aponte para o material correto.");
    },

    _submitChallengeAnswer(answer) {
        if (this.challengeAnswered || !this.challengeActive) return;
        this.challengeAnswered = true;

        const correct = answer === this.challengeTarget;
        const correctName = MATERIALS_DB[this.challengeTarget].name;

        // Pinta botões
        this.challengeButtons.forEach(b => {
            const key = b.name.replace("answer_", "");
            if (key === this.challengeTarget) {
                b.material.diffuseColor = BABYLON.Color3.FromHexString("#2ecc71");
                b.material.emissiveColor = new BABYLON.Color3(0.2, 0.6, 0.3);
            } else if (key === answer && !correct) {
                b.material.diffuseColor = BABYLON.Color3.FromHexString("#e74c3c");
                b.material.emissiveColor = new BABYLON.Color3(0.6, 0.2, 0.2);
            }
        });

        if (correct) {
            this.score.correct++;
            this.score.points += 10;
            this._setStatus(`✅ Correto! Era ${correctName}.`);
        } else {
            this.score.wrong++;
            this.score.points = Math.max(0, this.score.points - 3);
            this._setStatus(`❌ Errado. A resposta era ${correctName}.`);
        }

        this.scoreText.text =
            `Acertos: ${this.score.correct}  Erros: ${this.score.wrong}  Pts: ${this.score.points}`;

        this.nextBtn.setEnabled(true);
    },

    _updateAnalysisDisplay() {
        if (this.challengeActive) return;
        const data = MATERIALS_DB[this.currentMaterial];
        const typeMod = SPARK_TYPE_MODIFIERS[this.currentSparkType];

        const composition = Object.entries(data.composition)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4)
            .map(([el, pct]) => `${el}: ${pct.toFixed(1)}%`)
            .join("\n");

        this.analysisText.text =
            `${data.name}\n` +
            `Centelha: ${typeMod.label}\n\n` +
            `Composição principal:\n${composition}`;
    },

    _setStatus(msg) {
        if (this.statusText) {
            this.statusText.text = msg;
        }
    },

    _buildGlow() {
        const glow = new BABYLON.GlowLayer("glow", this.scene, {
            mainTextureFixedSize: 1024,
            blurKernelSize: 64
        });
        glow.intensity = 1.2;
    }
};

// Inicializa quando o DOM estiver pronto
window.addEventListener("DOMContentLoaded", () => {
    VRApp.init().catch(err => {
        console.error("Erro ao inicializar:", err);
        document.getElementById("vrStatus").textContent = "Erro: " + err.message;
    });
});
