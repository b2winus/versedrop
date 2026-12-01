// Minimal stand-in for the "obsidian" module so the plugin's logic can run under Node in tests.
const known = {
	getLanguage: () => process.env.OBSIDIAN_LANG || "en",
	normalizePath: (p) => p.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, ""),
	requestUrl: async () => {
		throw new Error("network is disabled in tests");
	},
	setIcon() {},
	Platform: { isDesktop: true, isMobile: false, isMacOS: false },
};
// Everything else the plugin imports is a class it extends or constructs.
const classes = ["AbstractInputSuggest", "App", "ButtonComponent", "Component", "Editor", "FuzzySuggestModal", "MarkdownRenderer", "Menu", "Modal", "Notice", "Plugin", "PluginSettingTab", "Setting", "SettingDefinition", "SettingDefinitionItem", "SettingDefinitionPage", "SettingPage", "SuggestModal", "TFile", "TFolder", "TextComponent"];
for (const name of classes) known[name] = class {};
module.exports = known;
