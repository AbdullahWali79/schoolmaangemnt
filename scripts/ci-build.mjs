// After a push, Cloudflare runs only `npm clean-install` and `npx wrangler deploy`, and deploy needs a finished build.
// So on Cloudflare's build machine (WORKERS_CI=1) the build runs right after the install. Elsewhere this does nothing.
import { execSync } from "node:child_process";

if (process.env.WORKERS_CI === "1") execSync("npm run cf:build", { stdio: "inherit" });
