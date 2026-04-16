/* ============================================
   SCENE.JS
   Laboratório industrial escuro e realista.
   Cenário projetado para destacar a centelha
   com ambiente de baixa luz e foco pontual.
   ============================================ */

const SceneBuilder = {
    scene: null,
    engine: null,
    cameras: {},
    activeCamera: null,
    sampleMesh: null,
    electrodeMesh: null,
    glowLayer: null,

    init(canvas) {
        this.engine = new BABYLON.Engine(canvas, true, {
            preserveDrawingBuffer: true,
            stencil: true,
            antialias: true
        });

        this.scene = new BABYLON.Scene(this.engine);
        this.scene.clearColor = new BABYLON.Color4(0.012, 0.015, 0.028, 1.0);
        this.scene.ambientColor = new BABYLON.Color3(0.04, 0.05, 0.08);
        this.scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
        this.scene.fogDensity = 0.015;
        this.scene.fogColor = new BABYLON.Color3(0.02, 0.025, 0.05);

        this._createLights();
        this._createCameras(canvas);
        this._createEnvironment();
        this._createOESMachine();
        this._createSample("aco");

        this.glowLayer = new BABYLON.GlowLayer("glow", this.scene, {
            mainTextureFixedSize: 1024,
            blurKernelSize: 64
        });
        this.glowLayer.intensity = 1.2;

        this.engine.runRenderLoop(() => this.scene.render());
        window.addEventListener("resize", () => this.engine.resize());

        return this.scene;
    },

    _createLights() {
        // Luz ambiente muito fraca para manter o laboratório escuro
        const hemi = new BABYLON.HemisphericLight(
            "hemi", new BABYLON.Vector3(0, 1, 0), this.scene
        );
        hemi.intensity = 0.15;
        hemi.diffuse = new BABYLON.Color3(0.4, 0.45, 0.6);
        hemi.groundColor = new BABYLON.Color3(0.05, 0.05, 0.08);

        // Spotlight focada na amostra / zona de centelha
        const spotSample = new BABYLON.SpotLight(
            "spotSample",
            new BABYLON.Vector3(1.2, 4.5, 1.5),
            new BABYLON.Vector3(0, -1, -0.3),
            Math.PI / 5,
            4,
            this.scene
        );
        spotSample.intensity = 2.5;
        spotSample.diffuse = new BABYLON.Color3(0.6, 0.65, 0.8);
        spotSample.shadowEnabled = true;

        // Shadow generator
        const shadowGen = new BABYLON.ShadowGenerator(1024, spotSample);
        shadowGen.useBlurExponentialShadowMap = true;
        shadowGen.blurKernel = 32;
        this._shadowGen = shadowGen;

        // Luz pontual fraca no teto (simula lâmpada distante)
        const ceilingLight = new BABYLON.PointLight(
            "ceilingLight",
            new BABYLON.Vector3(-3, 5.5, -2),
            this.scene
        );
        ceilingLight.intensity = 0.6;
        ceilingLight.diffuse = new BABYLON.Color3(1.0, 0.85, 0.6);
        ceilingLight.range = 12;

        // Luz vermelha de segurança no canto
        const safetyLight = new BABYLON.PointLight(
            "safetyLight",
            new BABYLON.Vector3(6, 4, -7),
            this.scene
        );
        safetyLight.intensity = 0.4;
        safetyLight.diffuse = new BABYLON.Color3(1.0, 0.15, 0.05);
        safetyLight.range = 8;

        // Luz sutil azulada (monitores/equipamento ao fundo)
        const ambientGlow = new BABYLON.PointLight(
            "ambientGlow",
            new BABYLON.Vector3(-5, 2.5, -5),
            this.scene
        );
        ambientGlow.intensity = 0.3;
        ambientGlow.diffuse = new BABYLON.Color3(0.2, 0.4, 0.9);
        ambientGlow.range = 10;
    },

    _createCameras(canvas) {
        const free = new BABYLON.ArcRotateCamera(
            "free",
            -Math.PI / 2.2,
            Math.PI / 2.6,
            10,
            new BABYLON.Vector3(0.5, 1.4, 0),
            this.scene
        );
        free.attachControl(canvas, true);
        free.lowerRadiusLimit = 2.5;
        free.upperRadiusLimit = 20;
        free.wheelPrecision = 30;
        free.minZ = 0.1;

        const top = new BABYLON.ArcRotateCamera(
            "top", -Math.PI / 2, 0.1, 8,
            new BABYLON.Vector3(1.0, 1.0, 0), this.scene
        );
        top.minZ = 0.1;

        const close = new BABYLON.ArcRotateCamera(
            "close", -Math.PI / 2, Math.PI / 2.5, 2.5,
            new BABYLON.Vector3(1.2, 1.5, 0), this.scene
        );
        close.minZ = 0.05;

        this.cameras = { free, top, close };
        this.activeCamera = free;
        this.scene.activeCamera = free;
    },

    setCamera(name, canvas) {
        if (!this.cameras[name]) return;
        this.activeCamera.detachControl(canvas);
        this.activeCamera = this.cameras[name];
        this.scene.activeCamera = this.activeCamera;
        if (name === "free") {
            this.activeCamera.attachControl(canvas, true);
        }
    },

    _createEnvironment() {
        // Piso industrial escuro com textura procedural
        const ground = BABYLON.MeshBuilder.CreateGround(
            "ground", { width: 40, height: 40, subdivisions: 2 }, this.scene
        );
        const groundMat = new BABYLON.PBRMaterial("groundMat", this.scene);
        groundMat.albedoColor = new BABYLON.Color3(0.06, 0.06, 0.08);
        groundMat.metallic = 0.15;
        groundMat.roughness = 0.92;
        ground.material = groundMat;
        ground.receiveShadows = true;

        // Piso com linhas de segurança amarelas (marcação industrial)
        const stripe1 = BABYLON.MeshBuilder.CreateGround(
            "stripe1", { width: 40, height: 0.12 }, this.scene
        );
        stripe1.position = new BABYLON.Vector3(0, 0.005, 3.5);
        const stripeMat = new BABYLON.StandardMaterial("stripeMat", this.scene);
        stripeMat.diffuseColor = new BABYLON.Color3(0.8, 0.65, 0.0);
        stripeMat.emissiveColor = new BABYLON.Color3(0.15, 0.12, 0.0);
        stripe1.material = stripeMat;

        const stripe2 = stripe1.clone("stripe2");
        stripe2.position.z = 3.7;

        // Parede de fundo (concreto escuro)
        const wallBack = BABYLON.MeshBuilder.CreateBox(
            "wallBack", { width: 40, height: 10, depth: 0.3 }, this.scene
        );
        wallBack.position = new BABYLON.Vector3(0, 5, -8);
        const wallMat = new BABYLON.PBRMaterial("wallMat", this.scene);
        wallMat.albedoColor = new BABYLON.Color3(0.10, 0.10, 0.13);
        wallMat.metallic = 0.02;
        wallMat.roughness = 0.98;
        wallBack.material = wallMat;
        wallBack.receiveShadows = true;

        // Parede lateral esquerda
        const wallLeft = BABYLON.MeshBuilder.CreateBox(
            "wallLeft", { width: 0.3, height: 10, depth: 20 }, this.scene
        );
        wallLeft.position = new BABYLON.Vector3(-12, 5, -2);
        wallLeft.material = wallMat;

        // Parede lateral direita
        const wallRight = wallLeft.clone("wallRight");
        wallRight.position.x = 12;

        // Teto com vigas industriais
        const ceiling = BABYLON.MeshBuilder.CreateBox(
            "ceiling", { width: 40, height: 0.2, depth: 20 }, this.scene
        );
        ceiling.position = new BABYLON.Vector3(0, 6.5, -2);
        const ceilMat = new BABYLON.PBRMaterial("ceilMat", this.scene);
        ceilMat.albedoColor = new BABYLON.Color3(0.08, 0.08, 0.10);
        ceilMat.metallic = 0.1;
        ceilMat.roughness = 0.95;
        ceiling.material = ceilMat;

        // Vigas de aço no teto
        for (let i = -10; i <= 10; i += 5) {
            const beam = BABYLON.MeshBuilder.CreateBox(
                "beam_" + i, { width: 0.2, height: 0.35, depth: 20 }, this.scene
            );
            beam.position = new BABYLON.Vector3(i, 6.2, -2);
            const beamMat = new BABYLON.PBRMaterial("beamMat_" + i, this.scene);
            beamMat.albedoColor = new BABYLON.Color3(0.22, 0.20, 0.18);
            beamMat.metallic = 0.7;
            beamMat.roughness = 0.55;
            beam.material = beamMat;
        }

        // Bancada industrial
        this._createBench();

        // Equipamentos de fundo (dão profundidade)
        this._createBackgroundEquipment();

        // Placa SENAI na parede
        this._createSENAISign();
    },

    _createBench() {
        // Tampo de aço inoxidável escovado
        const top = BABYLON.MeshBuilder.CreateBox(
            "benchTop", { width: 8, height: 0.12, depth: 3.5 }, this.scene
        );
        top.position = new BABYLON.Vector3(0, 0.88, 0);
        const benchMat = new BABYLON.PBRMaterial("benchMat", this.scene);
        benchMat.albedoColor = new BABYLON.Color3(0.12, 0.13, 0.16);
        benchMat.metallic = 0.75;
        benchMat.roughness = 0.35;
        top.material = benchMat;
        top.receiveShadows = true;
        if (this._shadowGen) this._shadowGen.addShadowCaster(top);

        // Estrutura inferior (armário da bancada)
        const cabinet = BABYLON.MeshBuilder.CreateBox(
            "cabinet", { width: 7.8, height: 0.82, depth: 3.3 }, this.scene
        );
        cabinet.position = new BABYLON.Vector3(0, 0.42, 0);
        const cabMat = new BABYLON.PBRMaterial("cabMat", this.scene);
        cabMat.albedoColor = new BABYLON.Color3(0.06, 0.06, 0.09);
        cabMat.metallic = 0.5;
        cabMat.roughness = 0.6;
        cabinet.material = cabMat;

        // Borda frontal iluminada (faixa LED azul sutil)
        const ledStrip = BABYLON.MeshBuilder.CreateBox(
            "ledStrip", { width: 7.8, height: 0.02, depth: 0.02 }, this.scene
        );
        ledStrip.position = new BABYLON.Vector3(0, 0.84, 1.66);
        const ledMat = new BABYLON.StandardMaterial("ledStripMat", this.scene);
        ledMat.diffuseColor = new BABYLON.Color3(0.1, 0.4, 0.9);
        ledMat.emissiveColor = new BABYLON.Color3(0.1, 0.4, 0.9);
        ledStrip.material = ledMat;
    },

    _createBackgroundEquipment() {
        // Armário / estante metálica ao fundo
        const shelf = BABYLON.MeshBuilder.CreateBox(
            "shelf", { width: 3, height: 5, depth: 0.8 }, this.scene
        );
        shelf.position = new BABYLON.Vector3(-8, 2.5, -7.2);
        const shelfMat = new BABYLON.PBRMaterial("shelfMat", this.scene);
        shelfMat.albedoColor = new BABYLON.Color3(0.12, 0.14, 0.18);
        shelfMat.metallic = 0.6;
        shelfMat.roughness = 0.5;
        shelf.material = shelfMat;

        // Cilindro de gás (argônio)
        const gasTank = BABYLON.MeshBuilder.CreateCylinder(
            "gasTank", { diameter: 0.35, height: 1.5, tessellation: 24 }, this.scene
        );
        gasTank.position = new BABYLON.Vector3(5.5, 0.75, -6.5);
        const gasMat = new BABYLON.PBRMaterial("gasMat", this.scene);
        gasMat.albedoColor = new BABYLON.Color3(0.15, 0.35, 0.15);
        gasMat.metallic = 0.6;
        gasMat.roughness = 0.45;
        gasTank.material = gasMat;

        // Segundo cilindro
        const gasTank2 = gasTank.clone("gasTank2");
        gasTank2.position.x = 6.1;
        const gasMat2 = new BABYLON.PBRMaterial("gasMat2", this.scene);
        gasMat2.albedoColor = new BABYLON.Color3(0.12, 0.12, 0.35);
        gasMat2.metallic = 0.6;
        gasMat2.roughness = 0.45;
        gasTank2.material = gasMat2;

        // Caixa de ferramentas
        const toolbox = BABYLON.MeshBuilder.CreateBox(
            "toolbox", { width: 0.5, height: 0.35, depth: 0.3 }, this.scene
        );
        toolbox.position = new BABYLON.Vector3(3.2, 1.0, 0.6);
        const tbMat = new BABYLON.PBRMaterial("tbMat", this.scene);
        tbMat.albedoColor = new BABYLON.Color3(0.7, 0.15, 0.05);
        tbMat.metallic = 0.5;
        tbMat.roughness = 0.5;
        toolbox.material = tbMat;
        if (this._shadowGen) this._shadowGen.addShadowCaster(toolbox);

        // Extintor na parede
        const extinguisher = BABYLON.MeshBuilder.CreateCylinder(
            "extinguisher", { diameter: 0.22, height: 0.55, tessellation: 20 }, this.scene
        );
        extinguisher.position = new BABYLON.Vector3(11, 1.4, -4);
        const extMat = new BABYLON.PBRMaterial("extMat", this.scene);
        extMat.albedoColor = new BABYLON.Color3(0.8, 0.1, 0.05);
        extMat.metallic = 0.4;
        extMat.roughness = 0.5;
        extinguisher.material = extMat;

        // Painel elétrico na parede (com LEDs)
        const elecPanel = BABYLON.MeshBuilder.CreateBox(
            "elecPanel", { width: 1.2, height: 1.5, depth: 0.15 }, this.scene
        );
        elecPanel.position = new BABYLON.Vector3(8, 2.5, -7.78);
        const epMat = new BABYLON.PBRMaterial("epMat", this.scene);
        epMat.albedoColor = new BABYLON.Color3(0.15, 0.17, 0.20);
        epMat.metallic = 0.5;
        epMat.roughness = 0.6;
        elecPanel.material = epMat;

        // LEDs piscantes no painel elétrico
        const ledColors = [
            new BABYLON.Color3(0.1, 0.9, 0.1),
            new BABYLON.Color3(0.9, 0.5, 0.0),
            new BABYLON.Color3(0.1, 0.9, 0.1)
        ];
        for (let i = 0; i < 3; i++) {
            const led = BABYLON.MeshBuilder.CreateSphere(
                "panelLed" + i, { diameter: 0.04 }, this.scene
            );
            led.position = new BABYLON.Vector3(7.7 + i * 0.15, 2.9, -7.68);
            const lm = new BABYLON.StandardMaterial("plm" + i, this.scene);
            lm.diffuseColor = ledColors[i];
            lm.emissiveColor = ledColors[i];
            led.material = lm;
        }
    },

    _createSENAISign() {
        const signPlane = BABYLON.MeshBuilder.CreatePlane(
            "senaiSign", { width: 4.0, height: 1.2 }, this.scene
        );
        signPlane.position = new BABYLON.Vector3(0, 5.0, -7.78);

        const signTex = new BABYLON.DynamicTexture(
            "senaiSignTex", { width: 800, height: 240 }, this.scene, false
        );
        const ctx = signTex.getContext();

        // Fundo escuro com brilho azul
        ctx.fillStyle = "#0d1320";
        ctx.fillRect(0, 0, 800, 240);

        // Borda azul iluminada
        ctx.strokeStyle = "#1c5fa8";
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, 784, 224);

        // Texto principal
        ctx.fillStyle = "#5fb3f5";
        ctx.font = "900 50px Arial Black, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SENAI Antonio Adolpho Lobbe", 400, 95);

        // Cidade
        ctx.fillStyle = "#ffc832";
        ctx.font = "900 56px Arial Black, Arial, sans-serif";
        ctx.fillText("São Carlos", 400, 165);

        // Subtexto
        ctx.fillStyle = "#8a96a8";
        ctx.font = "22px Arial, sans-serif";
        ctx.fillText("Laboratório de Espectrometria OES", 400, 210);

        signTex.update();
        signTex.hasAlpha = false;

        const signMat = new BABYLON.StandardMaterial("senaiSignMat", this.scene);
        signMat.diffuseTexture = signTex;
        signMat.emissiveTexture = signTex;
        signMat.emissiveColor = new BABYLON.Color3(0.85, 0.85, 0.85);
        signMat.specularColor = new BABYLON.Color3(0, 0, 0);
        signMat.disableLighting = true;
        signPlane.material = signMat;
    },

    _createOESMachine() {
        // Corpo principal (carcaça do espectrômetro)
        const body = BABYLON.MeshBuilder.CreateBox(
            "oesBody", { width: 3.5, height: 2.0, depth: 2.5 }, this.scene
        );
        body.position = new BABYLON.Vector3(-1.5, 1.95, -0.5);
        const bodyMat = new BABYLON.PBRMaterial("oesBodyMat", this.scene);
        bodyMat.albedoColor = new BABYLON.Color3(0.72, 0.72, 0.76);
        bodyMat.metallic = 0.4;
        bodyMat.roughness = 0.45;
        body.material = bodyMat;
        if (this._shadowGen) this._shadowGen.addShadowCaster(body);

        // Faixa azul decorativa no corpo
        const stripe = BABYLON.MeshBuilder.CreateBox(
            "oesStripe", { width: 3.52, height: 0.08, depth: 2.52 }, this.scene
        );
        stripe.position = new BABYLON.Vector3(-1.5, 2.5, -0.5);
        const sMat = new BABYLON.StandardMaterial("oesStripeMat", this.scene);
        sMat.diffuseColor = new BABYLON.Color3(0.1, 0.35, 0.7);
        sMat.emissiveColor = new BABYLON.Color3(0.05, 0.15, 0.4);
        stripe.material = sMat;

        // Tela do equipamento (display brilhante)
        const screen = BABYLON.MeshBuilder.CreatePlane(
            "oesScreen", { width: 1.4, height: 0.9 }, this.scene
        );
        screen.position = new BABYLON.Vector3(-1.5, 2.4, -1.76);
        screen.rotation.y = Math.PI;
        const screenMat = new BABYLON.StandardMaterial("screenMat", this.scene);
        screenMat.diffuseColor = new BABYLON.Color3(0.02, 0.10, 0.20);
        screenMat.emissiveColor = new BABYLON.Color3(0.05, 0.25, 0.45);
        screenMat.specularColor = new BABYLON.Color3(0, 0, 0);
        screen.material = screenMat;

        // LEDs indicadores
        this._createLEDs();

        // Câmara de análise (base escura do eletrodo)
        const chamber = BABYLON.MeshBuilder.CreateCylinder(
            "chamber", { diameter: 1.4, height: 0.4, tessellation: 32 }, this.scene
        );
        chamber.position = new BABYLON.Vector3(1.2, 1.15, 0);
        const chamberMat = new BABYLON.PBRMaterial("chamberMat", this.scene);
        chamberMat.albedoColor = new BABYLON.Color3(0.06, 0.06, 0.08);
        chamberMat.metallic = 0.9;
        chamberMat.roughness = 0.2;
        chamber.material = chamberMat;
        if (this._shadowGen) this._shadowGen.addShadowCaster(chamber);

        // Anel luminoso ao redor da câmara (guia visual)
        const ring = BABYLON.MeshBuilder.CreateTorus(
            "chamberRing",
            { diameter: 1.5, thickness: 0.03, tessellation: 64 },
            this.scene
        );
        ring.position = new BABYLON.Vector3(1.2, 1.36, 0);
        const ringMat = new BABYLON.StandardMaterial("ringMat", this.scene);
        ringMat.diffuseColor = new BABYLON.Color3(0.1, 0.5, 1.0);
        ringMat.emissiveColor = new BABYLON.Color3(0.1, 0.5, 1.0);
        ring.material = ringMat;

        this._createElectrode();

        // Cabos conectores
        const cable = BABYLON.MeshBuilder.CreateCylinder(
            "cable", { diameter: 0.12, height: 1.8, tessellation: 12 }, this.scene
        );
        cable.position = new BABYLON.Vector3(0.3, 1.5, -0.3);
        cable.rotation.z = -Math.PI / 4;
        const cableMat = new BABYLON.StandardMaterial("cableMat", this.scene);
        cableMat.diffuseColor = new BABYLON.Color3(0.03, 0.03, 0.03);
        cable.material = cableMat;

        // Segundo cabo
        const cable2 = cable.clone("cable2");
        cable2.position = new BABYLON.Vector3(0.0, 1.5, -0.1);
        cable2.rotation.z = -Math.PI / 3.5;
    },

    _createLEDs() {
        const ledColors = [
            new BABYLON.Color3(0.1, 1, 0.1),
            new BABYLON.Color3(1, 0.7, 0.1),
            new BABYLON.Color3(1, 0.1, 0.1)
        ];
        for (let i = 0; i < 3; i++) {
            const led = BABYLON.MeshBuilder.CreateSphere(
                "led" + i, { diameter: 0.08, segments: 12 }, this.scene
            );
            led.position = new BABYLON.Vector3(-2.6 + i * 0.18, 1.4, -1.76);
            const ledMat = new BABYLON.StandardMaterial("ledMat" + i, this.scene);
            ledMat.diffuseColor = ledColors[i];
            ledMat.emissiveColor = ledColors[i];
            led.material = ledMat;
        }
    },

    _createElectrode() {
        const electrode = BABYLON.MeshBuilder.CreateCylinder(
            "electrode",
            { diameterTop: 0.05, diameterBottom: 0.18, height: 0.5, tessellation: 16 },
            this.scene
        );
        electrode.position = new BABYLON.Vector3(1.2, 1.65, 0);

        const elMat = new BABYLON.PBRMaterial("electrodeMat", this.scene);
        elMat.albedoColor = new BABYLON.Color3(0.35, 0.35, 0.40);
        elMat.metallic = 1.0;
        elMat.roughness = 0.12;
        electrode.material = elMat;
        if (this._shadowGen) this._shadowGen.addShadowCaster(electrode);

        const holder = BABYLON.MeshBuilder.CreateBox(
            "holder", { width: 0.35, height: 0.35, depth: 0.35 }, this.scene
        );
        holder.position = new BABYLON.Vector3(1.2, 2.05, 0);
        holder.material = elMat;

        // Braço de suporte do eletrodo
        const arm = BABYLON.MeshBuilder.CreateBox(
            "arm", { width: 1.2, height: 0.1, depth: 0.1 }, this.scene
        );
        arm.position = new BABYLON.Vector3(0.3, 2.1, 0);
        arm.material = elMat;

        this.electrodeMesh = electrode;
    },

    _createSample(materialKey) {
        if (this.sampleMesh) {
            this.sampleMesh.dispose();
        }

        const sample = BABYLON.MeshBuilder.CreateCylinder(
            "sample",
            { diameter: 0.7, height: 0.25, tessellation: 32 },
            this.scene
        );
        sample.position = new BABYLON.Vector3(1.2, 1.42, 0);
        if (this._shadowGen) this._shadowGen.addShadowCaster(sample);

        this.applyMaterialToSample(materialKey);
        this.sampleMesh = sample;
    },

    applyMaterialToSample(materialKey) {
        const data = MATERIALS_DB[materialKey];
        if (!data) return;

        const mat = new BABYLON.PBRMaterial("sampleMat_" + materialKey, this.scene);
        mat.albedoColor = new BABYLON.Color3(
            data.bodyColor.r, data.bodyColor.g, data.bodyColor.b
        );
        mat.metallic = data.metallic;
        mat.roughness = data.roughness;

        if (this.sampleMesh) {
            this.sampleMesh.material = mat;
        } else {
            const sample = BABYLON.MeshBuilder.CreateCylinder(
                "sample",
                { diameter: 0.7, height: 0.25, tessellation: 32 },
                this.scene
            );
            sample.position = new BABYLON.Vector3(1.2, 1.42, 0);
            sample.material = mat;
            this.sampleMesh = sample;
        }
    },

    getSparkOrigin() {
        return new BABYLON.Vector3(1.2, 1.55, 0);
    }
};
