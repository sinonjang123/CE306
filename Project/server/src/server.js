// จุดเริ่มต้นเซิร์ฟเวอร์: npm start (HTTP) หรือ npm run start:https (HTTPS + redirect)
const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const config = require("./config");
const { createStore } = require("./db/store");
const { createRepositories } = require("./db/repositories");
const { seed } = require("./db/seed");
const { createApp } = require("./app");

async function main() {
  const store = createStore(config.dataFile);
  const repos = createRepositories(store);
  if (store.isEmpty()) {
    console.log("ยังไม่มีข้อมูล — สร้างข้อมูลตัวอย่าง...");
    await seed(repos);
  }
  const app = createApp(repos);
  const useHttps = process.argv.includes("--https") || process.env.HTTPS === "1";

  if (!useHttps) {
    http.createServer(app).listen(config.port, () => {
      console.log(`StudentFinance พร้อมใช้งานที่ http://localhost:${config.port}`);
    });
    return;
  }

  // HTTPS ด้วยใบรับรองแบบ self-signed (สร้างครั้งแรกแล้วเก็บไว้)
  const certFile = path.join(config.dataDir, "cert.pem");
  const keyFile = path.join(config.dataDir, "key.pem");
  if (!fs.existsSync(certFile) || !fs.existsSync(keyFile)) {
    const selfsigned = require("selfsigned");
    const pems = selfsigned.generate([{ name: "commonName", value: "localhost" }], {
      days: 365,
      keySize: 2048,
      algorithm: "sha256",
      extensions: [{ name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }, { type: 7, ip: "127.0.0.1" }] }],
    });
    fs.mkdirSync(config.dataDir, { recursive: true });
    fs.writeFileSync(certFile, pems.cert);
    fs.writeFileSync(keyFile, pems.private);
  }
  https
    .createServer({ cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile) }, app)
    .listen(config.httpsPort, () => {
      console.log(`StudentFinance (HTTPS) พร้อมใช้งานที่ https://localhost:${config.httpsPort}`);
    });
  // HTTP → HTTPS
  http
    .createServer((req, res) => {
      const host = (req.headers.host || "localhost").split(":")[0];
      res.writeHead(301, { Location: `https://${host}:${config.httpsPort}${req.url}` });
      res.end();
    })
    .listen(config.port, () => console.log(`http://localhost:${config.port} จะ redirect ไป HTTPS`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
