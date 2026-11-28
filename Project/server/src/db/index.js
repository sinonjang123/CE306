// เลือกที่เก็บข้อมูลตาม config: PostgreSQL หรือไฟล์ JSON ชั่วคราว
const config = require("../config");

function createRepos() {
  if (config.dbClient === "postgres" || config.dbClient === "pg") {
    const { createPgRepositories } = require("./pgRepositories");
    return { repos: createPgRepositories(config.pg), label: `PostgreSQL (${config.pg.database}@${config.pg.host})` };
  }
  const { createStore } = require("./store");
  const { createRepositories } = require("./repositories");
  return { repos: createRepositories(createStore(config.dataFile)), label: `ไฟล์ JSON (${config.dataFile})` };
}

module.exports = { createRepos };
