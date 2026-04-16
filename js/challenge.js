/* ============================================
   CHALLENGE.JS
   Modo desafio: aluno identifica o material a
   partir da observação visual da centelha.
   ============================================ */

const ChallengeMode = {
    active: false,
    currentMaterial: null,
    score: { correct: 0, wrong: 0, points: 0 },
    answered: false,

    init() {
        document.getElementById("nextChallengeBtn")
            .addEventListener("click", () => this.nextChallenge());

        document.getElementById("closeChallengeBtn")
            .addEventListener("click", () => this.exit());
    },

    /**
     * Entra no modo desafio.
     */
    enter() {
        this.active = true;
        document.getElementById("challengeModal").classList.remove("hidden");
        this.nextChallenge();
    },

    /**
     * Sai do modo desafio.
     */
    exit() {
        this.active = false;
        document.getElementById("challengeModal").classList.add("hidden");
        // Volta para modo livre
        UI.setMode("free");
    },

    /**
     * Apresenta um novo desafio: sorteia material e parâmetros.
     */
    nextChallenge() {
        const materials = Object.keys(MATERIALS_DB);
        this.currentMaterial = materials[Math.floor(Math.random() * materials.length)];
        this.answered = false;

        // Sorteia parâmetros aleatórios
        const sparkTypes = ["estavel", "alta"];
        const sparkType = sparkTypes[Math.floor(Math.random() * sparkTypes.length)];
        const energy = 50 + Math.floor(Math.random() * 50);
        const voltage = 250 + Math.floor(Math.random() * 250);

        // Esconde feedback anterior
        const feedback = document.getElementById("challengeFeedback");
        feedback.classList.add("hidden");
        feedback.classList.remove("success", "error");

        document.getElementById("nextChallengeBtn").classList.add("hidden");

        // Atualiza texto
        document.getElementById("challengeText").innerHTML =
            "🔍 <strong>Observe a centelha</strong> e identifique o material analisado!<br>" +
            "<small>Dica: preste atenção na cor, intensidade e padrão das faíscas.</small>";

        // Renderiza opções (com nomes embaralhados)
        const optionsDiv = document.getElementById("challengeOptions");
        optionsDiv.innerHTML = "";

        const shuffled = [...materials].sort(() => Math.random() - 0.5);
        shuffled.forEach(key => {
            const btn = document.createElement("button");
            btn.textContent = MATERIALS_DB[key].name;
            btn.dataset.material = key;
            btn.addEventListener("click", () => this.checkAnswer(key, btn));
            optionsDiv.appendChild(btn);
        });

        // Aguarda para o aluno ler, depois dispara automaticamente
        setTimeout(() => {
            // Posiciona amostra com material correto, mas não revela na UI
            SceneBuilder.applyMaterialToSample(this.currentMaterial);
            SparkSystem.fire(this.currentMaterial, sparkType, energy, voltage);
            SpectrumDisplay.showSpectrum(this.currentMaterial, sparkType);
            // Atualiza label do espectro de forma neutra
            document.getElementById("spectrumLabel").textContent = "Espectro do desafio";
        }, 400);
    },

    /**
     * Avalia a resposta do aluno.
     */
    checkAnswer(chosenKey, btnElement) {
        if (this.answered) return;
        this.answered = true;

        const isCorrect = chosenKey === this.currentMaterial;
        const correctName = MATERIALS_DB[this.currentMaterial].name;
        const correctData = MATERIALS_DB[this.currentMaterial];

        // Marca botões
        const allBtns = document.querySelectorAll("#challengeOptions button");
        allBtns.forEach(b => {
            b.disabled = true;
            if (b.dataset.material === this.currentMaterial) {
                b.classList.add("correct");
            } else if (b === btnElement && !isCorrect) {
                b.classList.add("wrong");
            }
        });

        // Atualiza pontuação
        if (isCorrect) {
            this.score.correct++;
            this.score.points += 10;
        } else {
            this.score.wrong++;
            this.score.points = Math.max(0, this.score.points - 3);
        }
        this._updateScore();

        // Feedback
        const feedback = document.getElementById("challengeFeedback");
        feedback.classList.remove("hidden");
        if (isCorrect) {
            feedback.classList.add("success");
            feedback.innerHTML =
                `✅ <strong>Correto!</strong> Era ${correctName}.<br>` +
                `<small>${correctData.description}</small>`;
        } else {
            feedback.classList.add("error");
            feedback.innerHTML =
                `❌ <strong>Incorreto.</strong> A resposta correta era <em>${correctName}</em>.<br>` +
                `<small>${correctData.description}</small>`;
        }

        // Mostra botão de próximo
        document.getElementById("nextChallengeBtn").classList.remove("hidden");
    },

    _updateScore() {
        document.getElementById("scoreCorrect").textContent = this.score.correct;
        document.getElementById("scoreWrong").textContent = this.score.wrong;
        document.getElementById("scorePoints").textContent = this.score.points;
    }
};
