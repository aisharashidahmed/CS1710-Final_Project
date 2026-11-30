<script>
	import * as d3 from 'd3';
	import { shiftPosition } from '#lib/shiftScroll.js';

	// The whole screen is the sky for one workday. One sun rises behind the skyline at 9:00 AM,
	// is highest around 1 PM and sets at 5 PM; then the moon and the lit windows come out.
	// The time comes from the shift clock (shiftScroll.js), so the sun always matches the bar.
	// A fixed layer behind the page, updated once per animation frame while scrolling.
	// Only the slow clouds and twinkling stars animate on their own; reduced motion holds them still.
	let { sections, times } = $props();

	// Sky color at each time [top, horizon]. The upper colors are dark enough for white text.
	const SKY = [
		[9 * 60, '#141a46', '#c2577a'], // sunrise
		[10 * 60, '#0a2f57', '#4f97c9'], // morning
		[12 * 60 + 30, '#08505e', '#5cc0c0'], // noon
		[14 * 60, '#24307a', '#7d8be0'], // afternoon
		[16 * 60, '#4a1708', '#f08a3c'], // golden hour
		[17 * 60, '#2a0f45', '#b4507a'], // sunset
		[17 * 60 + 30, '#0b0820', '#3a1f5c'] // night
	];
	function skyAt(m) {
		const i = Math.min(SKY.length - 1, Math.max(1, SKY.findIndex(([t]) => t >= m)));
		const [t0, a0, b0] = SKY[i - 1];
		const [t1, a1, b1] = SKY[i];
		const f = Math.min(1, Math.max(0, (m - t0) / (t1 - t0)));
		return [d3.interpolateRgb(a0, a1)(f), d3.interpolateRgb(b0, b1)(f)];
	}

	let minutes = $state(9 * 60);
	$effect(() => {
		let frame = 0;
		const paint = () => {
			frame = 0;
			minutes = shiftPosition(sections, times).minutes;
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

	let colors = $derived(skyAt(minutes));
	$effect(() => document.documentElement.style.setProperty('--sky', colors[0]));

	// 0 at 9:00 AM, 1 at 5:00 PM.
	let p = $derived(Math.min(1, Math.max(0, (minutes - 9 * 60) / (8 * 60))));
	let sunX = $derived(8 + p * 84);
	let sunY = $derived(84 - Math.sin(p * Math.PI) * 66);
	let sunColor = $derived(d3.interpolateRgb('#ff8a4c', '#fff4b8')(Math.sin(p * Math.PI)));
	let afterFive = $derived(Math.min(1, Math.max(0, (minutes - 17 * 60) / 15)));
	let stars = $derived(Math.max(0, Math.min(1, (9 * 60 + 25 - minutes) / 25), afterFive));
	const STARS = Array.from({ length: 50 }, (_, i) => ({ x: (i * 53) % 100, y: (i * 29) % 62, i }));

	// One fixed skyline. A few windows are always lit; after 5 PM most of them are.
	const BUILDINGS = [
		[0, 46], [5, 64], [9, 38], [13, 78], [18, 52], [23, 90], [27, 58], [32, 42], [36, 70], [41, 96],
		[45, 60], [50, 48], [54, 82], [59, 66], [63, 40], [67, 74], [72, 56], [76, 88], [81, 50], [85, 68],
		[90, 44], [94, 76]
	];
	const WINDOWS = BUILDINGS.flatMap(([x, h], b) =>
		Array.from({ length: Math.floor(h / 14) }, (_, r) => ({ x: x + 1.2, y: 100 - h + 6 + r * 14, k: (b * 7 + r * 3) % 5 }))
	);
</script>

<div class="sky" aria-hidden="true" style:--top={colors[0]} style:--low={colors[1]}>
	<div class="stars" style:opacity={stars}>
		{#each STARS as s}<span style:left="{s.x}%" style:top="{s.y}%" style:--i={s.i}></span>{/each}
	</div>
	<span class="sun" style:left="{sunX}%" style:top="{sunY}%" style:--c={sunColor} style:opacity={1 - afterFive}></span>
	<span class="moon" style:opacity={afterFive}></span>
	<span class="cloud a"></span>
	<span class="cloud b"></span>
	<span class="cloud c"></span>
	<svg class="skyline" viewBox="0 0 100 100" preserveAspectRatio="none">
		{#each BUILDINGS as [x, h]}<rect {x} y={100 - h} width="4.2" height={h} />{/each}
		{#each WINDOWS as w}
			<rect x={w.x} y={w.y} width="1.6" height="3" class="win" class:on={w.k === 0 || (afterFive > 0.5 && w.k < 4)} />
		{/each}
	</svg>
</div>

<style>
	.sky {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		background: linear-gradient(180deg, var(--top) 0%, var(--top) 30%, var(--low) 100%);
		pointer-events: none;
	}
	.sun {
		position: absolute;
		width: clamp(140px, 20vw, 280px);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, var(--c) 0 40%, color-mix(in srgb, var(--c) 35%, transparent) 55%, transparent 70%);
		transform: translate(-50%, -50%);
	}
	.moon {
		position: absolute;
		right: 14%;
		top: 16%;
		width: clamp(70px, 8vw, 110px);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fffaf0, #f3efe0 65%, #d9d1b5);
		box-shadow: 0 0 70px 12px rgba(243, 239, 224, 0.2);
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
		background: rgba(255, 255, 255, 0.22);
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
		top: 18%;
		left: -25%;
		width: 260px;
	}
	.b {
		top: 46%;
		left: -40%;
		width: 200px;
		animation-duration: 160s;
		animation-delay: -60s;
	}
	.c {
		top: 64%;
		left: -30%;
		width: 300px;
		animation-duration: 200s;
		animation-delay: -130s;
	}
	@keyframes drift {
		to {
			transform: translateX(150vw);
		}
	}
	.skyline {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		height: 16vh;
		fill: color-mix(in srgb, var(--top) 70%, #000);
	}
	.win {
		fill: rgba(255, 255, 255, 0.07);
	}
	.win.on {
		fill: var(--amber);
	}
	@media (prefers-reduced-motion: reduce) {
		.cloud,
		.stars span {
			animation: none;
		}
	}
</style>
