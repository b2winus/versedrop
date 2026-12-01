// Generates src/i18n-zh-tw.ts (Traditional Chinese, Taiwan) from src/i18n-zh.ts with OpenCC (s2twp).
// Run after editing the Simplified Chinese strings: node scripts/gen-zh-tw.cjs
const fs = require("fs");
const path = require("path");
const OpenCC = require("opencc-js");
const s2t = OpenCC.Converter({ from: "cn", to: "twp" });
const src = path.join(__dirname, "..", "src", "i18n-zh.ts");
const out = path.join(__dirname, "..", "src", "i18n-zh-tw.ts");
let s = fs.readFileSync(src, "utf8");
s = s.replace(
	"/** Simplified Chinese interface. The traditional (Taiwan) version is generated from this file — see i18n-zh-tw.ts. */",
	"/**\n * Traditional Chinese (Taiwan) interface — GENERATED from i18n-zh.ts with OpenCC (s2twp).\n * Edit i18n-zh.ts and run `node scripts/gen-zh-tw.cjs` rather than editing this file by hand.\n */",
);
s = s.replace("export const zhCN: Strings", "export const zhTW: Strings");
s = s
	.split("\n")
	.map((line) => (line.startsWith("import ") ? line : s2t(line)))
	.join("\n");
// Obsidian's Taiwan wording for "vault", and Taiwan-style quotation marks
s = s.replace(/倉庫/g, "儲存庫").replace(/“/g, "「").replace(/”/g, "」");
fs.writeFileSync(out, s);
console.log("wrote", path.relative(process.cwd(), out));
