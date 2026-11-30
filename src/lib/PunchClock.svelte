<script>
	import { onMount } from 'svelte';
	import CompanySearch from '#lib/CompanySearch.svelte';
	import Hook from '#lib/Hook.svelte';
	import { ratioLabel } from '#lib/data.js';
	import { searchName } from '#lib/BargainingKitMath.js';
	import { payRatio } from '#lib/shiftClock.js';

	// Clock in: a wall time clock showing the real time, a paper time card for the selected company,
	// and a Punch in button. Punching in stamps the card and starts the live counters (Hook.svelte).
	// company = the shift's company (from +page.svelte); onpick(company) switches it.
	let { data, company, onpick } = $props();

	let punched = $state(false);
	let now = $state(new Date());
	let reduced = $state(false);
	let today = $state('');

	onMount(() => {
		reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
		// Real time on the clock face. With reduced motion the hands still tell the time, but
		// there is no second hand and they only move once a minute.
		now = new Date();
		const t = setInterval(() => (now = new Date()), reduced ? 30000 : 1000);
		return () => clearInterval(t);
	});

	// Hand angles in degrees (0 = 12 o'clock).
	let sec = $derived(now.getSeconds() * 6);
	let min = $derived(now.getMinutes() * 6 + now.getSeconds() * 0.1);
	let hour = $derived((now.getHours() % 12) * 30 + now.getMinutes() * 0.5);
	const hand = (deg, len) => {
		const r = ((deg - 90) * Math.PI) / 180;
		return { x2: 100 + Math.cos(r) * len, y2: 100 + Math.sin(r) * len };
	};
	const ticks = Array.from({ length: 12 }, (_, i) => {
		const r = ((i * 30 - 90) * Math.PI) / 180;
		return { x1: 100 + Math.cos(r) * 78, y1: 100 + Math.sin(r) * 78, x2: 100 + Math.cos(r) * 88, y2: 100 + Math.sin(r) * 88 };
	});

	let name = $derived(company ? searchName(company.company) : 'Amazon');
	let ratio = $derived(payRatio(company));
</script>

<div class="wall">
	<p class="eyebrow mono">A data story for labor union representatives</p>
	<h1>The CEO Pay Gap</h1>
	<p class="sub">Clock in. Before the shift begins, see how your pay compares with the person at the very top.</p>

	<svg class="clock" viewBox="0 0 200 200" role="img" aria-label="Wall clock showing the current time">
		<circle cx="100" cy="100" r="94" class="rim" />
		<circle cx="100" cy="100" r="88" class="face" />
		{#each ticks as t}<line {...t} class="tick" />{/each}
		<line x1="100" y1="100" {...hand(hour, 46)} class="hand hour" />
		<line x1="100" y1="100" {...hand(min, 66)} class="hand minute" />
		{#if !reduced}<line x1="100" y1="100" {...hand(sec, 72)} class="hand second" />{/if}
		<circle cx="100" cy="100" r="5" class="pin" />
	</svg>

	<div class="slot-area">
		<div class="slot" aria-hidden="true"></div>
		<div class="card mono" class:in={punched} class:still={reduced}>
			<p class="card-title">Time card</p>
			<p class="card-line">SHIFT · {company?.company.toUpperCase() ?? 'AMAZON.COM, INC.'} · MEDIAN WORKER</p>
			<div class="card-rows">
				<span>DATE</span><span>{today}</span>
				<span>IN</span>
				<span>
					{#if punched}<span class="stamp-in" class:still={reduced}>IN 9:00 AM</span>{:else}________{/if}
				</span>
				<span>OUT</span><span>________</span>
			</div>
		</div>
	</div>

	<div class="switch">
		<CompanySearch {data} label="Clocking in somewhere else? Pick a company" selected={company} onpick={(c) => onpick(c)} />
	</div>

	{#if !punched}
		<button type="button" class="punch" onclick={() => (punched = true)}>Punch in</button>
	{:else}
		<div class="counters">
			{#key company?.ticker}
				<Hook {company} {name} intro="Since you punched in" />
			{/key}
		</div>
	{/if}

	<p class="ratio-def">
		<strong>Pay ratio</strong> = <span class="ceo">CEO pay</span> ÷ <span class="worker">median worker pay</span>.
		At {name} it's <strong>{ratio ? ratioLabel(ratio).replace(':1', ' to 1') : '—'}</strong>. At the typical S&amp;P
		500 company, <strong>190 to 1</strong>.
	</p>

	<details class="about">
		<summary>About this data</summary>
		<p>
			Since 2018, public U.S. companies have had to report two numbers every year: what their CEO was paid, and what
			their median worker was paid. The median worker is the one in the middle: half the company earns more, half
			earns less. We use these numbers for 492 S&amp;P 500 companies in 2021. The gap hasn't closed since: AFL-CIO's
			newest numbers put the typical S&amp;P 500 company at 198 to 1 in 2025. At the end, you can look up your own
			company.
		</p>
	</details>

	<a class="cue" href="#timeline">Start the shift <span aria-hidden="true">↓</span></a>
</div>

<style>
	.wall {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		min-height: calc(100svh - var(--bar-h));
		padding: 2.5rem 1rem 3rem;
		color: var(--on-night);
		text-align: center;
	}
	.eyebrow {
		margin: 0;
		font-size: 0.78rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--on-night-muted);
	}
	h1 {
		margin: 0;
		font-size: clamp(2.6rem, 7vw, 5.2rem);
		line-height: 1;
		color: var(--on-night);
	}
	.sub {
		max-width: 36rem;
		margin: 0;
		font-family: var(--font-mono);
		color: var(--amber);
	}
	.clock {
		width: clamp(140px, 22vw, 200px);
		height: auto;
	}
	.rim {
		fill: var(--night-2);
		stroke: var(--amber);
		stroke-width: 4;
	}
	.face {
		fill: var(--paper);
	}
	.tick {
		stroke: var(--ink);
		stroke-width: 3;
	}
	.hand {
		stroke-linecap: round;
	}
	.hour {
		stroke: var(--ink);
		stroke-width: 6;
	}
	.minute {
		stroke: var(--ink);
		stroke-width: 4;
	}
	.second {
		stroke: var(--amber);
		stroke-width: 2;
	}
	.pin {
		fill: var(--amber);
	}

	/* The slot sits above the card; punching in slides the card down into it. */
	.slot-area {
		display: grid;
		justify-items: center;
		width: min(440px, 100%);
	}
	.slot {
		width: 70%;
		height: 10px;
		border-radius: 2px;
		background: #000;
		box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.08);
	}
	.card {
		box-sizing: border-box;
		width: 100%;
		margin-top: -2px;
		padding: 0.9rem 1.1rem 1rem;
		background: var(--paper);
		color: var(--ink);
		border-radius: 2px;
		box-shadow: var(--paper-shadow);
		text-align: left;
		font-size: 0.85rem;
		transition: transform 420ms cubic-bezier(0.3, 0.7, 0.3, 1);
	}
	.card.in {
		transform: translateY(14px);
	}
	.card.still {
		transition: none;
	}
	.card-title {
		margin: 0 0 0.3rem;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ink-muted);
	}
	.card-line {
		margin: 0 0 0.6rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.card-rows {
		display: grid;
		grid-template-columns: 4rem 1fr;
		gap: 0.2rem 0.5rem;
		border-top: 1px dashed var(--hairline);
		padding-top: 0.5rem;
	}
	.stamp-in {
		display: inline-block;
		padding: 0 0.35rem;
		border: 2px solid var(--amber-ink);
		color: var(--amber-ink);
		font-weight: 600;
		transform: rotate(-3deg);
		animation: stamp 260ms 380ms both cubic-bezier(0.2, 1.4, 0.4, 1);
	}
	.stamp-in.still {
		animation: none;
	}
	@keyframes stamp {
		from {
			opacity: 0;
			transform: rotate(-3deg) scale(1.6);
		}
		to {
			opacity: 1;
			transform: rotate(-3deg) scale(1);
		}
	}

	.switch {
		box-sizing: border-box;
		width: min(560px, 100%);
		padding: 0.1rem 0.9rem 0.2rem;
		background: var(--paper);
		color: var(--ink);
		border-radius: 2px;
		text-align: left;
	}
	.switch :global(.search) {
		margin: 0.5rem 0;
	}
	.punch {
		padding: 0.8rem 2.6rem;
		border: none;
		background: var(--amber);
		color: var(--night);
		font: 700 1.25rem var(--font-head);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		cursor: pointer;
		box-shadow: 0 4px 0 #a8701f;
	}
	.punch:hover {
		background: #f0b457;
	}
	.punch:active {
		transform: translateY(3px);
		box-shadow: 0 1px 0 #a8701f;
	}
	.punch:focus-visible,
	.cue:focus-visible,
	summary:focus-visible {
		outline: 3px solid var(--amber);
		outline-offset: 3px;
	}
	.counters {
		width: min(900px, 100%);
		text-align: left;
	}
	.counters :global(.intro),
	.counters :global(.note) {
		color: var(--on-night-muted);
	}
	.counters :global(.box) {
		border-radius: 2px;
	}
	.counters :global(.who),
	.counters :global(.rate) {
		color: var(--ink);
	}
	.ratio-def {
		max-width: 46rem;
		margin: 0;
		font-size: 1.15rem;
	}
	/* Red and blue on night need the lighter tints of the same hues to stay readable. */
	.ratio-def .ceo {
		color: #ff8a95;
	}
	.ratio-def .worker {
		color: #8cc0f2;
	}
	.about {
		max-width: 46rem;
		color: var(--on-night-muted);
		font-size: 0.95rem;
		text-align: left;
	}
	.about summary {
		cursor: pointer;
		text-align: center;
		font-family: var(--font-mono);
		font-size: 0.85rem;
	}
	.about p {
		margin: 0.6rem 0 0;
	}
	.cue {
		margin-top: 0.5rem;
		font-family: var(--font-mono);
		color: var(--amber);
		text-decoration: none;
	}
</style>
