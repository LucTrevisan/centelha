/* ============================================
   SPECTRUM.JS
   Renderiza o gráfico do espectro de emissão
   óptica em tempo real (canvas 2D).
   ============================================ */

const SpectrumDisplay = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,
    currentLines: [],
    currentMaterial: null,
    animationId: null,
    animProgress: 0,
    isAnimating: false,

    // Faixa de comprimento de onda (visível ampliado)
    minWavelength: 200,
    maxWavelength: 800,

    init(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext("2d");
        this._resize();
        window.addEventListener("resize", () => this._resize());
        this._drawEmpty();
    },

    _resize() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.width = rect.width;
        this.height = rect.height;
        if (this.currentLines.length === 0) {
            this._drawEmpty();
        } else {
            this._drawSpectrum(this.currentLines, 1.0);
        }
    },

    /**
     * Converte comprimento de onda (nm) em cor RGB visível aproximada.
     */
    _wavelengthToRGB(nm) {
        let r = 0, g = 0, b = 0;

        if (nm < 380) {
            // UV: roxo
            r = 0.5; g = 0; b = 1;
        } else if (nm < 440) {
            r = -(nm - 440) / (440 - 380);
            g = 0;
            b = 1;
        } else if (nm < 490) {
            r = 0;
            g = (nm - 440) / (490 - 440);
            b = 1;
        } else if (nm < 510) {
            r = 0;
            g = 1;
            b = -(nm - 510) / (510 - 490);
        } else if (nm < 580) {
            r = (nm - 510) / (580 - 510);
            g = 1;
            b = 0;
        } else if (nm < 645) {
            r = 1;
            g = -(nm - 645) / (645 - 580);
            b = 0;
        } else if (nm <= 780) {
            r = 1; g = 0; b = 0;
        } else {
            // IR: vermelho escuro
            r = 0.6; g = 0; b = 0;
        }

        // Atenuação nas bordas
        let factor = 1.0;
        if (nm < 420) factor = 0.3 + 0.7 * (nm - 380) / 40;
        else if (nm > 700) factor = 0.3 + 0.7 * (780 - nm) / 80;

        return {
            r: Math.round(r * factor * 255),
            g: Math.round(g * factor * 255),
            b: Math.round(b * factor * 255)
        };
    },

    _wavelengthToX(nm) {
        return ((nm - this.minWavelength) /
                (this.maxWavelength - this.minWavelength)) * this.width;
    },

    /**
     * Desenha estado vazio (apenas grade).
     */
    _drawEmpty() {
        const ctx = this.ctx;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, this.width, this.height);
        this._drawGrid();

        ctx.fillStyle = "#445";
        ctx.font = "italic 13px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText(
            "Aguardando análise espectral...",
            this.width / 2, this.height / 2
        );
    },

    /**
     * Desenha grade de fundo e eixos.
     */
    _drawGrid() {
        const ctx = this.ctx;
        ctx.strokeStyle = "rgba(80, 100, 130, 0.25)";
        ctx.lineWidth = 1;

        // Grade vertical (cada 50nm)
        for (let nm = this.minWavelength; nm <= this.maxWavelength; nm += 50) {
            const x = this._wavelengthToX(nm);
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, this.height);
            ctx.stroke();
        }

        // Grade horizontal (intensidade)
        for (let i = 1; i < 4; i++) {
            const y = (this.height / 4) * i;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(this.width, y);
            ctx.stroke();
        }

        // Faixa do espectro visível (gradiente sutil no topo)
        const grad = ctx.createLinearGradient(0, 0, this.width, 0);
        for (let nm = 400; nm <= 700; nm += 30) {
            const c = this._wavelengthToRGB(nm);
            const stop = (nm - this.minWavelength) /
                         (this.maxWavelength - this.minWavelength);
            grad.addColorStop(stop, `rgba(${c.r},${c.g},${c.b},0.5)`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, 6);
    },

    /**
     * Desenha o espectro com todas as linhas.
     */
    _drawSpectrum(lines, progress = 1.0) {
        const ctx = this.ctx;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, this.width, this.height);
        this._drawGrid();

        // Linha base do contínuo (ruído de fundo)
        ctx.strokeStyle = "rgba(120, 140, 180, 0.3)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < this.width; x += 2) {
            const noise = Math.random() * 5 + 3;
            ctx.lineTo(x, this.height - noise);
        }
        ctx.stroke();

        // Linhas espectrais
        lines.forEach(line => {
            const x = this._wavelengthToX(line.wavelength);
            if (x < 0 || x > this.width) return;

            const intensityPx = line.intensity * (this.height - 30) * progress;
            const color = this._wavelengthToRGB(line.wavelength);

            // Brilho/glow
            const gradient = ctx.createLinearGradient(
                x - 6, 0, x + 6, 0
            );
            gradient.addColorStop(0, `rgba(${color.r},${color.g},${color.b},0)`);
            gradient.addColorStop(0.5, `rgba(${color.r},${color.g},${color.b},0.4)`);
            gradient.addColorStop(1, `rgba(${color.r},${color.g},${color.b},0)`);
            ctx.fillStyle = gradient;
            ctx.fillRect(x - 6, this.height - intensityPx, 12, intensityPx);

            // Linha central nítida
            ctx.strokeStyle = `rgb(${color.r},${color.g},${color.b})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x, this.height);
            ctx.lineTo(x, this.height - intensityPx);
            ctx.stroke();

            // Rótulo do elemento (apenas linhas fortes)
            if (line.intensity > 0.6 && progress > 0.5) {
                ctx.fillStyle = `rgba(255,255,255,${progress})`;
                ctx.font = "bold 10px Segoe UI";
                ctx.textAlign = "center";
                ctx.fillText(
                    line.element,
                    x, this.height - intensityPx - 6
                );
                ctx.fillStyle = "rgba(180,200,220,0.7)";
                ctx.font = "9px Segoe UI";
                ctx.fillText(
                    line.wavelength.toFixed(1),
                    x, this.height - intensityPx - 18
                );
            }
        });
    },

    /**
     * Anima a aparição do espectro (efeito de varredura).
     */
    showSpectrum(materialKey, sparkType) {
        const material = MATERIALS_DB[materialKey];
        if (!material) return;

        // Modula a intensidade conforme o tipo de centelha
        const typeMod = SPARK_TYPE_MODIFIERS[sparkType] || SPARK_TYPE_MODIFIERS.estavel;
        const intensityMul = typeMod.intensityMul;

        let lines = material.spectralLines.map(l => ({
            ...l,
            intensity: Math.min(1.0, l.intensity * intensityMul *
                (0.85 + Math.random() * 0.3))
        }));

        // Adiciona linhas espúrias se contaminada
        if (typeMod.contamination) {
            const contam = [
                { wavelength: 589.0, intensity: 0.7, element: "Na" },
                { wavelength: 766.5, intensity: 0.5, element: "K" },
                { wavelength: 422.7, intensity: 0.4, element: "Ca" }
            ];
            lines = lines.concat(contam);
        }

        this.currentLines = lines;
        this.currentMaterial = materialKey;
        this.animProgress = 0;
        this.isAnimating = true;

        // Loop de animação
        const animate = () => {
            this.animProgress += 0.04;
            if (this.animProgress >= 1.0) {
                this.animProgress = 1.0;
                this.isAnimating = false;
            }
            this._drawSpectrum(this.currentLines, this.animProgress);
            if (this.isAnimating) {
                this.animationId = requestAnimationFrame(animate);
            }
        };
        animate();
    },

    /**
     * Limpa o espectro.
     */
    clear() {
        this.currentLines = [];
        this.currentMaterial = null;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.isAnimating = false;
        this._drawEmpty();
    }
};
