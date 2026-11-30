<script>
	import * as d3 from 'd3';

	// The sky behind the paper follows the shift: dawn at clock-in, dusk at clock-out.
	// A fixed layer behind the page; its color is set from scroll progress, once per animation frame.
	// It only changes as fast as the reader scrolls, so there is no animation to turn off for reduced motion.
	const STOPS = [
		[0, '#2c3d6b'], // dawn
		[0.18, '#f3c58f'], // morning
		[0.5, '#d8e7f4'], // day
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
	$effect(() => {
		let frame = 0;
		const paint = () => {
			frame = 0;
			const max = document.documentElement.scrollHeight - innerHeight;
			const t = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
			const color = skyAt(t);
			layer.style.background = color;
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
</script>

<div class="sky" bind:this={layer} aria-hidden="true"></div>

<style>
	.sky {
		position: fixed;
		inset: 0;
		z-index: -1;
		background: var(--sky-dawn);
		pointer-events: none;
	}
</style>
