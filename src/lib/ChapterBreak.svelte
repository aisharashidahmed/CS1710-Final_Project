<script>
	// Chapter break: an open stretch of sky between sheets (the sun and skyline behind it come from
	// SkyBackground), with a flip-style amber clock, one big sentence, an optional small line and
	// optional content (e.g. the running pay total).
	// The digits flip once when the band scrolls into view; with reduced motion they are simply shown.
	// time = "10:00 AM"; day = 2 shows "Day 2" above the clock; tag = e.g. "Lunch".
	let { time, day = 1, tag = null, sentence, small = null, children } = $props();

	let el;
	let flipped = $state(false);

	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const io = new IntersectionObserver(
			([e]) => {
				if (e.isIntersecting) {
					flipped = true;
					io.disconnect();
				}
			},
			{ threshold: 0.2 }
		);
		io.observe(el);
		return () => io.disconnect();
	});

	// "10:00 AM" → ["1","0",":","0","0"] and "AM"
	let parts = $derived.by(() => {
		const [hm, ap] = time.split(' ');
		return { chars: [...hm], ap };
	});

</script>

<div class="break" bind:this={el}>
	<div class="inner">
		{#if day > 1 || tag}
			<p class="over mono">
				{#if day > 1}Day {day}{/if}{#if day > 1 && tag}&nbsp;·&nbsp;{/if}{#if tag}{tag}{/if}
			</p>
		{/if}
		<p class="clock mono" class:flip={flipped} aria-label="{day > 1 ? `Day ${day}, ` : ''}{time}">
			{#each parts.chars as c, i}
				{#if c === ':'}
					<span class="colon" aria-hidden="true">:</span>
				{:else}
					<span class="digit" style:--i={i} aria-hidden="true">{c}</span>
				{/if}
			{/each}
			<span class="ap" aria-hidden="true">{parts.ap}</span>
		</p>
		<p class="sentence">{sentence}</p>
		{#if small}<p class="small">{small}</p>{/if}
		{#if children}{@render children()}{/if}
	</div>
</div>

<style>
	/* Full-bleed, see-through band: the page's one sky and sun show behind it. A soft dark glow
	   behind the words keeps white text readable even when the sun passes behind them. */
	.break {
		width: 100vw;
		margin-left: calc(50% - 50vw);
		min-height: 85vh;
		display: grid;
		place-items: center;
		color: #fff;
		text-align: center;
	}
	.inner {
		background: radial-gradient(closest-side, rgba(8, 10, 20, 0.35), transparent);
		display: grid;
		justify-items: center;
		gap: 1rem;
		width: 100%;
		max-width: 52rem;
		box-sizing: border-box;
		padding: 4rem max(16px, env(safe-area-inset-right, 0px)) 6rem max(16px, env(safe-area-inset-left, 0px));
	}
	.over {
		margin: 0;
		font-size: 0.9rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		padding: 0.25em 0.7em;
		background: var(--night-2);
		border-radius: 3px;
		color: var(--amber);
	}
	.clock {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin: 0;
		perspective: 600px;
		font-weight: 600;
		line-height: 1;
	}
	.digit {
		display: inline-grid;
		place-items: center;
		width: 1.1em;
		height: 1.45em;
		font-size: clamp(2.6rem, 8vw, 5rem);
		color: var(--amber);
		background: linear-gradient(var(--night-2) 49.5%, #0d1017 49.5% 50.5%, var(--night-2) 50.5%);
		border-radius: 4px;
		box-shadow:
			inset 0 0 0 1px #2c3444,
			0 10px 24px rgba(0, 0, 0, 0.35);
	}
	.colon {
		font-size: clamp(2.2rem, 7vw, 4.2rem);
		color: var(--amber);
		text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
	}
	.ap {
		align-self: flex-end;
		margin-left: 0.35rem;
		padding: 0.15em 0.35em;
		background: var(--night-2);
		border-radius: 3px;
		font-size: clamp(1rem, 2.4vw, 1.6rem);
		color: var(--amber);
		text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
	}
	.flip .digit {
		animation: flip 520ms calc(var(--i) * 90ms) both cubic-bezier(0.3, 0.6, 0.3, 1);
		transform-origin: 50% 50%;
	}
	@keyframes flip {
		0% {
			transform: rotateX(90deg);
			opacity: 0.2;
		}
		60% {
			transform: rotateX(-12deg);
			opacity: 1;
		}
		100% {
			transform: rotateX(0);
		}
	}
	.sentence {
		margin: 0.5rem 0 0;
		font-family: var(--font-head);
		font-stretch: 88%;
		font-weight: 800;
		font-size: clamp(1.45rem, 3.2vw, 2.25rem);
		line-height: 1.18;
		max-width: 44rem;
		text-wrap: balance;
		text-shadow: 0 2px 18px rgba(0, 0, 0, 0.35);
	}
	.small {
		margin: 0;
		font-size: 1.15rem;
		color: rgba(255, 255, 255, 0.88);
		text-shadow: 0 1px 8px rgba(0, 0, 0, 0.4);
	}
	@media (prefers-reduced-motion: reduce) {
		.flip .digit {
			animation: none;
		}
	}
</style>
