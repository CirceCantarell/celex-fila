const argon2 = require('argon2');

module.exports = {
  hash: (password) => argon2.hash(password),
  verify: (hash, password) => argon2.verify(hash, password).catch(() => false)
};
