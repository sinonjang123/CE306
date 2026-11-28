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
