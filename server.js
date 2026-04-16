/* ============================================
   SERVER.JS
   Servidor local HTTPS para servir a aplicação
   ao Meta Quest (WebXR exige HTTPS).
   Uso: node server.js
   ============================================ */

const https = require("https");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const PORT_HTTPS = 8443;
const PORT_HTTP = 8080;
const ROOT = __dirname;

const MIME = {
    ".html": "text/html",
    ".css":  "text/css",
    ".js":   "application/javascript",
    ".json": "application/json",
    ".png":  "image/png",
    ".jpg":  "image/jpeg",
    ".svg":  "image/svg+xml",
    ".ico":  "image/x-icon"
};

function serveFile(req, res) {
    let urlPath = decodeURIComponent(req.url.split("?")[0]);
    if (urlPath === "/") urlPath = "/index.html";

    const filePath = path.join(ROOT, urlPath);

    // Proteção básica contra path traversal
    if (!filePath.startsWith(ROOT)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { "Content-Type": "text/plain" });
            res.end("404 - " + urlPath + " não encontrado");
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const type = MIME[ext] || "application/octet-stream";
        res.writeHead(200, {
            "Content-Type": type,
            "Cache-Control": "no-cache",
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp"
        });
        res.end(data);
    });
}

// Verifica/gera certificado autoassinado
const certDir = path.join(ROOT, "cert");
const keyPath = path.join(certDir, "key.pem");
const certPath = path.join(certDir, "cert.pem");

if (!fs.existsSync(certDir)) {
    fs.mkdirSync(certDir);
}

if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.log("⚙️  Gerando certificado SSL autoassinado...");
    try {
        execSync(
            `openssl req -x509 -newkey rsa:2048 -nodes -sha256 ` +
            `-keyout "${keyPath}" -out "${certPath}" -days 365 ` +
            `-subj "/CN=localhost"`,
            { stdio: "inherit" }
        );
    } catch (e) {
        console.error("\n❌ OpenSSL não encontrado. Opções:");
        console.error("  1. Instale OpenSSL");
        console.error("  2. Use o servidor HTTP (sem VR no Quest):");
        console.error("     - Acesse http://SEU_IP:" + PORT_HTTP);
        console.error("  3. Use 'npx http-server -S -C cert.pem -K key.pem'\n");
    }
}

// Lista IPs da rede local
function getLocalIPs() {
    const os = require("os");
    const ifaces = os.networkInterfaces();
    const ips = [];
    Object.values(ifaces).forEach(arr => {
        arr.forEach(addr => {
            if (addr.family === "IPv4" && !addr.internal) {
                ips.push(addr.address);
            }
        });
    });
    return ips;
}

// Servidor HTTP (fallback / desktop)
http.createServer(serveFile).listen(PORT_HTTP, () => {
    console.log(`\n🌐 HTTP rodando em http://localhost:${PORT_HTTP}`);
});

// Servidor HTTPS (necessário para WebXR no Quest)
if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    const options = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath)
    };

    https.createServer(options, serveFile).listen(PORT_HTTPS, () => {
        console.log(`\n🔐 HTTPS rodando em https://localhost:${PORT_HTTPS}`);
        console.log("\n📱 Para acessar do Meta Quest:");
        console.log("  1. Conecte o Quest na MESMA rede WiFi");
        console.log("  2. Abra o navegador do Quest e acesse:\n");
        getLocalIPs().forEach(ip => {
            console.log(`     ➤ https://${ip}:${PORT_HTTPS}/vr.html`);
        });
        console.log("\n  3. Aceite o aviso de segurança (cert autoassinado)");
        console.log("  4. Clique em 'Entrar em VR'\n");
    });
} else {
    console.log("\n⚠️  Sem HTTPS. Use a versão desktop em /index.html ou /vr.html localmente.");
}
