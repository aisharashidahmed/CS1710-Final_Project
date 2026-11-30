<script>
	import * as d3 from 'd3';
	import { YEAR_HOURS, possessive } from '#lib/shiftClock.js';

	// A light running total for a few chapter breaks: what the CEO and the median worker have each
	// earned since 9:00 AM. Two price-tag stickers, no chart.
	// Pay per minute = yearly pay ÷ (2,080 work hours × 60), the same work year the shift clock uses.
	// company = a row from data.js; minutes = shift minutes worked since 9:00 AM.
	// (Picture versions of this, such as dots, coin stacks, envelopes, bars, meters and checks, are in
	// git history at commit 793d29c, if the team wants one next to a chart.)
	let { company, name = 'Amazon', minutes } = $props();

	let ceo = $derived(((company?.ceoPay ?? 212701169) * minutes) / (YEAR_HOURS * 60));
	let worker = $derived(((company?.workerPay ?? 32855) * minutes) / (YEAR_HOURS * 60));
	const usd = d3.format('$,.2f');
	const usd0 = d3.format('$,.0f');
</script>

<div class="tab">
	<p class="label mono">Running total since 9:00 AM</p>
	<div class="tags">
		<p class="tag ceo-tag">
			<span class="who">{possessive(name)} CEO</span>
			<span class="amt">{ceo >= 1000 ? usd0(ceo) : usd(ceo)}</span>
		</p>
		<p class="tag worker-tag">
			<span class="who">Median worker</span>
			<span class="amt">{usd(worker)}</span>
		</p>
	</div>
</div>

<style>
	.tab {
		display: grid;
		justify-items: center;
		gap: 0.6rem;
		margin-top: 0.5rem;
	}
	.label {
		margin: 0;
		font-size: 0.78rem;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--amber);
		text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.9rem;
	}
	/* Paper price tags with a punched hole, tilted a little. Red and blue keep their meaning. */
	.tag {
		position: relative;
		display: grid;
		gap: 0.1rem;
		margin: 0;
		padding: 0.6rem 1.1rem 0.65rem 2rem;
		background: var(--paper);
		border-radius: 4px 14px 14px 4px;
		text-align: left;
		box-shadow: 0 10px 24px rgba(0, 0, 0, 0.3);
	}
	.tag::before {
		content: '';
		position: absolute;
		left: 0.7rem;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--sky);
		transform: translateY(-50%);
	}
	.ceo-tag {
		transform: rotate(-2deg);
	}
	.worker-tag {
		transform: rotate(1.5deg);
	}
	.who {
		font-family: var(--font-mono);
		font-size: 0.78rem;
		color: var(--ink-muted);
	}
	.amt {
		font-family: var(--font-head);
		font-stretch: 85%;
		font-weight: 800;
		font-size: clamp(1.6rem, 4vw, 2.4rem);
		line-height: 1;
	}
	.ceo-tag .amt {
		color: var(--ceo);
	}
	.worker-tag .amt {
		color: var(--worker);
	}
</style>
