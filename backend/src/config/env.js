const dotenv = require("dotenv");

dotenv.config();

const required = ["DB_HOST", "DB_NAME", "DB_USER", "JWT_SECRET"];

required.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing required env var: ${key}`);
  }
});

const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(process.env.DB_HOST);

module.exports = {
  port: Number(process.env.PORT || 5000),
  dbHost: process.env.DB_HOST,
  dbPort: Number(process.env.DB_PORT || 3306),
  dbName: process.env.DB_NAME,
  dbUser: process.env.DB_USER,
  dbPassword: process.env.DB_PASSWORD || "",
  // MySQL 8 default auth (caching_sha2_password) needs this over plain TCP.
  // Safe on loopback, so default to on there and off for remote hosts.
  dbAllowPublicKeyRetrieval:
    process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== undefined
      ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true"
      : isLoopback,
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
};
