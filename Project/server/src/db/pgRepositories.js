// ชั้นเข้าถึงข้อมูลแบบ PostgreSQL — ฟังก์ชันและรูปแบบข้อมูลเหมือน repositories.js ทุกตัว
// ใช้ Parameterized query ($1, $2, ...) ทุกคำสั่ง เพื่อกัน SQL Injection
const fs = require("fs");
const path = require("path");
const { Pool, types } = require("pg");

// คืนค่า DATE เป็นข้อความ YYYY-MM-DD (ไม่แปลงเป็น Date เพื่อไม่ให้เพี้ยนตาม timezone)
types.setTypeParser(1082, (v) => v);

const iso = (d) => (d ? new Date(d).toISOString() : null);

const mapUser = (r) =>
  r && {
    id: r.id,
    username: r.username,
    passwordHash: r.password_hash,
    role: r.role,
    firstName: r.first_name,
    lastName: r.last_name,
    nickname: r.nickname,
    email: r.email || "",
    phone: r.phone,
    address: r.address,
    startingBalance: r.starting_balance,
    active: r.active,
    lastLoginAt: iso(r.last_login_at),
    createdAt: iso(r.created_at),
    avatar: r.avatar || "",
  };
const mapCategory = (r) =>
  r && { id: r.id, name: r.name, defaultBudget: r.default_budget, description: r.description };
const mapBudget = (r) =>
  r && { id: r.id, userId: r.user_id, category: r.category, amount: r.amount, note: r.note };
const mapTx = (r) =>
  r && {
    id: r.id,
    userId: r.user_id,
    date: r.date,
    type: r.type,
    category: r.category,
    other: r.other,
    note: r.note,
    amount: r.amount,
    createdAt: iso(r.created_at),
  };
const mapGoal = (r) =>
  r && {
    id: r.id,
    userId: r.user_id,
    icon: r.icon,
    name: r.name,
    note: r.note,
    current: r.current,
    target: r.target,
    doneAt: r.done_at,
    createdAt: iso(r.created_at),
  };
const mapBill = (r) =>
  r && {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    amount: r.amount,
    day: r.day,
    category: r.category,
    other: r.other,
    note: r.note,
    paidMonths: r.paid_months || [],
  };
const mapLog = (r) => r && { id: r.id, at: iso(r.at), username: r.username, action: r.action };

// แปลงชื่อฟิลด์ camelCase → คอลัมน์ snake_case สำหรับ UPDATE (อนุญาตเฉพาะที่ระบุ)
const USER_COLUMNS = {
  passwordHash: "password_hash",
  role: "role",
  firstName: "first_name",
  lastName: "last_name",
  nickname: "nickname",
  email: "email",
  phone: "phone",
  address: "address",
  startingBalance: "starting_balance",
  active: "active",
  lastLoginAt: "last_login_at",
  avatar: "avatar",
};
const GOAL_COLUMNS = { name: "name", note: "note", current: "current", target: "target", doneAt: "done_at" };

function setClause(patch, columns) {
  const keys = Object.keys(patch).filter((k) => columns[k]);
  return {
    sql: keys.map((k, i) => `${columns[k]} = $${i + 2}`).join(", "),
    values: keys.map((k) => patch[k]),
  };
}

// รวมเดือนที่จ่ายแล้วของแต่ละบิลเป็นอาร์เรย์
const BILL_SELECT = `
  SELECT b.*, COALESCE(array_agg(p.month ORDER BY p.month) FILTER (WHERE p.month IS NOT NULL), '{}') AS paid_months
  FROM bills b LEFT JOIN bill_payments p ON p.bill_id = b.id`;

function createPgRepositories(poolConfig) {
  const pool = new Pool(poolConfig);
  const q = async (sql, params = []) => (await pool.query(sql, params)).rows;
  const one = async (sql, params) => (await q(sql, params))[0];

  // คำสั่งหลายขั้นที่ต้องสำเร็จพร้อมกัน (BEGIN … COMMIT / ROLLBACK)
  async function transaction(fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn((sql, params) => client.query(sql, params).then((r) => r.rows));
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  const users = {
    findById: async (id) => mapUser(await one("SELECT * FROM users WHERE id = $1", [id])),
    findByUsername: async (u) => mapUser(await one("SELECT * FROM users WHERE username = $1", [u])),
    findByEmail: async (e) => mapUser(await one("SELECT * FROM users WHERE email = $1", [e])),
    list: async () => (await q("SELECT * FROM users ORDER BY id")).map(mapUser),
    async create(u) {
      const row = await one(
        `INSERT INTO users (username, password_hash, role, first_name, last_name, nickname, email, phone,
                            address, starting_balance, active, last_login_at, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,COALESCE($13, now())) RETURNING *`,
        [
          u.username, u.passwordHash, u.role || "student", u.firstName, u.lastName || "", u.nickname || "",
          u.email || null, u.phone || "", u.address || "", u.startingBalance || 0, u.active ?? true,
          u.lastLoginAt || null, u.createdAt || null,
        ],
      );
      return mapUser(row);
    },
    async update(id, patch) {
      const { sql, values } = setClause(patch, USER_COLUMNS);
      if (!sql) return users.findById(id);
      return mapUser(await one(`UPDATE users SET ${sql} WHERE id = $1 RETURNING *`, [id, ...values]));
    },
  };

  const categories = {
    list: async () => (await q("SELECT * FROM categories ORDER BY id")).map(mapCategory),
    findById: async (id) => mapCategory(await one("SELECT * FROM categories WHERE id = $1", [id])),
    findByName: async (n) => mapCategory(await one("SELECT * FROM categories WHERE name = $1", [n])),
    create: async (c) =>
      mapCategory(
        await one("INSERT INTO categories (name, default_budget, description) VALUES ($1,$2,$3) RETURNING *", [
          c.name, c.defaultBudget, c.description || "",
        ]),
      ),
    remove: async (id) => (await pool.query("DELETE FROM categories WHERE id = $1", [id])).rowCount > 0,
  };

  const budgets = {
    listByUser: async (userId) => (await q("SELECT * FROM budgets WHERE user_id = $1", [userId])).map(mapBudget),
    // ไม่ส่ง note มา (undefined) = คงรายละเอียดเดิมไว้
    upsert: async (userId, category, { amount, note }) =>
      mapBudget(
        await one(
          `INSERT INTO budgets (user_id, category, amount, note) VALUES ($1,$2,$3,COALESCE($4,''))
           ON CONFLICT (user_id, category)
           DO UPDATE SET amount = EXCLUDED.amount, note = COALESCE($4, budgets.note)
           RETURNING *`,
          [userId, category, amount, note ?? null],
        ),
      ),
    // งบของหมวดที่ถูกลบ หายไปเองด้วย ON DELETE CASCADE
    removeByCategory: async (category) =>
      (await pool.query("DELETE FROM budgets WHERE category = $1", [category])).rowCount,
  };

  const transactions = {
    listByUser: async (userId) =>
      (await q("SELECT * FROM transactions WHERE user_id = $1 ORDER BY date DESC, id DESC", [userId])).map(mapTx),
    listAll: async () => (await q("SELECT * FROM transactions")).map(mapTx),
    findForUser: async (id, userId) =>
      mapTx(await one("SELECT * FROM transactions WHERE id = $1 AND user_id = $2", [id, userId])),
    create: async (t) =>
      mapTx(
        await one(
          `INSERT INTO transactions (user_id, date, type, category, other, note, amount)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [t.userId, t.date, t.type, t.category, t.other || "", t.note, t.amount],
        ),
      ),
    remove: async (id) => (await pool.query("DELETE FROM transactions WHERE id = $1", [id])).rowCount > 0,
  };

  const goals = {
    listByUser: async (userId) => (await q("SELECT * FROM goals WHERE user_id = $1 ORDER BY id", [userId])).map(mapGoal),
    findForUser: async (id, userId) =>
      mapGoal(await one("SELECT * FROM goals WHERE id = $1 AND user_id = $2", [id, userId])),
    create: async (g) =>
      mapGoal(
        await one(
          `INSERT INTO goals (user_id, icon, name, note, current, target, created_at)
           VALUES ($1, COALESCE($2,'🐷'), $3, $4, $5, $6, COALESCE($7, now())) RETURNING *`,
          [g.userId, g.icon || null, g.name, g.note || "", g.current || 0, g.target, g.createdAt || null],
        ),
      ),
    async update(id, patch) {
      const { sql, values } = setClause(patch, GOAL_COLUMNS);
      return mapGoal(await one(`UPDATE goals SET ${sql} WHERE id = $1 RETURNING *`, [id, ...values]));
    },
  };

  const bills = {
    listByUser: async (userId) =>
      (await q(`${BILL_SELECT} WHERE b.user_id = $1 GROUP BY b.id ORDER BY b.id`, [userId])).map(mapBill),
    findForUser: async (id, userId) =>
      mapBill(await one(`${BILL_SELECT} WHERE b.id = $1 AND b.user_id = $2 GROUP BY b.id`, [id, userId])),
    create: (b) =>
      transaction(async (tq) => {
        const [row] = await tq(
          `INSERT INTO bills (user_id, name, amount, day, category, other, note)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [b.userId, b.name, b.amount, b.day, b.category, b.other || "", b.note || ""],
        );
        for (const month of b.paidMonths || []) {
          await tq("INSERT INTO bill_payments (bill_id, month) VALUES ($1,$2) ON CONFLICT DO NOTHING", [row.id, month]);
        }
        return mapBill({ ...row, paid_months: [...(b.paidMonths || [])].sort() });
      }),
    // จ่ายงวด: บันทึกงวด + สร้างรายจ่าย ใน transaction เดียว (สำเร็จทั้งคู่หรือไม่บันทึกเลย)
    pay: (bill, month, tx) =>
      transaction(async (tq) => {
        await tq("INSERT INTO bill_payments (bill_id, month) VALUES ($1,$2)", [bill.id, month]);
        const [txRow] = await tq(
          `INSERT INTO transactions (user_id, date, type, category, other, note, amount)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [tx.userId, tx.date, tx.type, tx.category, tx.other || "", tx.note, tx.amount],
        );
        const [billRow] = await tq(`${BILL_SELECT} WHERE b.id = $1 GROUP BY b.id`, [bill.id]);
        return { bill: mapBill(billRow), transaction: mapTx(txRow) };
      }),
    remove: async (id) => (await pool.query("DELETE FROM bills WHERE id = $1", [id])).rowCount > 0,
  };

  const logs = {
    list: async (limit = 200) => (await q("SELECT * FROM logs ORDER BY id DESC LIMIT $1", [limit])).map(mapLog),
    add: async (username, action) =>
      mapLog(await one("INSERT INTO logs (username, action) VALUES ($1,$2) RETURNING *", [username, action])),
  };

  return {
    users, categories, budgets, transactions, goals, bills, logs,
    // สร้างตารางจาก schema.sql (รันซ้ำได้)
    migrate: async () => pool.query(fs.readFileSync(path.join(__dirname, "..", "..", "db", "schema.sql"), "utf8")),
    // ล้างข้อมูลทุกตาราง และเริ่มนับ id ใหม่
    reset: async () =>
      pool.query("TRUNCATE logs, bill_payments, bills, goals, transactions, budgets, categories, users RESTART IDENTITY CASCADE"),
    isEmpty: async () => Number((await one("SELECT count(*)::int AS n FROM users")).n) === 0,
    close: () => pool.end(),
  };
}

module.exports = { createPgRepositories };
