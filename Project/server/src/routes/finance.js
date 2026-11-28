// ข้อมูลการเงินของผู้ใช้ที่เข้าสู่ระบบ — ทุกคำขอดูได้เฉพาะข้อมูลของตนเอง
// (ข้อมูลของคนอื่นตอบ 404 เหมือนไม่มีอยู่)
const express = require("express");
const v = require("../utils/validate");
const { todayIso, isValidIsoDate, isMonthKey } = require("../utils/dates");
const { OTHER } = require("../db/seed");

const INCOME = "รายได้";
const omitUser = ({ userId, ...rest }) => rest;
const byDateDesc = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;

function financeRoutes(repos) {
  const router = express.Router();
  const notFound = () => new v.HttpError(404, "ไม่พบข้อมูล");

  async function category(name) {
    const c = typeof name === "string" && (await repos.categories.findByName(name));
    if (!c) throw v.bad("ไม่พบหมวดหมู่นี้");
    return c.name;
  }
  // หมวด “อื่น ๆ” ต้องระบุว่าเป็นค่าอะไร
  const otherText = (cat, value) =>
    cat === OTHER ? v.text(value, "รายละเอียดของหมวด “อื่น ๆ”", { max: 40 }) : "";

  /* ---------- ภาพรวมทั้งหมด (โหลดครั้งเดียวตอนเปิดหน้า) ---------- */
  router.get("/finance", async (req, res) => {
    const uid = req.user.id;
    const [cats, budgets, txs, goals, bills] = await Promise.all([
      repos.categories.list(),
      repos.budgets.listByUser(uid),
      repos.transactions.listByUser(uid),
      repos.goals.listByUser(uid),
      repos.bills.listByUser(uid),
    ]);
    // หมวดที่แอดมินเพิ่มภายหลัง ยังไม่มีงบของผู้ใช้: ใช้งบเริ่มต้นของหมวด
    const budgetList = cats.map((c) => {
      const b = budgets.find((x) => x.category === c.name);
      return { category: c.name, amount: b ? b.amount : c.defaultBudget, note: b ? b.note : "" };
    });
    res.json({
      data: {
        startingBalance: req.user.startingBalance || 0,
        categories: cats,
        budgets: budgetList,
        transactions: txs.sort(byDateDesc).map(omitUser),
        goals: goals.map(omitUser),
        bills: bills.map(omitUser),
      },
    });
  });

  /* ---------- ธุรกรรม ---------- */
  router.get("/transactions", async (req, res) => {
    const { from, to, type } = req.query;
    let list = await repos.transactions.listByUser(req.user.id);
    if (from) list = list.filter((x) => x.date >= from);
    if (to) list = list.filter((x) => x.date <= to);
    if (type) list = list.filter((x) => x.type === type);
    res.json({ data: list.sort(byDateDesc).map(omitUser) });
  });

  router.post("/transactions", async (req, res) => {
    const b = req.body || {};
    if (!["income", "expense"].includes(b.type)) throw v.bad("ประเภทต้องเป็น income หรือ expense");
    if (!isValidIsoDate(b.date)) throw v.bad("วันที่ไม่ถูกต้อง (รูปแบบ YYYY-MM-DD)");
    if (b.date > todayIso()) throw v.bad("บันทึกรายการล่วงหน้าไม่ได้");
    const cat = b.type === "income" ? INCOME : await category(b.category);
    const tx = await repos.transactions.create({
      userId: req.user.id,
      date: b.date,
      type: b.type,
      category: cat,
      other: otherText(cat, b.other),
      note: v.text(b.note, "รายละเอียด", { max: 60 }),
      amount: v.int(b.amount, "จำนวนเงิน", { min: 1 }),
    });
    res.status(201).json({ data: omitUser(tx) });
  });

  router.delete("/transactions/:id", async (req, res) => {
    const tx = await repos.transactions.findForUser(v.id(req.params.id), req.user.id);
    if (!tx) throw notFound();
    await repos.transactions.remove(tx.id);
    res.status(204).end();
  });

  /* ---------- งบประมาณ ---------- */
  router.put("/budgets/:category", async (req, res) => {
    const cat = await category(req.params.category);
    const b = req.body || {};
    const note = b.note === undefined || b.note === "" ? undefined : v.text(b.note, "รายละเอียด", { max: 60 });
    const saved = await repos.budgets.upsert(req.user.id, cat, {
      amount: v.int(b.amount, "งบประมาณ", { min: 0 }),
      note,
    });
    res.json({ data: omitUser(saved) });
  });

  /* ---------- เป้าหมายการออม ---------- */
  router.post("/goals", async (req, res) => {
    const b = req.body || {};
    const goal = await repos.goals.create({
      userId: req.user.id,
      name: v.text(b.name, "ชื่อเป้าหมาย", { max: 40 }),
      note: v.text(b.note, "รายละเอียด", { max: 60, required: false }),
      target: v.int(b.target, "ยอดเงินเป้าหมาย", { min: 1 }),
    });
    res.status(201).json({ data: omitUser(goal) });
  });

  // เติมเงินเข้าเป้าหมาย: ห้ามเกินยอดที่ขาด และเติมเป้าหมายที่ครบแล้วไม่ได้
  router.post("/goals/:id/contributions", async (req, res) => {
    const goal = await repos.goals.findForUser(v.id(req.params.id), req.user.id);
    if (!goal) throw notFound();
    if (goal.current >= goal.target) throw new v.HttpError(409, "เป้าหมายนี้ออมครบแล้ว เติมเงินเพิ่มไม่ได้");
    const left = goal.target - goal.current;
    const amount = v.int((req.body || {}).amount, "จำนวนเงิน", { min: 1 });
    if (amount > left) throw v.bad(`เติมได้สูงสุด ฿${left.toLocaleString("th-TH")} เท่านั้น`);
    const current = goal.current + amount;
    const updated = await repos.goals.update(goal.id, {
      current,
      doneAt: current >= goal.target ? todayIso() : null,
    });
    res.json({ data: omitUser(updated) });
  });

  /* ---------- รายจ่ายประจำ ---------- */
  router.post("/bills", async (req, res) => {
    const b = req.body || {};
    const cat = await category(b.category);
    const paidMonths = Array.isArray(b.paidMonths) ? b.paidMonths : [];
    if (!paidMonths.every(isMonthKey)) throw v.bad("เดือนที่จ่ายแล้วต้องอยู่ในรูปแบบ YYYY-MM");
    const bill = await repos.bills.create({
      userId: req.user.id,
      name: v.text(b.name, "ชื่อรายการ", { max: 40 }),
      amount: v.int(b.amount, "จำนวนเงิน", { min: 1 }),
      day: v.int(b.day, "วันที่จ่าย", { min: 1, max: 31 }),
      category: cat,
      other: otherText(cat, b.other),
      note: v.text(b.note, "รายละเอียด", { max: 60, required: false }),
      paidMonths: [...new Set(paidMonths)],
    });
    res.status(201).json({ data: omitUser(bill) });
  });

  // กด “จ่ายแล้ว”: บันทึกเป็นรายจ่ายวันนี้ และทำเครื่องหมายว่าจ่ายงวดนั้นแล้ว
  router.post("/bills/:id/pay", async (req, res) => {
    const bill = await repos.bills.findForUser(v.id(req.params.id), req.user.id);
    if (!bill) throw notFound();
    const month = (req.body || {}).month;
    if (!isMonthKey(month)) throw v.bad("ต้องระบุเดือนที่จ่าย (YYYY-MM)");
    if (bill.paidMonths.includes(month)) throw new v.HttpError(409, "งวดนี้จ่ายไปแล้ว");
    const tx = await repos.transactions.create({
      userId: req.user.id,
      date: todayIso(),
      type: "expense",
      category: bill.category,
      other: bill.other,
      note: `${bill.name} (รายจ่ายประจำ)`,
      amount: bill.amount,
    });
    const updated = await repos.bills.update(bill.id, { paidMonths: [...bill.paidMonths, month] });
    res.json({ data: { bill: omitUser(updated), transaction: omitUser(tx) } });
  });

  router.delete("/bills/:id", async (req, res) => {
    const bill = await repos.bills.findForUser(v.id(req.params.id), req.user.id);
    if (!bill) throw notFound();
    await repos.bills.remove(bill.id);
    res.status(204).end();
  });

  return router;
}

module.exports = { financeRoutes };
