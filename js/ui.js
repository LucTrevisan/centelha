/* ============================================
   UI.JS
   Gerenciamento da interface: botões, sliders,
   indicadores e atualização de painéis.
   ============================================ */

const UI = {
    state: {
        material: "aco",
        sparkType: "estavel",
        energy: 50,
        voltage: 300,
        mode: "free"
    },

    init() {
        this._bindMaterialButtons();
        this._bindSliders();
        this._bindModeButtons();
        this._bindCameraButtons();
        this._bindFireButton();
        this._bindSparkType();
        this._updateIndicators();
        this._showInitialHelp();
    },

    /**
     * Botões de seleção de material.
     */
    _bindMaterialButtons() {
        document.querySelectorAll(".material-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                document.querySelectorAll(".material-btn")
                    .forEach(b => b.classList.remove("active"));
                btn.classList.add("active");

                this.state.material = btn.dataset.material;
                SceneBuilder.applyMaterialToSample(this.state.material);
                this._updateAnalysisHint();
            });
        });
    },

    /**
     * Sliders de energia e tensão.
     */
    _bindSliders() {
        const energySlider = document.getElementById("energySlider");
        const voltageSlider = document.getElementById("voltageSlider");

        energySlider.addEventListener("input", e => {
            this.state.energy = parseInt(e.target.value);
            document.getElementById("energyValue").textContent = this.state.energy;
            this._updateIndicators();
        });

        voltageSlider.addEventListener("input", e => {
            this.state.voltage = parseInt(e.target.value);
            document.getElementById("voltageValue").textContent = this.state.voltage;
            this._updateIndicators();
        });
    },

    /**
     * Seletor de tipo de centelha.
     */
    _bindSparkType() {
        document.getElementById("sparkType").addEventListener("change", e => {
            this.state.sparkType = e.target.value;
            this._updateIndicators();
        });
    },

    /**
     * Botões de modo (livre / desafio).
     */
    _bindModeButtons() {
        document.getElementById("modeFree").addEventListener("click", () => {
            this.setMode("free");
        });
        document.getElementById("modeChallenge").addEventListener("click", () => {
            this.setMode("challenge");
        });
    },

    setMode(mode) {
        this.state.mode = mode;
        document.getElementById("modeFree").classList.toggle("active", mode === "free");
        document.getElementById("modeChallenge").classList.toggle("active", mode === "challenge");

        const materialSection = document.getElementById("materialSection");

        if (mode === "challenge") {
            materialSection.style.opacity = "0.4";
            materialSection.style.pointerEvents = "none";
            ChallengeMode.enter();
        } else {
            materialSection.style.opacity = "1";
            materialSection.style.pointerEvents = "auto";
            if (ChallengeMode.active) ChallengeMode.exit();
        }
    },

    /**
     * Botões de câmera.
     */
    _bindCameraButtons() {
        const canvas = document.getElementById("renderCanvas");
        const buttons = {
            camFree: "free",
            camTop: "top",
            camClose: "close"
        };
        Object.entries(buttons).forEach(([id, name]) => {
            document.getElementById(id).addEventListener("click", () => {
                document.querySelectorAll(".cam-btn")
                    .forEach(b => b.classList.remove("active"));
                document.getElementById(id).classList.add("active");
                SceneBuilder.setCamera(name, canvas);
            });
        });
    },

    /**
     * Botão de disparo.
     */
    _bindFireButton() {
        const btn = document.getElementById("fireBtn");
        btn.addEventListener("click", () => {
            if (this.state.mode === "challenge") return;
            this.fireSpark();
        });
    },

    /**
     * Executa uma análise completa.
     */
    fireSpark() {
        const btn = document.getElementById("fireBtn");
        btn.disabled = true;
        btn.textContent = "⚡ ANALISANDO...";

        const tooltip = document.getElementById("helpTooltip");
        tooltip.classList.add("hidden");

        const duration = SparkSystem.fire(
            this.state.material,
            this.state.sparkType,
            this.state.energy,
            this.state.voltage
        );

        // Mostra espectro
        SpectrumDisplay.showSpectrum(this.state.material, this.state.sparkType);

        // Atualiza painel de análise
        this._updateAnalysisResult();

        // Reabilita botão
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = "⚡ DISPARAR CENTELHA";
        }, duration + 200);
    },

    /**
     * Atualiza barras de indicadores de intensidade/estabilidade.
     */
    _updateIndicators() {
        const typeMod = SPARK_TYPE_MODIFIERS[this.state.sparkType];

        // Intensidade ~ energia × tensão × modificador
        const intensity = Math.min(100,
            (this.state.energy * 0.5 +
             this.state.voltage / 600 * 50) * typeMod.intensityMul
        );
        document.getElementById("intensityBar").style.width = intensity + "%";

        // Estabilidade depende inversamente de flicker e contaminação
        let stability = 100 - typeMod.flicker * 100;
        if (typeMod.contamination) stability -= 20;
        if (this.state.sparkType === "baixa") stability -= 15;
        stability = Math.max(0, Math.min(100, stability));
        document.getElementById("stabilityBar").style.width = stability + "%";
    },

    /**
     * Atualiza dica de análise (antes do disparo).
     */
    _updateAnalysisHint() {
        const data = MATERIALS_DB[this.state.material];
        document.getElementById("analysisResult").innerHTML =
            `<strong>${data.name}</strong> selecionado.<br>` +
            `<small style="color:#8a96a8">${data.description}</small><br>` +
            `<em style="color:#5fb3f5">▶ Clique em DISPARAR para analisar.</em>`;
    },

    /**
     * Atualiza resultado completo da análise (após disparo).
     */
    _updateAnalysisResult() {
        const data = MATERIALS_DB[this.state.material];
        const typeMod = SPARK_TYPE_MODIFIERS[this.state.sparkType];

        // Lista composição química
        const composition = Object.entries(data.composition)
            .sort((a, b) => b[1] - a[1])
            .map(([el, pct]) => `<span class="element">${el}: ${pct.toFixed(2)}%</span>`)
            .join(" ");

        document.getElementById("analysisResult").innerHTML =
            `<strong style="color:#ffc832">${data.name}</strong><br>` +
            `<small style="color:#8a96a8">Centelha: ${typeMod.label}</small><br>` +
            `<div style="margin-top:6px"><strong>Composição:</strong><br>${composition}</div>` +
            `<div style="margin-top:6px;font-size:0.8em;color:#8a96a8">` +
            `${typeMod.description}</div>`;

        document.getElementById("spectrumLabel").textContent =
            `${data.name} - ${typeMod.label} (${this.state.energy}% / ${this.state.voltage}V)`;
    },

    /**
     * Mostra dica inicial e some após alguns segundos.
     */
    _showInitialHelp() {
        setTimeout(() => {
            document.getElementById("helpTooltip").classList.add("hidden");
        }, 8000);
        // Inicializa dica de análise
        this._updateAnalysisHint();
    }
};
