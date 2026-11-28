// npm run seed — ล้างข้อมูลทั้งหมดแล้วใส่ข้อมูลตัวอย่างใหม่ (ใช้ก่อนสาธิต)
const config = require("../config");
const { createStore } = require("./store");
const { createRepositories } = require("./repositories");
const { seed } = require("./seed");

(async () => {
  const store = createStore(config.dataFile);
  store.reset();
  await seed(createRepositories(store));
  console.log("รีเซ็ตข้อมูลตัวอย่างเรียบร้อย:", config.dataFile);
})();
