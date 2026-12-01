// Entry program for the post-x bounty: copy POST.json to the output dir.
// The house reads the post itself from X; this program only hands over the
// address the entry names. No network, no secrets, no files outside the repo.
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(outDir, { recursive: true });
copyFileSync(join(botDir, "POST.json"), join(outDir, "POST.json"));
