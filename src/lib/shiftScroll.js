// Where the reader is in the shift, from the scroll position. Shared by ShiftBar (the clock and
// walking worker) and SkyBackground (the sun), so the sky always matches the clock.
// sections = [{ id, label }] in page order; times = { id: minutes after midnight }.
// A section is current once its top passes 40% of the screen; the time moves toward the next
// section's time as the reader scrolls through it.
export function shiftPosition(sections, times) {
	const line = scrollY + innerHeight * 0.4;
	const tops = sections.map((s) => {
		const el = document.getElementById(s.id);
		return el ? el.getBoundingClientRect().top + scrollY : null;
	});
	let i = 0;
	for (let k = 0; k < tops.length; k++) if (tops[k] != null && tops[k] <= line) i = k;
	const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
	if (atEnd) i = sections.length - 1;
	const a = times[sections[i].id];
	const next = sections[i + 1];
	const b = next ? times[next.id] : a;
	const span = next && tops[i + 1] != null && tops[i] != null ? tops[i + 1] - tops[i] : 0;
	const f = span > 0 ? Math.min(1, Math.max(0, (line - tops[i]) / span)) : 0;
	return { id: sections[i].id, minutes: a + (b - a) * f, atEnd };
}
