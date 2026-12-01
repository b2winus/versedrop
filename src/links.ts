import { BibleReference, passageLabel } from "./reference";

/** Overall span of the reference, e.g. "3:16-19" for 3:16-17, 19 (app links take a single range). */
function span(ref: BibleReference): { first?: number; last?: number } {
	if (!ref.ranges.length) return {};
	return { first: ref.ranges[0].start, last: ref.ranges[ref.ranges.length - 1].end };
}

/** "3.16-4.3" / "1-2" for a cross-chapter reference (sep is the chapter–verse separator). */
function crossChapter(ref: BibleReference, sep: string): string {
	const sp = ref.span;
	if (!sp) return "";
	if (sp.startVerse === undefined) return `${ref.chapter}-${sp.endChapter}`;
	return `${ref.chapter}${sep}${sp.startVerse}-${sp.endChapter}${sep}${sp.endVerse ?? ""}`;
}

/**
 * Logos — ref.ly links open in Logos desktop, mobile or web.
 *   https://ref.ly/1Cor13.4-7          (user's preferred Bible)
 *   https://ref.ly/1Cor13.4-7;ESV      (specific version)
 */
export function logosUrl(ref: BibleReference, version: string): string {
	const book = ref.book.enShort.replace(/\s/g, "");
	let r = `${book}${crossChapter(ref, ".")}`;
	if (!ref.span) {
		const { first, last } = span(ref);
		r = `${book}${ref.chapter}`;
		if (first) r += `.${first}${last && last !== first ? `-${last}` : ""}`;
	}
	const v = version.trim();
	return `https://ref.ly/${r}${v ? `;${encodeURIComponent(v)}` : ""}`;
}

/**
 * Accordance — accord:// links open the passage in the Accordance app.
 *   accord://read/John_3:16           (default text)
 *   accord://read/ESVS?John_3:16      (specific module)
 */
export function accordanceUrl(ref: BibleReference, module: string): string {
	const name = (ref.book.num === 22 ? "Song" : ref.book.en).replace(/\s/g, "_");
	let r = `${name}_${crossChapter(ref, ":")}`;
	if (!ref.span) {
		const { first, last } = span(ref);
		r = `${name}_${ref.chapter}`;
		if (first) r += `:${first}${last && last !== first ? `-${last}` : ""}`;
	}
	const m = module.trim().replace(/\s/g, "_");
	return m ? `accord://read/${encodeURIComponent(m)}?${r}` : `accord://read/${r}`;
}

/** Bible Hub's path name for a book: "1_corinthians", "songs" (Song of Songs). Null for books it doesn't carry. */
export function bibleHubBook(ref: BibleReference): string | null {
	if (ref.book.deutero) return null;
	if (ref.book.num === 22) return "songs";
	return ref.book.en.toLowerCase().replace(/\s+/g, "_");
}

/** First chapter and verse of the reference, for sites that open one verse or chapter. */
function firstSpot(ref: BibleReference): string {
	const first = ref.span ? ref.span.startVerse : ref.ranges[0]?.start;
	return first ? `${ref.chapter}-${first}` : `${ref.chapter}`;
}

/**
 * Bible Hub — parallel translations of a verse, or the chapter.
 *   https://biblehub.com/john/3-16.htm · https://biblehub.com/psalms/23.htm
 */
export function bibleHubUrl(ref: BibleReference): string | null {
	const book = bibleHubBook(ref);
	return book ? `https://biblehub.com/${book}/${firstSpot(ref)}.htm` : null;
}

/** Bible Hub interlinear — Greek/Hebrew word by word with Strong's numbers. */
export function interlinearUrl(ref: BibleReference): string | null {
	const book = bibleHubBook(ref);
	return book ? `https://biblehub.com/interlinear/${book}/${firstSpot(ref)}.htm` : null;
}

/**
 * Bible Gateway — the passage in a chosen version (e.g. NIV).
 *   https://www.biblegateway.com/passage/?search=John%203%3A16-18&version=NIV
 */
export function bibleGatewayUrl(ref: BibleReference, version: string): string {
	const v = version.trim() || "NIV";
	return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(`${ref.book.en} ${passageLabel(ref)}`)}&version=${encodeURIComponent(v)}`;
}
