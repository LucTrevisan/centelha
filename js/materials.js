/* ============================================
   MATERIALS.JS
   Banco de dados dos materiais metálicos:
   propriedades visuais, espectro e composição.
   ============================================ */

const MATERIALS_DB = {
    aco: {
        name: "Aço Carbono",
        description: "Liga ferro-carbono. Centelhas amarelo-alaranjadas com ramificações características devido ao carbono.",
        // Cor base do corpo de prova
        bodyColor: { r: 0.45, g: 0.45, b: 0.48 },
        metallic: 0.85,
        roughness: 0.35,
        // Cores das partículas (centelha)
        sparkColors: [
            { r: 1.0, g: 0.85, b: 0.20, a: 1.0 }, // amarelo
            { r: 1.0, g: 0.55, b: 0.10, a: 1.0 }, // laranja
            { r: 1.0, g: 0.35, b: 0.05, a: 1.0 }  // laranja escuro
        ],
        // Características da centelha
        sparkBehavior: {
            branching: 0.85,    // ramificação alta
            intensity: 1.0,
            speed: 8.0,
            count: 350,
            life: 1.2
        },
        // Composição química (% aproximada)
        composition: {
            "Fe": 98.2,
            "C":  0.45,
            "Mn": 0.80,
            "Si": 0.30,
            "P":  0.04,
            "S":  0.05,
            "Cr": 0.16
        },
        // Linhas espectrais principais (nm) e intensidade relativa
        spectralLines: [
            { wavelength: 248.3, intensity: 0.85, element: "Fe" },
            { wavelength: 259.9, intensity: 0.95, element: "Fe" },
            { wavelength: 274.6, intensity: 0.70, element: "Fe" },
            { wavelength: 357.9, intensity: 0.60, element: "Cr" },
            { wavelength: 372.0, intensity: 0.90, element: "Fe" },
            { wavelength: 403.1, intensity: 0.55, element: "Mn" },
            { wavelength: 425.4, intensity: 0.45, element: "Cr" },
            { wavelength: 588.9, intensity: 0.30, element: "Na" },
            { wavelength: 656.3, intensity: 0.40, element: "C"  }
        ]
    },

    aluminio: {
        name: "Alumínio",
        description: "Metal leve. Centelhas claras, esbranquiçadas, menos intensas e com ramificação baixa.",
        bodyColor: { r: 0.78, g: 0.80, b: 0.82 },
        metallic: 0.92,
        roughness: 0.20,
        sparkColors: [
            { r: 1.0, g: 1.0, b: 1.0, a: 1.0 },   // branco
            { r: 0.92, g: 0.96, b: 1.0, a: 1.0 }, // branco azulado
            { r: 0.85, g: 0.90, b: 1.0, a: 1.0 }  // azul claro
        ],
        sparkBehavior: {
            branching: 0.20,
            intensity: 0.6,
            speed: 6.0,
            count: 180,
            life: 0.8
        },
        composition: {
            "Al": 99.0,
            "Si": 0.45,
            "Fe": 0.35,
            "Cu": 0.05,
            "Mg": 0.10,
            "Zn": 0.05
        },
        spectralLines: [
            { wavelength: 308.2, intensity: 0.90, element: "Al" },
            { wavelength: 309.3, intensity: 0.95, element: "Al" },
            { wavelength: 394.4, intensity: 0.85, element: "Al" },
            { wavelength: 396.2, intensity: 0.92, element: "Al" },
            { wavelength: 466.3, intensity: 0.40, element: "Al" },
            { wavelength: 669.6, intensity: 0.30, element: "Al" },
            { wavelength: 251.6, intensity: 0.35, element: "Si" }
        ]
    },

    cobre: {
        name: "Cobre",
        description: "Metal vermelho-alaranjado. Centelhas com tonalidade esverdeada característica.",
        bodyColor: { r: 0.72, g: 0.45, b: 0.20 },
        metallic: 0.95,
        roughness: 0.25,
        sparkColors: [
            { r: 0.20, g: 1.0, b: 0.40, a: 1.0 }, // verde
            { r: 0.40, g: 1.0, b: 0.55, a: 1.0 }, // verde claro
            { r: 0.10, g: 0.90, b: 0.30, a: 1.0 } // verde escuro
        ],
        sparkBehavior: {
            branching: 0.30,
            intensity: 0.85,
            speed: 7.0,
            count: 250,
            life: 1.0
        },
        composition: {
            "Cu": 99.5,
            "Sn": 0.20,
            "Zn": 0.10,
            "Pb": 0.05,
            "Fe": 0.10,
            "Ni": 0.05
        },
        spectralLines: [
            { wavelength: 324.7, intensity: 0.95, element: "Cu" },
            { wavelength: 327.4, intensity: 0.90, element: "Cu" },
            { wavelength: 510.6, intensity: 0.80, element: "Cu" },
            { wavelength: 515.3, intensity: 0.75, element: "Cu" },
            { wavelength: 521.8, intensity: 0.85, element: "Cu" },
            { wavelength: 578.2, intensity: 0.70, element: "Cu" }
        ]
    },

    latao: {
        name: "Latão",
        description: "Liga cobre-zinco. Mistura de tons verde (cobre) e amarelo (zinco) na centelha.",
        bodyColor: { r: 0.77, g: 0.63, b: 0.16 },
        metallic: 0.90,
        roughness: 0.30,
        sparkColors: [
            { r: 0.30, g: 1.0, b: 0.50, a: 1.0 }, // verde (Cu)
            { r: 1.0, g: 0.95, b: 0.40, a: 1.0 }, // amarelo (Zn)
            { r: 0.70, g: 0.95, b: 0.30, a: 1.0 }, // verde-amarelado
            { r: 1.0, g: 0.80, b: 0.20, a: 1.0 }  // amarelo dourado
        ],
        sparkBehavior: {
            branching: 0.55,
            intensity: 0.90,
            speed: 7.5,
            count: 300,
            life: 1.1
        },
        composition: {
            "Cu": 65.0,
            "Zn": 33.5,
            "Pb": 0.80,
            "Fe": 0.20,
            "Sn": 0.30,
            "Ni": 0.20
        },
        spectralLines: [
            { wavelength: 324.7, intensity: 0.90, element: "Cu" },
            { wavelength: 327.4, intensity: 0.85, element: "Cu" },
            { wavelength: 334.5, intensity: 0.85, element: "Zn" },
            { wavelength: 472.2, intensity: 0.75, element: "Zn" },
            { wavelength: 481.0, intensity: 0.80, element: "Zn" },
            { wavelength: 510.6, intensity: 0.70, element: "Cu" },
            { wavelength: 521.8, intensity: 0.75, element: "Cu" },
            { wavelength: 636.2, intensity: 0.40, element: "Zn" }
        ]
    }
};

/**
 * Modificadores aplicados conforme o tipo de centelha selecionado.
 * Cada modificador altera comportamento e visual do sistema de partículas.
 */
const SPARK_TYPE_MODIFIERS = {
    estavel: {
        label: "Estável",
        intensityMul: 1.0,
        countMul: 1.0,
        lifeMul: 1.0,
        flicker: 0.0,
        contamination: false,
        description: "Centelha normal e regular."
    },
    baixa: {
        label: "Baixa Energia",
        intensityMul: 0.4,
        countMul: 0.5,
        lifeMul: 0.6,
        flicker: 0.1,
        contamination: false,
        description: "Faíscas curtas e fracas - energia insuficiente."
    },
    alta: {
        label: "Alta Energia",
        intensityMul: 1.6,
        countMul: 1.8,
        lifeMul: 1.4,
        flicker: 0.0,
        contamination: false,
        description: "Faíscas intensas e brilhantes."
    },
    instavel: {
        label: "Instável",
        intensityMul: 1.0,
        countMul: 0.8,
        lifeMul: 0.7,
        flicker: 0.6,
        contamination: false,
        description: "Centelha intermitente e irregular."
    },
    contaminada: {
        label: "Contaminada",
        intensityMul: 1.1,
        countMul: 1.0,
        lifeMul: 1.0,
        flicker: 0.15,
        contamination: true,
        description: "Mistura de cores indica contaminação ou liga incorreta."
    }
};

// Cores de contaminação (adicionadas quando o tipo é "contaminada")
const CONTAMINATION_COLORS = [
    { r: 1.0, g: 0.20, b: 0.80, a: 1.0 }, // rosa
    { r: 0.50, g: 0.20, b: 1.0, a: 1.0 }, // roxo
    { r: 1.0, g: 0.10, b: 0.10, a: 1.0 }  // vermelho
];
