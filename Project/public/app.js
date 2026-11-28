const $ = (s) => document.querySelector(s),
  fmt = (n) => n.toLocaleString("th-TH");
const now = () =>
  new Date().toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });
const colors = [
  "#12a150",
  "#7ed957",
  "#2f9e8f",
  "#f5a524",
  "#3b82f6",
  "#a3b18a",
];
const ICON = {
  อาหาร: "🍽",
  เดินทาง: "🚆",
  การเรียน: "📚",
  บันเทิง: "🎬",
  รายได้: "💼",
};
const ROLE = { student: "นักเรียน", admin: "ผู้ดูแลระบบ" };
const NAV = {
  student: [
    ["dash", "ภาพรวม", "🏠"],
    ["tx", "ธุรกรรม", "🧾"],
    ["cal", "ปฏิทิน", "📅"],
    ["bud", "งบประมาณ", "🎯"],
    ["goal", "เป้าหมายการออม", "🐷"],
    ["ach", "ความสำเร็จ", "🏆"],
    ["profile", "โปรไฟล์", "👤"],
  ],
  admin: [
    ["a-dash", "ภาพรวมระบบ", "📊"],
    ["a-users", "จัดการผู้ใช้", "👥"],
    ["a-cats", "จัดการหมวดหมู่", "🏷"],
    ["a-log", "บันทึกกิจกรรม", "📋"],
    ["profile", "โปรไฟล์", "👤"],
  ],
};
function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}
/* ---- เชื่อมต่อ REST API (JWT เก็บใน localStorage ส่งผ่าน Authorization: Bearer) ---- */
const TOKEN_KEY = "studentFinanceToken";
const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* โหมดส่วนตัวบางเบราว์เซอร์ */
  }
};
async function api(method, path, body) {
  const token = getToken();
  let res;
  try {
    res = await fetch("/api" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ (เปิดเซิร์ฟเวอร์ด้วย npm start หรือยัง?)");
  }
  const json = res.status === 204 ? {} : await res.json().catch(() => ({}));
  // token หมดอายุ/ถูกระงับ ระหว่างใช้งาน → กลับหน้าเข้าสู่ระบบ
  if ((res.status === 401 || res.status === 403) && token && $("#app") && !path.startsWith("/auth/login")) {
    if (res.status === 401 || /ระงับ/.test(json.error || "")) {
      setToken(null);
      alertLater(json.error);
      window.location.replace("login.html");
    }
  }
  if (!res.ok) throw new Error(json.error || `เกิดข้อผิดพลาด (${res.status})`);
  return json.data;
}
// ฝากข้อความไว้แสดงที่หน้าเข้าสู่ระบบ
const alertLater = (msg) => {
  try {
    if (msg) sessionStorage.setItem("studentFinanceNotice", msg);
  } catch {
    /* ignore */
  }
};
// อ่านเวลาหมดอายุจาก payload ของ JWT (แสดงที่ป้าย JWT)
function tokenExpiry() {
  try {
    const payload = JSON.parse(atob(getToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return new Date(payload.exp * 1000);
  } catch {
    return null;
  }
}
// เรียก API แล้วโหลดข้อมูลใหม่ + แสดงผล; ถ้าผิดพลาดแสดงข้อความจากเซิร์ฟเวอร์
async function act(fn, okMsg) {
  try {
    const result = await fn();
    await refresh();
    if (okMsg) toast(typeof okMsg === "function" ? okMsg(result) : okMsg);
    return result;
  } catch (err) {
    toast(err.message);
    return undefined;
  }
}

/* ---- วันที่ (เก็บเป็น YYYY-MM-DD ตามเวลาเครื่อง) ---- */
const OTHER = "อื่น ๆ";
const pad = (n) => String(n).padStart(2, "0");
const iso = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromIso = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const todayIso = () => iso(new Date());
const daysAgo = (n) => {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return iso(date);
};
const ym = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const fmtDay = (s) =>
  fromIso(s).toLocaleDateString("th-TH", { day: "numeric", month: "short" });
const fmtDateTime = (isoString) =>
  isoString
    ? new Date(isoString).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })
    : "ยังไม่เคยเข้าสู่ระบบ";
const txDay = (x) => (x.date ? fmtDay(x.date) : "-");
// ชื่อหมวดที่แสดง: “อื่น ๆ · ค่าโทรศัพท์”
const catLabel = (x) => (x.c === OTHER && x.other ? `${OTHER} · ${x.other}` : x.c);

/* ---- สถานะในหน้าเว็บ (โหลดจาก API) ---- */
let cur = null,
  q = "";
let cats = [],
  catIds = {},
  catBudget = {},
  catNotes = {};
let budget = {},
  budgetNotes = {},
  startingBalance = 0,
  spent = {};
let tx = [],
  goals = [],
  bills = [];
let users = [],
  logs = [],
  overview = null;
let calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  calSel = todayIso();

// แปลงข้อมูลจาก API (ชื่อเต็ม) เป็นรูปแบบที่หน้าเว็บใช้
const fromTx = (x) => ({
  id: x.id,
  date: x.date,
  t: x.type === "income" ? "inc" : "exp",
  c: x.category,
  other: x.other || "",
  n: x.note,
  a: x.amount,
});
const fromGoal = (g) => ({
  id: g.id,
  i: g.icon,
  n: g.name,
  note: g.note || "",
  cur: g.current,
  tar: g.target,
  created: g.createdAt,
  done: g.doneAt
    ? fromIso(g.doneAt).toLocaleDateString("th-TH", { dateStyle: "medium" })
    : "",
});
const fromBill = (b) => ({
  id: b.id,
  n: b.name,
  a: b.amount,
  day: b.day,
  c: b.category,
  other: b.other || "",
  note: b.note || "",
  paid: b.paidMonths || [],
});
function applyCategories(list) {
  cats = list.map((c) => c.name);
  catIds = Object.fromEntries(list.map((c) => [c.name, c.id]));
  catBudget = Object.fromEntries(list.map((c) => [c.name, c.defaultBudget]));
  catNotes = Object.fromEntries(list.map((c) => [c.name, c.description || ""]));
}
// ยอดใช้จ่ายแต่ละหมวด คำนวณจากรายการจริง
function computeSpent() {
  spent = Object.fromEntries(cats.map((c) => [c, 0]));
  tx.forEach((x) => {
    if (x.t === "exp") spent[x.c] = (spent[x.c] || 0) + x.a;
  });
}
async function loadStudent() {
  const f = await api("GET", "/finance");
  applyCategories(f.categories);
  startingBalance = f.startingBalance;
  budget = Object.fromEntries(f.budgets.map((b) => [b.category, b.amount]));
  budgetNotes = Object.fromEntries(f.budgets.map((b) => [b.category, b.note]));
  tx = f.transactions.map(fromTx);
  goals = f.goals.map(fromGoal);
  bills = f.bills.map(fromBill);
  computeSpent();
}
async function loadAdmin() {
  const [u, l, c, o] = await Promise.all([
    api("GET", "/admin/users"),
    api("GET", "/admin/logs"),
    api("GET", "/categories"),
    api("GET", "/admin/overview"),
  ]);
  users = u.map((x) => ({
    id: x.id,
    u: x.username,
    name: x.name,
    role: x.role,
    on: x.active,
    last: fmtDateTime(x.lastLoginAt),
  }));
  logs = l.map((x) => [fmtDateTime(x.at), x.username, x.action]);
  applyCategories(c);
  overview = o;
}
async function refresh() {
  if (!cur) return;
  if (cur.role === "admin") await loadAdmin();
  else await loadStudent();
  render();
}
function toast(m) {
  const t = $("#toast");
  t.textContent = m;
  t.classList.remove("hide");
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.add("hide"), 2200);
}
/* ---- effects ---- */
// ตัวเลขที่จะนับขึ้นจาก 0 ตอนเปิดหน้า
const countAttr = (value, prefix = "") =>
  `data-count="${value}" data-prefix="${prefix}"`;
function countUp(el) {
  const target = Number(el.dataset.count),
    prefix = el.dataset.prefix,
    start = performance.now(),
    duration = 900;
  const step = (t) => {
    const p = Math.min((t - start) / duration, 1),
      eased = 1 - Math.pow(1 - p, 3);
    el.textContent = prefix + fmt(Math.round(target * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function playEnter(section) {
  section.classList.remove("enter");
  void section.offsetWidth; // รีสตาร์ทแอนิเมชัน
  section
    .querySelectorAll(".hero, .card, .qgrid button, .tip")
    .forEach((el, i) => el.style.setProperty("--d", `${i * 70}ms`));
  section.classList.add("enter");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    section.querySelectorAll("[data-count]").forEach(countUp);
  }
  clearTimeout(playEnter.h);
  playEnter.h = setTimeout(() => section.classList.remove("enter"), 1500);
}
function greeting() {
  const h = new Date().getHours(),
    part = h < 12 ? "เช้า" : h < 17 ? "บ่าย" : h < 19 ? "เย็น" : "ค่ำ";
  return `สวัสดีตอน${part} ${cur.nickname || cur.name} 👋`;
}
function celebrate() {
  if (typeof confetti !== "function") return; // ไม่มีเน็ต: ข้ามไป
  const colors = ["#12a150", "#7ed957", "#f5a524", "#ffffff"];
  confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors });
  setTimeout(
    () => confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0 }, colors }),
    200,
  );
  setTimeout(
    () => confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1 }, colors }),
    350,
  );
}
// isGoal: เป้าหมายการออม ยิ่งเต็มยิ่งดี จึงไม่ใช้สีเตือนแบบงบประมาณ
const bar = (s, b, isGoal = false) =>
  `<div class="prog"><i class="${isGoal ? "" : s > b ? "o" : b > 0 && s / b > 0.8 ? "w" : ""}" style="width:${b > 0 ? Math.min((s / b) * 100, 100) : 0}%"></i></div>`;
/* ---- วิเคราะห์ข้อมูล ---- */
// รวมรายจ่าย 7 วันล่าสุด เทียบกับ 7 วันก่อนหน้า
function weekCompare(week) {
  const now = week.reduce((s, v) => s + v, 0),
    prev = [...Array(7)].reduce((s, _, k) => s + dayOut(daysAgo(7 + k)), 0);
  if (!prev) return `<p class="trend muted">รวม ฿${fmt(now)}</p>`;
  const pct = Math.round(((now - prev) / prev) * 100),
    up = pct > 0;
  return `<p class="trend">รวม ฿${fmt(now)} <span class="${up ? "exp" : "inc"}">${up ? "▲" : "▼"} ${Math.abs(pct)}%</span> <span class="muted">จาก 7 วันก่อนหน้า</span></p>`;
}
// คำแนะนำจากข้อมูลจริง: หมวดที่ใช้เกิน/ใกล้เกินงบมากที่สุด
function adviceText() {
  const rows = cats
    .map((c) => ({ c, s: spent[c] || 0, b: budget[c] || 0 }))
    .filter((r) => r.b > 0)
    .map((r) => ({ ...r, ratio: r.s / r.b }))
    .sort((a, b) => b.ratio - a.ratio);
  const top = rows[0];
  if (!top || !tx.length) return "เริ่มบันทึกรายรับ–รายจ่ายทุกวัน แล้วระบบจะช่วยวิเคราะห์การใช้เงินให้";
  const pct = Math.round(top.ratio * 100);
  if (top.ratio > 1)
    return `หมวด${top.c}ใช้เกินงบแล้ว ${pct}% (เกิน ฿${fmt(top.s - top.b)}) ลองลดรายจ่ายหมวดนี้ หรือปรับงบให้ตรงกับการใช้จริง`;
  if (top.ratio >= 0.8)
    return `หมวด${top.c}ใช้ไปแล้ว ${pct}% ของงบ เหลืออีก ฿${fmt(top.b - top.s)} ควรใช้อย่างระวังในช่วงที่เหลือของเดือน`;
  return `ใช้จ่ายอยู่ในงบทุกหมวด หมวดที่ใช้มากที่สุดคือ${top.c} (${pct}% ของงบ) รักษาวินัยแบบนี้ต่อไป 👍`;
}
// คาดการณ์วันที่จะออมครบ จากอัตราการออมเฉลี่ยต่อวันตั้งแต่เริ่มตั้งเป้าหมาย
function goalEta(g) {
  if (!g.created || g.cur <= 0) return "⏳ เติมเงินครั้งแรกเพื่อดูวันที่คาดว่าจะครบ";
  const days = Math.max(1, Math.round((Date.now() - new Date(g.created)) / 864e5)),
    rate = g.cur / days,
    eta = new Date();
  eta.setDate(eta.getDate() + Math.ceil((g.tar - g.cur) / rate));
  return `📅 คาดว่าจะครบ ${eta.toLocaleDateString("th-TH", { dateStyle: "medium" })} (ออมเฉลี่ย ฿${fmt(Math.round(rate))}/วัน)`;
}
/* ---- student views ---- */
function sDash() {
  const inc =
      tx.filter((x) => x.t === "inc").reduce((s, x) => s + x.a, 0) +
      startingBalance,
    out = Object.values(spent).reduce((s, v) => s + v, 0),
    // รายจ่าย 7 วันล่าสุด คำนวณจากธุรกรรมจริง
    last7 = [...Array(7)].map((_, k) => daysAgo(6 - k)),
    week = last7.map((d) => dayOut(d)),
    wd = last7.map((d) => ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."][fromIso(d).getDay()]),
    mx = Math.max(...week, 1);
  let acc = 0;
  const keys = Object.keys(spent),
    g = keys
      .map((k, i) => {
        const a = (acc / (out || 1)) * 100;
        acc += spent[k];
        return `${colors[i % 6]} ${a}% ${(acc / (out || 1)) * 100}%`;
      })
      .join(",");
  const saved = goals.reduce((s, x) => s + x.cur, 0);
  return `<div class="dash-top"><div class="dash-main"><div class="hero"><div><small>ยอดเงินคงเหลือ</small><b ${countAttr(inc - out, "฿")}>฿${fmt(inc - out)}</b></div>
 <div class="side"><div>รายได้เดือนนี้<b ${countAttr(inc, "฿")}>฿${fmt(inc)}</b></div><div>รายจ่ายเดือนนี้<b ${countAttr(out, "฿")}>฿${fmt(out)}</b></div><div>เงินออมสะสม<b ${countAttr(saved, "฿")}>฿${fmt(saved)}</b></div></div></div>
 ${remindHtml(true)}
 <div class="qgrid"><button onclick="go('tx')"><span class="ic">➕</span>บันทึกรายการ</button><button onclick="go('bud')"><span class="ic">🎯</span>ตั้งงบประมาณ</button><button onclick="go('goal')"><span class="ic">🐷</span>เป้าหมายออม</button></div></div>
 ${miniCal()}</div>
 <div class="grid g2"><div class="card"><h3>📈 รายจ่าย 7 วันล่าสุด (บาท)</h3>${weekCompare(week)}<div class="bars">${week.map((v, i) => `<div><i style="height:${(v / mx) * 125}px;--i:${i}"></i>${wd[i]}<br>${v}</div>`).join("")}</div></div>
 <div class="card"><h3>🥧 สัดส่วนรายจ่ายตามหมวดหมู่</h3><div class="donutwrap"><div class="donut" style="background:conic-gradient(${g})"></div><div class="legend">${keys.map((k, i) => `<div><span style="background:${colors[i % 6]}"></span>${escapeHtml(k)} ฿${fmt(spent[k])}</div>`).join("")}</div></div></div></div>
 <div class="tip"><b>💡 ข้อแนะนำทางการเงิน</b><br>${escapeHtml(adviceText())}</div>`;
}
/* ---- ฟอร์มหมวดหมู่ + ช่อง “ระบุ” เมื่อเลือกอื่น ๆ ---- */
const catOptions = () =>
  cats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
const otherInput = (id) =>
  `<input id="${id}" class="hide" maxlength="40" placeholder="ระบุหมวด “อื่น ๆ” เช่น ค่าโทรศัพท์" aria-label="ระบุหมวดอื่น ๆ">`;
function toggleOther(selId, otherId) {
  const sel = $("#" + selId),
    other = $("#" + otherId),
    show = sel.value === OTHER && !sel.disabled;
  other.classList.toggle("hide", !show);
  other.required = show;
  if (show) other.focus({ preventScroll: true });
}
// อ่านค่าช่อง “ระบุ” ถ้าเลือกอื่น ๆ แต่ไม่กรอก คืน null
function readOther(category, otherId) {
  if (category !== OTHER) return "";
  const value = $("#" + otherId).value.trim();
  if (!value) {
    toast("กรุณาระบุรายละเอียดของหมวด “อื่น ๆ”");
    return null;
  }
  return value;
}
const noteLine = (text) =>
  text ? `<small class="note">📝 ${escapeHtml(text)}</small>` : "";
const dayOut = (d) =>
  tx.filter((x) => x.t === "exp" && x.date === d).reduce((s, x) => s + x.a, 0);
function sTx() {
  return `<div class="card"><h3>✍️ บันทึกรายการใหม่</h3><form class="inl" onsubmit="addTx(event)">
 <select id="f-type" aria-label="ประเภท" onchange="$('#f-cat').disabled=this.value==='inc';toggleOther('f-cat','f-other')"><option value="exp">รายจ่าย</option><option value="inc">รายได้</option></select>
 <select id="f-cat" aria-label="หมวดหมู่" onchange="toggleOther('f-cat','f-other')">${catOptions()}</select>${otherInput("f-other")}
 <input id="f-note" placeholder="รายละเอียด เช่น ข้าวกลางวัน" maxlength="60" required>
 <input id="f-date" type="date" value="${todayIso()}" max="${todayIso()}" aria-label="วันที่" required>
 <input id="f-amt" type="number" min="1" placeholder="จำนวนเงิน" required><button class="pri">บันทึก</button></form></div>
 <div class="card" style="margin-top:16px"><h3>🧾 รายการธุรกรรมล่าสุด</h3>${
   tx.length
     ? tx
         .map(
           (x, i) => `<div class="tx"><div class="ic">${ICON[x.c] || "🏷"}</div><div class="m">${escapeHtml(x.n)}<small>${escapeHtml(catLabel(x))} · ${escapeHtml(txDay(x))}</small></div>
 <b class="${x.t}">${x.t === "exp" ? "−" : "+"}฿${fmt(x.a)}</b><button class="sm" onclick="delTx(${x.id})">ลบ</button></div>`,
         )
         .join("")
     : `<p class="muted">ยังไม่มีรายการ เริ่มบันทึกรายการแรกด้านบนได้เลย</p>`
 }</div>`;
}
function sBud() {
  return `<div class="card"><h3>⚙️ ตั้งงบประมาณรายเดือน</h3><form class="inl" onsubmit="setBudget(event)">
 <select id="budget-cat" aria-label="หมวดหมู่">${catOptions()}</select>
 <input id="budget-amount" type="number" min="0" step="1" placeholder="งบประมาณ (บาท)" required>
 <input id="budget-note" maxlength="60" placeholder="รายละเอียด (ไม่บังคับ) เช่น ค่าข้าวที่มหาลัย"><button class="pri">บันทึกงบประมาณ</button></form></div>
 <div class="card" style="margin-top:16px"><h3>🎯 งบประมาณรายเดือนแยกตามหมวดหมู่</h3>${cats
   .map((c) => {
     const b = budget[c] ?? 0,
       s = spent[c] ?? 0,
       percent = b > 0 ? Math.round((s / b) * 100) : 0;
     return `<div class="item"><div class="row"><b>${escapeHtml(c)}</b><span>฿${fmt(s)} / ฿${fmt(b)}</span></div>${noteLine(budgetNotes[c] || catNotes[c])}${bar(s, b)}<small>ใช้ไปแล้ว ${percent}%</small></div>`;
   })
   .join("")}</div>`;
}
/* ---- ปฏิทิน + รายจ่ายประจำ ---- */
const dueDay = (bill, y, m) => Math.min(bill.day, daysIn(y, m));
// งวดถัดไปที่ยังไม่จ่าย: เดือนนี้ ถ้าจ่ายแล้วเป็นเดือนหน้า
function nextDue(bill) {
  const today = fromIso(todayIso());
  let y = today.getFullYear(),
    m = today.getMonth();
  if (bill.paid.includes(`${y}-${pad(m + 1)}`)) {
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  const due = new Date(y, m, dueDay(bill, y, m));
  return { key: `${y}-${pad(m + 1)}`, days: Math.round((due - today) / 864e5) };
}
const dueText = (days) =>
  days < 0 ? `เลยกำหนด ${-days} วัน` : days === 0 ? "ครบกำหนดวันนี้" : days === 1 ? "พรุ่งนี้" : `อีก ${days} วัน`;
function remindHtml(withLink) {
  const soon = bills
    .map((b) => ({ b, ...nextDue(b) }))
    .filter((x) => x.days <= 3)
    .sort((x, y) => x.days - y.days);
  if (!soon.length) return "";
  return `<div class="remind"><b>🔔 ใกล้ถึงกำหนดจ่าย</b>${soon
    .map((x) => `<span class="${x.days < 0 ? "late" : ""}">${escapeHtml(x.b.n)} ฿${fmt(x.b.a)} · ${dueText(x.days)}</span>`)
    .join("")}${withLink ? `<button class="sm" onclick="go('cal')">ดูในปฏิทิน</button>` : ""}</div>`;
}
// รายจ่ายรายวันของเดือน และระดับสี (ใช้ทั้งปฏิทินใหญ่และปฏิทินเล็ก)
const dailyLimit = (y, m) =>
  Object.values(budget).reduce((s, v) => s + v, 0) / daysIn(y, m);
function spendByDay(key) {
  const byDay = {};
  tx.forEach((x) => {
    if (x.t === "exp" && x.date && x.date.startsWith(key))
      byDay[x.date] = (byDay[x.date] || 0) + x.a;
  });
  return byDay;
}
const heatLevel = (amt, limit) =>
  !amt ? "" : amt <= limit * 0.5 ? "l1" : amt <= limit ? "l2" : "over";
const WD = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
function miniCal() {
  const now = new Date(),
    y = now.getFullYear(),
    m = now.getMonth(),
    key = ym(now),
    today = todayIso(),
    limit = dailyLimit(y, m),
    byDay = spendByDay(key);
  let cells = WD.map((w) => `<span class="mwd">${w}</span>`).join("");
  cells += `<span></span>`.repeat(new Date(y, m, 1).getDay());
  for (let d = 1; d <= daysIn(y, m); d++) {
    const ds = `${key}-${pad(d)}`,
      amt = byDay[ds] || 0,
      bill = bills.some((b) => dueDay(b, y, m) === d && !b.paid.includes(key));
    cells += `<button class="mday ${heatLevel(amt, limit)}${ds === today ? " today" : ""}" onclick="openDay('${ds}')" title="${fmtDay(ds)}${amt ? ` · รายจ่าย ฿${fmt(amt)}` : ""}${bill ? " · มีรายจ่ายประจำ" : ""}">${d}${bill ? "<i></i>" : ""}</button>`;
  }
  return `<div class="card minical"><div class="row mhead"><h3>📅 ${now.toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</h3><button class="sm" onclick="go('cal')">ดูทั้งหมด</button></div>
 <div class="mgrid">${cells}</div>
 <div class="mlegend"><span><b class="lv l1"></b>น้อย</span><span><b class="lv l2"></b>ใกล้งบ</span><span><b class="lv over"></b>เกินงบ</span><span><i></i>ครบกำหนดจ่าย</span></div></div>`;
}
// คลิกวันในปฏิทินเล็ก → เปิดหน้าปฏิทินที่วันนั้น
function openDay(ds) {
  const d = fromIso(ds);
  calSel = ds;
  calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  rerenderCal();
  go("cal");
}
function sCal() {
  const y = calMonth.getFullYear(),
    m = calMonth.getMonth(),
    n = daysIn(y, m),
    key = ym(calMonth),
    today = todayIso(),
    limit = dailyLimit(y, m),
    byDay = spendByDay(key);
  const monthOut = Object.values(byDay).reduce((s, v) => s + v, 0),
    overDays = Object.values(byDay).filter((v) => v > limit).length;
  let cells = WD.map((w) => `<div class="wd">${w}</div>`).join("");
  cells += `<div></div>`.repeat(new Date(y, m, 1).getDay());
  for (let d = 1; d <= n; d++) {
    const ds = `${key}-${pad(d)}`,
      amt = byDay[ds] || 0,
      lvl = heatLevel(amt, limit),
      chips = bills
        .filter((b) => dueDay(b, y, m) === d)
        .map((b) => {
          const paid = b.paid.includes(key);
          return `<span class="chip ${paid ? "paid" : ""}" title="${escapeHtml(b.n)}">${paid ? "✓" : "📌"} ${escapeHtml(b.n)}</span>`;
        })
        .join("");
    cells += `<button class="day ${lvl}${ds === today ? " today" : ""}${ds === calSel ? " sel" : ""}${ds > today ? " future" : ""}" onclick="selDay('${ds}')" aria-label="${fmtDay(ds)}"><span class="dn">${d}</span>${amt ? `<span class="amt">฿${fmt(amt)}</span>` : ""}${chips}</button>`;
  }
  return `${remindHtml(false)}<div class="grid g4" style="margin-top:0">
 <div class="card kpi"><span class="ic">💸</span><div><small>รายจ่ายเดือนนี้</small><br><b>฿${fmt(monthOut)}</b></div></div>
 <div class="card kpi"><span class="ic">📏</span><div><small>งบเฉลี่ยต่อวัน</small><br><b>฿${fmt(Math.round(limit))}</b></div></div>
 <div class="card kpi"><span class="ic">🔥</span><div><small>วันที่ใช้เกินงบ</small><br><b>${overDays} วัน</b></div></div></div>
 <div class="calwrap"><div class="card"><div class="cal-head"><button class="sm" onclick="calNav(-1)" aria-label="เดือนก่อน">◀</button><b>${calMonth.toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</b><button class="sm" onclick="calNav(1)" aria-label="เดือนถัดไป">▶</button></div>
 <div class="cal">${cells}</div>
 <div class="legend cal-legend"><div><span class="lv"></span>ไม่มีรายจ่าย</div><div><span class="lv l1"></span>ใช้น้อย</div><div><span class="lv l2"></span>ใกล้งบต่อวัน</div><div><span class="lv over"></span>เกินงบต่อวัน</div><div>📌 รายจ่ายประจำ</div></div></div>
 <div>${dayDetail()}${billsCard()}</div></div>`;
}
function dayDetail() {
  const items = tx.filter((x) => x.date === calSel),
    d = fromIso(calSel),
    due = bills.filter((b) => dueDay(b, d.getFullYear(), d.getMonth()) === d.getDate());
  return `<div class="card"><h3>🗓 ${d.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long" })}</h3>${
    items.length || due.length
      ? items
          .map((x) => `<div class="tx"><div class="ic">${ICON[x.c] || "🏷"}</div><div class="m">${escapeHtml(x.n)}<small>${escapeHtml(catLabel(x))}</small></div><b class="${x.t}">${x.t === "exp" ? "−" : "+"}฿${fmt(x.a)}</b></div>`)
          .join("") +
        due
          .map((b) => `<div class="tx"><div class="ic">📌</div><div class="m">${escapeHtml(b.n)}<small>รายจ่ายประจำ · ${escapeHtml(catLabel(b))}</small></div><b>฿${fmt(b.a)}</b></div>`)
          .join("") +
        `<div class="row day-total"><span>รวมรายจ่ายวันนี้</span><b>฿${fmt(dayOut(calSel))}</b></div>`
      : `<p class="muted">ไม่มีรายการในวันนี้ 🌱</p>`
  }${dayForm()}</div>`;
}
// ฟอร์มเพิ่มรายการของวันที่เลือก (ติ๊ก “ทำซ้ำทุกเดือน” = ตั้งเป็นรายจ่ายประจำด้วย)
function dayForm() {
  const future = calSel > todayIso(),
    day = fromIso(calSel).getDate();
  return `<form class="dayform" onsubmit="addDayTx(event)"><b>➕ เพิ่มรายการวันที่ ${fmtDay(calSel)}</b>
 <div class="dayform-grid">
 <select id="d-type" aria-label="ประเภท" ${future ? "disabled" : ""} onchange="const inc=this.value==='inc';$('#d-cat').disabled=inc;$('#d-rep').disabled=inc;if(inc)$('#d-rep').checked=false;toggleOther('d-cat','d-other')"><option value="exp">รายจ่าย</option><option value="inc">รายได้</option></select>
 <select id="d-cat" aria-label="หมวดหมู่" onchange="toggleOther('d-cat','d-other')">${catOptions()}</select>${otherInput("d-other")}
 <input id="d-note" maxlength="60" placeholder="รายละเอียด เช่น ข้าวกลางวัน" required>
 <input id="d-amt" type="number" min="1" placeholder="จำนวนเงิน" required></div>
 <label class="rep"><input type="checkbox" id="d-rep" ${future ? "checked disabled" : ""}> 🔁 ทำซ้ำทุกเดือน (รายจ่ายประจำทุกวันที่ ${day})</label>
 ${future ? `<small class="muted">วันนี้ยังไม่ถึง จึงตั้งได้เฉพาะรายจ่ายประจำ</small>` : ""}
 <button class="pri block">บันทึก</button></form>`;
}
async function addDayTx(e) {
  e.preventDefault();
  const future = calSel > todayIso(),
    t = future ? "exp" : $("#d-type").value,
    c = t === "inc" ? "รายได้" : $("#d-cat").value,
    other = readOther(c, "d-other");
  if (other === null) return;
  const n = $("#d-note").value.trim(),
    a = Number($("#d-amt").value),
    repeat = t === "exp" && (future || $("#d-rep").checked);
  await act(async () => {
    if (!future) {
      await api("POST", "/transactions", {
        type: t === "inc" ? "income" : "expense", category: c, other, note: n, amount: a, date: calSel,
      });
    }
    if (repeat) {
      const d = fromIso(calSel),
        now = new Date(),
        thisMonth = ym(now),
        key = ym(d),
        paid = [];
      if (!future) paid.push(key); // งวดของวันที่เลือกจ่ายไปแล้วในรายการนี้
      // เริ่มเดือนหน้า ถ้าวันจ่ายของเดือนนี้ผ่านไปแล้ว หรือเลือกวันในเดือนถัดไป
      const passed = dueDay({ day: d.getDate() }, now.getFullYear(), now.getMonth()) < now.getDate();
      if ((key < thisMonth && passed) || key > thisMonth) paid.push(thisMonth);
      await api("POST", "/bills", {
        name: n, amount: a, day: d.getDate(), category: c, other, note: "", paidMonths: [...new Set(paid)],
      });
    }
  }, future
      ? `ตั้ง “${n}” เป็นรายจ่ายประจำทุกวันที่ ${fromIso(calSel).getDate()} แล้ว`
      : repeat
        ? `บันทึก “${n}” และตั้งเป็นรายจ่ายประจำแล้ว`
        : `บันทึก “${n}” แล้ว`);
}
function billsCard() {
  return `<div class="card" style="margin-top:16px"><h3>📌 รายจ่ายประจำ</h3>
 ${bills.length ? "" : `<p class="muted">ยังไม่มีรายจ่ายประจำ ติ๊ก “ทำซ้ำทุกเดือน” ตอนเพิ่มรายการเพื่อสร้าง</p>`}
 ${bills
   .map((b, i) => {
     const nd = nextDue(b);
     return `<div class="tx bill"><div class="ic">📌</div><div class="m">${escapeHtml(b.n)}<small>${escapeHtml(catLabel(b))} · ทุกวันที่ ${b.day}</small>${noteLine(b.note)}</div>
 <div class="bill-r"><b>฿${fmt(b.a)}</b><small class="${nd.days < 0 ? "exp" : nd.days <= 3 ? "warn" : "muted"}">${dueText(nd.days)}</small></div>
 <button class="sm" onclick="payBill(${b.id})">✓ จ่ายแล้ว</button><button class="sm" onclick="delBill(${b.id})">ลบ</button></div>`;
   })
   .join("")}</div>`;
}
function rerenderCal() {
  $("#cal").innerHTML = sCal();
}
function selDay(ds) {
  calSel = ds;
  rerenderCal();
}
function calNav(dir) {
  calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + dir, 1);
  rerenderCal();
}
async function payBill(id) {
  const b = bills.find((x) => x.id === id);
  await confirmAct(
    { title: `จ่าย “${b.n}” แล้ว?`, message: `ระบบจะบันทึกรายจ่าย ฿${fmt(b.a)} วันนี้ และนับเป็นงวด${dueText(nextDue(b).days) === "ครบกำหนดวันนี้" ? "นี้" : "ถัดไป"}`, confirmText: "บันทึกการจ่าย", icon: "💸" },
    () => api("POST", `/bills/${id}/pay`, { month: nextDue(b).key }),
    `บันทึกการจ่าย “${b.n}” ฿${fmt(b.a)} แล้ว`,
  );
}
async function delBill(id) {
  const b = bills.find((x) => x.id === id);
  await confirmAct(
    { title: `ลบรายจ่ายประจำ “${b.n}”?`, message: "จะไม่มีการแจ้งเตือนรายการนี้อีก (รายจ่ายที่บันทึกไปแล้วยังอยู่)", confirmText: "ลบ", danger: true, icon: "🗑" },
    () => api("DELETE", `/bills/${id}`),
    `ลบ “${b.n}” แล้ว`,
  );
}
function sGoal() {
  return `<div class="card"><h3>➕ เพิ่มเป้าหมายการออม</h3><form class="inl" onsubmit="addSavingsGoal(event)">
 <input id="goal-name" placeholder="ชื่อเป้าหมาย" maxlength="40" required><input id="goal-target" type="number" min="1" step="1" placeholder="ยอดเงินเป้าหมาย (บาท)" required>
 <input id="goal-note" maxlength="60" placeholder="รายละเอียด (ไม่บังคับ) เช่น MacBook Air M3">
 <button class="pri">เพิ่มเป้าหมาย</button></form></div>
 ${
   goals.some((x) => !isDone(x))
     ? `<div class="grid g2">${goals
         .map((x, index) => {
           if (isDone(x)) return ""; // ครบแล้วย้ายไปหน้าความสำเร็จ
           const p = Math.round((x.cur / x.tar) * 100),
             left = x.tar - x.cur;
           return `<div class="card"><h3>${x.i} ${escapeHtml(x.n)}</h3>${noteLine(x.note)}<div class="row"><span>ออมแล้ว ฿${fmt(x.cur)}</span><span>เป้าหมาย ฿${fmt(x.tar)}</span></div>${bar(x.cur, x.tar, true)}<div class="row"><small>สำเร็จ ${p}%</small><small>ขาดอีก ฿${fmt(left)}</small></div><small class="eta">${goalEta(x)}</small>
 <form class="inl contribution-form" onsubmit="addSavings(event, ${x.id})"><input type="number" min="1" max="${left}" step="1" placeholder="เติมได้สูงสุด ฿${fmt(left)}" aria-label="จำนวนเงินที่ต้องการเติม" required><button class="pri">เติมเงิน</button></form></div>`;
         })
         .join("")}</div>`
     : `<div class="card empty"><span class="big">🐷</span><b>ยังไม่มีเป้าหมายที่กำลังออม</b><small>เพิ่มเป้าหมายใหม่ด้านบนเพื่อเริ่มออมเงิน</small></div>`
 }`;
}
const isDone = (goal) => goal.cur >= goal.tar;
function sAch() {
  const done = goals.filter(isDone),
    total = done.reduce((s, x) => s + x.tar, 0);
  if (!done.length) {
    return `<div class="card empty"><span class="big">🏆</span><b>ยังไม่มีเป้าหมายที่สำเร็จ</b><small>ออมเงินให้ครบเป้าหมาย แล้วถ้วยรางวัลจะมาอยู่ที่นี่</small><button class="pri" onclick="go('goal')">ไปที่เป้าหมายการออม</button></div>`;
  }
  return `<div class="grid g4" style="margin-top:0">
 <div class="card kpi"><span class="ic">🏆</span><div><small>เป้าหมายที่สำเร็จ</small><br><b ${countAttr(done.length)}>${done.length}</b></div></div>
 <div class="card kpi"><span class="ic">💰</span><div><small>ยอดออมที่ทำสำเร็จ</small><br><b ${countAttr(total, "฿")}>฿${fmt(total)}</b></div></div></div>
 <div class="grid g3">${done
   .map(
     (x) => `<div class="card trophy"><div class="medal">${x.i}</div><h3>${escapeHtml(x.n)}</h3>${noteLine(x.note)}
 <b>฿${fmt(x.tar)}</b><span class="st ok">✔ สำเร็จ 100%</span><small>${x.done ? `ทำสำเร็จเมื่อ ${escapeHtml(x.done)}` : "ทำสำเร็จแล้ว"}</small></div>`,
   )
   .join("")}</div>`;
}
async function setBudget(e) {
  e.preventDefault();
  const category = $("#budget-cat").value,
    note = $("#budget-note").value.trim();
  await act(
    () => api("PUT", `/budgets/${encodeURIComponent(category)}`, { amount: Number($("#budget-amount").value), note }),
    `ตั้งงบประมาณหมวด${category}แล้ว`,
  );
}
async function addSavingsGoal(e) {
  e.preventDefault();
  await act(
    () => api("POST", "/goals", {
      name: $("#goal-name").value.trim(),
      note: $("#goal-note").value.trim(),
      target: Number($("#goal-target").value),
    }),
    "เพิ่มเป้าหมายการออมแล้ว",
  );
}
async function addSavings(e, id) {
  e.preventDefault();
  const amount = Number(e.currentTarget.querySelector("input").value);
  const updated = await act(() => api("POST", `/goals/${id}/contributions`, { amount }));
  if (!updated) return;
  if (updated.doneAt) {
    go("ach");
    celebrate();
    toast(`🎉 ยินดีด้วย! ออมครบเป้าหมาย “${updated.name}” แล้ว`);
  } else {
    toast("เติมเงินเข้าเป้าหมายแล้ว");
  }
}
async function addTx(e) {
  e.preventDefault();
  const t = $("#f-type").value,
    c = t === "inc" ? "รายได้" : $("#f-cat").value,
    date = $("#f-date").value || todayIso(),
    other = readOther(c, "f-other");
  if (other === null) return;
  if (date > todayIso()) return toast("บันทึกรายการล่วงหน้าไม่ได้");
  await act(
    () => api("POST", "/transactions", {
      type: t === "inc" ? "income" : "expense", category: c, other,
      note: $("#f-note").value.trim(), amount: Number($("#f-amt").value), date,
    }),
    "บันทึกรายการเรียบร้อย",
  );
}
async function delTx(id) {
  const x = tx.find((t) => t.id === id);
  await confirmAct(
    { title: "ลบรายการนี้?", message: `“${x.n}” ${x.t === "exp" ? "−" : "+"}฿${fmt(x.a)} (${txDay(x)}) จะถูกลบถาวร`, confirmText: "ลบรายการ", danger: true, icon: "🗑" },
    () => api("DELETE", `/transactions/${id}`),
    "ลบรายการแล้ว",
  );
}
/* ---- admin views ---- */
function aDash() {
  // ทุกตัวเลขมาจาก GET /api/admin/overview (คำนวณจากข้อมูลจริง)
  const o = overview,
    m = o.newUsersByMonth,
    mx = Math.max(...m.map((x) => x.count), 1),
    monthName = (k) => fromIso(`${k}-01`).toLocaleDateString("th-TH", { month: "short" });
  return `<div class="grid g4" style="margin-top:0">${[
    ["👥", "ผู้ใช้ทั้งหมด", o.totalUsers],
    ["✅", "ผู้ใช้ที่ใช้งานอยู่", o.activeUsers],
    ["🔁", "ธุรกรรมวันนี้", o.transactionsToday],
    ["🧾", "ธุรกรรมทั้งหมด", o.totalTransactions],
  ]
    .map(
      (k) =>
        `<div class="card kpi"><span class="ic">${k[0]}</span><div><small>${k[1]}</small><br><b ${countAttr(k[2])}>${fmt(k[2])}</b></div></div>`,
    )
    .join("")}</div>
 <div class="grid g2"><div class="card"><h3>👥 ผู้ใช้ใหม่รายเดือน</h3><div class="bars">${m.map((v, i) => `<div><i style="height:${(v.count / mx) * 125}px;--i:${i}"></i>${monthName(v.month)}<br>${v.count}</div>`).join("")}</div></div>
 <div class="card"><h3>📊 สัดส่วนรายจ่ายตามหมวดหมู่ (ทุกผู้ใช้)</h3>${
   o.categoryShare.length
     ? o.categoryShare
         .map((s) => `<div class="item"><div class="row"><span>${escapeHtml(s.category)}</span><span>${s.percent}% · ฿${fmt(s.amount)}</span></div>${bar(s.percent, 100, true)}</div>`)
         .join("")
     : `<p class="muted">ยังไม่มีรายจ่ายในระบบ</p>`
 }</div></div>`;
}
function uRows() {
  return users
    .filter((u) => (u.name + u.u).toLowerCase().includes(q.toLowerCase()))
    .map(
      (
        u,
      ) => `<tr><td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.u)}</td><td>${ROLE[u.role]}</td>
 <td><span class="st ${u.on ? "ok" : "off"}">${u.on ? "ใช้งาน" : "ระงับ"}</span></td><td>${escapeHtml(u.last)}</td><td><button class="sm" onclick="togUser(${u.id})">${u.on ? "⏸ ระงับ" : "▶️ เปิดใช้งาน"}</button><button class="sm" onclick="resetPw(${u.id})">🔑 รีเซ็ตรหัสผ่าน</button><button class="sm" onclick="setRole(${u.id})">🔄 เปลี่ยนบทบาท</button></td></tr>`,
    )
    .join("");
}
function aUsers() {
  return `<div class="card"><h3>➕ เพิ่มผู้ใช้ใหม่</h3><form class="inl" onsubmit="addUser(event)"><input id="n-name" placeholder="ชื่อ-นามสกุล" required><input id="n-user" placeholder="ชื่อผู้ใช้" required>
 <select id="n-role"><option value="student">นักเรียน</option><option value="admin">ผู้ดูแลระบบ</option></select><button class="pri">➕ เพิ่มผู้ใช้</button></form></div>
 <div class="card scroll" style="margin-top:16px"><div class="row" style="align-items:center;margin-bottom:10px"><h3 style="margin:0">👥 รายชื่อผู้ใช้</h3><input placeholder="ค้นหาผู้ใช้" value="${escapeHtml(q)}" oninput="q=this.value;$('#u-body').innerHTML=uRows()"></div>
 <table><thead><tr><th>ชื่อ</th><th>ชื่อผู้ใช้</th><th>บทบาท</th><th>สถานะ</th><th>เข้าสู่ระบบล่าสุด</th><th>การจัดการ</th></tr></thead><tbody id="u-body">${uRows()}</tbody></table></div>`;
}
async function togUser(id) {
  const u = users.find((x) => x.id === id);
  if (u.id === cur.id) return toast("ไม่สามารถระงับบัญชีของตนเองได้");
  await confirmAct(
    u.on
      ? { title: `ระงับบัญชี ${u.u}?`, message: "ผู้ใช้นี้จะเข้าสู่ระบบไม่ได้ และถูกออกจากระบบทันที", confirmText: "ระงับบัญชี", danger: true, icon: "⏸" }
      : { title: `เปิดใช้งานบัญชี ${u.u}?`, message: "ผู้ใช้นี้จะกลับมาเข้าสู่ระบบได้", confirmText: "เปิดใช้งาน", icon: "▶️" },
    () => api("PATCH", "/admin/users/" + id, { active: !u.on }),
    u.on ? "ระงับบัญชีแล้ว" : "เปิดใช้งานบัญชีแล้ว",
  );
}
async function resetPw(id) {
  const u = users.find((x) => x.id === id);
  await confirmAct(
    { title: `รีเซ็ตรหัสผ่านของ ${u.u}?`, message: "รหัสผ่านจะถูกตั้งเป็น 1234 ผู้ใช้ควรเปลี่ยนรหัสใหม่หลังเข้าสู่ระบบ", confirmText: "รีเซ็ตรหัสผ่าน", danger: true, icon: "🔑" },
    () => api("POST", "/admin/users/" + id + "/reset-password"),
    (r) => r.message,
  );
}
async function setRole(id) {
  const u = users.find((x) => x.id === id);
  if (u.id === cur.id) return toast("ไม่สามารถเปลี่ยนบทบาทของตนเองได้");
  const next = u.role === "admin" ? "student" : "admin";
  await confirmAct(
    { title: `เปลี่ยนบทบาท ${u.u}?`, message: `จาก${ROLE[u.role]} เป็น${ROLE[next]}${next === "admin" ? " (จะจัดการผู้ใช้และหมวดหมู่ได้)" : ""}`, confirmText: "เปลี่ยนบทบาท", danger: next === "admin", icon: "🔄" },
    () => api("PATCH", "/admin/users/" + id, { role: next }),
    "เปลี่ยนบทบาทแล้ว",
  );
}
async function addUser(e) {
  e.preventDefault();
  await act(
    () =>
      api("POST", "/admin/users", {
        name: $("#n-name").value.trim(),
        username: $("#n-user").value.trim().toLowerCase(),
        role: $("#n-role").value,
      }),
    "เพิ่มผู้ใช้เรียบร้อย (รหัสผ่านเริ่มต้น 1234)",
  );
}
function aCats() {
  return `<div class="grid g2" style="margin-top:0"><div class="card"><h3>➕ เพิ่มหมวดหมู่</h3><form class="inl" onsubmit="addCat(event)"><input id="c-name" placeholder="ชื่อหมวดหมู่" required><input id="c-bud" type="number" min="0" placeholder="งบเริ่มต้น (บาท)" required><input id="c-desc" maxlength="60" placeholder="คำอธิบาย (ไม่บังคับ) เช่น ค่าเช่าหอ ค่าน้ำไฟ"><button class="pri">เพิ่ม</button></form></div>
 <div class="card"><h3>🏷 หมวดหมู่ทั้งหมด</h3>${cats.map((c, i) => `<div class="tx"><div class="ic">${ICON[c] || "🏷"}</div><div class="m">${escapeHtml(c)}<small>งบเริ่มต้น ฿${fmt(catBudget[c] || 0)}</small>${noteLine(catNotes[c])}</div><button class="sm" onclick="delCat(${catIds[c]})">ลบ</button></div>`).join("")}</div></div>`;
}
async function addCat(e) {
  e.preventDefault();
  await act(
    () =>
      api("POST", "/categories", {
        name: $("#c-name").value.trim(),
        defaultBudget: Number($("#c-bud").value),
        description: $("#c-desc").value.trim(),
      }),
    "เพิ่มหมวดหมู่แล้ว",
  );
}
async function delCat(id) {
  const name = Object.keys(catIds).find((k) => catIds[k] === id);
  await confirmAct(
    { title: `ลบหมวดหมู่ “${name}”?`, message: "งบประมาณของหมวดนี้ในทุกบัญชีจะถูกลบ (รายการที่บันทึกไปแล้วยังอยู่)", confirmText: "ลบหมวดหมู่", danger: true, icon: "🗑" },
    () => api("DELETE", "/categories/" + id),
    "ลบหมวดหมู่แล้ว",
  );
}
function aLog() {
  return `<div class="card scroll"><h3>📋 บันทึกกิจกรรมของระบบ (Audit Log)</h3><table><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>กิจกรรม</th></tr></thead><tbody>${logs.map((l) => `<tr><td>${escapeHtml(l[0])}</td><td>${escapeHtml(l[1])}</td><td>${escapeHtml(l[2])}</td></tr>`).join("")}</tbody></table></div>`;
}
/* ---- กล่องยืนยันก่อนทำรายการสำคัญ ---- */
// คืนค่า Promise<boolean>: true เมื่อกดยืนยัน
function confirmDialog({ title, message, confirmText = "ยืนยัน", danger = false, icon = "⚠️" }) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "modal";
    wrap.innerHTML = `<div class="modal-box" role="alertdialog" aria-modal="true" aria-labelledby="m-title" aria-describedby="m-msg">
      <div class="modal-ic ${danger ? "danger" : ""}">${icon}</div>
      <h3 id="m-title">${escapeHtml(title)}</h3>
      <p id="m-msg">${escapeHtml(message)}</p>
      <div class="modal-actions"><button class="ghost-btn" data-v="0">ยกเลิก</button><button class="pri ${danger ? "danger" : ""}" data-v="1">${escapeHtml(confirmText)}</button></div>
    </div>`;
    const prevFocus = document.activeElement;
    const close = (value) => {
      document.removeEventListener("keydown", onKey);
      wrap.classList.add("closing");
      setTimeout(() => wrap.remove(), 150);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === "Escape") close(false);
    };
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) close(false); // คลิกนอกกล่อง = ยกเลิก
      const btn = e.target.closest("button[data-v]");
      if (btn) close(btn.dataset.v === "1");
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    wrap.querySelector('button[data-v="0"]').focus();
  });
}
// ถามก่อน แล้วค่อยเรียก act()
async function confirmAct(dialog, fn, okMsg) {
  if (!(await confirmDialog(dialog))) return undefined;
  return act(fn, okMsg);
}

/* ---- โปรไฟล์ ---- */
const avatarHtml = (u, cls = "") =>
  u.avatar
    ? `<img class="${cls}" src="${escapeHtml(u.avatar)}" alt="รูปโปรไฟล์ของ ${escapeHtml(u.nickname || u.name)}">`
    : `<span class="${cls} initial">${escapeHtml((u.nickname || u.name || "?")[0])}</span>`;
function paintMe() {
  $("#who").textContent = cur.nickname || cur.name;
  $("#rolelbl").textContent = ROLE[cur.role];
  $("#av").innerHTML = avatarHtml(cur);
}
function sProfile() {
  const since = cur.createdAt
    ? new Date(cur.createdAt).toLocaleDateString("th-TH", { dateStyle: "long" })
    : "-";
  return `<div class="grid g2" style="margin-top:0">
 <div class="card profile-card">
   <div class="pf-avatar">${avatarHtml(cur, "pf-img")}</div>
   <h3 class="pf-name">${escapeHtml(cur.nickname || cur.name)}</h3>
   <span class="st ok">${ROLE[cur.role]}</span>
   <div class="pf-actions">
     <label class="pri sm-btn">📷 ${cur.avatar ? "เปลี่ยนรูป" : "ตั้งรูปโปรไฟล์"}<input type="file" id="pf-file" accept="image/png,image/jpeg,image/webp" class="hide" onchange="uploadAvatar(this)"></label>
     ${cur.avatar ? `<button class="ghost-btn sm-btn" onclick="removeAvatar()">ลบรูป</button>` : ""}
   </div>
   <small class="muted">รองรับ PNG, JPEG, WebP ระบบจะย่อเป็น 256×256 ให้อัตโนมัติ</small>
   <dl class="pf-info">
     <dt>ชื่อ–นามสกุล</dt><dd>${escapeHtml(cur.name)}</dd>
     <dt>ชื่อผู้ใช้</dt><dd>@${escapeHtml(cur.username)}</dd>
     <dt>อีเมล</dt><dd>${escapeHtml(cur.email || "-")}</dd>
     <dt>เป็นสมาชิกตั้งแต่</dt><dd>${since}</dd>
   </dl>
 </div>
 <div>
   <div class="card"><h3>✏️ ชื่อเล่น</h3><p class="muted note">ชื่อเล่นใช้แสดงในคำทักทายและแถบด้านข้าง</p>
     <form class="inl" onsubmit="saveNickname(event)"><input id="pf-nick" maxlength="30" value="${escapeHtml(cur.nickname || "")}" placeholder="ชื่อเล่น" required><button class="pri">บันทึก</button></form></div>
   <div class="card" style="margin-top:16px"><h3>🔑 เปลี่ยนรหัสผ่าน</h3>
     <form class="pw-form" onsubmit="changePassword(event)" autocomplete="off">
       <label>รหัสผ่านเดิม<input id="pf-old" type="password" autocomplete="current-password" required></label>
       <label>รหัสผ่านใหม่<input id="pf-new" type="password" autocomplete="new-password" minlength="4" required></label>
       <label>ยืนยันรหัสผ่านใหม่<input id="pf-new2" type="password" autocomplete="new-password" minlength="4" required></label>
       <label class="rep"><input type="checkbox" onchange="togglePw(this.checked)"> แสดงรหัสผ่าน</label>
       <div id="pf-err" class="exp hide" role="alert"></div>
       <button class="pri block">เปลี่ยนรหัสผ่าน</button>
     </form></div>
 </div></div>`;
}
// ย่อรูปเป็นสี่เหลี่ยมจัตุรัส 256×256 (ครอปกลางภาพ) แล้วแปลงเป็น JPEG
function resizeImage(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error("รองรับเฉพาะไฟล์ PNG, JPEG หรือ WebP"));
    if (file.size > 10 * 1024 * 1024) return reject(new Error("ไฟล์ใหญ่เกิน 10 MB"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height),
        canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("เปิดไฟล์รูปไม่ได้"));
    };
    img.src = url;
  });
}
async function saveProfile(body, okMsg) {
  try {
    cur = await api("PUT", "/auth/me", body);
    paintMe();
    render();
    if (okMsg) toast(okMsg);
  } catch (err) {
    toast(err.message);
  }
}
async function uploadAvatar(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    await saveProfile({ avatar: await resizeImage(file) }, "เปลี่ยนรูปโปรไฟล์แล้ว");
  } catch (err) {
    toast(err.message);
  }
}
async function removeAvatar() {
  const ok = await confirmDialog({ title: "ลบรูปโปรไฟล์?", message: "รูปโปรไฟล์จะถูกลบ และกลับไปแสดงตัวอักษรแรกของชื่อแทน", confirmText: "ลบรูป", danger: true, icon: "🗑" });
  if (ok) await saveProfile({ avatar: "" }, "ลบรูปโปรไฟล์แล้ว");
}
async function saveNickname(e) {
  e.preventDefault();
  const nickname = $("#pf-nick").value.trim();
  if (nickname === cur.nickname) return toast("ชื่อเล่นเหมือนเดิม");
  await saveProfile({ nickname }, "เปลี่ยนชื่อเล่นแล้ว");
  $("#title").textContent = NAV[cur.role].find((n) => n[0] === "profile")[1];
}
function togglePw(show) {
  ["#pf-old", "#pf-new", "#pf-new2"].forEach((id) => ($(id).type = show ? "text" : "password"));
}
async function changePassword(e) {
  e.preventDefault();
  const err = $("#pf-err"),
    oldPw = $("#pf-old").value,
    newPw = $("#pf-new").value;
  err.classList.add("hide");
  if (newPw !== $("#pf-new2").value) return showError(err, "รหัสผ่านใหม่และการยืนยันไม่ตรงกัน");
  if (newPw === oldPw) return showError(err, "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม");
  const ok = await confirmDialog({
    title: "ยืนยันเปลี่ยนรหัสผ่าน?",
    message: "ครั้งต่อไปที่เข้าสู่ระบบ ต้องใช้รหัสผ่านใหม่",
    confirmText: "เปลี่ยนรหัสผ่าน",
    icon: "🔑",
  });
  if (!ok) return;
  try {
    const r = await api("PUT", "/auth/password", { currentPassword: oldPw, newPassword: newPw });
    e.target.reset();
    toast(r.message);
  } catch (ex) {
    showError(err, ex.message);
  }
}
/* ---- core ---- */
function render() {
  const v = {
    dash: sDash,
    tx: sTx,
    cal: sCal,
    bud: sBud,
    goal: sGoal,
    ach: sAch,
    "a-dash": aDash,
    "a-users": aUsers,
    "a-cats": aCats,
    "a-log": aLog,
    profile: sProfile,
  };
  NAV[cur.role].forEach(([id]) => ($("#" + id).innerHTML = v[id]()));
}
function go(p) {
  document
    .querySelectorAll("main section")
    .forEach((s) => s.classList.toggle("hide", s.id !== p));
  document
    .querySelectorAll("#nav button")
    .forEach((b) => b.classList.toggle("on", b.dataset.p === p));
  const isHome = p === NAV[cur.role][0][0];
  $("#title").textContent = isHome
    ? greeting()
    : NAV[cur.role].find((n) => n[0] === p)[1];
  playEnter($("#" + p));
}
/* ---- หน้าเข้าสู่ระบบ / สมัครสมาชิก ---- */
function showError(el, msg) {
  el.textContent = msg;
  el.classList.remove("hide");
}
const loginForm = $("#loginform");
if (loginForm) {
  try {
    const notice = sessionStorage.getItem("studentFinanceNotice");
    if (notice) {
      showError($("#l-err"), notice);
      sessionStorage.removeItem("studentFinanceNotice");
    }
  } catch {
    /* ignore */
  }
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = loginForm.querySelector("button");
    btn.disabled = true;
    try {
      const r = await api("POST", "/auth/login", {
        username: $("#l-user").value.trim().toLowerCase(),
        password: $("#l-pass").value,
      });
      setToken(r.token);
      window.location.href = "index.html";
    } catch (err) {
      showError($("#l-err"), err.message);
      btn.disabled = false;
    }
  };
}
const registerForm = $("#registerform");
if (registerForm) {
  registerForm.onsubmit = async (e) => {
    e.preventDefault();
    const error = $("#r-err");
    if ($("#r-pass").value !== $("#r-confirm").value) {
      return showError(error, "รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน");
    }
    try {
      const r = await api("POST", "/auth/register", {
        firstName: $("#r-first").value.trim(),
        lastName: $("#r-last").value.trim(),
        nickname: $("#r-nick").value.trim(),
        phone: $("#r-phone").value.trim(),
        email: $("#r-email").value.trim(),
        address: $("#r-address").value.trim(),
        username: $("#r-user").value.trim().toLowerCase(),
        password: $("#r-pass").value,
      });
      setToken(r.token);
      window.location.href = "index.html";
    } catch (err) {
      showError(error, err.message);
    }
  };
}

/* ---- หน้าหลัก ---- */
const app = $("#app");
async function start() {
  if (!getToken()) return window.location.replace("login.html");
  try {
    cur = await api("GET", "/auth/me");
    if (cur.role === "admin") await loadAdmin();
    else await loadStudent();
  } catch (err) {
    setToken(null);
    alertLater(err.message);
    return window.location.replace("login.html");
  }
  paintMe();
  $(".me").onclick = () => go("profile");
  $(".me").onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      go("profile");
    }
  };
  // ป้ายแสดงสถานะจริง: HTTPS เฉพาะเมื่อเปิดผ่าน https และเวลาหมดอายุของ JWT
  $("#https").classList.toggle("hide", location.protocol !== "https:");
  const exp = tokenExpiry();
  $("#jwt").title = exp
    ? `JWT หมดอายุ ${exp.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })} น.`
    : "JWT";
  $("#date").textContent = new Date().toLocaleDateString("th-TH", { dateStyle: "long" });
  $("#nav").innerHTML = NAV[cur.role]
    .map(
      (n) =>
        `<button data-p="${n[0]}" onclick="go('${n[0]}')"><span class="ni">${n[2]}</span>${n[1]}</button>`,
    )
    .join("");
  render();
  go(NAV[cur.role][0][0]);
  app.classList.remove("loading");
}
if (app) start();
const logoutButton = $("#logout");
if (logoutButton && app) {
  logoutButton.onclick = async () => {
    const ok = await confirmDialog({ title: "ออกจากระบบ?", message: "ต้องเข้าสู่ระบบใหม่อีกครั้งเพื่อใช้งาน", confirmText: "ออกจากระบบ", icon: "👋" });
    if (!ok) return;
    try {
      await api("POST", "/auth/logout");
    } catch {
      /* ออกจากระบบต่อแม้เรียกไม่สำเร็จ */
    }
    setToken(null);
    window.location.href = "login.html";
  };
}
