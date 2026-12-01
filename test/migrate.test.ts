import { eq, done } from "./harness";
import VersedropPlugin from "../src/main";

(async () => {
	const load = async (saved: object) => {
		const p = Object.create(VersedropPlugin.prototype);
		p.loadData = async () => saved;
		await p.loadSettings();
		return p.settings;
	};
	const both = await load({ appLinks: "both", logosVersion: "ESV", esvApiKey: "x" });
	eq("appLinks both → two switches", [both.linkLogos, both.linkAccordance, both.linkBibleHub, both.logosVersion], [true, true, false, "ESV"]);
	eq("old keys removed", ["appLinks" in both, "esvApiKey" in both], [false, false]);
	const logos = await load({ appLinks: "logos" });
	eq("appLinks logos", [logos.linkLogos, logos.linkAccordance], [true, false]);
	const fresh = await load({});
	eq("fresh install: no links, NIV for Gateway", [fresh.linkLogos, fresh.linkGateway, fresh.gatewayVersion, fresh.style], [false, false, "NIV", "callout"]);
	const kept = await load({ linkGateway: true, appLinks: "both" });
	eq("new switches win over a stale appLinks", [kept.linkGateway, kept.linkLogos], [true, false]);
	done("migrate");
})();
