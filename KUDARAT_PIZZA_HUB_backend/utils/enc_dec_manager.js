const CryptoJS = require("crypto-js");

const getSecret = () => {
  const secret = process.env.ENCRYPTION_SECRET_MANAGER;
  if (!secret) {
    throw new Error("ENCRYPTION_SECRET_MANAGER is not configured");
  }
  return secret;
};

// GSA pattern: URL-decode route/query cipher before AES decrypt (see managerValidation POST flow).
const normalizeCipher = (encryptedData) => {
  if (encryptedData == null || encryptedData === "") {
    throw new Error("Missing encrypted data");
  }
  return decodeURIComponent(String(encryptedData).replace(/ /g, "+"));
};

const encryptData = (data) => {
  return CryptoJS.AES.encrypt(JSON.stringify(data), getSecret()).toString();
};

const decryptData = (encryptedData) => {
  const cipher = normalizeCipher(encryptedData);
  const bytes = CryptoJS.AES.decrypt(cipher, getSecret());
  const decrypted = bytes.toString(CryptoJS.enc.Utf8);
  if (!decrypted) {
    throw new Error("Decryption failed — invalid cipher or ENCRYPTION_SECRET_MANAGER mismatch");
  }
  return JSON.parse(decrypted);
};

module.exports = { encryptData, decryptData, normalizeCipher };
