// /api/auth — สมัครสมาชิก เข้าสู่ระบบ ข้อมูลผู้ใช้ปัจจุบัน
const express = require("express");
const bcrypt = require("bcryptjs");
const config = require("../config");
const v = require("../utils/validate");
const { signToken, authenticate } = require("../middleware/auth");
const { rateLimit } = require("../middleware/security");

const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  role: u.role,
  firstName: u.firstName,
  lastName: u.lastName,
  name: `${u.firstName} ${u.lastName}`.trim(),
  nickname: u.nickname,
  email: u.email,
  phone: u.phone || "",
  address: u.address || "",
  active: u.active,
  lastLoginAt: u.lastLoginAt,
  createdAt: u.createdAt,
});

function authRoutes(repos) {
  const router = express.Router();
  const limiter = rateLimit(config.authRateLimit);

  router.post("/register", limiter, async (req, res) => {
    const b = req.body || {};
    const data = {
      firstName: v.text(b.firstName, "ชื่อ", { max: 50 }),
      lastName: v.text(b.lastName, "นามสกุล", { max: 50 }),
      nickname: v.text(b.nickname, "ชื่อเล่น", { max: 30 }),
      phone: v.text(b.phone, "เบอร์โทรศัพท์", { max: 20 }),
      email: v.email(b.email),
      address: v.text(b.address, "ที่อยู่", { max: 200 }),
      username: v.username(b.username),
    };
    const pw = v.password(b.password);
    if (await repos.users.findByUsername(data.username)) throw new v.HttpError(409, "ชื่อผู้ใช้นี้มีอยู่แล้ว");
    if (await repos.users.findByEmail(data.email)) throw new v.HttpError(409, "อีเมลนี้มีบัญชีอยู่แล้ว");

    const user = await repos.users.create({
      ...data,
      role: "student",
      passwordHash: await bcrypt.hash(pw, config.bcryptRounds),
      lastLoginAt: new Date().toISOString(),
    });
    // งบเริ่มต้นตามหมวดที่แอดมินกำหนด
    for (const c of await repos.categories.list()) {
      await repos.budgets.upsert(user.id, c.name, { amount: c.defaultBudget, note: "" });
    }
    await repos.logs.add(user.username, "สมัครสมาชิก");
    res.status(201).json({ data: { token: signToken(user), user: publicUser(user) } });
  });

  router.post("/login", limiter, async (req, res) => {
    const b = req.body || {};
    const name = typeof b.username === "string" ? b.username.trim().toLowerCase() : "";
    const user = name && (await repos.users.findByUsername(name));
    // ตอบข้อความเดียวกันทั้งกรณีไม่พบผู้ใช้และรหัสผิด เพื่อไม่ให้เดาชื่อผู้ใช้ได้
    const ok = user && typeof b.password === "string" && (await bcrypt.compare(b.password, user.passwordHash));
    if (!ok) throw new v.HttpError(401, "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
    if (!user.active) throw new v.HttpError(403, "บัญชีนี้ถูกระงับ โปรดติดต่อผู้ดูแลระบบ");

    const updated = await repos.users.update(user.id, { lastLoginAt: new Date().toISOString() });
    await repos.logs.add(user.username, "เข้าสู่ระบบ");
    res.json({ data: { token: signToken(updated), user: publicUser(updated) } });
  });

  router.get("/me", authenticate(repos), (req, res) => {
    res.json({ data: publicUser(req.user) });
  });

  router.post("/logout", authenticate(repos), async (req, res) => {
    await repos.logs.add(req.user.username, "ออกจากระบบ");
    res.status(204).end();
  });

  return router;
}

module.exports = { authRoutes, publicUser };
