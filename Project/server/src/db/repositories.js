// ชั้นเข้าถึงข้อมูล (Repository) — ส่วนอื่นของระบบเรียกผ่านฟังก์ชันเหล่านี้เท่านั้น
// ทุกฟังก์ชันเป็น async เพื่อให้เปลี่ยนไปใช้ฐานข้อมูลจริง (MySQL ฯลฯ) ได้
// โดยเขียนไฟล์นี้ใหม่ไฟล์เดียว ไม่ต้องแก้ routes
const nowIso = () => new Date().toISOString();

function createRepositories(store) {
  const t = (name) => store.table(name);

  const users = {
    findById: async (id) => t("users").find((u) => u.id === id),
    findByUsername: async (username) => t("users").find((u) => u.username === username),
    findByEmail: async (email) => t("users").find((u) => u.email && u.email === email),
    list: async () => t("users").all(),
    create: async (user) =>
      t("users").insert({
        role: "student",
        active: true,
        lastLoginAt: null,
        startingBalance: 0,
        createdAt: nowIso(),
        ...user,
      }),
    update: async (id, patch) => t("users").update(id, patch),
  };

  const categories = {
    list: async () => t("categories").all(),
    findById: async (id) => t("categories").find((c) => c.id === id),
    findByName: async (name) => t("categories").find((c) => c.name === name),
    create: async (category) => t("categories").insert(category),
    remove: async (id) => t("categories").remove(id),
  };

  const budgets = {
    listByUser: async (userId) => t("budgets").filter((b) => b.userId === userId),
    async upsert(userId, category, { amount, note }) {
      const existing = t("budgets").find((b) => b.userId === userId && b.category === category);
      if (existing) {
        return t("budgets").update(existing.id, {
          amount,
          ...(note !== undefined ? { note } : {}),
        });
      }
      return t("budgets").insert({ userId, category, amount, note: note ?? "" });
    },
    removeByCategory: async (category) => t("budgets").removeWhere((b) => b.category === category),
  };

  const transactions = {
    listByUser: async (userId) => t("transactions").filter((x) => x.userId === userId),
    listAll: async () => t("transactions").all(),
    findForUser: async (id, userId) =>
      t("transactions").find((x) => x.id === id && x.userId === userId),
    create: async (tx) => t("transactions").insert({ createdAt: nowIso(), ...tx }),
    remove: async (id) => t("transactions").remove(id),
  };

  const goals = {
    listByUser: async (userId) => t("goals").filter((g) => g.userId === userId),
    findForUser: async (id, userId) => t("goals").find((g) => g.id === id && g.userId === userId),
    create: async (goal) =>
      t("goals").insert({ icon: "🐷", current: 0, doneAt: null, createdAt: nowIso(), ...goal }),
    update: async (id, patch) => t("goals").update(id, patch),
  };

  const bills = {
    listByUser: async (userId) => t("bills").filter((b) => b.userId === userId),
    findForUser: async (id, userId) => t("bills").find((b) => b.id === id && b.userId === userId),
    create: async (bill) => t("bills").insert({ paidMonths: [], note: "", other: "", ...bill }),
    update: async (id, patch) => t("bills").update(id, patch),
    // จ่ายงวด: บันทึกงวด + สร้างรายจ่าย
    async pay(bill, month, tx) {
      const transaction = await transactions.create(tx);
      const updated = t("bills").update(bill.id, { paidMonths: [...bill.paidMonths, month] });
      return { bill: updated, transaction };
    },
    remove: async (id) => t("bills").remove(id),
  };

  const logs = {
    list: async (limit = 200) =>
      t("logs")
        .all()
        .sort((a, b) => b.id - a.id)
        .slice(0, limit),
    add: async (username, action) => t("logs").insert({ at: nowIso(), username, action }),
  };

  return {
    users, categories, budgets, transactions, goals, bills, logs,
    migrate: async () => {},
    reset: async () => store.reset(),
    isEmpty: async () => store.isEmpty(),
    close: async () => {},
  };
}

module.exports = { createRepositories };
