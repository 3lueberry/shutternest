import { hash, verify } from "@node-rs/argon2";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db } from "./db";
import { required } from "./env";

function configureAuth() {
  const baseURL = new URL(required("APP_ORIGIN")).origin;
  return betterAuth({
    appName: "ShutterNest",
    baseURL,
    secret: required("BETTER_AUTH_SECRET"),
    database: db(),
    advanced: { useSecureCookies: baseURL.startsWith("https:") },
    session: { disableSessionRefresh: true },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      password: {
        hash: (password) => hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
        verify: ({ hash: digest, password }) => verify(digest, password),
      },
    },
    user: {
      additionalFields: {
        username: { type: "string", required: true, unique: true, input: false },
        uploadAllowed: { type: "boolean", required: true, defaultValue: true, input: false, fieldName: "upload_allowed" },
        mustChangePassword: { type: "boolean", required: true, defaultValue: false, input: false },
      },
    },
    plugins: [admin(), nextCookies()],
  });
}

let auth: ReturnType<typeof configureAuth> | undefined;
export function getAuth() {
  return auth ??= configureAuth();
}
