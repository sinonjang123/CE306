// npm run seed — ล้างข้อมูลทั้งหมดแล้วใส่ข้อมูลตัวอย่างใหม่ (ใช้ก่อนสาธิต)
const { createRepos } = require("./index");
const { seed } = require("./seed");

(async () => {
  const { repos, label } = createRepos();
  try {
    await repos.migrate();
    await repos.reset();
    await seed(repos);
    console.log("รีเซ็ตข้อมูลตัวอย่างเรียบร้อย:", label);
  } finally {
    await repos.close();
  }
})().catch((err) => {
  console.error("รีเซ็ตข้อมูลไม่สำเร็จ:", err.message);
  process.exit(1);
});
