const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");

// อ่านค่าจากไฟล์ server/.env (ถ้ามี) — ค่าที่ตั้งใน environment อยู่แล้วจะไม่ถูกทับ
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, "$2");
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}
loadEnvFile(path.join(ROOT, ".env"));
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");

// คีย์สำหรับเซ็น JWT: ใช้จาก env ถ้ามี ไม่งั้นสร้างครั้งแรกแล้วเก็บไว้ในโฟลเดอร์ data
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(DATA_DIR, ".jwt-secret");
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();
  const secret = crypto.randomBytes(48).toString("hex");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(file, secret);
  return secret;
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  httpsPort: Number(process.env.HTTPS_PORT) || 3443,
  dataFile: path.join(DATA_DIR, "db.json"),
  dataDir: DATA_DIR,
  publicDir: path.resolve(ROOT, "..", "public"),
  jwtSecret: loadSecret(),
  jwtExpiresIn: "2h",
  bcryptRounds: 10,
  // ฐานข้อมูล: DB_CLIENT=postgres ใช้ PostgreSQL, ไม่ตั้งค่า = ไฟล์ JSON ชั่วคราว
  dbClient: (process.env.DB_CLIENT || "json").toLowerCase(),
  pg: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "StudentFinance",
    max: 10,
  },
  // จำกัดการเข้าสู่ระบบ/สมัคร ต่อ IP เพื่อกัน brute-force
  authRateLimit: { max: Number(process.env.AUTH_RATE_MAX) || 20, windowMs: 15 * 60 * 1000 },
};
