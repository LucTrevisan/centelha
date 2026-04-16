# ⚡ OES VR Lab - Simulador de Espectrometria por Centelha

Aplicação educacional 3D/VR para simular Espectrometria de Emissão Óptica por Centelha (OES) usando **Babylon.js** + **WebXR**. Compatível com **Meta Quest 2/3/Pro**.

## 📁 Arquivos

| Arquivo | Descrição |
|---------|-----------|
| `index.html` | Versão Desktop (mouse + teclado) |
| `vr.html` | Versão VR (Meta Quest via WebXR) |
| `server.js` | Servidor local HTTPS para acesso do Quest |
| `js/materials.js` | Banco de dados dos materiais |
| `js/vr-app.js` | Aplicação completa VR |

## 🚀 Como rodar no Meta Quest

### Pré-requisitos

- **Node.js** instalado (https://nodejs.org)
- **OpenSSL** instalado (no Windows: vem com Git Bash)
- Meta Quest 2, 3 ou Pro
- PC e Quest na **mesma rede WiFi**

### Passo a passo

**1. Inicie o servidor HTTPS no PC:**

```bash
cd "c:\Users\Administrator\Desktop\Centelha"
node server.js
```

O servidor irá:
- Gerar um certificado SSL autoassinado em `./cert/`
- Listar os IPs da sua rede local
- Subir HTTPS na porta `8443` e HTTP na `8080`

Saída esperada:
```
🔐 HTTPS rodando em https://localhost:8443

📱 Para acessar do Meta Quest:
   ➤ https://192.168.1.100:8443/vr.html
```

**2. No Meta Quest:**

1. Coloque o headset
2. Abra o **Meta Browser** (navegador nativo)
3. Digite o endereço HTTPS exibido (ex: `https://192.168.1.100:8443/vr.html`)
4. Aceite o aviso de "conexão não privada" (cert autoassinado é normal)
5. Clique em **"🥽 Entrar em VR"**
6. Confirme a permissão de VR

## 🎮 Controles VR (Meta Quest)

| Ação | Controle |
|------|----------|
| Apontar e selecionar | Mire com o controlador + **Trigger** |
| Pegar amostra | Aponte para a amostra metálica + Trigger |
| Disparar centelha | Aponte para o botão **DISPARAR** + Trigger |
| Ajustar energia | Botões **+ / − Energia** |
| Mover-se | **Thumbstick esquerdo** (teleporte ou caminhar) |
| Girar | **Thumbstick direito** |
| Trocar modo (livre/desafio) | Botão **A** ou **X** |
| Reset de posição | Botão **B** ou **Y** |

## 🧪 Materiais disponíveis

- **Aço Carbono** — centelhas amarelo-alaranjadas com ramificações
- **Alumínio** — centelhas brancas/azuladas, menos intensas
- **Cobre** — centelhas esverdeadas
- **Latão** — mistura de verde (Cu) + amarelo (Zn)

## 🎓 Modos

- **Livre** — selecione o material, ajuste parâmetros, dispare e analise
- **Desafio** — observe uma centelha aleatória e identifique o material (com pontuação)

## 🖥️ Versão Desktop (sem VR)

Abra diretamente no navegador:
- `index.html` — interface 2D completa com painel lateral
- Ou `vr.html` em desktop → clica em "Visualizar (Desktop)"

## ⚙️ Tecnologias

- **Babylon.js 6+** — engine 3D
- **WebXR** — VR no navegador
- **Babylon GUI** — painéis 3D imersivos
- **Particle System** — simulação de faíscas
- **GlowLayer** — brilho/bloom das centelhas
- **PBR Materials** — materiais físicos realistas

## 🔧 Troubleshooting

**"WebXR não detectado" no Quest:**
- Confirme que está usando **HTTPS** (não HTTP)
- Aceite o aviso de certificado
- Verifique se o navegador é o Meta Browser (não Wolvic)

**Certificado: "conexão não segura":**
- Normal! Cert autoassinado. Clique em "Avançado" → "Continuar"

**Performance baixa no Quest:**
- A aplicação foi otimizada (~2000 partículas máx)
- Quest 2 deve rodar a 72-90 FPS
- Quest 3 a 90-120 FPS

**Sem OpenSSL:**
- Use o **Git Bash** (já vem com OpenSSL)
- Ou instale: https://slproweb.com/products/Win32OpenSSL.html
- Alternativa: `npx http-server -S` (gere certs antes)

## 📚 Foco pedagógico

A aplicação permite que o aluno:
1. **Visualize** diferentes tipos de centelha em 3D imersivo
2. **Compare** padrões visuais de cada material
3. **Associe** características (cor, intensidade, ramificação) com composição
4. **Pratique** identificação no modo desafio com feedback imediato
