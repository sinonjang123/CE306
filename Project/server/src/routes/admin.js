// /api/categories (อ่านได้ทุกคน แก้ไขได้เฉพาะแอดมิน) และ /api/admin/*
const express = require("express");
const bcrypt = require("bcryptjs");
const config = require("../config");
const v = require("../utils/validate");
const { requireRole } = require("../middleware/auth");
const { publicUser } = require("./auth");
const { todayIso, monthKey } = require("../utils/dates");

const DEFAULT_PASSWORD = "1234";
const ROLES = ["student", "admin"];

function categoryRoutes(repos) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    res.json({ data: await repos.categories.list() });
  });

  router.post("/", requireRole("admin"), async (req, res) => {
    const b = req.body || {};
    const name = v.text(b.name, "ชื่อหมวดหมู่", { max: 30 });
    if (name === "รายได้") throw v.bad("ชื่อนี้สงวนไว้สำหรับรายได้");
    if (await repos.categories.findByName(name)) throw new v.HttpError(409, "มีหมวดหมู่นี้แล้ว");
    const category = await repos.categories.create({
      name,
      defaultBudget: v.int(b.defaultBudget, "งบเริ่มต้น", { min: 0 }),
      description: v.text(b.description, "คำอธิบาย", { max: 60, required: false }),
    });
    await repos.logs.add(req.user.username, `เพิ่มหมวดหมู่ “${name}”`);
    res.status(201).json({ data: category });
  });

  router.delete("/:id", requireRole("admin"), async (req, res) => {
    const category = await repos.categories.findById(v.id(req.params.id));
    if (!category) throw new v.HttpError(404, "ไม่พบหมวดหมู่");
    await repos.categories.remove(category.id);
    await repos.budgets.removeByCategory(category.name);
    await repos.logs.add(req.user.username, `ลบหมวดหมู่ “${category.name}”`);
    res.status(204).end();
  });

  return router;
}

function adminRoutes(repos) {
  const router = express.Router();
  router.use(requireRole("admin"));

  // สถิติทั้งระบบ คำนวณจากข้อมูลจริง
  router.get("/overview", async (req, res) => {
    const [users, txs] = await Promise.all([repos.users.list(), repos.transactions.listAll()]);
    const today = todayIso();

    const months = [...Array(6)].map((_, k) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - k));
      return monthKey(d);
    });
    const newUsersByMonth = months.map((month) => ({
      month,
      count: users.filter((u) => (u.createdAt || "").startsWith(month)).length,
    }));

    const expenses = txs.filter((x) => x.type === "expense");
    const total = expenses.reduce((s, x) => s + x.amount, 0) || 1;
    const byCat = {};
    expenses.forEach((x) => (byCat[x.category] = (byCat[x.category] || 0) + x.amount));
    const categoryShare = Object.entries(byCat)
      .map(([category, amount]) => ({ category, amount, percent: Math.round((amount / total) * 100) }))
      .sort((a, b) => b.amount - a.amount);

    res.json({
      data: {
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.active).length,
        transactionsToday: txs.filter((x) => x.date === today).length,
        totalTransactions: txs.length,
        newUsersByMonth,
        categoryShare,
      },
    });
  });

  router.get("/users", async (req, res) => {
    res.json({ data: (await repos.users.list()).map(publicUser) });
  });

  router.post("/users", async (req, res) => {
    const b = req.body || {};
    const username = v.username(b.username);
    const name = v.text(b.name, "ชื่อ-นามสกุล", { max: 100 });
    const role = ROLES.includes(b.role) ? b.role : "student";
    if (await repos.users.findByUsername(username)) throw new v.HttpError(409, "ชื่อผู้ใช้นี้มีอยู่แล้ว");
    const [firstName, ...rest] = name.split(/\s+/);
    const user = await repos.users.create({
      username,
      role,
      firstName,
      lastName: rest.join(" "),
      nickname: firstName,
      email: "",
      passwordHash: await bcrypt.hash(DEFAULT_PASSWORD, config.bcryptRounds),
    });
    for (const c of await repos.categories.list()) {
      await repos.budgets.upsert(user.id, c.name, { amount: c.defaultBudget, note: "" });
    }
    await repos.logs.add(req.user.username, `เพิ่มผู้ใช้ ${username}`);
    res.status(201).json({ data: publicUser(user) });
  });

  // เปลี่ยนสถานะ/บทบาท (ห้ามทำกับบัญชีตนเอง)
  router.patch("/users/:id", async (req, res) => {
    const target = await repos.users.findById(v.id(req.params.id));
    if (!target) throw new v.HttpError(404, "ไม่พบผู้ใช้");
    if (target.id === req.user.id) throw new v.HttpError(403, "ไม่สามารถแก้ไขสถานะหรือบทบาทของบัญชีตนเองได้");
    const b = req.body || {};
    const patch = {};
    if (b.active !== undefined) {
      if (typeof b.active !== "boolean") throw v.bad("active ต้องเป็น true หรือ false");
      patch.active = b.active;
    }
    if (b.role !== undefined) {
      if (!ROLES.includes(b.role)) throw v.bad("บทบาทไม่ถูกต้อง");
      patch.role = b.role;
    }
    if (!Object.keys(patch).length) throw v.bad("ไม่มีข้อมูลที่จะแก้ไข");
    const updated = await repos.users.update(target.id, patch);
    if (patch.active !== undefined) {
      await repos.logs.add(req.user.username, `${patch.active ? "เปิดใช้งาน" : "ระงับ"}บัญชี ${target.username}`);
    }
    if (patch.role) {
      await repos.logs.add(req.user.username, `เปลี่ยนบทบาท ${target.username} เป็น${patch.role === "admin" ? "ผู้ดูแลระบบ" : "นักเรียน"}`);
    }
    res.json({ data: publicUser(updated) });
  });

  router.post("/users/:id/reset-password", async (req, res) => {
    const target = await repos.users.findById(v.id(req.params.id));
    if (!target) throw new v.HttpError(404, "ไม่พบผู้ใช้");
    await repos.users.update(target.id, {
      passwordHash: await bcrypt.hash(DEFAULT_PASSWORD, config.bcryptRounds),
    });
    await repos.logs.add(req.user.username, `รีเซ็ตรหัสผ่านของ ${target.username}`);
    res.json({ data: { message: `รีเซ็ตรหัสผ่านเป็น ${DEFAULT_PASSWORD} แล้ว` } });
  });

  router.get("/logs", async (req, res) => {
    res.json({ data: await repos.logs.list() });
  });

  return router;
}

module.exports = { categoryRoutes, adminRoutes };
