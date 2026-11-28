const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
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
  // จำกัดการเข้าสู่ระบบ/สมัคร ต่อ IP เพื่อกัน brute-force
  authRateLimit: { max: Number(process.env.AUTH_RATE_MAX) || 20, windowMs: 15 * 60 * 1000 },
};
