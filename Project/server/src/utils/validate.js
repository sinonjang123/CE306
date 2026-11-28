// ตรวจข้อมูลจากผู้ใช้ฝั่งเซิร์ฟเวอร์ (ไม่เชื่อข้อมูลจากหน้าเว็บ)
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const bad = (message, details) => new HttpError(400, message, details);

function text(value, label, { min = 1, max = 60, required = true } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw bad(`กรุณากรอก${label}`);
    return "";
  }
  if (typeof value !== "string") throw bad(`${label}ไม่ถูกต้อง`);
  const v = value.trim();
  if (required && v.length < min) throw bad(`กรุณากรอก${label}`);
  if (v.length > max) throw bad(`${label}ยาวเกิน ${max} ตัวอักษร`);
  return v;
}

function int(value, label, { min = 0, max = 10_000_000 } = {}) {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (!Number.isInteger(n)) throw bad(`${label}ต้องเป็นจำนวนเต็ม`);
  if (n < min) throw bad(`${label}ต้องไม่น้อยกว่า ${min}`);
  if (n > max) throw bad(`${label}ต้องไม่เกิน ${max.toLocaleString("en-US")}`);
  return n;
}

const USERNAME_RE = /^[a-z0-9_-]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function username(value) {
  const v = text(value, "ชื่อผู้ใช้", { max: 24 }).toLowerCase();
  if (!USERNAME_RE.test(v)) throw bad("ชื่อผู้ใช้ต้องมี 3–24 ตัว และใช้ได้เฉพาะ a-z, 0-9, _ หรือ -");
  return v;
}

function email(value) {
  const v = text(value, "อีเมล", { max: 100 }).toLowerCase();
  if (!EMAIL_RE.test(v)) throw bad("รูปแบบอีเมลไม่ถูกต้อง");
  return v;
}

function password(value) {
  if (typeof value !== "string" || value.length < 4) throw bad("รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร");
  if (value.length > 72) throw bad("รหัสผ่านยาวเกินไป");
  return value;
}

function id(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(404, "ไม่พบข้อมูล");
  return n;
}

module.exports = { HttpError, bad, text, int, username, email, password, id };
