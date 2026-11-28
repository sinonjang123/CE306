// ตรวจ JWT จาก header "Authorization: Bearer <token>" และตรวจสิทธิ์ตามบทบาท
const jwt = require("jsonwebtoken");
const config = require("../config");
const { HttpError } = require("../utils/validate");

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, username: user.username }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

// ดึงผู้ใช้ปัจจุบันจาก token ทุกครั้ง เพื่อให้การระงับบัญชี/เปลี่ยนบทบาทมีผลทันที
function authenticate(repos) {
  return async (req, res, next) => {
    const header = req.get("authorization") || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) throw new HttpError(401, "กรุณาเข้าสู่ระบบ");
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch (err) {
      throw new HttpError(401, err.name === "TokenExpiredError" ? "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" : "token ไม่ถูกต้อง");
    }
    const user = await repos.users.findById(payload.sub);
    if (!user) throw new HttpError(401, "ไม่พบบัญชีผู้ใช้");
    if (!user.active) throw new HttpError(403, "บัญชีนี้ถูกระงับ โปรดติดต่อผู้ดูแลระบบ");
    req.user = user;
    next();
  };
}

const requireRole = (role) => (req, res, next) => {
  if (req.user.role !== role) throw new HttpError(403, "ไม่มีสิทธิ์เข้าถึง");
  next();
};

module.exports = { signToken, authenticate, requireRole };
