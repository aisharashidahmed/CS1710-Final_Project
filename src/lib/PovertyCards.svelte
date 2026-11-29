<script>
	import * as d3 from 'd3';
	import Tooltip from '#lib/Tooltip.svelte';
	import { money, ratioLabel } from '#lib/data.js';
	import { DURATION } from '#lib/motion.js';

	let { data } = $props();

	const POVERTY_LINE = 26500;
	const width = 900;
	const margin = { top: 92, right: 28, bottom: 52, left: 238 };
	const rowHeight = 16;
	const barHeight = 8;

	let selectedSector = $state('Show All');
	let hoveredTicker = $state(null);
	let tip = $state(null);
	let wrapper;
	let axisG = $state();

	let poorCompanies = $derived(
		data
			.filter((company) => company.workerPay < POVERTY_LINE)
			.sort((a, b) => a.workerPay - b.workerPay || a.company.localeCompare(b.company))
	);

	let sectors = $derived(
		[...new Set(poorCompanies.map((company) => company.sector))].sort((a, b) =>
			a.localeCompare(b)
		)
	);

	let displayed = $derived(
		selectedSector === 'Show All'
			? poorCompanies
			: poorCompanies.filter((company) => company.sector === selectedSector)
	);

	let consumerCount = $derived(
		poorCompanies.filter((company) => company.sector === 'Consumer Discretionary').length
	);

	let plotHeight = $derived(displayed.length * rowHeight);
	let height = $derived(margin.top + plotHeight + margin.bottom);
	let x = $derived(
		d3
			.scaleLinear()
			.domain([0, POVERTY_LINE])
			.range([margin.left, width - margin.right])
	);
	let thresholdX = $derived(x(POVERTY_LINE));

	$effect(() => {
		if (!axisG) return;
		d3.select(axisG)
			.transition()
			.duration(DURATION)
			.call(
				d3
					.axisBottom(x)
					.tickValues([0, 5000, 10000, 15000, 20000, 25000, POVERTY_LINE])
					.tickFormat((value) => (value === 0 ? '$0' : money(value)))
			);
	});

	function showTip(event, company) {
		hoveredTicker = company.ticker;
		const bounds = wrapper.getBoundingClientRect();
		const point = event.currentTarget?.getBoundingClientRect();
		const px = point ? point.right - bounds.left : event.clientX - bounds.left;
		const py = point ? point.top - bounds.top : event.clientY - bounds.top;
		tip = {
			company,
			x: px,
			y: py,
			flip: px > bounds.width - 260,
			extra: `${money(POVERTY_LINE - company.workerPay)} below the poverty threshold`
		};
	}

	function clearTip(ticker) {
		if (hoveredTicker === ticker) hoveredTicker = null;
		tip = null;
	}

	function reset() {
		selectedSector = 'Show All';
		hoveredTicker = null;
		tip = null;
	}
</script>

<div class="poverty-chart">
	<div class="chart-controls">
		<div class="filter">
			<label for="poverty-sector">Sector</label>
			<select
				id="poverty-sector"
				bind:value={selectedSector}
				onchange={() => {
					hoveredTicker = null;
					tip = null;
				}}
			>
				<option value="Show All">Show all sectors</option>
				{#each sectors as sector}
					<option value={sector}>{sector}</option>
				{/each}
			</select>
			{#if selectedSector !== 'Show All'}
				<button type="button" onclick={reset}>Show all sectors</button>
			{/if}
		</div>
		<span class="count" aria-live="polite">{displayed.length} companies</span>
	</div>

	<div class="pattern-note" aria-label="{consumerCount} of {poorCompanies.length} companies are in Consumer Discretionary">
		<span class="sample consumer" aria-hidden="true"></span>
		<span><strong>{consumerCount} of {poorCompanies.length}</strong> companies are in Consumer Discretionary</span>
		<span class="sample other" aria-hidden="true"></span>
		<span>Other sectors</span>
	</div>

	<div class="chart" bind:this={wrapper}>
		<svg
			viewBox="0 0 {width} {height}"
			role="img"
			aria-label="Ranked horizontal bar chart of median worker pay at companies below the 2021 poverty guideline"
		>
			<text class="takeaway" x={margin.left} y="26">
				These workers are below the poverty guideline.
			</text>
			<text class="takeaway-detail" x={margin.left} y="48">
				Some are dramatically farther below it than others.
			</text>

			<g bind:this={axisG} class="x-axis" transform="translate(0, {margin.top - 12})" />

			<line
				class="poverty-line"
				x1={thresholdX}
				x2={thresholdX}
				y1={margin.top - 2}
				y2={margin.top + plotHeight}
			/>
			<text class="threshold-label" x={thresholdX - 6} y={margin.top - 29} text-anchor="end">
				<tspan x={thresholdX - 6}>2021 federal poverty guideline</tspan>
				<tspan x={thresholdX - 6} dy="15">family of four — $26,500</tspan>
			</text>

			{#each displayed as company, i (company.ticker)}
				{@const y = margin.top + i * rowHeight + (rowHeight - barHeight) / 2}
				{@const isConsumer = company.sector === 'Consumer Discretionary'}
				{@const dimmed = hoveredTicker && hoveredTicker !== company.ticker}
				<text
					class="company-name"
					class:highlighted={hoveredTicker === company.ticker}
					x={margin.left - 10}
					y={y + barHeight + 1}
					text-anchor="end"
				>
					{company.company}
				</text>
				<rect
					class="bar"
					class:consumer={isConsumer}
					class:dimmed
					role="button"
					tabindex="0"
					aria-label={`${company.company}, ${company.sector}, median worker pay ${money(company.workerPay)}, ${money(POVERTY_LINE - company.workerPay)} below the poverty threshold, CEO compensation ${money(company.ceoPay)}, CEO-to-worker pay ratio ${ratioLabel(company.ratio)}`}
					x={margin.left}
					y={y}
					width={Math.max(2, x(company.workerPay) - margin.left)}
					height={barHeight}
					rx="2"
					onmouseenter={(event) => showTip(event, company)}
					onmousemove={(event) => showTip(event, company)}
					onmouseleave={() => clearTip(company.ticker)}
					onfocus={(event) => showTip(event, company)}
					onblur={() => clearTip(company.ticker)}
					onkeydown={(event) => {
						if (event.key === 'Escape') clearTip(company.ticker);
					}}
				/>
			{/each}
		</svg>
		<Tooltip {tip} />
	</div>
</div>

<style>
	.poverty-chart {
		margin-top: 1.25rem;
	}

	.chart-controls {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.55rem;
	}

	.filter {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.55rem;
	}

	.filter label {
		font-weight: 700;
	}

	select,
	button {
		min-height: 36px;
		padding: 0.35rem 0.65rem;
		border: 1px solid #bbb;
		border-radius: 4px;
		background: var(--card);
		font: inherit;
		font-size: 0.85rem;
	}

	button {
		cursor: pointer;
	}

	button:hover {
		background: var(--ceo-tint);
	}

	.count {
		font-size: 0.85rem;
		color: #666;
	}

	.pattern-note {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0 0 0.5rem;
		padding: 0.25rem 0;
		font-size: 0.9rem;
		color: #555;
	}

	.pattern-note strong {
		color: var(--company-dark);
	}

	.sample {
		width: 12px;
		height: 12px;
		border-radius: 2px;
	}

	.sample.consumer {
		background: var(--company-dark);
	}

	.sample.other {
		margin-left: 0.75rem;
		background: #8a8a82;
	}

	.chart {
		position: relative;
		overflow-x: auto;
		overflow-y: hidden;
	}

	svg {
		display: block;
		width: 100%;
		min-width: 760px;
		height: auto;
	}

	.takeaway {
		fill: #111;
		font-size: 18px;
		font-weight: 800;
	}

	.takeaway-detail {
		fill: #666;
		font-size: 13px;
	}

	.threshold-label {
		fill: #222;
		font-size: 12px;
		font-weight: 800;
	}

	.poverty-line {
		stroke: #111;
		stroke-width: 2.5;
	}

	.x-axis {
		font-size: 11px;
		color: #666;
	}

	.company-name {
		fill: #333;
		font-size: 10.5px;
		transition:
			fill 120ms ease,
			opacity 120ms ease;
	}

	.company-name.highlighted {
		fill: #111;
		font-weight: 800;
	}

	.bar {
		fill: #8a8a82;
		cursor: crosshair;
		outline: none;
		transition:
			opacity 120ms ease,
			fill 120ms ease;
	}

	.bar.consumer {
		fill: var(--company-dark);
	}

	.bar.dimmed {
		opacity: 0.15;
	}

	.bar:hover,
	.bar:focus {
		stroke: #111;
		stroke-width: 2;
	}

	@media (max-width: 640px) {
		.chart-controls {
			align-items: flex-start;
		}

		.pattern-note {
			flex-wrap: wrap;
		}

		.count {
			white-space: nowrap;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bar,
		.company-name {
			transition: none;
		}
	}
</style>
