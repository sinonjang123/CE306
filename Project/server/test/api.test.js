// ชุดทดสอบ API: npm test
// ใช้ที่เก็บข้อมูลในหน่วยความจำ (ไม่แตะไฟล์ข้อมูลจริง)
process.env.JWT_SECRET = "test-secret";
process.env.AUTH_RATE_MAX = "40";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createStore } = require("../src/db/store");
const { createRepositories } = require("../src/db/repositories");
const { seed } = require("../src/db/seed");
const { createApp } = require("../src/app");
const { todayIso, daysAgo, isoDate } = require("../src/utils/dates");

let server, base, repos;

// npm test        → ทดสอบกับที่เก็บข้อมูลในหน่วยความจำ
// npm run test:pg → ทดสอบกับ PostgreSQL จริง บนฐานข้อมูลแยก (<DB_NAME>_test) ไม่แตะข้อมูลจริง
async function pgTestRepos() {
  const config = require("../src/config");
  const { Client } = require("pg");
  const name = process.env.DB_TEST_NAME || `${config.pg.database}_test`;
  const admin = new Client({ ...config.pg, database: "postgres" });
  await admin.connect();
  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (!exists.rowCount) await admin.query(`CREATE DATABASE "${name.replace(/"/g, "")}"`);
  await admin.end();
  const { createPgRepositories } = require("../src/db/pgRepositories");
  const r = createPgRepositories({ ...config.pg, database: name });
  await r.migrate();
  await r.reset();
  return r;
}

before(async () => {
  repos = process.env.TEST_PG === "1" ? await pgTestRepos() : createRepositories(createStore(null));
  await seed(repos);
  server = createApp(repos).listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await repos.close();
});

async function call(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = res.status === 204 ? null : await res.json();
  return { status: res.status, json };
}
const login = async (username, password) =>
  (await call("POST", "/auth/login", { body: { username, password } })).json.data.token;

test("login ถูกต้องได้ JWT และไม่ส่ง passwordHash กลับ", async () => {
  const r = await call("POST", "/auth/login", { body: { username: "student", password: "1234" } });
  assert.equal(r.status, 200);
  assert.match(r.json.data.token, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.equal(r.json.data.user.username, "student");
  assert.equal(r.json.data.user.passwordHash, undefined);
});

test("login รหัสผิด → 401", async () => {
  const r = await call("POST", "/auth/login", { body: { username: "student", password: "nope" } });
  assert.equal(r.status, 401);
});

test("เรียก API โดยไม่มี token หรือ token ปลอม → 401", async () => {
  assert.equal((await call("GET", "/finance")).status, 401);
  assert.equal((await call("GET", "/finance", { token: "abc.def.ghi" })).status, 401);
});

test("นักเรียนเรียก API แอดมิน → 403", async () => {
  const token = await login("student", "1234");
  assert.equal((await call("GET", "/admin/users", { token })).status, 403);
  assert.equal((await call("POST", "/categories", { token, body: { name: "x", defaultBudget: 1 } })).status, 403);
});

test("สมัครสมาชิก: ชื่อผู้ใช้ซ้ำ → 409, ข้อมูลถูกต้อง → 201 พร้อมงบเริ่มต้น", async () => {
  const body = {
    firstName: "ทดสอบ", lastName: "ระบบ", nickname: "เทส", phone: "0800000000",
    email: "tester@example.com", address: "กรุงเทพ", username: "student", password: "abcd",
  };
  assert.equal((await call("POST", "/auth/register", { body })).status, 409);
  const r = await call("POST", "/auth/register", { body: { ...body, username: "tester" } });
  assert.equal(r.status, 201);
  const f = await call("GET", "/finance", { token: r.json.data.token });
  assert.equal(f.json.data.transactions.length, 0);
  assert.equal(f.json.data.budgets.find((b) => b.category === "อาหาร").amount, 3000);
});

test("บันทึกธุรกรรม: ตรวจข้อมูล และหมวด “อื่น ๆ” ต้องระบุ", async () => {
  const token = await login("student", "1234");
  const ok = { type: "expense", category: "อาหาร", note: "ข้าว", amount: 50, date: todayIso() };
  assert.equal((await call("POST", "/transactions", { token, body: { ...ok, amount: -5 } })).status, 400);
  assert.equal((await call("POST", "/transactions", { token, body: { ...ok, date: "2025-02-31" } })).status, 400);
  assert.equal((await call("POST", "/transactions", { token, body: { ...ok, date: isoDate(daysAgo(-3)) } })).status, 400);
  assert.equal((await call("POST", "/transactions", { token, body: { ...ok, category: "อื่น ๆ" } })).status, 400);
  const r = await call("POST", "/transactions", { token, body: { ...ok, category: "อื่น ๆ", other: "ค่าร่ม" } });
  assert.equal(r.status, 201);
  assert.equal(r.json.data.other, "ค่าร่ม");
});

test("ข้อมูลของผู้อื่นเข้าถึงไม่ได้ → 404", async () => {
  const student = await login("student", "1234");
  const somying = await login("somying", "1234");
  const mine = (await call("GET", "/finance", { token: student })).json.data.transactions[0];
  assert.equal((await call("DELETE", `/transactions/${mine.id}`, { token: somying })).status, 404);
  assert.equal((await call("DELETE", `/transactions/${mine.id}`, { token: student })).status, 204);
});

test("เป้าหมาย: เติมเกินยอดที่ขาด → 400, ครบแล้วเติมอีก → 409", async () => {
  const token = await login("student", "1234");
  const goal = (await call("GET", "/finance", { token })).json.data.goals.find((g) => g.name === "เที่ยวกับเพื่อน");
  const left = goal.target - goal.current;
  assert.equal((await call("POST", `/goals/${goal.id}/contributions`, { token, body: { amount: left + 1 } })).status, 400);
  const r = await call("POST", `/goals/${goal.id}/contributions`, { token, body: { amount: left } });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.doneAt, todayIso());
  assert.equal((await call("POST", `/goals/${goal.id}/contributions`, { token, body: { amount: 1 } })).status, 409);
});

test("รายจ่ายประจำ: กดจ่ายแล้วสร้างรายจ่าย และจ่ายงวดเดิมซ้ำ → 409", async () => {
  const token = await login("student", "1234");
  const bill = (await call("POST", "/bills", {
    token, body: { name: "ค่ายิม", amount: 500, day: 5, category: "บันเทิง" },
  })).json.data;
  const r = await call("POST", `/bills/${bill.id}/pay`, { token, body: { month: "2026-01" } });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.transaction.amount, 500);
  assert.equal((await call("POST", `/bills/${bill.id}/pay`, { token, body: { month: "2026-01" } })).status, 409);
});

test("แอดมินระงับบัญชี → ผู้ใช้นั้น login ไม่ได้ (403) และ token เดิมใช้ไม่ได้", async () => {
  const admin = await login("admin", "admin");
  const napatToken = await login("napat", "1234");
  const napat = (await call("GET", "/admin/users", { token: admin })).json.data.find((u) => u.username === "napat");
  assert.equal((await call("PATCH", `/admin/users/${napat.id}`, { token: admin, body: { active: false } })).status, 200);
  assert.equal((await call("POST", "/auth/login", { body: { username: "napat", password: "1234" } })).status, 403);
  assert.equal((await call("GET", "/finance", { token: napatToken })).status, 403);
});

test("แอดมินแก้ไขบัญชีตนเองไม่ได้ → 403", async () => {
  const admin = await login("admin", "admin");
  const me = (await call("GET", "/auth/me", { token: admin })).json.data;
  assert.equal((await call("PATCH", `/admin/users/${me.id}`, { token: admin, body: { role: "student" } })).status, 403);
});

test("ภาพรวมระบบของแอดมินคำนวณจากข้อมูลจริง", async () => {
  const admin = await login("admin", "admin");
  const o = (await call("GET", "/admin/overview", { token: admin })).json.data;
  assert.ok(o.totalUsers >= 4);
  assert.equal(o.newUsersByMonth.length, 6);
  assert.ok(o.categoryShare.some((c) => c.category === "อาหาร"));
});

test("โปรไฟล์: เปลี่ยนชื่อเล่นและรูป, รูปไม่ใช่ภาพ → 400", async () => {
  const token = await login("somying", "1234");
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const r = await call("PUT", "/auth/me", { token, body: { nickname: "หญิง", avatar: png } });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.nickname, "หญิง");
  assert.equal((await call("GET", "/auth/me", { token })).json.data.avatar, png);
  assert.equal((await call("PUT", "/auth/me", { token, body: { avatar: "javascript:alert(1)" } })).status, 400);
  assert.equal((await call("PUT", "/auth/me", { token, body: { avatar: "" } })).json.data.avatar, "");
  // รายชื่อผู้ใช้ของแอดมินไม่ส่งรูปโปรไฟล์ไปด้วย
  const admin = await login("admin", "admin");
  assert.equal((await call("GET", "/admin/users", { token: admin })).json.data[0].avatar, undefined);
});

test("เปลี่ยนรหัสผ่าน: รหัสเดิมผิด → 400, ถูก → ใช้รหัสใหม่ login ได้", async () => {
  const token = await login("somying", "1234");
  const bad = await call("PUT", "/auth/password", { token, body: { currentPassword: "nope", newPassword: "5678" } });
  assert.equal(bad.status, 400);
  assert.equal((await call("PUT", "/auth/password", { token, body: { currentPassword: "1234", newPassword: "1234" } })).status, 400);
  assert.equal((await call("PUT", "/auth/password", { token, body: { currentPassword: "1234", newPassword: "5678" } })).status, 200);
  assert.equal((await call("POST", "/auth/login", { body: { username: "somying", password: "1234" } })).status, 401);
  assert.equal((await call("POST", "/auth/login", { body: { username: "somying", password: "5678" } })).status, 200);
});

test("login ถี่เกินกำหนด → 429", async () => {
  let last;
  for (let i = 0; i < 45; i++) {
    last = await call("POST", "/auth/login", { body: { username: "x", password: "y" } });
    if (last.status === 429) break;
  }
  assert.equal(last.status, 429);
});
