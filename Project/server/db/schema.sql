-- StudentFinance — โครงสร้างฐานข้อมูล PostgreSQL
-- รันซ้ำได้ (IF NOT EXISTS) · เซิร์ฟเวอร์รันไฟล์นี้ให้อัตโนมัติตอนเริ่มทำงาน
-- หรือเปิดใน pgAdmin > Query Tool แล้วกด Execute ก็ได้

-- ผู้ใช้และสิทธิ์
CREATE TABLE IF NOT EXISTS users (
  id                SERIAL PRIMARY KEY,
  username          VARCHAR(24)  NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_-]{3,24}$'),
  password_hash     TEXT         NOT NULL,                       -- bcrypt hash (ไม่เก็บรหัสจริง)
  role              VARCHAR(10)  NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  first_name        VARCHAR(50)  NOT NULL,
  last_name         VARCHAR(50)  NOT NULL DEFAULT '',
  nickname          VARCHAR(30)  NOT NULL DEFAULT '',
  email             VARCHAR(100),
  phone             VARCHAR(20)  NOT NULL DEFAULT '',
  address           VARCHAR(200) NOT NULL DEFAULT '',
  starting_balance  INTEGER      NOT NULL DEFAULT 0,
  active            BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
-- รูปโปรไฟล์ (data URL ที่ย่อเป็น 256×256 จากหน้าเว็บแล้ว จำกัดขนาด)
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT
  CHECK (avatar IS NULL OR (avatar ~ '^data:image/(png|jpeg|webp);base64,' AND length(avatar) <= 300000));
-- อีเมลห้ามซ้ำ (ยกเว้นผู้ใช้ที่แอดมินสร้างแบบไม่มีอีเมล)
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (email) WHERE email IS NOT NULL AND email <> '';

-- หมวดหมู่รายจ่าย (แอดมินจัดการ)
CREATE TABLE IF NOT EXISTS categories (
  id              SERIAL PRIMARY KEY,
  name            VARCHAR(30) NOT NULL UNIQUE,
  default_budget  INTEGER     NOT NULL DEFAULT 0 CHECK (default_budget >= 0),
  description     VARCHAR(60) NOT NULL DEFAULT ''
);

-- งบประมาณของผู้ใช้แต่ละหมวด (ลบหมวด → งบของหมวดนั้นถูกลบตาม)
CREATE TABLE IF NOT EXISTS budgets (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  category  VARCHAR(30) NOT NULL REFERENCES categories (name) ON DELETE CASCADE ON UPDATE CASCADE,
  amount    INTEGER     NOT NULL CHECK (amount >= 0),
  note      VARCHAR(60) NOT NULL DEFAULT '',
  UNIQUE (user_id, category)
);

-- รายรับ–รายจ่าย (category เก็บเป็นข้อความ เพื่อให้ประวัติยังอยู่แม้ลบหมวดภายหลัง)
CREATE TABLE IF NOT EXISTS transactions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date        DATE        NOT NULL,
  type        VARCHAR(7)  NOT NULL CHECK (type IN ('income', 'expense')),
  category    VARCHAR(30) NOT NULL,
  other       VARCHAR(40) NOT NULL DEFAULT '',                  -- รายละเอียดเมื่อเลือกหมวด “อื่น ๆ”
  note        VARCHAR(60) NOT NULL,
  amount      INTEGER     NOT NULL CHECK (amount > 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions (user_id, date DESC);

-- เป้าหมายการออม (ยอดออมห้ามเกินเป้า)
CREATE TABLE IF NOT EXISTS goals (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  icon        VARCHAR(8)  NOT NULL DEFAULT '🐷',
  name        VARCHAR(40) NOT NULL,
  note        VARCHAR(60) NOT NULL DEFAULT '',
  current     INTEGER     NOT NULL DEFAULT 0 CHECK (current >= 0),
  target      INTEGER     NOT NULL CHECK (target > 0),
  done_at     DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (current <= target)
);
CREATE INDEX IF NOT EXISTS goals_user_idx ON goals (user_id);

-- รายจ่ายประจำรายเดือน
CREATE TABLE IF NOT EXISTS bills (
  id        SERIAL PRIMARY KEY,
  user_id   INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name      VARCHAR(40) NOT NULL,
  amount    INTEGER     NOT NULL CHECK (amount > 0),
  day       SMALLINT    NOT NULL CHECK (day BETWEEN 1 AND 31),
  category  VARCHAR(30) NOT NULL,
  other     VARCHAR(40) NOT NULL DEFAULT '',
  note      VARCHAR(60) NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS bills_user_idx ON bills (user_id);

-- งวดที่จ่ายแล้วของรายจ่ายประจำ (จ่ายงวดเดิมซ้ำไม่ได้ เพราะเป็น PRIMARY KEY)
CREATE TABLE IF NOT EXISTS bill_payments (
  bill_id  INTEGER     NOT NULL REFERENCES bills (id) ON DELETE CASCADE,
  month    CHAR(7)     NOT NULL CHECK (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  paid_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (bill_id, month)
);

-- บันทึกกิจกรรม (Audit Log)
CREATE TABLE IF NOT EXISTS logs (
  id        SERIAL PRIMARY KEY,
  at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  username  VARCHAR(24)  NOT NULL,
  action    VARCHAR(200) NOT NULL
);
