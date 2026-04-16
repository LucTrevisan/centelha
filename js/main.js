/* ============================================
   MAIN.JS
   Ponto de entrada da aplicação. Inicializa
   todos os módulos quando o DOM está pronto.
   ============================================ */

window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("renderCanvas");

    if (!BABYLON.Engine.isSupported()) {
        alert("Seu navegador não suporta WebGL. Use um navegador moderno (Chrome, Firefox, Edge).");
        return;
    }

    // Inicializa cena 3D
    SceneBuilder.init(canvas);

    // Inicializa sistema de partículas (faíscas)
    SparkSystem.init(SceneBuilder.scene);

    // Inicializa display do espectro
    SpectrumDisplay.init("spectrumCanvas");

    // Inicializa modo desafio
    ChallengeMode.init();

    // Inicializa interface
    UI.init();

    // Esconde tela de carregamento
    setTimeout(() => {
        document.getElementById("loadingScreen").classList.add("hidden");
    }, 800);

    // ----- Suporte VR opcional (Meta Quest/WebXR) -----
    SceneBuilder.scene.createDefaultXRExperienceAsync({
        floorMeshes: [SceneBuilder.scene.getMeshByName("ground")]
    }).then(xr => {
        console.log("XR/VR pronto. Compatível com Meta Quest via WebXR.");
    }).catch(err => {
        console.log("WebXR não disponível neste dispositivo (opcional).");
    });

    // Atalhos de teclado
    window.addEventListener("keydown", (e) => {
        if (e.key === " " || e.key === "Enter") {
            if (UI.state.mode === "free") {
                e.preventDefault();
                UI.fireSpark();
            }
        }
    });

    console.log("✅ Simulador OES inicializado com sucesso!");
});
