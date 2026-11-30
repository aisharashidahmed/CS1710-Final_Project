<script>
	import * as d3 from 'd3';

	// The sky behind the paper follows the shift: dawn at clock-in, dusk at clock-out.
	// A fixed layer behind the page with a sun that crosses the sky as the reader scrolls (a moon
	// at the end), slow clouds, and stars at dawn and dusk. Colors and positions come from scroll
	// progress, once per animation frame; with reduced motion the clouds and stars hold still.
	const STOPS = [
		[0, '#2c3d6b'], // dawn
		[0.18, '#f3c58f'], // morning
		[0.5, '#bfe0f7'], // day
		[0.8, '#f2a46b'], // late afternoon
		[1, '#3b3160'] // dusk
	];

	function skyAt(t) {
		const i = Math.max(1, STOPS.findIndex(([p]) => p >= t));
		const [p0, c0] = STOPS[i - 1];
		const [p1, c1] = STOPS[i];
		return d3.interpolateRgb(c0, c1)((t - p0) / (p1 - p0 || 1));
	}

	let layer;
	let t = $state(0);
	$effect(() => {
		let frame = 0;
		const paint = () => {
			frame = 0;
			const max = document.documentElement.scrollHeight - innerHeight;
			t = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
			const color = skyAt(t);
			layer.style.background = `linear-gradient(180deg, ${d3.color(color).darker(0.35)} 0%, ${color} 70%)`;
			document.documentElement.style.setProperty('--sky', color);
		};
		const onScroll = () => (frame ||= requestAnimationFrame(paint));
		paint();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll);
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
			cancelAnimationFrame(frame);
		};
	});

	// Sun: rises bottom-left, highest mid-page, sets bottom-right; the moon takes over at the end.
	let sunT = $derived(Math.min(1, t / 0.92));
	let sunX = $derived(6 + sunT * 88);
	let sunY = $derived(92 - Math.sin(sunT * Math.PI) * 78);
	let night = $derived(Math.max(0, 1 - t / 0.12, (t - 0.88) / 0.12));
	let sunColor = $derived(d3.interpolateRgb('#ff9a5a', '#fff3b0')(Math.sin(sunT * Math.PI)));
	const STARS = Array.from({ length: 40 }, (_, i) => ({ x: (i * 53) % 100, y: (i * 29) % 60, i }));
</script>

<div class="sky" bind:this={layer} aria-hidden="true">
	<div class="stars" style:opacity={night}>
		{#each STARS as s}<span style:left="{s.x}%" style:top="{s.y}%" style:--i={s.i}></span>{/each}
	</div>
	<span class="sun" style:left="{sunX}%" style:top="{sunY}%" style:--c={sunColor} style:opacity={1 - Math.max(0, (t - 0.9) / 0.1)}></span>
	<span class="moon" style:opacity={Math.max(0, (t - 0.9) / 0.1)}></span>
	<span class="cloud a"></span>
	<span class="cloud b"></span>
	<span class="cloud c"></span>
</div>

<style>
	.sky {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		background: var(--sky-dawn);
		pointer-events: none;
	}
	.sun {
		position: absolute;
		width: 160px;
		height: 160px;
		border-radius: 50%;
		background: radial-gradient(circle, var(--c) 0 42%, color-mix(in srgb, var(--c) 30%, transparent) 60%, transparent 72%);
		transform: translate(-50%, -50%);
	}
	.moon {
		position: absolute;
		right: 12%;
		top: 14%;
		width: 90px;
		height: 90px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 38%, #f3efe0 0 50%, transparent 52%);
		box-shadow: 0 0 60px rgba(243, 239, 224, 0.15);
	}
	.stars span {
		position: absolute;
		width: 2px;
		height: 2px;
		border-radius: 50%;
		background: #fff;
		animation: twinkle 3.2s calc(var(--i) * -0.29s) infinite alternate;
	}
	@keyframes twinkle {
		to {
			opacity: 0.2;
		}
	}
	.cloud {
		position: absolute;
		height: 44px;
		border-radius: 50px;
		background: rgba(255, 255, 255, 0.45);
		animation: drift 120s linear infinite;
	}
	.cloud::before,
	.cloud::after {
		content: '';
		position: absolute;
		bottom: 14px;
		border-radius: 50%;
		background: inherit;
	}
	.cloud::before {
		left: 16%;
		width: 80px;
		height: 66px;
	}
	.cloud::after {
		left: 46%;
		width: 110px;
		height: 86px;
	}
	.a {
		top: 22%;
		left: -25%;
		width: 260px;
	}
	.b {
		top: 58%;
		left: -40%;
		width: 200px;
		animation-duration: 160s;
		animation-delay: -60s;
		opacity: 0.7;
	}
	.c {
		top: 80%;
		left: -30%;
		width: 300px;
		animation-duration: 200s;
		animation-delay: -130s;
		opacity: 0.55;
	}
	@keyframes drift {
		to {
			transform: translateX(150vw);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cloud,
		.stars span {
			animation: none;
		}
	}
</style>
