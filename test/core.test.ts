import { eq, done } from "./harness";
import { parseReference, passageLabel } from "../src/reference";
import { bibleGatewayUrl, bibleHubUrl, interlinearUrl, logosUrl, accordanceUrl } from "../src/links";
import { formatPassages } from "../src/format";
import { findReferenceLines } from "../src/fill";
import { BUILT_IN_TRANSLATIONS } from "../src/sources";
import { DEFAULT_SETTINGS } from "../src/settings";
import { zhCN } from "../src/i18n-zh";
import { zhTW } from "../src/i18n-zh-tw";
import { setUiLanguage, t } from "../src/i18n";

const P = parseReference;
const B = (id: string) => BUILT_IN_TRANSLATIONS.find((x) => x.id === id)!;

// references
eq("single", [P("요 3:16").book.usfm, P("요 3:16").ranges], ["JHN", [{ start: 16, end: 16 }]]);
eq("cross-chapter", passageLabel(P("요한복음 3장 16절-4장 3절")), "3:16-4:3");
eq("chapters", passageLabel(P("창 1-2")), "1-2");
eq("deuterocanon", P("집회 1:1").book.usfm, "SIR");
eq("chinese", P("约3:16").book.usfm, "JHN");

// links
eq("bible hub verse", bibleHubUrl(P("John 3:16-18")), "https://biblehub.com/john/3-16.htm");
eq("bible hub chapter", bibleHubUrl(P("Ps 23")), "https://biblehub.com/psalms/23.htm");
eq("bible hub numbered book", bibleHubUrl(P("1 Cor 13:4-7")), "https://biblehub.com/1_corinthians/13-4.htm");
eq("bible hub song of songs", bibleHubUrl(P("아 1:1")), "https://biblehub.com/songs/1-1.htm");
eq("bible hub cross-chapter", bibleHubUrl(P("John 3:16-4:3")), "https://biblehub.com/john/3-16.htm");
eq("bible hub deuterocanon → none", bibleHubUrl(P("Tob 1:1")), null);
eq("interlinear", interlinearUrl(P("롬 8:28")), "https://biblehub.com/interlinear/romans/8-28.htm");
eq("gateway", bibleGatewayUrl(P("요 3:16-18"), "NIV"), "https://www.biblegateway.com/passage/?search=John%203%3A16-18&version=NIV");
eq("gateway default version", bibleGatewayUrl(P("Ps 23"), ""), "https://www.biblegateway.com/passage/?search=Psalms%2023&version=NIV");
eq("logos", logosUrl(P("1 Cor 13:4-7"), ""), "https://ref.ly/1Cor13.4-7");
eq("accordance", accordanceUrl(P("John 3:16"), "ESVS"), "accord://read/ESVS?John_3:16");

// output
const v16 = { verse: 16, text: "A | B" };
const v17 = { verse: 17, text: "C" };
const base = { ...DEFAULT_SETTINGS, citations: "off" as const };
const two = [
	{ translation: B("KRV"), verses: [v16, v17] },
	{ translation: B("KJV"), verses: [{ verse: 16, text: "For God" }] },
];
const table = formatPassages(P("John 3:16-17"), two, { ...base, style: "table" });
eq("table: header", table.split("\n")[2], "| | 개역한글 | KJV |");
eq("table: pipe escaped, row per verse", table.split("\n").slice(4), ["| 16 | A \\| B | For God |", "| 17 | C |  |"]);
const span = formatPassages(P("John 3:35-4:1"), [{ translation: B("KJV"), verses: [{ verse: 35, text: "x", chapter: 3 }, { verse: 1, text: "y", chapter: 4 }] }], { ...base, style: "table" });
eq("table: chapter change labelled", span.split("\n").slice(4), ["| 35 | x |", "| 4:1 | y |"]);
const linked = formatPassages(P("John 3:16"), [two[1]], { ...base, linkBibleHub: true, linkInterlinear: true, linkGateway: true, gatewayVersion: "NIV" });
eq("links in header", linked.split("\n")[0].includes("[Bible Hub](https://biblehub.com/john/3-16.htm) · [Interlinear](https://biblehub.com/interlinear/john/3-16.htm) · [Bible Gateway](https://www.biblegateway.com/passage/?search=John%203%3A16&version=NIV)"), true);
eq("no links by default", formatPassages(P("John 3:16"), [two[1]], base).includes("]("), false);

// fill: which lines get a passage
const note = [
	"---", //                       0
	"title: 요 3:16", //            1  front matter
	"---", //                       2
	"# 설교 개요", //               3
	"요 3:16", //                   4  ✓
	"- 롬 8:28", //                 5  ✓ (list item)
	"", //                          6
	"시 23", //                     7  already filled below
	"> [!quote] 시편 23", //        8
	"> 여호와는 나의 목자시니", //  9
	"```", //                       10
	"창 1:1", //                    11 code block
	"```", //                       12
	"오늘 3:16에 만나요", //        13 not a reference
	"## 마 5:1-12", //              14 ✓ (heading)
];
eq("fill: reference lines", findReferenceLines(note).map((r) => [r.line, r.text]), [
	[4, "요 3:16"],
	[5, "롬 8:28"],
	[14, "마 5:1-12"],
]);
eq("fill: within a selection", findReferenceLines(note, 5, 5).map((r) => r.line), [5]);

// interface strings: every language has every key
const keys = (o: object) => Object.keys(o).sort();
setUiLanguage("ko");
const ko = { ...t };
setUiLanguage("en");
eq("zh has all keys", keys(zhCN), keys(ko));
eq("zh-TW has all keys", keys(zhTW), keys(ko));
eq("en has all keys", keys(t), keys(ko));
setUiLanguage("auto");

done("core");
