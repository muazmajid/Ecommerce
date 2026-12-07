/**
 * MySQL connection layer.
 *
 * The app was originally written against the `mssql` package
 * (`pool.request().input(name, type, value).query("... @name ...")`).
 * This module keeps that same calling style on top of `mysql2`, so the route
 * files only needed their T-SQL-specific SQL rewritten, not their structure.
 *
 *  - `@name` placeholders are turned into bound `?` parameters (in order,
 *    repeated names are fine, string literals are left alone).
 *  - `query()` resolves to `{ recordset, rowsAffected: [n], insertId }`.
 *  - `new sql.Transaction(pool)` / `new sql.Request(transaction)` work as before.
 */
const mysql = require("mysql2/promise");
const env = require("./env");

// Type tokens are accepted for API compatibility only; MySQL infers types.
const typeToken = () => ({});
const sql = {
  Int: {},
  BigInt: {},
  Bit: {},
  Date: {},
  DateTime: {},
  VarChar: typeToken,
  NVarChar: typeToken,
  Decimal: typeToken,
};

const TOKEN_RE = /'(?:[^'\\]|\\.|'')*'|@(\w+)/g;

function compile(text, params) {
  const values = [];
  const compiled = text.replace(TOKEN_RE, (match, name) => {
    if (!name) return match; // a quoted string literal
    if (!Object.prototype.hasOwnProperty.call(params, name)) {
      throw new Error(`Query uses @${name} but no input("${name}", ...) was provided`);
    }
    values.push(params[name]);
    return "?";
  });
  return { text: compiled, values };
}

class Request {
  constructor(source) {
    // source: mysql2 pool or a single connection (inside a transaction)
    this._source = source;
    this._params = {};
  }

  input(name, typeOrValue, maybeValue) {
    const value = arguments.length >= 3 ? maybeValue : typeOrValue;
    this._params[name] = value === undefined ? null : value;
    return this;
  }

  async query(text) {
    const { text: compiled, values } = compile(text, this._params);
    const [rows] = await this._source.query(compiled, values);
    if (Array.isArray(rows)) {
      return { recordset: rows, rowsAffected: [rows.length], insertId: 0 };
    }
    return {
      recordset: [],
      rowsAffected: [rows.affectedRows],
      insertId: rows.insertId,
    };
  }
}

class Transaction {
  constructor(pool) {
    this._pool = pool._pool;
    this._conn = null;
  }

  async begin() {
    this._conn = await this._pool.getConnection();
    await this._conn.beginTransaction();
  }

  async commit() {
    try {
      await this._conn.commit();
    } finally {
      this._release();
    }
  }

  async rollback() {
    if (!this._conn) return;
    try {
      await this._conn.rollback();
    } finally {
      this._release();
    }
  }

  _release() {
    if (this._conn) {
      this._conn.release();
      this._conn = null;
    }
  }
}

// `new sql.Request(transaction)` (bound to the transaction's connection)
sql.Request = function RequestFactory(transaction) {
  return new Request(transaction._conn);
};
sql.Transaction = Transaction;

let poolPromise;

function getPool() {
  if (!poolPromise) {
    poolPromise = (async () => {
      const rawPool = mysql.createPool({
        host: env.dbHost,
        port: env.dbPort,
        user: env.dbUser,
        password: env.dbPassword,
        database: env.dbName,
        allowPublicKeyRetrieval: env.dbAllowPublicKeyRetrieval,
        waitForConnections: true,
        connectionLimit: 10,
        // DECIMAL / SUM() come back as numbers (the MSSQL driver did this too)
        decimalNumbers: true,
        // Keep all timestamps in UTC so they serialise the same everywhere
        timezone: "Z",
      });
      rawPool.on("connection", (conn) => {
        conn.query("SET time_zone = '+00:00'");
      });

      // Fail fast with a clear error if the DB is unreachable / misconfigured
      const probe = await rawPool.getConnection();
      probe.release();

      return {
        _pool: rawPool,
        request: () => new Request(rawPool),
      };
    })();
    // Allow a retry on the next call if the first attempt failed
    poolPromise.catch(() => {
      poolPromise = undefined;
    });
  }
  return poolPromise;
}

module.exports = { sql, getPool };
