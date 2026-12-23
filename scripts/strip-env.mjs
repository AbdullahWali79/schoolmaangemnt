// OpenNext copies .env files into the Worker bundle. Secrets belong in Worker secrets instead.
import { existsSync, writeFileSync } from "node:fs";

const file = ".open-next/cloudflare/next-env.mjs";
if (!existsSync(file)) throw new Error(`${file} not found. Check where OpenNext now writes the .env values before deploying.`);
writeFileSync(file, "export const production = {};\nexport const development = {};\nexport const test = {};\n");
