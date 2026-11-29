<script>
	import * as d3 from 'd3';
	import Tooltip from '#lib/Tooltip.svelte';
	import { DURATION } from '#lib/motion.js';
	import { money, ratioLabel } from '#lib/data.js';
	import { searchName } from '#lib/BargainingKitMath.js';

	// Peer strip: every company in the selected company's sector on one log-scale row,
	// in the style of CompanyStrip. A dashed ghost dot shows the ratio after the raise.
	// peers come from sectorPeers() (ratio = CEO pay ÷ median worker pay), sorted low to high.
	let { company, peers, summary, newRatio = null } = $props();

	const width = 760;
	const height = 186;
	const margin = { left: 20, right: 20 };
	const rowY = 72;
	const band = 34;
	// Peer labels sit on up to three lines under the dots; tick values go below them.
	const labelY = rowY + band / 2 + 20;
	const lineH = 15;
	const tickY = labelY + 3 * lineH + 4;

	// Log scale from the power of ten below the lowest ratio to the one above the highest
	// (ratios in one sector still span 10× to 100×).
	let x = $derived.by(() => {
		const [lo, hi] = d3.extent(peers, (d) => d.ratio);
		const a = 10 ** Math.floor(Math.log10(Math.max(1, Math.min(lo, newRatio ?? lo))));
		const b = 10 ** Math.ceil(Math.log10(Math.max(hi, 10)));
		return d3.scaleLog().domain([a, b === a ? a * 10 : b]).range([margin.left, width - margin.right]);
	});
	let ticks = $derived(x.ticks().filter((t) => Number.isInteger(Math.log10(t))));

	// Same fixed jitter as CompanyStrip, so overlapping dots spread out vertically.
	function jitter(ticker) {
		let h = 0;
		for (const c of ticker) h = (h * 31 + c.charCodeAt(0)) % 1000;
		return h / 1000 - 0.5;
	}
	const cy = (d) => (d.ticker === company.ticker ? rowY : rowY + jitter(d.ticker) * band);

	let self = $derived(peers.find((d) => d.ticker === company.ticker));

	// Keep labels inside the chart: anchor at the start near the left edge, at the end near the right.
	const anchor = (px) => (px < 90 ? 'start' : px > width - 90 ? 'end' : 'middle');
	const labelText = (d) => `${searchName(d.company)} · ${ratioLabel(d.ratio)}`;

	// Labels below the row: the lowest-ratio peer and up to two just below the company.
	// Each label takes the first line where it does not overlap the one before it
	// (text width estimated at 6.5px per character at 12px).
	let labels = $derived.by(() => {
		const picks = [summary.lowest, ...summary.nextLower].filter(Boolean);
		const unique = [...new Map(picks.map((d) => [d.ticker, d])).values()].sort((a, b) => a.ratio - b.ratio);
		const lineEnds = [-Infinity, -Infinity, -Infinity];
		return unique.map((d) => {
			const px = x(d.ratio);
			const w = labelText(d).length * 6.5;
			const a = anchor(px);
			const left = a === 'start' ? px : a === 'end' ? px - w : px - w / 2;
			let line = lineEnds.findIndex((end) => left > end + 8);
			if (line < 0) line = lineEnds.indexOf(Math.min(...lineEnds));
			lineEnds[line] = left + w;
			return { d, x: px, y: labelY + line * lineH, anchor: a, text: labelText(d) };
		});
	});

	let wrapper;
	let scroller;
	let svgEl;
	let tip = $state(null);
	let active = $state(-1);
	let focused = $derived(peers[active >= 0 ? active : peers.indexOf(self)]);

	function showTipAt(d, px, py) {
		const box = wrapper.getBoundingClientRect();
		tip = { company: d, x: px, y: py, flip: px > box.width - 240 };
	}
	function onMove(event, d) {
		const box = wrapper.getBoundingClientRect();
		showTipAt(d, event.clientX - box.left, event.clientY - box.top);
	}

	// Keyboard: focus the chart, then use the arrow keys to step through companies from
	// the smallest gap to the largest. The tooltip follows the focused company.
	function showActive() {
		const d = peers[active];
		if (!d) return (tip = null);
		const s = svgEl.getBoundingClientRect();
		const box = wrapper.getBoundingClientRect();
		const k = s.width / width;
		showTipAt(d, x(d.ratio) * k + s.left - box.left, cy(d) * k + s.top - box.top);
	}
	function onkeydown(e) {
		const n = peers.length;
		const moves = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
		if (e.key in moves) active = Math.max(0, Math.min(n - 1, (active < 0 ? peers.indexOf(self) : active) + moves[e.key]));
		else if (e.key === 'Home') active = 0;
		else if (e.key === 'End') active = n - 1;
		else if (e.key === 'Escape') return ((active = -1), (tip = null));
		else return;
		e.preventDefault();
		showActive();
	}
	function onfocus() {
		active = peers.indexOf(self);
		showActive();
	}

	// A new company resets the keyboard position. On phones the chart scrolls sideways,
	// so bring the selected company into view.
	$effect(() => {
		company;
		active = -1;
		tip = null;
		if (scroller && svgEl && self && scroller.scrollWidth > scroller.clientWidth) {
			const k = svgEl.getBoundingClientRect().width / width;
			scroller.scrollLeft = x(self.ratio) * k - scroller.clientWidth / 2;
		}
	});
</script>

<!-- The tooltip sits outside the .chart box, so the box's sideways scrolling on phones does not clip it. -->
<div class="peers" bind:this={wrapper} style:--duration="{DURATION}ms">
	<div class="chart" bind:this={scroller}>
		<svg
			bind:this={svgEl}
			viewBox="0 0 {width} {height}"
			role="slider"
			tabindex="0"
			aria-label="{summary.count} {company.sector} companies by pay ratio, from smallest gap to largest. Use the arrow keys to step through them."
			aria-valuemin="1"
			aria-valuemax={peers.length}
			aria-valuenow={(active >= 0 ? active : peers.indexOf(self)) + 1}
			aria-valuetext={focused ? `${focused.company}: pay ratio ${ratioLabel(focused.ratio)}, CEO pay ${money(focused.ceoPay)}, median worker pay ${money(focused.workerPay)}` : ''}
			{onkeydown}
			{onfocus}
			onblur={() => ((active = -1), (tip = null))}
		>
			{#each ticks as t (t)}
				<line class="grid" x1={x(t)} x2={x(t)} y1={rowY - band / 2 - 6} y2={tickY - 13} />
				<text class="tick" x={x(t)} y={tickY}>{d3.format(',')(t)}:1</text>
			{/each}

			{#each peers as d (d.ticker)}
				{#if d.ticker !== company.ticker}
					<circle
						role="presentation"
						class="dot"
						style:transform="translate({x(d.ratio)}px, {cy(d)}px)"
						r="4.5"
						onmouseenter={(e) => onMove(e, d)}
						onmousemove={(e) => onMove(e, d)}
						onmouseleave={() => (tip = null)}
					/>
				{/if}
			{/each}

			<!-- After the raise: dashed ghost dot and an arrow from where the company is now. -->
			{#if newRatio && Math.abs(x(newRatio) - x(self.ratio)) > 0.5}
				<line class="move" x1={x(self.ratio)} x2={x(newRatio) + 9} y1={rowY} y2={rowY} />
				<circle class="ghost" style:transform="translate({x(newRatio)}px, {rowY}px)" r="7" />
				<!-- The label only fits when the ghost has moved clear of the company's own label. -->
				{#if Math.abs(x(newRatio) - x(self.ratio)) > 70}
					<text class="ghost-label" x={x(newRatio)} y={rowY - 14} text-anchor="middle">after raise</text>
				{/if}
			{/if}

			<circle
				role="presentation"
				class="dot self"
				style:transform="translate({x(self.ratio)}px, {rowY}px)"
				r="7"
				onmouseenter={(e) => onMove(e, self)}
				onmousemove={(e) => onMove(e, self)}
				onmouseleave={() => (tip = null)}
			/>
			<text class="self-label" x={x(self.ratio)} y={rowY - band / 2 - 18} text-anchor={anchor(x(self.ratio))}>
				{labelText(self)}
			</text>

			{#each labels as l (l.d.ticker)}
				<line class="leader" x1={l.x} x2={l.x} y1={cy(l.d) + 5} y2={l.y - 11} />
				<text class="peer-label" x={l.x} y={l.y} text-anchor={l.anchor}>{l.text}</text>
			{/each}

			{#if tip}
				<circle class="hovered" cx={x(tip.company.ratio)} cy={cy(tip.company)} r="8.5" />
			{/if}

			<text class="axis-label" x={width / 2} y={height - 4}>
				CEO-to-worker pay ratio (log scale: each step is 10× the last)
			</text>
		</svg>
	</div>
	<Tooltip {tip} />
</div>


<style>
	.peers {
		position: relative;
	}
	svg {
		width: 100%;
		height: auto;
		display: block;
	}
	svg:focus-visible {
		outline: 3px solid var(--company-dark);
		outline-offset: 2px;
	}
	.grid {
		stroke: #ccc;
		stroke-dasharray: 2 3;
	}
	.tick {
		font-size: 12px;
		fill: #666;
		text-anchor: middle;
	}
	.dot {
		fill: var(--company);
		fill-opacity: 0.45;
		stroke: var(--bg);
		stroke-width: 0.75;
		transition: transform var(--duration) cubic-bezier(0.33, 1, 0.68, 1);
	}
	.dot.self {
		fill: var(--company-dark);
		fill-opacity: 1;
		stroke-width: 1.5;
	}
	.ghost {
		fill: none;
		stroke: var(--company-dark);
		stroke-width: 2;
		stroke-dasharray: 3 2;
		transition: transform var(--duration) cubic-bezier(0.33, 1, 0.68, 1);
	}
	.move {
		stroke: var(--company-dark);
		stroke-width: 1.5;
		opacity: 0.6;
	}
	.self-label {
		font-size: 14px;
		font-weight: 700;
		fill: var(--company-dark);
	}
	.ghost-label {
		font-size: 12px;
		fill: var(--company-dark);
	}
	.peer-label {
		font-size: 12px;
		fill: #444;
	}
	.leader {
		stroke: #999;
		stroke-width: 0.75;
	}
	.hovered {
		fill: none;
		stroke: #111;
		stroke-width: 2;
		pointer-events: none;
	}
	.axis-label {
		font-size: 13px;
		text-anchor: middle;
		fill: #333;
	}

</style>
