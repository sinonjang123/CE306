// ที่เก็บข้อมูลชั่วคราวแบบไฟล์ JSON (ใช้ระหว่างรอเชื่อมต่อฐานข้อมูลจริง)
// แต่ละ "ตาราง" เป็นอาร์เรย์ของแถว มี id เพิ่มอัตโนมัติ เหมือนตารางใน SQL
const fs = require("fs");
const path = require("path");

const TABLES = ["users", "categories", "budgets", "transactions", "goals", "bills", "logs"];
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

function createStore(file) {
  let data = null;

  if (file && fs.existsSync(file)) {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  }
  if (!data) reset(false);

  function reset(persist = true) {
    data = { seq: {}, tables: {} };
    TABLES.forEach((name) => {
      data.seq[name] = 0;
      data.tables[name] = [];
    });
    if (persist) save();
  }

  function save() {
    if (!file) return; // ใช้ในหน่วยความจำอย่างเดียว (เช่น ตอนทดสอบ)
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  }

  function table(name) {
    const rows = () => data.tables[name];
    return {
      all: () => clone(rows()),
      find: (pred) => clone(rows().find(pred)),
      filter: (pred) => clone(rows().filter(pred)),
      insert(row) {
        const record = { id: ++data.seq[name], ...row };
        rows().push(record);
        save();
        return clone(record);
      },
      update(id, patch) {
        const record = rows().find((r) => r.id === id);
        if (!record) return undefined;
        Object.assign(record, patch, { id });
        save();
        return clone(record);
      },
      remove(id) {
        const i = rows().findIndex((r) => r.id === id);
        if (i === -1) return false;
        rows().splice(i, 1);
        save();
        return true;
      },
      removeWhere(pred) {
        const before = rows().length;
        data.tables[name] = rows().filter((r) => !pred(r));
        save();
        return before - data.tables[name].length;
      },
    };
  }

  return {
    table,
    reset,
    isEmpty: () => data.tables.users.length === 0,
  };
}

module.exports = { createStore };
