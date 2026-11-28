// สร้าง Express app: REST API (/api/*) + เสิร์ฟหน้าเว็บจากโฟลเดอร์ public
const express = require("express");
const config = require("./config");
const { authenticate } = require("./middleware/auth");
const { securityHeaders } = require("./middleware/security");
const { HttpError } = require("./utils/validate");
const { authRoutes } = require("./routes/auth");
const { financeRoutes } = require("./routes/finance");
const { categoryRoutes, adminRoutes } = require("./routes/admin");

function createApp(repos) {
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  // เฉพาะการแก้โปรไฟล์ที่รับรูปภาพได้ใหญ่ขึ้น ส่วนอื่นจำกัด 20kb
  app.use("/api/auth/me", express.json({ limit: "400kb" }));
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (req, res) => res.json({ data: { status: "ok" } }));
  app.use("/api/auth", authRoutes(repos));
  app.use("/api/categories", authenticate(repos), categoryRoutes(repos));
  app.use("/api/admin", authenticate(repos), adminRoutes(repos));
  app.use("/api", authenticate(repos), financeRoutes(repos));
  app.use("/api", (req, res) => {
    throw new HttpError(404, "ไม่พบ API นี้");
  });

  app.use(express.static(config.publicDir, { extensions: ["html"] }));

  // ตอบ error เป็น JSON รูปแบบเดียวกันทุกที่: { error, details? }
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") err = new HttpError(400, "รูปแบบ JSON ไม่ถูกต้อง");
    if (err.type === "entity.too.large") err = new HttpError(413, "ข้อมูลที่ส่งมาใหญ่เกินไป");
    // error จาก PostgreSQL: ข้อมูลซ้ำ (unique) → 409, ผิดเงื่อนไข CHECK/FK → 400
    if (err.code === "23505") err = new HttpError(409, "ข้อมูลนี้มีอยู่แล้ว");
    if (err.code === "23514" || err.code === "23503") err = new HttpError(400, "ข้อมูลไม่ถูกต้องตามเงื่อนไขของระบบ");
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: status >= 500 ? "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" : err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  });

  return app;
}

module.exports = { createApp };
