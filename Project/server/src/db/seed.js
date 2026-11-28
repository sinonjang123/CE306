// ข้อมูลตัวอย่างสำหรับสาธิต (วันที่คำนวณย้อนจากวันนี้ ข้อมูลจึงดูใหม่เสมอ)
const bcrypt = require("bcryptjs");
const { isoDate, daysAgo, monthKey } = require("../utils/dates");

const OTHER = "อื่น ๆ";

const CATEGORIES = [
  { name: "อาหาร", defaultBudget: 3000, description: "" },
  { name: "เดินทาง", defaultBudget: 1000, description: "" },
  { name: "การเรียน", defaultBudget: 1500, description: "" },
  { name: "บันเทิง", defaultBudget: 800, description: "" },
  { name: OTHER, defaultBudget: 500, description: "รายจ่ายที่ไม่เข้าหมวดอื่น ระบุรายละเอียดทุกครั้งที่บันทึก" },
];

// [กี่วันก่อน, ประเภท, หมวด, รายละเอียด, จำนวน, ระบุ(อื่น ๆ)]
const STUDENT_TX = [
  [27, "income", "รายได้", "เงินจากผู้ปกครอง", 6000],
  [7, "income", "รายได้", "สอนพิเศษ", 800],
  [0, "expense", "อาหาร", "ข้าวกลางวัน", 65],
  [1, "expense", "อาหาร", "ข้าวมันไก่ + น้ำ", 85],
  [2, "expense", "อาหาร", "ชาบูกับเพื่อน", 320],
  [4, "expense", "อาหาร", "กาแฟ", 60],
  [5, "expense", "อาหาร", "ข้าวเย็น", 90],
  [7, "expense", "อาหาร", "สั่งเดลิเวอรี่", 210],
  [9, "expense", "อาหาร", "ข้าวกลางวัน", 70],
  [11, "expense", "อาหาร", "ของกินเข้าหอ", 450],
  [13, "expense", "อาหาร", "ข้าวกลางวัน", 65],
  [15, "expense", "อาหาร", "หมูกระทะ", 280],
  [18, "expense", "อาหาร", "เดลิเวอรี่", 185],
  [20, "expense", "อาหาร", "ข้าวกลางวัน", 70],
  [22, "expense", "อาหาร", "ซูชิ", 250],
  [25, "expense", "อาหาร", "ข้าวเย็น", 250],
  [1, "expense", "เดินทาง", "ค่ารถไฟฟ้า", 48],
  [3, "expense", "เดินทาง", "วินมอเตอร์ไซค์", 30],
  [6, "expense", "เดินทาง", "ค่ารถไฟฟ้า", 48],
  [10, "expense", "เดินทาง", "Grab กลับบ้าน", 180],
  [14, "expense", "เดินทาง", "ค่ารถไฟฟ้า", 96],
  [19, "expense", "เดินทาง", "เติมบัตรรถเมล์", 100],
  [24, "expense", "เดินทาง", "ค่ารถไฟฟ้า", 118],
  [4, "expense", "การเรียน", "ซื้อหนังสือ", 420],
  [12, "expense", "การเรียน", "ปริ้นรายงาน", 60],
  [17, "expense", "การเรียน", "อุปกรณ์การเรียน", 250],
  [23, "expense", "การเรียน", "คอร์สออนไลน์", 250],
  [5, "expense", "บันเทิง", "ดูหนัง", 260],
  [16, "expense", "บันเทิง", "Netflix", 169],
  [21, "expense", "บันเทิง", "ซื้อเกม", 111],
  [8, "expense", OTHER, "เติมเงินมือถือ", 210, "ค่าโทรศัพท์"],
];

const SOMYING_TX = [
  [20, "income", "รายได้", "เงินเดือนพาร์ตไทม์", 4000],
  [1, "expense", "อาหาร", "ข้าวกลางวัน", 55],
  [3, "expense", "การเรียน", "ชีทสรุป", 120],
  [6, "expense", "เดินทาง", "ค่ารถเมล์", 30],
  [9, "expense", "บันเทิง", "คอนเสิร์ต", 900],
];

const daysAgoIso = (n) => daysAgo(n).toISOString();

async function seed(repos) {
  for (const c of CATEGORIES) await repos.categories.create(c);

  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const mk = (u) => repos.users.create(u);
  const student = await mk({
    username: "student", passwordHash: hash("1234"), role: "student",
    firstName: "สมชาย", lastName: "ใจดี", nickname: "สมชาย", email: "somchai@example.com",
    startingBalance: 3000, createdAt: daysAgoIso(150), lastLoginAt: daysAgoIso(1),
  });
  const somying = await mk({
    username: "somying", passwordHash: hash("1234"), role: "student",
    firstName: "สมหญิง", lastName: "รักเรียน", nickname: "สมหญิง", email: "somying@example.com",
    startingBalance: 1000, createdAt: daysAgoIso(95), lastLoginAt: daysAgoIso(2),
  });
  await mk({
    username: "napat", passwordHash: hash("1234"), role: "student",
    firstName: "ณพัฒน์", lastName: "มั่นคง", nickname: "ณพัฒน์", email: "napat@example.com",
    createdAt: daysAgoIso(40), lastLoginAt: daysAgoIso(30),
  });
  await mk({
    username: "admin", passwordHash: hash("admin"), role: "admin",
    firstName: "ครูประภา", lastName: "", nickname: "ครูประภา", email: "admin@example.com",
    createdAt: daysAgoIso(170), lastLoginAt: daysAgoIso(0),
  });

  const addTx = async (userId, rows) => {
    for (const [ago, type, category, note, amount, other] of rows) {
      await repos.transactions.create({
        userId, date: isoDate(daysAgo(ago)), type, category, other: other || "", note, amount,
      });
    }
  };
  await addTx(student.id, STUDENT_TX);
  await addTx(somying.id, SOMYING_TX);

  for (const u of [student, somying]) {
    for (const c of CATEGORIES) await repos.budgets.upsert(u.id, c.name, { amount: c.defaultBudget, note: "" });
  }

  const goalRows = [
    ["💻", "ซื้อโน้ตบุ๊กใหม่", "MacBook Air สำหรับเรียน", 12500, 25000, 60],
    ["🏖", "เที่ยวกับเพื่อน", "ทริปทะเลปิดเทอม", 2800, 4000, 20],
    ["🛟", "เงินสำรองฉุกเฉิน", "", 1500, 5000, 45],
  ];
  for (const [icon, name, note, current, target, ago] of goalRows) {
    await repos.goals.create({ userId: student.id, icon, name, note, current, target, createdAt: daysAgoIso(ago) });
  }

  // รายจ่ายประจำ: ค่าเน็ตครบกำหนดอีก 2 วัน เพื่อให้เห็นการแจ้งเตือน
  const now = new Date(),
    soon = daysAgo(-2),
    thisMonth = monthKey(now);
  const bills = [
    { name: "ค่าหอพัก", amount: 2500, day: 1, other: "ค่าที่พัก", note: "โอนเข้าบัญชีเจ้าของหอ", paidMonths: [thisMonth] },
    { name: "ค่าอินเทอร์เน็ต", amount: 299, day: soon.getDate(), other: "ค่าอินเทอร์เน็ต", note: "", paidMonths: soon.getMonth() !== now.getMonth() ? [thisMonth] : [] },
    { name: "ค่ารายเดือนมือถือ", amount: 199, day: 15, other: "ค่าโทรศัพท์", note: "", paidMonths: now.getDate() > 15 ? [thisMonth] : [] },
  ];
  for (const b of bills) await repos.bills.create({ userId: student.id, category: OTHER, ...b });

  await repos.logs.add("admin", "เข้าสู่ระบบ");
  await repos.logs.add("admin", "เพิ่มหมวดหมู่ “การเรียน”");
  await repos.logs.add("student", "เข้าสู่ระบบ");
}

module.exports = { seed, OTHER };
