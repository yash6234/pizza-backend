const mongoose = require("mongoose");

const connect = async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.DB_URL);
  }
};

const disconnect = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};

const clearDatabase = async () => {
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

module.exports = { connect, disconnect, clearDatabase };
