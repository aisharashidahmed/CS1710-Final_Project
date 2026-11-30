<script>
	import { parseClock } from '#lib/shiftClock.js';

	// Chapter break: a full-width band painted as the sky at that hour (sun or moon placed by the
	// time, a city skyline along the bottom), with a flip-style amber clock, one big sentence, an
	// optional small line and optional content (the "since 9 AM" pay graphic).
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

	// Sky colors through the day: [top, middle, horizon, sun]. The middle color sits behind the
	// white text, so every middle color keeps white text at 4.5:1 or better.
	const MOODS = [
		{ at: 9 * 60, sky: ['#141a46', '#45286a', '#d0607a', '#ffb36b'] }, // sunrise
		{ at: 10 * 60, sky: ['#0a2f57', '#1b5f99', '#5fa8d3', '#ffd166'] }, // morning
		{ at: 11 * 60 + 30, sky: ['#033b45', '#06707a', '#3fb3a7', '#fff1a8'] }, // late morning
		{ at: 12 * 60 + 30, sky: ['#5c0f25', '#a52a3a', '#ec7a4a', '#ffe08a'] }, // lunch
		{ at: 14 * 60, sky: ['#1f1460', '#4334a8', '#7d7fe0', '#ffe08a'] }, // afternoon
		{ at: 16 * 60, sky: ['#4a1708', '#a3411a', '#f08a3c', '#ffe1a0'] }, // golden hour
		{ at: 17 * 60, sky: ['#0d0724', '#33194f', '#8a3d6b', '#f3efe0'] } // dusk (moon)
	];
	let minutes = $derived(parseClock(time));
	let mood = $derived([...MOODS].reverse().find((m) => minutes >= m.at) ?? MOODS[0]);
	let isMoon = $derived(minutes >= 17 * 60);
	// The sun's path: rises on the left at 9, highest at 1 PM, low on the right at 5.
	let sunX = $derived(8 + ((minutes - 9 * 60) / (8 * 60)) * 84);
	let sunY = $derived(isMoon ? 18 : 62 - Math.sin(((minutes - 9 * 60) / (8 * 60)) * Math.PI) * 44);

	// A fixed skyline (same buildings in every band). Windows light up at dusk.
	const BUILDINGS = [
		[0, 46], [5, 64], [9, 38], [13, 78], [18, 52], [23, 90], [27, 58], [32, 42], [36, 70], [41, 96],
		[45, 60], [50, 48], [54, 82], [59, 66], [63, 40], [67, 74], [72, 56], [76, 88], [81, 50], [85, 68],
		[90, 44], [94, 76]
	];
	const windows = BUILDINGS.flatMap(([x, h], b) =>
		Array.from({ length: Math.floor(h / 14) }, (_, r) => ({ x: x + 1.2, y: 100 - h + 6 + r * 14, on: (b * 7 + r * 3) % 4 === 0 }))
	);
</script>

<div
	class="break"
	class:moon={isMoon}
	bind:this={el}
	style:--top={mood.sky[0]}
	style:--mid={mood.sky[1]}
	style:--low={mood.sky[2]}
	style:--sun={mood.sky[3]}
>
	<div class="scene" aria-hidden="true">
		{#if isMoon}
			{#each { length: 28 } as _, i}
				<span class="star" style:left="{(i * 37) % 100}%" style:top="{(i * 23) % 55}%" style:--i={i}></span>
			{/each}
		{/if}
		<span class="sun" style:left="{sunX}%" style:top="{sunY}%"></span>
		<span class="cloud c1"></span>
		<span class="cloud c2"></span>
		<svg class="skyline" viewBox="0 0 100 100" preserveAspectRatio="none">
			{#each BUILDINGS as [x, h]}
				<rect {x} y={100 - h} width="4.2" height={h} />
			{/each}
			{#each windows as w}
				<rect x={w.x} y={w.y} width="1.6" height="3" class="win" class:on={w.on} />
			{/each}
		</svg>
	</div>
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
	/* Full-bleed band, even inside the centered page column. */
	.break {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		width: 100vw;
		margin-left: calc(50% - 50vw);
		min-height: 80vh;
		display: grid;
		place-items: center;
		background: linear-gradient(180deg, var(--top) 0%, var(--mid) 55%, var(--low) 100%);
		color: #fff;
		text-align: center;
	}
	.scene {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
	}
	.sun {
		position: absolute;
		width: clamp(90px, 14vw, 190px);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, var(--sun) 0 55%, transparent 72%);
		box-shadow: 0 0 120px 40px color-mix(in srgb, var(--sun) 35%, transparent);
		transform: translate(-50%, -50%);
		opacity: 0.9;
	}
	.moon .sun {
		width: clamp(70px, 9vw, 120px);
		background: radial-gradient(circle at 40% 38%, #fffaf0, var(--sun) 65%, #d9d1b5);
		box-shadow: 0 0 70px 12px rgba(243, 239, 224, 0.2);
	}
	.star {
		position: absolute;
		width: 2px;
		height: 2px;
		border-radius: 50%;
		background: #fff;
		opacity: 0.7;
		animation: twinkle 3s calc(var(--i) * -0.37s) infinite alternate;
	}
	@keyframes twinkle {
		to {
			opacity: 0.15;
		}
	}
	.cloud {
		position: absolute;
		height: 34px;
		border-radius: 40px;
		background: rgba(255, 255, 255, 0.16);
		filter: blur(1px);
		animation: drift 70s linear infinite;
	}
	.cloud::before,
	.cloud::after {
		content: '';
		position: absolute;
		bottom: 10px;
		border-radius: 50%;
		background: inherit;
	}
	.cloud::before {
		left: 18%;
		width: 60px;
		height: 50px;
	}
	.cloud::after {
		left: 45%;
		width: 80px;
		height: 64px;
	}
	.c1 {
		top: 16%;
		width: 200px;
		left: -20%;
	}
	.c2 {
		top: 34%;
		width: 150px;
		left: -30%;
		animation-duration: 95s;
		animation-delay: -40s;
		opacity: 0.7;
	}
	@keyframes drift {
		to {
			transform: translateX(140vw);
		}
	}
	.skyline {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		height: 22%;
		fill: color-mix(in srgb, var(--top) 82%, #000);
	}
	.win {
		fill: rgba(255, 255, 255, 0.08);
	}
	.moon .win.on {
		fill: var(--amber);
	}

	.inner {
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
		color: var(--amber);
		text-shadow: 0 1px 6px rgba(0, 0, 0, 0.4);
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
		font-size: clamp(1.8rem, 4.4vw, 3.1rem);
		line-height: 1.1;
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
		.flip .digit,
		.cloud,
		.star {
			animation: none;
		}
	}
</style>
