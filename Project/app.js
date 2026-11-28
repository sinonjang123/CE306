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
    ["dash", "ภาพรวมบัญชี", "🏠"],
    ["tx", "ธุรกรรม", "🧾"],
    ["cal", "ปฏิทิน", "📅"],
    ["bud", "งบประมาณ", "🎯"],
    ["goal", "เป้าหมายการออม", "🐷"],
    ["ach", "ความสำเร็จ", "🏆"],
  ],
  admin: [
    ["a-dash", "ภาพรวมระบบ", "📊"],
    ["a-users", "จัดการผู้ใช้", "👥"],
    ["a-cats", "จัดการหมวดหมู่", "🏷"],
    ["a-log", "บันทึกกิจกรรม", "📋"],
  ],
};
const USER_STORAGE_KEY = "studentFinanceUsers";
const CATEGORY_STORAGE_KEY = "studentFinanceCategories";
const LOG_STORAGE_KEY = "studentFinanceLogs";
function readStorage(key, fallback) {
  const value = localStorage.getItem(key);
  return value === null ? fallback : JSON.parse(value);
}
function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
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
/* ---- data (mock) ---- */
let users = readStorage(USER_STORAGE_KEY, [
  {
    u: "student",
    pw: "1234",
    role: "student",
    name: "สมชาย ใจดี",
    nickname: "สมชาย",
    on: true,
    last: "วันนี้ 08:12",
  },
  {
    u: "somying",
    pw: "1234",
    role: "student",
    name: "สมหญิง รักเรียน",
    nickname: "สมหญิง",
    on: true,
    last: "เมื่อวาน 19:40",
  },
  {
    u: "napat",
    pw: "1234",
    role: "student",
    name: "ณพัฒน์ มั่นคง",
    nickname: "ณพัฒน์",
    on: true,
    last: "24 ต.ค. 21:05",
  },
  {
    u: "admin",
    pw: "admin",
    role: "admin",
    name: "ครูประภา",
    nickname: "ครูประภา",
    on: true,
    last: "วันนี้ 07:55",
  },
]);
let logs = readStorage(LOG_STORAGE_KEY, [
  ["07:55", "admin", "เข้าสู่ระบบ"],
  ["07:58", "admin", "เพิ่มหมวดหมู่ “การเรียน”"],
  ["08:12", "student", "เข้าสู่ระบบ"],
]);
let cats = readStorage(CATEGORY_STORAGE_KEY, [
  "อาหาร",
  "เดินทาง",
  "การเรียน",
  "บันเทิง",
  "อื่น ๆ",
]);
const defaultBudget = {
  อาหาร: 3000,
  เดินทาง: 1000,
  การเรียน: 1500,
  บันเทิง: 800,
  "อื่น ๆ": 500,
};
const CAT_BUDGET_STORAGE_KEY = "studentFinanceCategoryBudgets";
// งบเริ่มต้นของแต่ละหมวด (แอดมินเป็นคนกำหนด) ใช้กับบัญชีนักเรียนทุกคน
let catBudget = readStorage(CAT_BUDGET_STORAGE_KEY, { ...defaultBudget });
const CAT_NOTE_STORAGE_KEY = "studentFinanceCategoryNotes";
// คำอธิบายหมวดหมู่จากแอดมิน แสดงในหน้างบประมาณของนักเรียน
let catNotes = readStorage(CAT_NOTE_STORAGE_KEY, {
  "อื่น ๆ": "รายจ่ายที่ไม่เข้าหมวดอื่น ระบุรายละเอียดทุกครั้งที่บันทึก",
});
let budget = { ...defaultBudget };
let startingBalance = 3000;
const defaultSpent = {
  อาหาร: 2450,
  เดินทาง: 620,
  การเรียน: 980,
  บันเทิง: 540,
  "อื่น ๆ": 210,
};
let spent = { ...defaultSpent };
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
const txDay = (x) => (x.date ? fmtDay(x.date) : x.d || "-");
// ชื่อหมวดที่แสดง: “อื่น ๆ · ค่าโทรศัพท์”
const catLabel = (x) => (x.c === OTHER && x.other ? `${OTHER} · ${x.other}` : x.c);
// รายการตัวอย่าง: [กี่วันก่อน, ประเภท, หมวด, รายละเอียด, จำนวน, ระบุ(อื่น ๆ)]
// ยอดรวมแต่ละหมวดเท่ากับ defaultSpent เพื่อให้ทุกหน้าตรงกัน
const defaultTxRows = [
  [27, "inc", "รายได้", "เงินจากผู้ปกครอง", 6000],
  [7, "inc", "รายได้", "สอนพิเศษ", 800],
  [0, "exp", "อาหาร", "ข้าวกลางวัน", 65],
  [1, "exp", "อาหาร", "ข้าวมันไก่ + น้ำ", 85],
  [2, "exp", "อาหาร", "ชาบูกับเพื่อน", 320],
  [4, "exp", "อาหาร", "กาแฟ", 60],
  [5, "exp", "อาหาร", "ข้าวเย็น", 90],
  [7, "exp", "อาหาร", "สั่งเดลิเวอรี่", 210],
  [9, "exp", "อาหาร", "ข้าวกลางวัน", 70],
  [11, "exp", "อาหาร", "ของกินเข้าหอ", 450],
  [13, "exp", "อาหาร", "ข้าวกลางวัน", 65],
  [15, "exp", "อาหาร", "หมูกระทะ", 280],
  [18, "exp", "อาหาร", "เดลิเวอรี่", 185],
  [20, "exp", "อาหาร", "ข้าวกลางวัน", 70],
  [22, "exp", "อาหาร", "ซูชิ", 250],
  [25, "exp", "อาหาร", "ข้าวเย็น", 250],
  [1, "exp", "เดินทาง", "ค่ารถไฟฟ้า", 48],
  [3, "exp", "เดินทาง", "วินมอเตอร์ไซค์", 30],
  [6, "exp", "เดินทาง", "ค่ารถไฟฟ้า", 48],
  [10, "exp", "เดินทาง", "Grab กลับบ้าน", 180],
  [14, "exp", "เดินทาง", "ค่ารถไฟฟ้า", 96],
  [19, "exp", "เดินทาง", "เติมบัตรรถเมล์", 100],
  [24, "exp", "เดินทาง", "ค่ารถไฟฟ้า", 118],
  [4, "exp", "การเรียน", "ซื้อหนังสือ", 420],
  [12, "exp", "การเรียน", "ปริ้นรายงาน", 60],
  [17, "exp", "การเรียน", "อุปกรณ์การเรียน", 250],
  [23, "exp", "การเรียน", "คอร์สออนไลน์", 250],
  [5, "exp", "บันเทิง", "ดูหนัง", 260],
  [16, "exp", "บันเทิง", "Netflix", 169],
  [21, "exp", "บันเทิง", "ซื้อเกม", 111],
  [8, "exp", OTHER, "เติมเงินมือถือ", 210, "ค่าโทรศัพท์"],
];
const defaultTx = () =>
  defaultTxRows
    .map(([ago, t, c, n, a, other]) => ({
      date: daysAgo(ago),
      t,
      c,
      n,
      a,
      ...(other ? { other } : {}),
    }))
    .sort((x, y) => y.date.localeCompare(x.date));
let tx = defaultTx();
// รายจ่ายประจำตัวอย่าง: ค่าเน็ตครบกำหนดอีก 2 วัน เพื่อให้เห็นการแจ้งเตือน
function defaultBills() {
  const now = new Date(),
    soon = new Date();
  soon.setDate(now.getDate() + 2);
  const thisMonth = ym(now),
    netPaid = soon.getMonth() !== now.getMonth() ? [thisMonth] : [];
  return [
    { n: "ค่าหอพัก", a: 2500, day: 1, c: OTHER, other: "ค่าที่พัก", note: "โอนเข้าบัญชีเจ้าของหอ", paid: [thisMonth] },
    { n: "ค่าอินเทอร์เน็ต", a: 299, day: soon.getDate(), c: OTHER, other: "ค่าอินเทอร์เน็ต", note: "", paid: netPaid },
    { n: "ค่ารายเดือนมือถือ", a: 199, day: 15, c: OTHER, other: "ค่าโทรศัพท์", note: "", paid: now.getDate() > 15 ? [thisMonth] : [] },
  ];
}
let bills = defaultBills();
let budgetNotes = {};
let calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  calSel = todayIso();
const defaultGoals = [
  { i: "💻", n: "ซื้อโน้ตบุ๊กใหม่", cur: 12500, tar: 25000 },
  { i: "🏖", n: "เที่ยวกับเพื่อน", cur: 2800, tar: 4000 },
  { i: "🛟", n: "เงินสำรองฉุกเฉิน", cur: 1500, tar: 5000 },
];
let goals = defaultGoals.map((goal) => ({ ...goal }));
let cur = null,
  q = "";
/* ---- helpers ---- */
const log = (a) => {
  logs.unshift([now(), cur ? cur.u : "-", a]);
  writeStorage(LOG_STORAGE_KEY, logs);
};
function saveUsers() {
  writeStorage(USER_STORAGE_KEY, users);
}
function saveFinance() {
  if (!cur) return;
  writeStorage(`studentFinance:${cur.u}`, {
    budget,
    startingBalance,
    spent,
    tx,
    goals,
    bills,
    budgetNotes,
  });
}
function loadFinance(user) {
  applyFinance(user);
  // หมวดที่แอดมินเพิ่มภายหลัง: ใช้งบเริ่มต้นของหมวดนั้น
  cats.forEach((category) => {
    if (!(category in budget)) budget[category] = catBudget[category] ?? 0;
    if (!(category in spent)) spent[category] = 0;
  });
}
function applyFinance(user) {
  const saved = readStorage(`studentFinance:${user.u}`, null);
  if (saved) {
    budget = saved.budget;
    startingBalance = saved.startingBalance ?? 3000;
    spent = saved.spent;
    tx = saved.tx;
    goals = saved.goals;
    bills = saved.bills ?? [];
    budgetNotes = saved.budgetNotes ?? {};
    return;
  }
  if (user.isNew) {
    budget = Object.fromEntries(
      cats.map((category) => [category, catBudget[category] ?? 0]),
    );
    startingBalance = 0;
    spent = Object.fromEntries(cats.map((category) => [category, 0]));
    tx = [];
    goals = [];
    bills = [];
    budgetNotes = {};
    return;
  }
  budget = { ...defaultBudget };
  startingBalance = 3000;
  spent = { ...defaultSpent };
  tx = defaultTx();
  goals = defaultGoals.map((goal) => ({ ...goal }));
  bills = defaultBills();
  budgetNotes = {};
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
  return `<div class="dash-top"><div class="dash-main"><div class="hero"><div><small>ยอดเงินคงเหลือ</small><b ${countAttr(inc - out, "฿")}>฿${fmt(inc - out)}</b><span class="acct">บัญชีออมทรัพย์ •••• 4821</span></div>
 <div class="side"><div>รายได้เดือนนี้<b ${countAttr(inc, "฿")}>฿${fmt(inc)}</b></div><div>รายจ่ายเดือนนี้<b ${countAttr(out, "฿")}>฿${fmt(out)}</b></div><div>เงินออมสะสม<b ${countAttr(saved, "฿")}>฿${fmt(saved)}</b></div></div></div>
 ${remindHtml(true)}
 <div class="qgrid"><button onclick="go('tx')"><span class="ic">➕</span>บันทึกรายการ</button><button onclick="go('cal')"><span class="ic">📅</span>ปฏิทิน</button><button onclick="go('bud')"><span class="ic">🎯</span>ตั้งงบประมาณ</button><button onclick="go('goal')"><span class="ic">🐷</span>เป้าหมายออม</button></div></div>
 ${miniCal()}</div>
 <div class="grid g2"><div class="card"><h3>📈 รายจ่าย 7 วันล่าสุด (บาท)</h3><div class="bars">${week.map((v, i) => `<div><i style="height:${(v / mx) * 125}px;--i:${i}"></i>${wd[i]}<br>${v}</div>`).join("")}</div></div>
 <div class="card"><h3>🥧 สัดส่วนรายจ่ายตามหมวดหมู่</h3><div class="donutwrap"><div class="donut" style="background:conic-gradient(${g})"></div><div class="legend">${keys.map((k, i) => `<div><span style="background:${colors[i % 6]}"></span>${escapeHtml(k)} ฿${fmt(spent[k])}</div>`).join("")}</div></div></div></div>
 <div class="tip"><b>💡 ข้อแนะนำทางการเงิน (AI)</b><br>ค่าอาหารเดือนนี้ใช้ไปแล้วกว่า 80% ของงบ แนะนำลดการสั่งเดลิเวอรี่ 2 ครั้งต่อสัปดาห์ จะประหยัดได้ราว 400 บาท</div>`;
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
const sortTx = () =>
  tx.sort((x, y) => (y.date || "").localeCompare(x.date || ""));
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
 <b class="${x.t}">${x.t === "exp" ? "−" : "+"}฿${fmt(x.a)}</b><button class="sm" onclick="delTx(${i})">ลบ</button></div>`,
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
function addDayTx(e) {
  e.preventDefault();
  const future = calSel > todayIso(),
    t = future ? "exp" : $("#d-type").value,
    c = t === "inc" ? "รายได้" : $("#d-cat").value,
    other = readOther(c, "d-other");
  if (other === null) return;
  const n = $("#d-note").value.trim(),
    a = Number($("#d-amt").value),
    repeat = t === "exp" && (future || $("#d-rep").checked);
  if (!future) {
    tx.push({ date: calSel, t, c, ...(other ? { other } : {}), n, a });
    sortTx();
    if (t === "exp") spent[c] = (spent[c] || 0) + a;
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
    bills.push({ n, a, day: d.getDate(), c, other, note: "", paid: [...new Set(paid)] });
  }
  saveFinance();
  render();
  toast(
    future
      ? `ตั้ง “${n}” เป็นรายจ่ายประจำทุกวันที่ ${fromIso(calSel).getDate()} แล้ว`
      : repeat
        ? `บันทึก “${n}” และตั้งเป็นรายจ่ายประจำแล้ว`
        : `บันทึก “${n}” แล้ว`,
  );
}
function billsCard() {
  return `<div class="card" style="margin-top:16px"><h3>📌 รายจ่ายประจำ</h3>
 ${bills.length ? "" : `<p class="muted">ยังไม่มีรายจ่ายประจำ ติ๊ก “ทำซ้ำทุกเดือน” ตอนเพิ่มรายการเพื่อสร้าง</p>`}
 ${bills
   .map((b, i) => {
     const nd = nextDue(b);
     return `<div class="tx bill"><div class="ic">📌</div><div class="m">${escapeHtml(b.n)}<small>${escapeHtml(catLabel(b))} · ทุกวันที่ ${b.day}</small>${noteLine(b.note)}</div>
 <div class="bill-r"><b>฿${fmt(b.a)}</b><small class="${nd.days < 0 ? "exp" : nd.days <= 3 ? "warn" : "muted"}">${dueText(nd.days)}</small></div>
 <button class="sm" onclick="payBill(${i})">✓ จ่ายแล้ว</button><button class="sm" onclick="delBill(${i})">ลบ</button></div>`;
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
function payBill(i) {
  const b = bills[i],
    nd = nextDue(b);
  tx.push({ date: todayIso(), t: "exp", c: b.c, ...(b.other ? { other: b.other } : {}), n: `${b.n} (รายจ่ายประจำ)`, a: b.a });
  sortTx();
  spent[b.c] = (spent[b.c] || 0) + b.a;
  b.paid.push(nd.key);
  saveFinance();
  render();
  toast(`บันทึกการจ่าย “${b.n}” ฿${fmt(b.a)} แล้ว`);
}
function delBill(i) {
  const [b] = bills.splice(i, 1);
  saveFinance();
  render();
  toast(`ลบ “${b.n}” แล้ว`);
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
           return `<div class="card"><h3>${x.i} ${escapeHtml(x.n)}</h3>${noteLine(x.note)}<div class="row"><span>ออมแล้ว ฿${fmt(x.cur)}</span><span>เป้าหมาย ฿${fmt(x.tar)}</span></div>${bar(x.cur, x.tar, true)}<div class="row"><small>สำเร็จ ${p}%</small><small>ขาดอีก ฿${fmt(left)}</small></div>
 <form class="inl contribution-form" onsubmit="addSavings(event, ${index})"><input type="number" min="1" max="${left}" step="1" placeholder="เติมได้สูงสุด ฿${fmt(left)}" aria-label="จำนวนเงินที่ต้องการเติม" required><button class="pri">เติมเงิน</button></form></div>`;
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
function setBudget(e) {
  e.preventDefault();
  const category = $("#budget-cat").value,
    note = $("#budget-note").value.trim();
  budget[category] = Number($("#budget-amount").value);
  if (note) budgetNotes[category] = note; // เว้นว่าง = ใช้รายละเอียดเดิม
  saveFinance();
  render();
  toast(`ตั้งงบประมาณหมวด${category}แล้ว`);
}
function addSavingsGoal(e) {
  e.preventDefault();
  goals.push({
    i: "🐷",
    n: $("#goal-name").value.trim(),
    note: $("#goal-note").value.trim(),
    cur: 0,
    tar: Number($("#goal-target").value),
  });
  saveFinance();
  render();
  toast("เพิ่มเป้าหมายการออมแล้ว");
}
function addSavings(e, index) {
  e.preventDefault();
  const amount = Number(e.currentTarget.querySelector("input").value),
    goal = goals[index];
  if (!goal || isDone(goal)) return toast("เป้าหมายนี้ออมครบแล้ว เติมเงินเพิ่มไม่ได้");
  const left = goal.tar - goal.cur;
  if (!(amount > 0)) return toast("กรุณาใส่จำนวนเงินมากกว่า 0");
  if (amount > left) return toast(`เติมได้สูงสุด ฿${fmt(left)} เท่านั้น`);
  goal.cur += amount;
  if (isDone(goal)) {
    goal.done = new Date().toLocaleDateString("th-TH", { dateStyle: "medium" });
  }
  saveFinance();
  render();
  if (isDone(goal)) {
    go("ach");
    celebrate();
    toast(`🎉 ยินดีด้วย! ออมครบเป้าหมาย “${goal.n}” แล้ว`);
  } else {
    toast("เติมเงินเข้าเป้าหมายแล้ว");
  }
}
function addTx(e) {
  e.preventDefault();
  const t = $("#f-type").value,
    a = +$("#f-amt").value,
    c = t === "inc" ? "รายได้" : $("#f-cat").value,
    date = $("#f-date").value || todayIso(),
    other = readOther(c, "f-other");
  if (other === null) return;
  if (date > todayIso()) return toast("บันทึกรายการล่วงหน้าไม่ได้");
  tx.push({ date, t, c, ...(other ? { other } : {}), n: $("#f-note").value.trim(), a });
  sortTx();
  if (t === "exp") spent[c] = (spent[c] || 0) + a;
  saveFinance();
  render();
  toast("บันทึกรายการเรียบร้อย");
}
function delTx(i) {
  const x = tx[i];
  if (x.t === "exp" && spent[x.c]) spent[x.c] -= x.a;
  tx.splice(i, 1);
  saveFinance();
  render();
}
/* ---- admin views ---- */
function aDash() {
  const act = users.filter((u) => u.on).length,
    m = [12, 18, 25, 31, 42, 57],
    mm = ["พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค."],
    sh = [
      ["อาหาร", 42],
      ["เดินทาง", 21],
      ["การเรียน", 17],
      ["บันเทิง", 12],
      ["อื่น ๆ", 8],
    ];
  return `<div class="grid g4" style="margin-top:0">${[
    ["👥", "ผู้ใช้ทั้งหมด", 116 + users.length],
    ["✅", "ผู้ใช้ที่ใช้งานอยู่", 116 + act],
    ["🔁", "ธุรกรรมวันนี้", 342],
    ["🟢", "สถานะระบบ", "ปกติ"],
  ]
    .map(
      (k) =>
        `<div class="card kpi"><span class="ic">${k[0]}</span><div><small>${k[1]}</small><br><b ${typeof k[2] === "number" ? countAttr(k[2]) : ""}>${k[2]}</b></div></div>`,
    )
    .join("")}</div>
 <div class="grid g2"><div class="card"><h3>👥 ผู้ใช้ใหม่รายเดือน</h3><div class="bars">${m.map((v, i) => `<div><i style="height:${v * 2}px;--i:${i}"></i>${mm[i]}<br>${v}</div>`).join("")}</div></div>
 <div class="card"><h3>📊 สัดส่วนการใช้งานตามหมวดหมู่ (%)</h3>${sh.map((s) => `<div class="item"><div class="row"><span>${s[0]}</span><span>${s[1]}%</span></div>${bar(s[1], 100)}</div>`).join("")}</div></div>`;
}
function uRows() {
  return users
    .filter((u) => (u.name + u.u).toLowerCase().includes(q.toLowerCase()))
    .map(
      (
        u,
      ) => `<tr><td>${escapeHtml(u.name)}</td><td>${escapeHtml(u.u)}</td><td>${ROLE[u.role]}</td>
 <td><span class="st ${u.on ? "ok" : "off"}">${u.on ? "ใช้งาน" : "ระงับ"}</span></td><td>${escapeHtml(u.last)}</td><td><button class="sm" onclick="togUser('${u.u}')">${u.on ? "⏸ ระงับ" : "▶️ เปิดใช้งาน"}</button><button class="sm" onclick="resetPw('${u.u}')">🔑 รีเซ็ตรหัสผ่าน</button><button class="sm" onclick="setRole('${u.u}')">🔄 เปลี่ยนบทบาท</button></td></tr>`,
    )
    .join("");
}
function aUsers() {
  return `<div class="card"><h3>➕ เพิ่มผู้ใช้ใหม่</h3><form class="inl" onsubmit="addUser(event)"><input id="n-name" placeholder="ชื่อ-นามสกุล" required><input id="n-user" placeholder="ชื่อผู้ใช้" required>
 <select id="n-role"><option value="student">นักเรียน</option><option value="admin">ผู้ดูแลระบบ</option></select><button class="pri">➕ เพิ่มผู้ใช้</button></form></div>
 <div class="card scroll" style="margin-top:16px"><div class="row" style="align-items:center;margin-bottom:10px"><h3 style="margin:0">👥 รายชื่อผู้ใช้</h3><input placeholder="ค้นหาผู้ใช้" value="${escapeHtml(q)}" oninput="q=this.value;$('#u-body').innerHTML=uRows()"></div>
 <table><thead><tr><th>ชื่อ</th><th>ชื่อผู้ใช้</th><th>บทบาท</th><th>สถานะ</th><th>เข้าสู่ระบบล่าสุด</th><th>การจัดการ</th></tr></thead><tbody id="u-body">${uRows()}</tbody></table></div>`;
}
function togUser(n) {
  const u = users.find((x) => x.u === n);
  if (u === cur) return toast("ไม่สามารถระงับบัญชีของตนเองได้");
  u.on = !u.on;
  saveUsers();
  log((u.on ? "เปิดใช้งาน" : "ระงับ") + `บัญชี ${n}`);
  render();
  toast(u.on ? "เปิดใช้งานบัญชีแล้ว" : "ระงับบัญชีแล้ว");
}
function resetPw(n) {
  users.find((x) => x.u === n).pw = "1234";
  saveUsers();
  log(`รีเซ็ตรหัสผ่านของ ${n}`);
  render();
  toast("รีเซ็ตรหัสผ่านเป็นค่าเริ่มต้นแล้ว");
}
function setRole(n) {
  const u = users.find((x) => x.u === n);
  if (u === cur) return toast("ไม่สามารถเปลี่ยนบทบาทของตนเองได้");
  u.role = u.role === "admin" ? "student" : "admin";
  saveUsers();
  log(`เปลี่ยนบทบาท ${n} เป็น${ROLE[u.role]}`);
  render();
  toast("เปลี่ยนบทบาทแล้ว");
}
function addUser(e) {
  e.preventDefault();
  const n = $("#n-user").value.trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,24}$/.test(n)) {
    return toast("ชื่อผู้ใช้ต้องมี 3–24 ตัว และใช้ได้เฉพาะ a-z, 0-9, _ หรือ -");
  }
  if (users.some((u) => u.u === n)) return toast("ชื่อผู้ใช้นี้มีอยู่แล้ว");
  users.push({
    u: n,
    pw: "1234",
    role: $("#n-role").value,
    name: $("#n-name").value,
    nickname: $("#n-name").value,
    on: true,
    isNew: true,
    last: "ยังไม่เคยเข้าสู่ระบบ",
  });
  saveUsers();
  log(`เพิ่มผู้ใช้ ${n}`);
  render();
  toast("เพิ่มผู้ใช้เรียบร้อย (รหัสผ่านเริ่มต้น 1234)");
}
function aCats() {
  return `<div class="grid g2" style="margin-top:0"><div class="card"><h3>➕ เพิ่มหมวดหมู่</h3><form class="inl" onsubmit="addCat(event)"><input id="c-name" placeholder="ชื่อหมวดหมู่" required><input id="c-bud" type="number" min="0" placeholder="งบเริ่มต้น (บาท)" required><input id="c-desc" maxlength="60" placeholder="คำอธิบาย (ไม่บังคับ) เช่น ค่าเช่าหอ ค่าน้ำไฟ"><button class="pri">เพิ่ม</button></form></div>
 <div class="card"><h3>🏷 หมวดหมู่ทั้งหมด</h3>${cats.map((c, i) => `<div class="tx"><div class="ic">${ICON[c] || "🏷"}</div><div class="m">${escapeHtml(c)}<small>งบเริ่มต้น ฿${fmt(catBudget[c] || 0)}</small>${noteLine(catNotes[c])}</div><button class="sm" onclick="delCat(${i})">ลบ</button></div>`).join("")}</div></div>`;
}
function addCat(e) {
  e.preventDefault();
  const n = $("#c-name").value.trim();
  if (cats.includes(n)) return toast("มีหมวดหมู่นี้แล้ว");
  cats.push(n);
  catBudget[n] = +$("#c-bud").value;
  const desc = $("#c-desc").value.trim();
  if (desc) catNotes[n] = desc;
  writeStorage(CATEGORY_STORAGE_KEY, cats);
  writeStorage(CAT_BUDGET_STORAGE_KEY, catBudget);
  writeStorage(CAT_NOTE_STORAGE_KEY, catNotes);
  log(`เพิ่มหมวดหมู่ “${n}”`);
  render();
  toast("เพิ่มหมวดหมู่แล้ว");
}
function delCat(i) {
  log(`ลบหมวดหมู่ “${cats[i]}”`);
  const [category] = cats.splice(i, 1);
  delete catBudget[category];
  delete catNotes[category];
  writeStorage(CATEGORY_STORAGE_KEY, cats);
  writeStorage(CAT_BUDGET_STORAGE_KEY, catBudget);
  writeStorage(CAT_NOTE_STORAGE_KEY, catNotes);
  render();
}
function aLog() {
  return `<div class="card scroll"><h3>📋 บันทึกกิจกรรมของระบบ (Audit Log)</h3><table><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>กิจกรรม</th></tr></thead><tbody>${logs.map((l) => `<tr><td>${escapeHtml(l[0])}</td><td>${escapeHtml(l[1])}</td><td>${escapeHtml(l[2])}</td></tr>`).join("")}</tbody></table></div>`;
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
const fakeJWT = () =>
  "eyJhbGciOiJIUzI1NiJ9." + btoa(String(Date.now())).replace(/=/g, "") + ".sig";
const loginForm = $("#loginform");
if (loginForm) {
  loginForm.onsubmit = (e) => {
    e.preventDefault();
    const u = users.find(
        (x) => x.u === $("#l-user").value.trim().toLowerCase(),
      ),
      er = $("#l-err");
    if (!u || u.pw !== $("#l-pass").value) {
      er.textContent = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง";
      return er.classList.remove("hide");
    }
    if (!u.on) {
      er.textContent = "บัญชีนี้ถูกระงับ โปรดติดต่อผู้ดูแลระบบ";
      return er.classList.remove("hide");
    }
    u.last = "วันนี้ " + now();
    saveUsers();
    cur = u;
    log("เข้าสู่ระบบ");
    cur = null;
    sessionStorage.setItem("studentFinanceUser", u.u);
    window.location.href = "index.html";
  };
}
const registerForm = $("#registerform");
if (registerForm) {
  registerForm.onsubmit = (e) => {
    e.preventDefault();
    const username = $("#r-user").value.trim().toLowerCase(),
      email = $("#r-email").value.trim().toLowerCase(),
      error = $("#r-err");
    if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
      error.textContent =
        "ชื่อผู้ใช้ต้องมี 3–24 ตัว และใช้ได้เฉพาะ a-z, 0-9, _ หรือ -";
      return error.classList.remove("hide");
    }
    if (users.some((user) => user.u === username)) {
      error.textContent = "ชื่อผู้ใช้นี้มีอยู่แล้ว";
      return error.classList.remove("hide");
    }
    if (
      users.some((user) => user.email && user.email.toLowerCase() === email)
    ) {
      error.textContent = "อีเมลนี้มีบัญชีอยู่แล้ว";
      return error.classList.remove("hide");
    }
    if ($("#r-pass").value !== $("#r-confirm").value) {
      error.textContent = "รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน";
      return error.classList.remove("hide");
    }
    const user = {
      u: username,
      pw: $("#r-pass").value,
      role: "student",
      name: `${$("#r-first").value.trim()} ${$("#r-last").value.trim()}`,
      nickname: $("#r-nick").value.trim(),
      phone: $("#r-phone").value.trim(),
      email,
      address: $("#r-address").value.trim(),
      on: true,
      isNew: true,
      last: "ยังไม่เคยเข้าสู่ระบบ",
    };
    users.push(user);
    cur = user;
    log("สมัครสมาชิก");
    cur = null;
    saveUsers();
    sessionStorage.setItem("studentFinanceUser", user.u);
    window.location.href = "index.html";
  };
}
const app = $("#app");
if (app) {
  const username = sessionStorage.getItem("studentFinanceUser");
  cur = users.find((user) => user.u === username && user.on);
  if (!cur) {
    sessionStorage.removeItem("studentFinanceUser");
    window.location.replace("login.html");
  } else {
    loadFinance(cur);
    $("#who").textContent = cur.nickname || cur.name;
    $("#rolelbl").textContent = ROLE[cur.role];
    $("#av").textContent = (cur.nickname || cur.name)[0];
    $("#jwt").title =
      "JWT: " + "******" + btoa(String(Date.now())).replace(/=/g, "") + ".sig";
    $("#date").textContent = new Date().toLocaleDateString("th-TH", {
      dateStyle: "long",
    });
    $("#nav").innerHTML = NAV[cur.role]
      .map(
        (n) =>
          `<button data-p="${n[0]}" onclick="go('${n[0]}')"><span class="ni">${n[2]}</span>${n[1]}</button>`,
      )
      .join("");
    render();
    go(NAV[cur.role][0][0]);
  }
}
const logoutButton = $("#logout");
if (logoutButton && app) {
  logoutButton.onclick = () => {
    log("ออกจากระบบ");
    cur = null;
    sessionStorage.removeItem("studentFinanceUser");
    window.location.href = "login.html";
  };
}
