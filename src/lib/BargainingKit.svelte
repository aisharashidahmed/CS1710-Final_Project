<script>
	import * as d3 from 'd3';
	import { onMount } from 'svelte';
	import { loadProfits, money, ratioLabel } from '#lib/data.js';
	import {
		DATA_YEAR,
		PRIORITIES,
		RAISE_MODES,
		sectorPeers,
		sectorSummary,
		raiseOutcome,
		raiseLabel,
		questionBank,
		researchLinks,
		searchName
	} from '#lib/BargainingKitMath.js';
	import BargainingKitPeers from '#lib/BargainingKitPeers.svelte';
	import BargainingKitResearch from '#lib/BargainingKitResearch.svelte';
	import BargainingKitDraft from '#lib/BargainingKitDraft.svelte';

	// Bargaining Kit, shown under the pay receipt. The company picked in the receipt's search
	// box drives every part: peer strip, raise calculator, research links and the draft proposal.
	let { company, data, onchangecompany } = $props();

	const id = $props.id();

	// Profit and employees (43 companies). Loaded here so +page.svelte does not change.
	let profits = $state.raw(null);
	let profitsFailed = $state(false);
	onMount(async () => {
		try {
			profits = await loadProfits();
		} catch {
			profitsFailed = true;
		}
	});
	let profit = $derived(profits?.find((d) => d.ticker === company?.ticker) ?? null);

	// 1. Priority
	let priority = $state('wages');

	// 3. Raise calculator
	let mode = $state('dollars');
	let amount = $state(RAISE_MODES.dollars.start);
	function setMode(m) {
		if (m === mode) return;
		mode = m;
		amount = RAISE_MODES[m].start;
	}

	let peers = $derived(sectorPeers(data, company));
	let summary = $derived(sectorSummary(peers, company));
	let outcome = $derived(raiseOutcome(company, peers, mode, amount, profit));
	let raiseText = $derived(outcome ? raiseLabel(mode, amount, outcome.raise) : '');
	let questions = $derived(questionBank({ company, summary, outcome, priority, raiseText }));
	let tenK = $derived(company ? researchLinks(company).find((l) => l.id === '10k') : null);

	const pctFmt = (p) => `${d3.format(p < 1 ? '.2~f' : '.1~f')(p)}%`;
	const amountText = (m, v) => (m === 'percent' ? `${d3.format('.1~f')(v)}%` : `${money(v)} a year`);
	const ordinalRank = (r, n) => `#${r} of ${n}`;
</script>

{#if company && summary && outcome}
	<section class="kit" aria-labelledby="{id}-title">
		<h3 id="{id}-title">Prepare for bargaining</h3>
		<p class="intro">
			Use your company's numbers to compare with competitors, price a raise, check the latest figures and draft a
			proposal to bring to your coworkers.
		</p>
		<p class="using">
			<span class="using-label">Company</span>
			<strong>{company.company}</strong>
			<span class="from">from your pay receipt above</span>
			{#if onchangecompany}
				<button type="button" onclick={onchangecompany}>Change company</button>
			{/if}
		</p>

		<!-- 1. Priority -->
		<fieldset class="part priority">
			<legend><span class="step">1</span> What matters most to your coworkers?</legend>
			<div class="options">
				{#each PRIORITIES as p (p.id)}
					<label class:on={priority === p.id}>
						<input type="radio" name="{id}-priority" value={p.id} bind:group={priority} />
						{p.label}
					</label>
				{/each}
			</div>
			<p class="note">Your choice changes the questions in step 4 and the proposal in step 5.</p>
		</fieldset>

		<!-- 2. Peer strip -->
		<div class="part">
			<h4><span class="step">2</span> How does {searchName(company.company)} compare with its sector?</h4>
			<p>
				{#if summary.smallerCount === 0}
					<strong>{company.company}</strong> has the smallest gap of all {summary.count} {company.sector} companies.
				{:else}
					<strong>{summary.smallerCount} of {summary.count}</strong>
					{company.sector} companies have a smaller gap than {searchName(company.company)}. The lowest is
					{summary.lowest.company} at <strong class="company">{ratioLabel(summary.lowest.ratio)}</strong>.
				{/if}
				The sector's median is <strong class="company">{ratioLabel(summary.median)}</strong>.
			</p>
			<BargainingKitPeers {company} {peers} {summary} newRatio={outcome.raise > 0 ? outcome.newRatio : null} />
			<p class="note">
				Each dot is one company. Hover over a dot, or focus the chart and use the arrow keys, to see its numbers. The
				dashed circle shows where {searchName(company.company)} would be after the raise in step 3.
			</p>
		</div>

		<!-- 3. Raise calculator -->
		<div class="part">
			<h4><span class="step">3</span> Price a raise</h4>
			<div class="two-col">
				<div class="controls">
					<div class="toggle" role="radiogroup" aria-label="Raise in dollars or percent">
						{#each [['dollars', 'Dollars'], ['percent', 'Percent']] as [m, label]}
							<button type="button" role="radio" aria-checked={mode === m} class:on={mode === m} onclick={() => setMode(m)}>
								{label}
							</button>
						{/each}
					</div>
					<label for="{id}-raise" class="slider-label">
						Raise for every worker: <strong>{amountText(mode, amount)}</strong>
						{#if mode === 'percent'}<span class="sub">({money(outcome.raise)} a year at the median)</span>{/if}
					</label>
					<input
						id="{id}-raise"
						type="range"
						min={RAISE_MODES[mode].min}
						max={RAISE_MODES[mode].max}
						step={RAISE_MODES[mode].step}
						bind:value={amount}
						aria-valuetext={amountText(mode, amount)}
					/>
					<div class="range-ends" aria-hidden="true">
						<span>{amountText(mode, RAISE_MODES[mode].min)}</span>
						<span>{amountText(mode, RAISE_MODES[mode].max)}</span>
					</div>
				</div>

				<dl class="outputs" aria-live="polite">
					<dt>New median worker pay</dt>
					<dd>
						<span class="worker">{money(outcome.newPay)}</span>
						<span class="sub">now {money(company.workerPay)}</span>
					</dd>
					<dt>New pay ratio</dt>
					<dd>
						<span class="company">{ratioLabel(outcome.newRatio)}</span>
						<span class="sub">now {ratioLabel(summary.ratio)}; CEO pay stays at <span class="ceo">{money(company.ceoPay)}</span></span>
					</dd>
					<dt>Place in the sector</dt>
					<dd>
						Would rank {ordinalRank(outcome.rankNew, outcome.count)} (now {ordinalRank(outcome.rankNow, outcome.count)})
						<span class="sub">#1 = the largest gap in {company.sector}</span>
					</dd>
					<dt>Cost to the company</dt>
					<dd>
						{#if profit && outcome.cost != null}
							{money(outcome.cost)} a year
							{#if outcome.profitShare != null}
								= <strong>{pctFmt(outcome.profitShare)}</strong> of {DATA_YEAR} profit ({money(outcome.netIncome)})
							{:else}
								(the company lost money that year)
							{/if}
							<span class="sub">
								If every employee ({d3.format(',')(outcome.employees)}) received the same raise of {money(outcome.raise)}.
							</span>
						{:else if !profits && !profitsFailed}
							<span class="sub">Loading profit data…</span>
						{:else}
							Profit data isn't available for this company.
							<span class="sub">
								Find its profit and employee count in the
								<a href={tenK.href} target="_blank" rel="noopener noreferrer">annual report (10-K)</a>
								(see step 4).
							</span>
						{/if}
					</dd>
				</dl>
			</div>
			<p class="note">
				{#if profit}
					Profit and employees come from {company.company}'s {DATA_YEAR} annual report (10-K) to the SEC{profit.fiscalYearEnd.startsWith(
						'2022'
					)
						? ` (fiscal year ending ${profit.fiscalYearEnd}, to match the pay data)`
						: ''}. Employee counts include part-time workers.
				{/if}
				CEO pay is held fixed. The raise is a starting point; your committee decides the real number.
			</p>
		</div>

		<!-- 4. Research kit -->
		<div class="part">
			<h4><span class="step">4</span> Check the current numbers</h4>
			<BargainingKitResearch {company} {questions} />
		</div>

		<!-- 5. Draft proposal -->
		<div class="part">
			<h4><span class="step">5</span> Draft a proposal</h4>
			<p>Fill in the form. The draft updates as you type. Print it or copy it to share with coworkers.</p>
			<BargainingKitDraft {company} {summary} {outcome} {priority} {raiseText} {questions} />
		</div>
	</section>
{/if}

<style>
	.kit {
		margin-top: 3rem;
		padding-top: 1.5rem;
		border-top: 2px solid #ddd2bf;
	}
	h3 {
		margin: 0 0 0.3rem;
		font-size: 1.6rem;
	}
	.intro {
		margin: 0 0 1rem;
		max-width: 46rem;
	}
	.part {
		margin: 2rem 0 0;
	}
	/* Names the company the whole kit uses, so it is clear it comes from the receipt. */
	.using {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.6rem;
		margin: 0;
		padding: 0.6rem 0.9rem;
		background: var(--card);
		border-left: 4px solid var(--company-dark);
		border-radius: 4px;
	}
	.using-label {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #555;
	}
	.using strong {
		color: var(--company-dark);
	}
	.from {
		color: #555;
		font-size: 0.95rem;
	}
	h4,
	legend {
		margin: 0 0 0.5rem;
		font-family: var(--font-head, Georgia, serif);
		font-size: 1.2rem;
		font-weight: 700;
	}
	.step {
		display: inline-grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		margin-right: 0.35rem;
		border-radius: 50%;
		background: var(--sector-dark);
		color: var(--bg);
		font-family: var(--font-body, system-ui, sans-serif);
		font-size: 0.9rem;
		vertical-align: 0.1em;
	}
	fieldset {
		border: none;
		padding: 0;
	}
	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.options label {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.35rem 0.9rem;
		border: 1px solid #bbb;
		border-radius: 999px;
		background: var(--card);
		cursor: pointer;
	}
	.options label.on {
		background: var(--sector-dark);
		border-color: var(--sector-dark);
		color: #fff;
	}
	.options label:has(input:focus-visible) {
		outline: 3px solid var(--company-dark);
		outline-offset: 2px;
	}
	.options input {
		accent-color: var(--company-dark);
		margin: 0;
	}
	.note {
		font-size: 0.9rem;
		color: #555;
	}
	.company {
		color: var(--company-dark);
		font-weight: 700;
	}
	.two-col {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
		gap: 1.5rem;
		align-items: start;
	}
	@media (max-width: 640px) {
		.two-col {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.toggle {
		display: inline-flex;
		margin-bottom: 0.8rem;
		border: 1px solid #bbb;
		border-radius: 999px;
		overflow: hidden;
	}
	.toggle button {
		border: none;
		border-radius: 0;
		padding: 0.3rem 0.9rem;
	}
	.toggle button.on {
		background: var(--sector-dark);
		color: #fff;
	}
	button:focus-visible {
		outline: 3px solid var(--company-dark);
		outline-offset: 2px;
	}
	.slider-label {
		display: block;
	}
	input[type='range'] {
		width: 100%;
		accent-color: var(--worker);
	}
	input[type='range']:focus-visible {
		outline: 3px solid var(--company-dark);
		outline-offset: 2px;
	}
	.range-ends {
		display: flex;
		justify-content: space-between;
		font-size: 0.8rem;
		color: #666;
	}
	.sub {
		display: block;
		font-size: 0.85rem;
		font-weight: 400;
		color: #555;
	}
	.slider-label .sub {
		display: inline;
	}
	.outputs {
		margin: 0;
		padding: 0.9rem 1.1rem;
		background: var(--card);
		border-radius: 6px;
	}
	.outputs dt {
		font-size: 0.85rem;
		color: #555;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.outputs dt:not(:first-child) {
		margin-top: 0.7rem;
	}
	.outputs dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
	.outputs dd > .worker,
	.outputs dd > .company {
		font-size: 1.3rem;
	}
	.outputs a {
		color: var(--company-dark);
	}
</style>
