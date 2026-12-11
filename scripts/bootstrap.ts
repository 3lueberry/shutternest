import nextEnv from "@next/env";
import { getAuth } from "../lib/auth";
import { db } from "../lib/db";
import { required } from "../lib/env";
import { emailPattern, usernamePattern, validPassword } from "../lib/input";

nextEnv.loadEnvConfig(process.cwd(), true);
const email = required("BOOTSTRAP_EMAIL").trim().toLowerCase();
const username = required("BOOTSTRAP_USERNAME").trim().toLowerCase();
const password = required("BOOTSTRAP_PASSWORD");
if (!emailPattern.test(email) || email.length > 254 || !usernamePattern.test(username) || !validPassword(password)) {
  throw new Error("Invalid bootstrap email, username or password (12–128 characters).");
}

const pool = db();
const client = await pool.connect();
try {
  await client.query("SELECT pg_advisory_lock(408164713)");
  const { rows } = await client.query<{ email: string; username: string; role: string }>(
    'SELECT email, username, role FROM "user" WHERE email = $1 OR username = $2',
    [email, username],
  );
  if (!rows.length) {
    await getAuth().api.createUser({
      body: { name: username, email, password, role: "admin", data: { username, mustChangePassword: false } },
    });
    console.log("Super-admin created.");
  } else if (rows.length === 1 && rows[0].email === email && rows[0].username === username && rows[0].role === "admin") {
    console.log("Super-admin already exists; credentials unchanged.");
  } else {
    throw new Error("That email or username already belongs to another account.");
  }
} finally {
  try {
    await client.query("SELECT pg_advisory_unlock(408164713)");
  } finally {
    client.release();
    await pool.end();
  }
}
