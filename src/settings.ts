import type { UiChoice } from "./i18n";
import { FormatOptions } from "./format";
import { BUILT_IN_TRANSLATIONS, Lang, Translation } from "./sources";

/** A named set of translations with its own command (and hotkey). */
export interface Preset {
	id: string;
	name: string;
	translations: string[];
}

export interface VersedropSettings extends FormatOptions {
	/** Languages selected in the search window (remembered) */
	languages: Lang[];
	/** Built-in translation ids shown in the search window */
	enabled: string[];
	/** "Insert these": translation ids inserted by default, in insertion order */
	picked: string[];
	/** After a search: preview the translations to insert, or insert them right away */
	searchMode: "preview" | "instant";
	/** Interface language: "auto" follows Obsidian */
	uiLanguage: UiChoice;
	custom: Translation[];
	/** Translation sets that get their own command */
	presets: Preset[];
	/** Display order of translation ids (built-in and custom) */
	order: string[];
	/** Vault folder that Bible JSON files imported from the computer are copied into */
	importFolder: string;
	/** Warn when a copyrighted translation is quoted beyond this many verses at once (0 = never) */
	quoteWarn: number;
	/** One-time fix for HelloAO translations added by 0.7.0 without a citation */
	helloAoCitationsFilled?: boolean;
	/** Built-in ids known when settings were last saved (to switch on new defaults after updates) */
	seenBuiltIns?: string[];
}

export const DEFAULT_SETTINGS: VersedropSettings = {
	languages: ["ko", "en"],
	enabled: BUILT_IN_TRANSLATIONS.filter((tr) => tr.defaultOn).map((tr) => tr.id),
	picked: ["KRV", "KJV"],
	searchMode: "preview",
	uiLanguage: "auto",
	custom: [],
	presets: [],
	order: BUILT_IN_TRANSLATIONS.filter((tr) => tr.defaultOn).map((tr) => tr.id),
	style: "callout",
	calloutType: "quote",
	group: false,
	bookName: "full",
	verseNumbers: "sup",
	versePerLine: false,
	headerTemplate: "{ref} ({abbr})",
	linkLogos: false,
	linkAccordance: false,
	linkBibleHub: false,
	linkInterlinear: false,
	linkGateway: false,
	gatewayVersion: "NIV",
	logosVersion: "",
	accordanceModule: "",
	citations: "copyrighted",
	quoteWarn: 50,
	importFolder: "Versedrop Bibles",
};


/** Sorts translations by their position in `order`; unknown ids keep their relative order at the end. */
export function sortByOrder(list: Translation[], order: string[]): Translation[] {
	const pos = new Map(order.map((id, i) => [id, i]));
	return list
		.map((tr, i) => ({ tr, i }))
		.sort((a, b) => (pos.get(a.tr.id) ?? 1e6 + a.i) - (pos.get(b.tr.id) ?? 1e6 + b.i))
		.map((x) => x.tr);
}
