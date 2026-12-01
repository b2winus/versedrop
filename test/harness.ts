let failures = 0;
let passes = 0;
export function eq(name: string, got: unknown, want: unknown): void {
	const ok = JSON.stringify(got) === JSON.stringify(want);
	if (ok) passes++;
	else {
		failures++;
		console.log(`FAIL  ${name}\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`);
	}
}
export function done(file: string): void {
	console.log(`${failures ? "✗" : "✓"} ${file} [${process.env.OBSIDIAN_LANG}] ${passes} passed${failures ? `, ${failures} failed` : ""}`);
	if (failures) process.exit(1);
}
