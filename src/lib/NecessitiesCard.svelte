<script>
	import * as d3 from 'd3';
	import { untrack } from 'svelte';
	import CompanySearch from '#lib/CompanySearch.svelte';
	import { money } from '#lib/data.js';
	import { DURATION } from '#lib/motion.js';

	let { data, necessities } = $props();

	const NEED_COLORS = {
		housing: '#117733',
		food: '#DDAA33',
		transportation: '#5A6E7F',
		healthcare: '#CC6677'
	};

	const NEED_LABELS = {
		housing: 'Housing',
		food: 'Food',
		transportation: 'Transportation',
		healthcare: 'Health care'
	};

	let picked = $state.raw(untrack(() => data.find((d) => d.ticker === 'DLTR') ?? data[0]));
	let hoveredPart = $state(null);
	let tip = $state(null);
	let wrapper;

	let workerGroup = $derived.by(() => {
		if (!picked || !necessities?.length) return null;
		return [...necessities]
			.sort((a, b) => b.lowerLimit - a.lowerLimit)
			.find((group) => picked.workerPay >= group.lowerLimit) ?? necessities[0];
	});
	let ceoGroup = $derived.by(() =>
		necessities?.length
			? [...necessities].sort((a, b) => b.quintile - a.quintile)[0]
			: null
	);

	let workerShare = $derived(workerGroup ? workerGroup.necessities / picked.workerPay : 0);
	let ceoShare = $derived(ceoGroup ? ceoGroup.necessities / picked.ceoPay : 0);

	const width = 820;
	const height = 470;
	const plot = { x: 190, width: 570, payHeight: 38, needsHeight: 38 };
	const workerY = { pay: 142, needs: 188 };
	const ceoY = { pay: 305, needs: 351 };

	let workerScale = $derived(
		d3.scaleLinear()
			.domain([0, workerGroup ? Math.max(picked.workerPay, workerGroup.necessities) : 1])
			.range([0, plot.width])
	);
	let ceoScale = $derived(
		d3.scaleLinear()
			.domain([0, ceoGroup ? Math.max(picked.ceoPay, ceoGroup.necessities) : 1])
			.range([0, plot.width])
	);

	const keys = ['housing', 'food', 'transportation', 'healthcare'];

	function parts(group, scale) {
		let x = 0;
		return keys.map((key) => {
			const w = scale(group[key]);
			const part = { key, label: NEED_LABELS[key], value: group[key], x, width: w };
			x += w;
			return part;
		});
	}

	let workerParts = $derived(workerGroup ? parts(workerGroup, workerScale) : []);
	let ceoParts = $derived(ceoGroup ? parts(ceoGroup, ceoScale) : []);
	let workerNeedsEnd = $derived(workerGroup ? workerScale(workerGroup.necessities) : 0);
	let workerPayWidth = $derived(picked ? workerScale(picked.workerPay) : 0);
	let ceoPayWidth = $derived(picked ? ceoScale(picked.ceoPay) : 0);
	let workerShort = $derived(workerGroup ? Math.max(0, workerGroup.necessities - picked.workerPay) : 0);
	let workerExtraPct = $derived(workerShare > 1 ? (workerShare - 1) * 100 : 0);

	function shareLabel(value) {
		const pct = value * 100;
		return pct < 0.1 ? '<0.1%' : `${d3.format('.1f')(pct)}%`;
	}

	function onPartMove(event, part, person) {
		const box = wrapper.getBoundingClientRect();
		hoveredPart = `${person}-${part.key}`;
		tip = {
			x: event.clientX - box.left,
			y: event.clientY - box.top,
			label: part.label,
			value: money(part.value),
			person,
			flip: event.clientX - box.left > 620
		};
	}

	function onPartLeave() {
		hoveredPart = null;
		tip = null;
	}
</script>

<div class="necessities" style:--duration="{DURATION}ms">
	<CompanySearch {data} label="Pick a company" selected={picked} onpick={(d) => (picked = d)} />

	<div class="legend" aria-label="Basic needs legend">
		<strong>Basic needs:</strong>
		{#each keys as key}
			<span class="legend-item">
				<span class="swatch" style:background={NEED_COLORS[key]}></span>
				{NEED_LABELS[key]}
			</span>
		{/each}
	</div>

	<div class="chart" bind:this={wrapper}>
		<svg
			viewBox="0 0 {width} {height}"
			role="img"
			aria-label="Basic needs as a share of pay for {picked.company}'s median worker and CEO"
		>
			<defs>
				<pattern id="needs-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
					<rect width="8" height="8" fill="rgba(255,255,255,0.18)" />
					<line x1="0" y1="0" x2="0" y2="8" stroke="#111" stroke-opacity="0.24" stroke-width="2" />
				</pattern>
			</defs>

			<text class="person worker-person" x="18" y={workerY.pay - 12}>Median worker</text>
			<text class="row-label" x="18" y={workerY.pay + 25}>Pay</text>
			<rect
				class="pay-bar worker-pay"
				x={plot.x}
				y={workerY.pay}
				width={workerPayWidth}
				height={plot.payHeight}
				rx="3"
			/>
			{#if workerPayWidth > 90}
				<text class="bar-value worker-value" x={plot.x + workerPayWidth - 8} y={workerY.pay + 25} text-anchor="end">
					{money(picked.workerPay)}
				</text>
			{/if}

			<text class="row-label" x="18" y={workerY.needs + 25}>Basic needs</text>
			{#each workerParts as part (part.key)}
				<rect
					class="need-piece"
					class:active={hoveredPart === `worker-${part.key}`}
					role="img"
					aria-label="{part.label}: {money(part.value)} a year"
					x={plot.x + part.x}
					y={workerY.needs}
					width={part.width}
					height={plot.needsHeight}
					fill={NEED_COLORS[part.key]}
					onmousemove={(event) => onPartMove(event, part, 'worker')}
					onmouseleave={onPartLeave}
				/>
			{/each}

			{#if workerGroup.necessities > picked.workerPay}
				<rect
					class="hatch"
					x={plot.x + workerPayWidth}
					y={workerY.needs}
					width={workerNeedsEnd - workerPayWidth}
					height={plot.needsHeight}
				/>
			{/if}

			<line
				class="pay-line"
				x1={plot.x + workerPayWidth}
				x2={plot.x + workerPayWidth}
				y1={workerY.pay - 24}
				y2={workerY.needs + plot.needsHeight + 8}
			/>
			<text class="pay-line-label" x={plot.x + workerPayWidth} y={workerY.pay - 30} text-anchor="middle">100% of pay</text>

			{#if workerGroup.necessities > picked.workerPay}
				<path
					class="bracket"
					d={`M ${plot.x + workerPayWidth} ${workerY.needs + plot.needsHeight + 14}
					    V ${workerY.needs + plot.needsHeight + 22}
					    H ${plot.x + workerNeedsEnd}
					    V ${workerY.needs + plot.needsHeight + 14}`}
				/>
				<text class="shortfall" x={plot.x + workerPayWidth + (workerNeedsEnd - workerPayWidth) / 2}
					y={workerY.needs + plot.needsHeight + 42} text-anchor="middle">
					Short by {money(workerShort)}: needs cost {d3.format('.0f')(workerExtraPct)}% more than their pay
				</text>
			{:else}
				<text class="basic-label" x={plot.x} y={workerY.needs + plot.needsHeight + 34}>
					Basic needs: {shareLabel(workerShare)} of pay
				</text>
			{/if}

			<text class="person ceo-person" x="18" y={ceoY.pay - 12}>CEO</text>
			<text class="row-label" x="18" y={ceoY.pay + 25}>Pay</text>
			<rect
				class="pay-bar ceo-pay"
				x={plot.x}
				y={ceoY.pay}
				width={ceoPayWidth}
				height={plot.payHeight}
				rx="3"
			/>
			{#if ceoPayWidth > 90}
				<text class="bar-value ceo-value" x={plot.x + ceoPayWidth - 8} y={ceoY.pay + 25} text-anchor="end">
					{money(picked.ceoPay)}
				</text>
			{/if}

			<text class="row-label" x="18" y={ceoY.needs + 25}>Basic needs</text>
			{#each ceoParts as part (part.key)}
				<rect
					class="need-piece"
					class:active={hoveredPart === `ceo-${part.key}`}
					role="img"
					aria-label="{part.label}: {money(part.value)} a year"
					x={plot.x + part.x}
					y={ceoY.needs}
					width={part.width}
					height={plot.needsHeight}
					fill={NEED_COLORS[part.key]}
					onmousemove={(event) => onPartMove(event, part, 'ceo')}
					onmouseleave={onPartLeave}
				/>
			{/each}

			<line
				class="pay-line"
				x1={plot.x + ceoPayWidth}
				x2={plot.x + ceoPayWidth}
				y1={ceoY.pay - 24}
				y2={ceoY.needs + plot.needsHeight + 8}
			/>
			<text class="pay-line-label" x={plot.x + ceoPayWidth} y={ceoY.pay - 30} text-anchor="middle">100% of pay</text>
			<text class="basic-label" x={plot.x} y={ceoY.needs + plot.needsHeight + 34}>
				Basic needs: {shareLabel(ceoShare)} of pay (estimate)
			</text>
		</svg>

		{#if tip}
			<div class="piece-tooltip" class:flip={tip.flip} style:left="{tip.x}px" style:top="{tip.y}px">
				<strong>{tip.label}</strong>
				<div>{tip.person === 'worker' ? 'Median worker' : 'CEO'}: {tip.value} a year</div>
			</div>
		{/if}
	</div>

	<p class="takeaway">
		At <strong>{picked.company}</strong>, basic needs cost
		{#if workerShare > 1}
			<strong>{d3.format('.0f')(workerShare * 100)}% of the median worker's pay</strong>
			(more than they earn).
		{:else}
			<strong>{d3.format('.1f')(workerShare * 100)}% of the median worker's pay</strong>.
		{/if}
		For the CEO: about <strong>{shareLabel(ceoShare).replace('%', '')}%</strong>, using the top-income estimate.
	</p>
	<p class="caveats">
		Spending is the average for U.S. households in the same income group, from the BLS Consumer Expenditure Survey (2021).
		Households can have more than one earner, so this is an estimate for one worker's pay.
		The CEO estimate uses the top 20% of households, the closest income group in the data; CEOs likely spend more, but
		this would still be a tiny share of their pay. Basic needs here are housing, food, transportation and health care.
	</p>
</div>

<style>
	.necessities { margin-top: 2.25rem; }
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		margin: 1.25rem 0 0.75rem;
		padding: 0.65rem 0.8rem;
		border-radius: 7px;
		background: var(--card);
		font-size: 0.92rem;
	}
	.legend-item { display: inline-flex; align-items: center; gap: 0.35rem; }
	.swatch { width: 12px; height: 12px; border-radius: 2px; }
	.chart { position: relative; }
	svg { display: block; width: 100%; height: auto; min-height: 420px; }
	.person { font-size: 17px; font-weight: 800; }
	.worker-person { fill: var(--worker); }
	.ceo-person { fill: var(--ceo); }
	.row-label { fill: #555; font-size: 13px; font-weight: 700; }
	.pay-bar, .need-piece {
		transition:
			width var(--duration) cubic-bezier(0.33, 1, 0.68, 1),
			x var(--duration) cubic-bezier(0.33, 1, 0.68, 1);
	}
	.worker-pay { fill: var(--worker); }
	.ceo-pay { fill: var(--ceo); }
	.need-piece { stroke: transparent; stroke-width: 2; cursor: help; }
	.need-piece.active { stroke: #111; }
	.bar-value { font-size: 12px; font-weight: 800; pointer-events: none; }
	.worker-value, .ceo-value { fill: #fff; }
	.pay-line { stroke: #111; stroke-width: 2.5; }
	.pay-line-label { fill: #111; font-size: 12px; font-weight: 800; }
	.hatch { fill: url(#needs-hatch); pointer-events: none; }
	.bracket { fill: none; stroke: #111; stroke-width: 2; }
	.shortfall, .basic-label { fill: #111; font-size: 13px; font-weight: 800; }
	.takeaway {
		margin: 0.25rem 0 0;
		padding: 0.8rem 1rem;
		border-left: 4px solid var(--company-dark);
		background: var(--card);
		font-size: 1.05rem;
	}
	.caveats {
		max-width: 920px;
		margin: 0.75rem 0 0;
		font-size: 0.82rem;
		line-height: 1.45;
		color: #666;
	}
	.piece-tooltip {
		position: absolute;
		z-index: 5;
		width: max-content;
		max-width: 220px;
		transform: translate(12px, 12px);
		padding: 6px 8px;
		border: 1px solid #ccc;
		border-radius: 4px;
		background: var(--card);
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
		font-size: 13px;
		pointer-events: none;
	}
	.piece-tooltip.flip { transform: translate(calc(-100% - 12px), 12px); }
	@media (prefers-reduced-motion: reduce) {
		.pay-bar, .need-piece { transition: none; }
	}
	@media (max-width: 640px) {
		svg { min-width: 600px; }
	}
</style>
