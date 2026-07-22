module.exports = {
  testEnvironment: "node",
  globalSetup: "./tests/helpers/globalSetup.js",
  globalTeardown: "./tests/helpers/globalTeardown.js",
  setupFiles: ["./tests/helpers/setupEnv.js"],
  testTimeout: 30000,
};
