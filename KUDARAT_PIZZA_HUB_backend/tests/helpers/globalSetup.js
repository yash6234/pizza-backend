const fs = require("fs");
const path = require("path");
const { MongoMemoryServer } = require("mongodb-memory-server");

const configPath = path.join(__dirname, "mongo-config.json");

module.exports = async () => {
  const mongod = await MongoMemoryServer.create();
  global.__MONGOD__ = mongod;
  fs.writeFileSync(configPath, JSON.stringify({ uri: mongod.getUri() }));
};
