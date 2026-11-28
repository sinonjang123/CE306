// วันที่แบบ YYYY-MM-DD ตามเวลาท้องถิ่นของเครื่องเซิร์ฟเวอร์
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const todayIso = () => isoDate(new Date());

// ตรวจว่าเป็นวันที่จริง (ไม่ใช่ 2025-02-31)
function isValidIsoDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}
const isMonthKey = (s) => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

module.exports = { pad, isoDate, monthKey, daysAgo, todayIso, isValidIsoDate, isMonthKey };
