// /api/auth — สมัครสมาชิก เข้าสู่ระบบ ข้อมูลผู้ใช้ปัจจุบัน
const express = require("express");
const bcrypt = require("bcryptjs");
const config = require("../config");
const v = require("../utils/validate");
const { signToken, authenticate } = require("../middleware/auth");
const { rateLimit } = require("../middleware/security");

// รูปโปรไฟล์: data URL ของภาพที่หน้าเว็บย่อเป็น 256×256 แล้ว
const AVATAR_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const AVATAR_MAX = 300_000;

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

  // ข้อมูลของตนเอง (รวมรูปโปรไฟล์ — รายการผู้ใช้ของแอดมินไม่ส่งรูปไปด้วย)
  const me = (u) => ({ ...publicUser(u), avatar: u.avatar || "" });

  router.get("/me", authenticate(repos), (req, res) => {
    res.json({ data: me(req.user) });
  });

  // แก้ไขโปรไฟล์: ชื่อเล่น และรูปโปรไฟล์ ("" = ลบรูป)
  router.put("/me", authenticate(repos), async (req, res) => {
    const b = req.body || {};
    const patch = {};
    if (b.nickname !== undefined) patch.nickname = v.text(b.nickname, "ชื่อเล่น", { max: 30 });
    if (b.avatar !== undefined) {
      if (b.avatar === "" || b.avatar === null) patch.avatar = null;
      else if (typeof b.avatar !== "string" || !AVATAR_RE.test(b.avatar)) {
        throw v.bad("รูปโปรไฟล์ต้องเป็นไฟล์ภาพ PNG, JPEG หรือ WebP");
      } else if (b.avatar.length > AVATAR_MAX) {
        throw v.bad("รูปโปรไฟล์ใหญ่เกินไป");
      } else patch.avatar = b.avatar;
    }
    if (!Object.keys(patch).length) throw v.bad("ไม่มีข้อมูลที่จะแก้ไข");
    const updated = await repos.users.update(req.user.id, patch);
    if (patch.nickname !== undefined && patch.nickname !== req.user.nickname) {
      await repos.logs.add(req.user.username, `เปลี่ยนชื่อเล่นเป็น “${patch.nickname}”`);
    }
    if (patch.avatar !== undefined) {
      await repos.logs.add(req.user.username, patch.avatar ? "เปลี่ยนรูปโปรไฟล์" : "ลบรูปโปรไฟล์");
    }
    res.json({ data: me(updated) });
  });

  // เปลี่ยนรหัสผ่าน: ต้องยืนยันรหัสเดิมก่อน (จำกัดจำนวนครั้งเหมือน login กันการเดารหัส)
  router.put("/password", limiter, authenticate(repos), async (req, res) => {
    const b = req.body || {};
    const ok = typeof b.currentPassword === "string" && (await bcrypt.compare(b.currentPassword, req.user.passwordHash));
    // ตอบ 400 (ไม่ใช่ 401) เพราะผู้ใช้ยังเข้าสู่ระบบอยู่ แค่กรอกรหัสเดิมผิด
    if (!ok) throw v.bad("รหัสผ่านเดิมไม่ถูกต้อง");
    const next = v.password(b.newPassword);
    if (await bcrypt.compare(next, req.user.passwordHash)) throw v.bad("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม");
    await repos.users.update(req.user.id, { passwordHash: await bcrypt.hash(next, config.bcryptRounds) });
    await repos.logs.add(req.user.username, "เปลี่ยนรหัสผ่าน");
    res.json({ data: { message: "เปลี่ยนรหัสผ่านเรียบร้อย" } });
  });

  router.post("/logout", authenticate(repos), async (req, res) => {
    await repos.logs.add(req.user.username, "ออกจากระบบ");
    res.status(204).end();
  });

  return router;
}

module.exports = { authRoutes, publicUser };
