import { BibleReference, parseReference } from "./reference";

export interface ReferenceLine {
	/** 0-based line number */
	line: number;
	text: string;
	ref: BibleReference;
}

/**
 * Lines that hold only a Bible reference ("요 3:16", "- Rom 8:28", "## 시 23"), in order, skipping
 * front matter, code blocks, quotes/callouts and references whose passage is already below them.
 */
export function findReferenceLines(lines: string[], from = 0, to = lines.length - 1): ReferenceLine[] {
	const out: ReferenceLine[] = [];
	let inCode = false;
	let inFrontMatter = lines[0]?.trim() === "---";
	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		const trimmed = raw.trim();
		if (inFrontMatter) {
			if (i > 0 && trimmed === "---") inFrontMatter = false;
			continue;
		}
		if (/^(```|~~~)/.test(trimmed)) {
			inCode = !inCode;
			continue;
		}
		if (inCode || i < from || i > to) continue;
		if (!trimmed || trimmed.startsWith(">") || trimmed.startsWith("|")) continue;
		const text = trimmed.replace(/^(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)/, "").trim();
		if (!text || text.length > 60) continue;
		let ref: BibleReference;
		try {
			ref = parseReference(text);
		} catch {
			continue;
		}
		if (alreadyFilled(lines, i)) continue;
		out.push({ line: i, text, ref });
	}
	return out;
}

/** True when the next non-empty line is already a passage block (quote, callout, table or bold header). */
function alreadyFilled(lines: string[], i: number): boolean {
	for (let j = i + 1; j < lines.length; j++) {
		const next = lines[j].trim();
		if (!next) continue;
		return next.startsWith(">") || next.startsWith("|") || next.startsWith("**");
	}
	return false;
}
