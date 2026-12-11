import nextEnv from "@next/env";
import { getAuth } from "../lib/auth";

nextEnv.loadEnvConfig(process.cwd(), true);
export const auth = getAuth();
