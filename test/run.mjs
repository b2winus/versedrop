// Bundles each test/*.test.ts with the obsidian stub and runs it. Usage: npm test
import { build } from "esbuild";
import { readdirSync } from "fs";
import { execFileSync } from "child_process";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const dir = mkdtempSync(join(tmpdir(), "versedrop-test-"));
const files = readdirSync("test").filter((f) => f.endsWith(".test.ts"));
let failed = 0;
for (const f of files) {
	const out = join(dir, f.replace(/\.ts$/, ".cjs"));
	await build({ entryPoints: [join("test", f)], bundle: true, platform: "node", format: "cjs", outfile: out, alias: { obsidian: "./test/obsidian-stub.cjs" }, logLevel: "error" });
	for (const lang of ["en", "ko"]) {
		try {
			execFileSync(process.execPath, [out], { stdio: "inherit", env: { ...process.env, OBSIDIAN_LANG: lang } });
		} catch {
			failed++;
		}
	}
}
if (failed) {
	console.error(`\n${failed} test run(s) failed`);
	process.exit(1);
}
console.log("\nAll tests passed");
