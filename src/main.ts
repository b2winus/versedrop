import { Editor, Notice, Plugin } from "obsidian";
import { AccordanceBridge } from "./accordance";
import { clearCustomBookNames, registerBookNames } from "./books";
import { formatPassages, Passage } from "./format";
import { removeCommand } from "./hotkeys";
import { setUiLanguage, t, uiLang } from "./i18n";
import { VerseModal } from "./modal";
import { findReferenceLines } from "./fill";
import { BibleReference, parseReference } from "./reference";
import { DEFAULT_SETTINGS, Preset, sortByOrder, VersedropSettings } from "./settings";
import { VersedropSettingTab } from "./settings-tab";
import { BibleSource, BUILT_IN_TRANSLATIONS, hasBook, isCopyrighted, Translation } from "./sources";

export default class VersedropPlugin extends Plugin {
	settings!: VersedropSettings;
	source!: BibleSource;
	accordance!: AccordanceBridge;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.accordance = new AccordanceBridge();
		this.source = new BibleSource(this.app, this.accordance);

		this.addCommand({
			id: "insert-passage",
			name: t.cmdInsert,
			icon: "book-open",
			editorCallback: (editor: Editor) => {
				const found = this.referenceAtCursor(editor);
				new VerseModal(this.app, this, editor, found?.text ?? "").open();
			},
		});

		this.addCommand({
			id: "insert-direct",
			name: t.cmdDirect,
			icon: "zap",
			editorCallback: (editor: Editor) => this.runDirect(editor, this.settings.picked),
		});

		this.addCommand({
			id: "fill-note",
			name: t.cmdFill,
			icon: "list-checks",
			editorCallback: (editor: Editor) => void this.fillNote(editor),
		});

		for (const p of this.settings.presets) this.registerPreset(p);

		this.addSettingTab(new VersedropSettingTab(this.app, this));
	}

	/** Enabled built-in translations followed by custom ones that are filled in. */
	allTranslations(): Translation[] {
		const enabled = new Set(this.settings.enabled);
		const builtIn = BUILT_IN_TRANSLATIONS.filter((tr) => enabled.has(tr.id));
		const custom = this.settings.custom
			.filter((tr) => tr.name.trim() && (tr.source === "bolls" ? tr.code : tr.source === "file" ? tr.path : tr.module))
			.map((tr) => ({ ...tr, abbr: tr.abbr || tr.name }));
		return sortByOrder([...builtIn, ...custom], this.settings.order);
	}

	/** A reference in the selection, or — with nothing selected — on the cursor's line on its own. */
	referenceAtCursor(editor: Editor): { ref: BibleReference; text: string; line: number } | null {
		const selected = editor.getSelection().trim();
		const line = editor.getCursor("to").line;
		const candidate = selected || editor.getLine(line).trim().replace(/^[-*>\s]+/, "");
		if (!candidate || candidate.length > 60) return null;
		try {
			return { ref: parseReference(candidate), text: candidate, line };
		} catch {
			return null;
		}
	}

	/** Command id for a preset (without the plugin prefix). */
	presetCommandId(p: Preset): string {
		return `preset-${p.id}`;
	}

	registerPreset(p: Preset): void {
		this.addCommand({
			id: this.presetCommandId(p),
			name: t.cmdPreset(p.name || t.sUnnamed),
			icon: "bookmark",
			editorCallback: (editor: Editor) => {
				const found = this.referenceAtCursor(editor);
				if (found) void this.runDirect(editor, p.translations);
				else new VerseModal(this.app, this, editor, "", { picked: p.translations }).open();
			},
		});
	}

	unregisterPreset(p: Preset): void {
		removeCommand(this.app, `${this.manifest.id}:${this.presetCommandId(p)}`);
	}

	/**
	 * Inserts the reference at the cursor in the given translations without opening the window.
	 * Falls back to the search window when there is no reference at the cursor.
	 */
	async runDirect(editor: Editor, ids: string[]): Promise<void> {
		const found = this.referenceAtCursor(editor);
		if (!found) {
			new VerseModal(this.app, this, editor, "", { picked: ids }).open();
			return;
		}
		const wanted = new Set(ids);
		const list = this.allTranslations().filter((tr) => wanted.has(tr.id) && hasBook(tr, found.ref.book.num));
		if (!list.length) {
			new Notice(t.directNone);
			return;
		}
		const loading = new Notice(t.loading, 0);
		const results = await Promise.allSettled(list.map((tr) => this.source.getPassage(tr, found.ref)));
		loading.hide();
		const passages: Passage[] = [];
		const failed: string[] = [];
		results.forEach((r, i) => {
			if (r.status === "fulfilled" && r.value.length) passages.push({ translation: list[i], verses: r.value });
			else failed.push(list[i].name);
		});
		if (failed.length) new Notice(t.directFailed(failed.join(", ")), 6000);
		if (!passages.length) return;
		const limit = this.settings.quoteWarn;
		const heavy = passages.filter((p) => isCopyrighted(p.translation) && p.verses.length > limit);
		if (limit > 0 && heavy.length) new Notice(t.quoteWarn(heavy.map((p) => p.translation.name).join(", "), limit), 10000);
		this.insertBelowLine(editor, found.line, formatPassages(found.ref, passages, this.settings));
	}

	/**
	 * Inserts the passage under every line that holds only a reference (in the selection, or the whole
	 * note), in the translations to insert. Lines already followed by a passage are left alone.
	 */
	async fillNote(editor: Editor): Promise<void> {
		const lines = editor.getValue().split("\n");
		const sel = editor.somethingSelected() ? [editor.getCursor("from").line, editor.getCursor("to").line] : [0, lines.length - 1];
		const found = findReferenceLines(lines, sel[0], sel[1]);
		if (!found.length) {
			new Notice(t.fillNone, 6000);
			return;
		}
		const wanted = new Set(this.settings.picked);
		const all = this.allTranslations().filter((tr) => wanted.has(tr.id));
		if (!all.length) {
			new Notice(t.directNone);
			return;
		}
		const progress = new Notice(t.fillProgress(0, found.length), 0);
		const blocks: { line: number; text: string }[] = [];
		const failed: string[] = [];
		let done = 0;
		// A few references at a time, so a long outline doesn't flood the sources.
		const queue = [...found];
		const worker = async () => {
			for (let item = queue.shift(); item; item = queue.shift()) {
				const list = all.filter((tr) => hasBook(tr, item.ref.book.num));
				const results = await Promise.allSettled(list.map((tr) => this.source.getPassage(tr, item.ref)));
				const passages: Passage[] = [];
				results.forEach((r, i) => {
					if (r.status === "fulfilled" && r.value.length) passages.push({ translation: list[i], verses: r.value });
				});
				if (passages.length) blocks.push({ line: item.line, text: formatPassages(item.ref, passages, this.settings) });
				else failed.push(item.text);
				progress.setMessage(t.fillProgress(++done, found.length));
			}
		};
		await Promise.all([worker(), worker(), worker()]);
		progress.hide();
		// Bottom-up, so earlier line numbers stay valid.
		blocks.sort((a, b) => b.line - a.line);
		for (const b of blocks) editor.replaceRange(`\n\n${b.text}\n`, { line: b.line, ch: editor.getLine(b.line).length });
		new Notice(failed.length ? t.fillDoneWithFailures(blocks.length, failed.join(", ")) : t.fillDone(blocks.length), 8000);
	}

	private insertBelowLine(editor: Editor, line: number, text: string): void {
		const end = { line, ch: editor.getLine(line).length };
		editor.replaceRange(`\n\n${text}\n`, end);
		editor.setCursor({ line: line + text.split("\n").length + 2, ch: 0 });
	}

	/**
	 * Inserts below the current selection (keeping a selected reference such as "요 3:16" in place),
	 * or at the cursor when nothing is selected.
	 */
	insertIntoEditor(editor: Editor, text: string): void {
		if (editor.somethingSelected() || this.referenceAtCursor(editor)) {
			this.insertBelowLine(editor, editor.getCursor("to").line, text);
			return;
		}
		const cur = editor.getCursor();
		const lineText = editor.getLine(cur.line);
		const prefix = lineText.trim() ? "\n\n" : "";
		editor.replaceSelection(`${prefix}${text}\n`);
	}

	async loadSettings(): Promise<void> {
		const saved = ((await this.loadData()) ?? {}) as Partial<VersedropSettings>;
		this.settings = { ...DEFAULT_SETTINGS, ...saved };
		// Pick the interface language first: commands, defaults and messages below use it.
		setUiLanguage(this.settings.uiLanguage);
		// 0.9.0: "Logos · Accordance links" (one dropdown) became a switch per link.
		const oldLinks = (saved as { appLinks?: string }).appLinks;
		const hasNew = ["linkLogos", "linkAccordance", "linkBibleHub", "linkInterlinear", "linkGateway"].some((k) => k in saved);
		if (oldLinks && !hasNew) {
			this.settings.linkLogos = oldLinks === "logos" || oldLinks === "both";
			this.settings.linkAccordance = oldLinks === "accordance" || oldLinks === "both";
		}
		delete (this.settings as { appLinks?: string }).appLinks;
		this.settings.custom = this.settings.custom ?? [];
		this.settings.presets = this.settings.presets ?? [];
		// 0.3.x stored a single "language" (ko / en / both)
		const legacy = (saved as { language?: string }).language;
		if (!saved.languages && legacy) this.settings.languages = legacy === "both" ? ["ko", "en"] : [legacy];
		// Turn on built-in translations added in a newer version (only those that are on by default).
		const seen = new Set(saved.seenBuiltIns ?? (saved.enabled ? ["KRV", "RNKSV", "KJV", "WEB", "BSB", "ASV", "YLT"] : []));
		for (const tr of BUILT_IN_TRANSLATIONS) {
			if (!seen.has(tr.id) && tr.defaultOn && !this.settings.enabled.includes(tr.id)) this.settings.enabled.push(tr.id);
		}
		this.settings.seenBuiltIns = BUILT_IN_TRANSLATIONS.map((tr) => tr.id);
		// 0.8.3: ESV no longer needs a personal API key (it comes from bolls.life); drop the old key and any ids that no longer exist.
		const known = new Set([...BUILT_IN_TRANSLATIONS.map((tr) => tr.id), ...this.settings.custom.map((c) => c.id)]);
		for (const key of ["enabled", "picked", "order"] as const) this.settings[key] = this.settings[key].filter((id) => known.has(id));
		delete (this.settings as { esvApiKey?: string }).esvApiKey;
		for (const p of this.settings.presets) p.translations = p.translations.filter((id) => known.has(id));
		// First run with a Chinese interface: start with 和合本 (in the user's script) and KJV.
		if (!saved.enabled && (uiLang() === "zh" || uiLang() === "zh-TW")) {
			const cuv = uiLang() === "zh" ? "CUVS" : "CUV";
			this.settings.languages = ["zh", "en"];
			this.settings.enabled = [cuv, ...DEFAULT_SETTINGS.enabled.filter((id) => !["KRV", "RNKSV"].includes(id))];
			this.settings.picked = [cuv, "KJV"];
			this.settings.order = [...this.settings.enabled];
		}
		if (!saved.order) this.settings.order = [...this.settings.enabled, ...this.settings.custom.map((c) => c.id)];
		for (const id of [...this.settings.enabled, ...this.settings.custom.map((c) => c.id)]) {
			if (!this.settings.order.includes(id)) this.settings.order.push(id);
		}
		// 0.7.0 left HelloAO translations without a licence notice uncited; give them name + licence link.
		if (!this.settings.helloAoCitationsFilled) {
			for (const tr of this.settings.custom) {
				if (tr.source === "helloao" && !tr.citation?.trim()) tr.citation = tr.link ? `${tr.name} — ${t.haLicense}: ${tr.link}` : tr.name;
			}
			this.settings.helloAoCitationsFilled = true;
		}
		this.registerCustomBookNames();
	}

	async saveSettings(): Promise<void> {
		this.registerCustomBookNames();
		await this.saveData(this.settings);
	}

	/** Book names of added translations (German, Spanish …) become searchable references. */
	registerCustomBookNames(): void {
		clearCustomBookNames();
		for (const tr of this.settings.custom) registerBookNames(tr.bookNames);
	}
}
