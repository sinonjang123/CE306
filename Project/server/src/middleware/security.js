const { HttpError } = require("../utils/validate");

// จำกัดจำนวนคำขอต่อ IP ในช่วงเวลา (เก็บในหน่วยความจำ)
function rateLimit({ max, windowMs }) {
  const hits = new Map();
  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HttpError(429, "ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่");
    }
    next();
  };
}

// HTTP security headers
function securityHeaders(req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    // หน้าเว็บใช้ onclick ใน HTML จึงต้องอนุญาต inline script (ข้อจำกัดที่ระบุไว้ใน README)
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob:", // blob: ใช้ตอนย่อรูปโปรไฟล์ก่อนอัปโหลด
      "worker-src 'self' blob:", // ไลบรารีพลุ (canvas-confetti) ใช้ worker จาก blob
      "connect-src 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  });
  if (req.secure) res.set("Strict-Transport-Security", "max-age=31536000");
  next();
}

module.exports = { rateLimit, securityHeaders };
