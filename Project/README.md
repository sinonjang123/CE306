# StudentFinance 💰

เว็บแอปพลิเคชันบันทึกรายรับ–รายจ่ายสำหรับนักเรียน/นักศึกษา ตั้งงบประมาณรายหมวด ติดตามเป้าหมายการออม และดูรายจ่ายบนปฏิทิน พร้อมระบบผู้ดูแล (Admin) สำหรับจัดการผู้ใช้และหมวดหมู่

โครงสร้างแบบ **Full-Stack**: หน้าเว็บ (HTML/CSS/JS) ⇄ **REST API** (Node.js + Express, JWT, bcrypt) ⇄ **PostgreSQL**

> Mini Project รายวิชา CE 306 — Web Application Development

## ผู้จัดทำ

| ชื่อ–นามสกุล | รหัสนักศึกษา |
|---|---|
| นายกฤษณะพงษ์ มณีวงค์ | 67112548 |

## ปัญหาและแนวทางแก้ไข

| ปัญหาที่พบ | แนวทางของระบบ |
|---|---|
| จดรายจ่ายไม่ต่อเนื่อง จำไม่ได้ว่าเงินหมดไปกับอะไร | บันทึกรายการพร้อมหมวดหมู่ วันที่ และรายละเอียด ดูย้อนหลังบนปฏิทินได้ |
| ใช้เงินเกินโดยไม่รู้ตัว | ตั้งงบรายหมวด แถบเปลี่ยนสีเมื่อใช้เกิน 80% และเกินงบ วันที่ใช้เกินงบเป็นสีแดงบนปฏิทิน |
| ลืมจ่ายค่าใช้จ่ายประจำ (ค่าหอ ค่าเน็ต) | รายจ่ายประจำรายเดือน แจ้งเตือนล่วงหน้า 3 วัน |
| ออมเงินแล้วเลิกกลางคัน | เป้าหมายการออม คาดการณ์วันที่จะครบ และถ้วยรางวัลเมื่อทำสำเร็จ |

**กลุ่มเป้าหมาย:** นักเรียน/นักศึกษาที่ได้รับเงินรายเดือนจากผู้ปกครองหรือทำงานพิเศษ

## เครื่องมือและเทคโนโลยี

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | HTML5, CSS3 (Flexbox, Grid, Animation, Responsive), JavaScript ES6+ ไม่ใช้ Framework, Fetch API |
| Backend | Node.js + Express 5 (REST API แยก routes / middleware / repositories) |
| ยืนยันตัวตน | JWT (`jsonwebtoken`) อายุ 2 ชั่วโมง, รหัสผ่าน hash ด้วย `bcryptjs` (10 rounds) |
| ความปลอดภัย | HTTPS (self-signed) + redirect, Rate limit, Security headers / CSP, ตรวจข้อมูลฝั่งเซิร์ฟเวอร์ |
| ฐานข้อมูล | PostgreSQL (`pg`) 8 ตาราง มี Foreign Key, CHECK, UNIQUE, Index และ Transaction ผ่านชั้น Repository |
| ทดสอบ | `node:test` ชุดทดสอบ API อัตโนมัติ 15 กรณี (รันได้ทั้งกับ PostgreSQL และในหน่วยความจำ) + Postman collection |
| อื่น ๆ | Google Fonts (Sarabun), canvas-confetti, VS Code, Chrome DevTools, Git / GitHub |

## วิธีติดตั้งและใช้งาน

ต้องมี **Node.js 18 ขึ้นไป** ([nodejs.org](https://nodejs.org)) และ **PostgreSQL**

### ตั้งค่าฐานข้อมูล (ครั้งแรก)
1. สร้าง database ชื่อ `StudentFinance` ใน pgAdmin (คลิกขวา Databases → Create → Database)
2. คัดลอก `server/.env.example` เป็น `server/.env` แล้วใส่รหัสผ่าน PostgreSQL ที่ `DB_PASSWORD`
3. เปิดเซิร์ฟเวอร์ (ด้านล่าง) ระบบจะ**สร้างตารางจาก `server/db/schema.sql` และใส่ข้อมูลตัวอย่างให้อัตโนมัติ**

> ไม่มีไฟล์ `.env` → ระบบใช้ไฟล์ JSON ชั่วคราว (`server/data/db.json`) แทน เปิดดูได้โดยไม่ต้องมี PostgreSQL

### แบบง่าย (Windows)
ดับเบิลคลิก `Project/start.bat` — ติดตั้งแพ็กเกจครั้งแรกให้อัตโนมัติ แล้วเปิด http://localhost:3000

### แบบคำสั่ง
```bash
git clone https://github.com/sinonjang123/CE306.git
cd CE306/Project/server
npm install
npm start            # http://localhost:3000
```

| คำสั่ง (ในโฟลเดอร์ `server`) | ทำอะไร |
|---|---|
| `npm start` | เปิดเซิร์ฟเวอร์ที่ http://localhost:3000 (ครั้งแรกสร้างข้อมูลตัวอย่างให้) |
| `npm run start:https` | เปิดแบบ HTTPS ที่ https://localhost:3443 และ redirect HTTP → HTTPS (ใบรับรอง self-signed เบราว์เซอร์จะเตือน กด “ดำเนินการต่อ”) |
| `npm run seed` | ล้างข้อมูลทั้งหมดแล้วใส่ข้อมูลตัวอย่างใหม่ (ใช้ก่อนสาธิต) |
| `npm test` | รันชุดทดสอบ API (ที่เก็บข้อมูลในหน่วยความจำ) |
| `npm run test:pg` | รันชุดทดสอบเดียวกันกับ PostgreSQL จริง บนฐานข้อมูลแยก `StudentFinance_test` (ไม่แตะข้อมูลจริง) |

> ⚠️ ต้องเปิดผ่านเซิร์ฟเวอร์เท่านั้น การดับเบิลคลิก `index.html` ตรง ๆ จะเรียก API ไม่ได้

### บัญชีทดสอบ

| บทบาท | ชื่อผู้ใช้ | รหัสผ่าน |
|---|---|---|
| นักเรียน (มีข้อมูลตัวอย่าง) | `student` | `1234` |
| นักเรียน | `somying` | `1234` |
| ผู้ดูแลระบบ | `admin` | `admin` |

## ฟังก์ชันหลัก

### 👤 ระบบสมาชิก
- สมัครสมาชิก / เข้าสู่ระบบผ่าน API ได้ JWT กลับมา เก็บใน `localStorage` และส่งทุกคำขอผ่าน `Authorization: Bearer`
- token หมดอายุหรือบัญชีถูกระงับระหว่างใช้งาน → กลับหน้าเข้าสู่ระบบพร้อมข้อความ
- แยกเมนูตามบทบาท และเซิร์ฟเวอร์ตรวจสิทธิ์ซ้ำทุกคำขอ
- **โปรไฟล์** (ทุกบทบาท): ตั้ง/เปลี่ยน/ลบรูปโปรไฟล์ (ย่อเป็น 256×256 ให้อัตโนมัติ) เปลี่ยนชื่อเล่น และเปลี่ยนรหัสผ่านโดยต้องกรอกรหัสเดิม คลิกชื่อในแถบด้านข้างเพื่อเปิด
- **กล่องยืนยันก่อนทำรายการสำคัญ:** ออกจากระบบ เปลี่ยนรหัสผ่าน ลบรายการ/รายจ่ายประจำ/หมวดหมู่ ลบรูป บันทึกการจ่ายบิล ระงับบัญชี เปลี่ยนบทบาท รีเซ็ตรหัสผ่าน (กด Esc หรือคลิกนอกกล่องเพื่อยกเลิก)

### 🎓 นักเรียน
| หน้า | ความสามารถ |
|---|---|
| ภาพรวม | ยอดคงเหลือ รายรับ รายจ่าย เงินออม กราฟรายจ่าย 7 วันพร้อม % เทียบ 7 วันก่อนหน้า กราฟโดนัทตามหมวด ข้อแนะนำที่คำนวณจากงบจริง แจ้งเตือนรายจ่ายประจำ และปฏิทินเล็กมุมขวา |
| ธุรกรรม | บันทึกรายรับ/รายจ่ายพร้อมหมวดหมู่ รายละเอียด และวันที่ (ย้อนหลังได้ ล่วงหน้าไม่ได้) หมวด “อื่น ๆ” ต้องระบุว่าเป็นค่าอะไร |
| ปฏิทิน | สีตามยอดใช้จ่ายเทียบงบเฉลี่ยต่อวัน คลิกวันเพื่อดูและเพิ่มรายการของวันนั้น ติ๊ก “ทำซ้ำทุกเดือน” เพื่อตั้งเป็นรายจ่ายประจำ กด “จ่ายแล้ว” บันทึกรายจ่ายให้อัตโนมัติ |
| งบประมาณ | ตั้งงบรายหมวดพร้อมรายละเอียด แถบเปลี่ยนสีเมื่อใช้เกิน 80% และเกินงบ |
| เป้าหมายการออม | เติมเงินได้ไม่เกินยอดที่ขาด (ตรวจที่เซิร์ฟเวอร์) และคาดการณ์วันที่จะครบจากอัตราการออมเฉลี่ย |
| ความสำเร็จ | เป้าหมายที่ออมครบเป็นถ้วยรางวัลพร้อมวันที่ทำสำเร็จ เติมเงินเพิ่มไม่ได้อีก |

### 🛠 ผู้ดูแลระบบ
| หน้า | ความสามารถ |
|---|---|
| ภาพรวมระบบ | ผู้ใช้ทั้งหมด/ที่ใช้งาน ธุรกรรมวันนี้/ทั้งหมด ผู้ใช้ใหม่ 6 เดือน และสัดส่วนรายจ่ายตามหมวดของทุกผู้ใช้ (คำนวณจากข้อมูลจริง) |
| จัดการผู้ใช้ | เพิ่มผู้ใช้ ค้นหา ระงับ/เปิดใช้งาน รีเซ็ตรหัสผ่าน เปลี่ยนบทบาท (แก้บัญชีตนเองไม่ได้) |
| จัดการหมวดหมู่ | เพิ่ม/ลบหมวด กำหนดงบเริ่มต้นและคำอธิบาย |
| บันทึกกิจกรรม | Audit Log ทุกการกระทำสำคัญ (เข้าสู่ระบบ สมัคร ระงับ เพิ่มหมวด ฯลฯ) |

### ✨ ลูกเล่นหน้าเว็บ
แอนิเมชันเปลี่ยนหน้า ตัวเลขนับขึ้น การ์ดยกตัว คำทักทายตามเวลา พลุฉลองเมื่อออมครบเป้า (ปิดเองถ้าผู้ใช้ตั้งค่า “ลดการเคลื่อนไหว”)

## โครงสร้างระบบ

```
 เบราว์เซอร์ (public/)                 เซิร์ฟเวอร์ (server/)                    ข้อมูล
┌──────────────────────┐  HTTPS/JSON  ┌─────────────────────────────┐        ┌──────────────┐
│ login / register /   │  + JWT       │ Express                     │        │ Repository   │
│ index.html, app.js   │ ───────────► │  middleware: security,      │ ─────► │      ↓       │
│ fetch("/api/...")    │ ◄─────────── │  rate limit, auth (JWT/role)│ ◄───── │  PostgreSQL  │
└──────────────────────┘  {data}/     │  routes: auth, finance,     │        └──────────────┘
                          {error}     │  categories, admin          │
                                      └─────────────────────────────┘
```

```
Project/
├── start.bat                 ดับเบิลคลิกเปิดเว็บ (Windows)
├── public/                   หน้าเว็บ (เซิร์ฟเวอร์เสิร์ฟไฟล์ในนี้)
│   ├── login.html, register.html, index.html
│   ├── app.js                เรียก API + แสดงผลทุกหน้า
│   ├── style.css
│   └── assets/
├── server/
│   ├── src/
│   │   ├── server.js         เปิด HTTP / HTTPS
│   │   ├── app.js            ประกอบ Express + error handler
│   │   ├── config.js
│   │   ├── middleware/       auth.js (JWT, สิทธิ์), security.js (rate limit, headers)
│   │   ├── routes/           auth.js, finance.js, admin.js
│   │   ├── db/               pgRepositories.js (PostgreSQL), repositories.js + store.js (JSON สำรอง),
│   │   │                     index.js (เลือกที่เก็บข้อมูล), seed.js, reset.js
│   │   └── utils/            validate.js, dates.js
│   ├── db/schema.sql         โครงสร้างตาราง PostgreSQL
│   ├── .env.example          ตัวอย่างการตั้งค่าฐานข้อมูล
│   ├── test/api.test.js      ชุดทดสอบ API
│   └── postman/              Postman collection
├── screenshots/
└── presentation/             สไลด์ (.pptx / .pdf)
```

## ฐานข้อมูล (PostgreSQL)

ไฟล์ `server/db/schema.sql` — 8 ตาราง ผู้ใช้ 1 คน มีได้หลายรายการในทุกตาราง (1 : N)

![ER Diagram](screenshots/00-erd.png)

| ตาราง | เก็บอะไร | ข้อกำหนดสำคัญ |
|---|---|---|
| `users` | ผู้ใช้ บทบาท สถานะ รูปโปรไฟล์ | `username` UNIQUE + CHECK รูปแบบ, `email` UNIQUE, `role` CHECK student/admin, เก็บ `password_hash` (bcrypt) |
| `categories` | หมวดหมู่ งบเริ่มต้น คำอธิบาย | `name` UNIQUE, `default_budget` ≥ 0 |
| `budgets` | งบของผู้ใช้แต่ละหมวด | UNIQUE (`user_id`, `category`), FK → categories ลบหมวดแล้วงบหายตาม |
| `transactions` | รายรับ–รายจ่าย | `type` CHECK income/expense, `amount` > 0, Index (`user_id`, `date`) |
| `goals` | เป้าหมายการออม | `target` > 0, CHECK `current` ≤ `target` (ออมเกินเป้าไม่ได้) |
| `bills` | รายจ่ายประจำ | `day` 1–31 |
| `bill_payments` | งวดที่จ่ายแล้ว | PRIMARY KEY (`bill_id`, `month`) จ่ายงวดเดิมซ้ำไม่ได้ |
| `logs` | Audit Log | — |

- ทุกตารางที่เป็นของผู้ใช้มี `user_id` REFERENCES `users` **ON DELETE CASCADE**
- ทุกคำสั่ง SQL ใช้ **Parameterized query** (`$1, $2`) กัน SQL Injection
- การจ่ายรายจ่ายประจำ (บันทึกงวด + สร้างรายจ่าย) ทำใน **Transaction** `BEGIN … COMMIT / ROLLBACK`

## REST API

ทุกคำตอบเป็น JSON รูปแบบเดียวกัน: สำเร็จ `{ "data": ... }` · ผิดพลาด `{ "error": "ข้อความ" }`

| Method | Endpoint | สิทธิ์ | หน้าที่ |
|---|---|---|---|
| POST | `/api/auth/register` | สาธารณะ | สมัครสมาชิก → JWT |
| POST | `/api/auth/login` | สาธารณะ | เข้าสู่ระบบ → JWT (จำกัด 20 ครั้ง/15 นาที/IP) |
| GET / PUT | `/api/auth/me` | ผู้ใช้ | ดูโปรไฟล์ / แก้ชื่อเล่นและรูปโปรไฟล์ |
| PUT | `/api/auth/password` | ผู้ใช้ | เปลี่ยนรหัสผ่าน (ต้องส่งรหัสเดิม) |
| POST | `/api/auth/logout` | ผู้ใช้ | บันทึกการออกจากระบบ |
| GET | `/api/finance` | ผู้ใช้ | ข้อมูลทั้งหมดของฉัน (หมวด งบ รายการ เป้าหมาย รายจ่ายประจำ) |
| GET / POST | `/api/transactions` | ผู้ใช้ | ดู (กรอง `from`, `to`, `type`) / เพิ่มรายการ |
| DELETE | `/api/transactions/:id` | ผู้ใช้ | ลบรายการของตนเอง |
| PUT | `/api/budgets/:category` | ผู้ใช้ | ตั้งงบและรายละเอียด |
| POST | `/api/goals` | ผู้ใช้ | เพิ่มเป้าหมาย |
| POST | `/api/goals/:id/contributions` | ผู้ใช้ | เติมเงิน (ห้ามเกินยอดที่ขาด) |
| POST / DELETE | `/api/bills`, `/api/bills/:id` | ผู้ใช้ | เพิ่ม/ลบรายจ่ายประจำ |
| POST | `/api/bills/:id/pay` | ผู้ใช้ | จ่ายงวด → สร้างรายจ่ายอัตโนมัติ |
| GET | `/api/categories` | ผู้ใช้ | รายการหมวดหมู่ |
| POST / DELETE | `/api/categories`, `/api/categories/:id` | แอดมิน | เพิ่ม/ลบหมวดหมู่ |
| GET | `/api/admin/overview` | แอดมิน | สถิติทั้งระบบ |
| GET / POST | `/api/admin/users` | แอดมิน | รายชื่อผู้ใช้ / เพิ่มผู้ใช้ |
| PATCH | `/api/admin/users/:id` | แอดมิน | ระงับ/เปิดใช้งาน, เปลี่ยนบทบาท |
| POST | `/api/admin/users/:id/reset-password` | แอดมิน | รีเซ็ตรหัสผ่านเป็น 1234 |
| GET | `/api/admin/logs` | แอดมิน | Audit Log |

**HTTP status ที่ใช้:** `200` `201` `204` · `400` ข้อมูลผิด · `401` ไม่ได้ล็อกอิน/token ไม่ถูกต้อง · `403` ไม่มีสิทธิ์หรือบัญชีถูกระงับ · `404` ไม่พบ (รวมข้อมูลของผู้อื่น) · `409` ข้อมูลซ้ำ · `429` ถี่เกินไป

นำเข้า `server/postman/StudentFinance.postman_collection.json` ใน Postman แล้วกด **Login** ก่อน token จะถูกเก็บในตัวแปรให้อัตโนมัติ

## ความปลอดภัย

- **รหัสผ่าน** hash ด้วย bcrypt ไม่เก็บและไม่ส่ง hash กลับใน API
- **JWT** อายุ 2 ชั่วโมง เซิร์ฟเวอร์โหลดผู้ใช้ใหม่ทุกคำขอ การระงับบัญชี/เปลี่ยนบทบาทจึงมีผลทันที
- **สิทธิ์ (RBAC):** `/api/admin/*` และการแก้ไขหมวดหมู่เฉพาะแอดมิน
- **ข้อมูลของใครของมัน:** ทุกคำขอค้นหาด้วย `userId` ของผู้ใช้ที่ล็อกอิน ข้อมูลของคนอื่นตอบ `404`
- **ตรวจข้อมูลฝั่งเซิร์ฟเวอร์ทุก endpoint:** ชนิด ช่วงค่า รูปแบบวันที่/อีเมล/ชื่อผู้ใช้ ความยาวข้อความ
- **กัน brute-force:** จำกัดการ login/สมัคร 20 ครั้ง / 15 นาที / IP
- **XSS:** escape ข้อความจากผู้ใช้ก่อนแสดงผล + Content-Security-Policy, X-Frame-Options, nosniff
- **HTTPS:** `npm run start:https` + HSTS และ redirect HTTP → HTTPS

## การทดสอบ

```bash
cd server && npm test
```
ทดสอบ 15 กรณีผ่านทั้งหมดทั้งในหน่วยความจำและกับ PostgreSQL จริง (`npm run test:pg`) เช่น login ผิด (401), ไม่มี token (401), นักเรียนเรียก API แอดมิน (403), สมัครชื่อซ้ำ (409), วันที่ผิด/ล่วงหน้า (400), หมวด “อื่น ๆ” ไม่ระบุ (400), ลบข้อมูลของผู้อื่น (404), เติมเงินเกินเป้า (400) และเติมเป้าที่ครบแล้ว (409), จ่ายบิลงวดเดิมซ้ำ (409), บัญชีถูกระงับ (403), เปลี่ยนรหัสโดยกรอกรหัสเดิมผิด (400), รูปโปรไฟล์ไม่ใช่ภาพ (400), login ถี่เกิน (429)

## ภาพหน้าจอ

| เข้าสู่ระบบ | สมัครสมาชิก |
|---|---|
| ![login](screenshots/01-login.png) | ![register](screenshots/02-register.png) |

| ภาพรวม (นักเรียน) | ธุรกรรม |
|---|---|
| ![dashboard](screenshots/03-student-dashboard.png) | ![transactions](screenshots/04-student-transactions.png) |

| งบประมาณ | เป้าหมายการออม |
|---|---|
| ![budget](screenshots/05-student-budget.png) | ![goals](screenshots/06-student-goals.png) |

| ภาพรวมระบบ (แอดมิน) | จัดการผู้ใช้ |
|---|---|
| ![admin dashboard](screenshots/07-admin-dashboard.png) | ![users](screenshots/08-admin-users.png) |

| จัดการหมวดหมู่ | บันทึกกิจกรรม |
|---|---|
| ![categories](screenshots/09-admin-categories.png) | ![log](screenshots/10-admin-log.png) |

| ความสำเร็จ (หลังออมครบเป้า) | ปฏิทิน |
|---|---|
| ![achievements](screenshots/11-achievements.png) | ![calendar](screenshots/12-calendar.png) |

| โปรไฟล์ | กล่องยืนยันก่อนทำรายการสำคัญ |
|---|---|
| ![profile](screenshots/13-profile.png) | ![confirm](screenshots/14-confirm-dialog.png) |

## ข้อจำกัดและแนวทางปรับปรุง

- **CSP ยังอนุญาต inline script** เพราะหน้าเว็บใช้ `onclick` ใน HTML → ย้ายไปใช้ `addEventListener` แล้วปิด `'unsafe-inline'`
- **HTTPS ใช้ใบรับรอง self-signed** → deploy บนโฮสต์จริงพร้อมใบรับรอง Let's Encrypt
- **Rate limit เก็บในหน่วยความจำ** รีเซ็ตเมื่อรีสตาร์ตเซิร์ฟเวอร์
- เพิ่มการแก้ไขรายการ ส่งออกรายงาน (CSV/PDF) และทำเป็น PWA ติดตั้งบนมือถือพร้อมแจ้งเตือน
