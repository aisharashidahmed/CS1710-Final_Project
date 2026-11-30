<script>
	import { clockLabel } from '#lib/shiftClock.js';

	// Shift bar: a thin 9 AM – 5 PM line fixed at the top. Each section is a tick at its shift time
	// (a link to its #id). A small worker walks along the line as the reader scrolls.
	// sections = [{ id, label }] in page order; times = { id: minutes after midnight }.
	let { sections, times } = $props();

	const START = 9 * 60;
	const END = 17 * 60 + 30;
	const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
	const pct = (m) => ((Math.min(END, Math.max(START, m)) - START) / (END - START)) * 100;
	const hourLabel = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;

	let current = $state(sections[0].id);
	let now = $state(START);
	let walking = $state(false);
	let step = $state(0);

	$effect(() => {
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		let frame = 0;
		let stopTimer = 0;
		let stepTimer = 0;

		// Shift time = the current section's time, moving toward the next section's time
		// as the reader scrolls through it. A section is current once its top passes 40% of the screen.
		const update = () => {
			frame = 0;
			const line = scrollY + innerHeight * 0.4;
			const tops = sections.map((s) => document.getElementById(s.id)?.getBoundingClientRect().top + scrollY);
			let i = 0;
			for (let k = 0; k < tops.length; k++) if (tops[k] != null && tops[k] <= line) i = k;
			if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) i = sections.length - 1;
			const a = times[sections[i].id];
			const next = sections[i + 1];
			const b = next ? times[next.id] : a;
			const span = next ? tops[i + 1] - tops[i] : 1;
			const f = next && span > 0 ? Math.min(1, Math.max(0, (line - tops[i]) / span)) : 0;
			current = sections[i].id;
			now = a + (b - a) * f;
		};

		// Two-frame walk while scrolling; standing still otherwise (and always, with reduced motion).
		const onScroll = () => {
			frame ||= requestAnimationFrame(update);
			if (reduced) return;
			walking = true;
			if (!stepTimer) stepTimer = setInterval(() => (step = 1 - step), 160);
			clearTimeout(stopTimer);
			stopTimer = setTimeout(() => {
				walking = false;
				step = 0;
				clearInterval(stepTimer);
				stepTimer = 0;
			}, 220);
		};
		update();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', onScroll);
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', onScroll);
			cancelAnimationFrame(frame);
			clearTimeout(stopTimer);
			clearInterval(stepTimer);
		};
	});

	let currentLabel = $derived(sections.find((s) => s.id === current)?.label ?? '');
</script>

<nav class="bar" aria-label="Story sections, as times in the shift">
	<p class="now mono" aria-live="off">
		<span class="time">{clockLabel(Math.round(now))}</span> · {currentLabel}
	</p>
	<div class="track">
		<div class="line" aria-hidden="true"></div>
		{#each HOURS as h}
			<span class="hour mono" style:left="{pct(h * 60)}%" aria-hidden="true">{hourLabel(h)}</span>
		{/each}
		<ol>
			{#each sections as s (s.id)}
				<li style:left="{pct(times[s.id])}%">
					<a
						href="#{s.id}"
						class:current={s.id === current}
						aria-current={s.id === current ? 'true' : undefined}
						aria-label="{clockLabel(times[s.id])}, {s.label}"
					>
						<span class="tip mono" class:end={pct(times[s.id]) > 70} class:start={pct(times[s.id]) < 15}
							>{clockLabel(times[s.id])} · {s.label}</span
						>
					</a>
				</li>
			{/each}
		</ol>
		<!-- The worker: hard hat and lunchbox in amber, body in ink. -->
		<svg class="worker" style:left="{pct(now)}%" viewBox="0 0 24 30" aria-hidden="true">
			<path d="M7 8 a5 5 0 0 1 10 0 z" class="amber" />
			<rect x="5.5" y="7.6" width="13" height="1.6" class="amber" />
			<circle cx="12" cy="11.5" r="3.2" class="skin" />
			<rect x="8.5" y="15" width="7" height="7.5" rx="1" class="ink" />
			{#if walking && step === 1}
				<line x1="10.5" y1="22" x2="8" y2="28.5" class="leg" />
				<line x1="13.5" y1="22" x2="16" y2="28.5" class="leg" />
			{:else}
				<line x1="10.5" y1="22" x2="10" y2="28.5" class="leg" />
				<line x1="13.5" y1="22" x2="14" y2="28.5" class="leg" />
			{/if}
			<line x1="15.5" y1="16.5" x2="18.5" y2="20.5" class="leg" />
			<rect x="16.8" y="20.3" width="5.4" height="4" rx="0.6" class="amber" />
		</svg>
	</div>
</nav>

<style>
	.bar {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 1.25rem;
		height: var(--bar-h);
		padding: 0 max(16px, env(safe-area-inset-right, 0px)) 0 max(16px, env(safe-area-inset-left, 0px));
		background: rgba(20, 24, 33, 0.94);
		color: var(--on-night);
		backdrop-filter: blur(4px);
	}
	.now {
		flex: 0 0 auto;
		min-width: 12.5rem;
		margin: 0;
		font-size: 0.85rem;
		white-space: nowrap;
	}
	.time {
		color: var(--amber);
		font-weight: 600;
	}
	.track {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		height: 100%;
		margin-right: 1.5rem;
	}
	.line {
		position: absolute;
		left: 0;
		right: 0;
		top: 66%;
		height: 2px;
		background: #4a5263;
	}
	.hour {
		position: absolute;
		top: 6px;
		transform: translateX(-50%);
		font-size: 0.68rem;
		color: var(--on-night-muted);
		white-space: nowrap;
	}
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: absolute;
		top: 66%;
		transform: translate(-50%, -50%);
	}
	a {
		position: relative;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
	}
	a::before {
		content: '';
		width: 2px;
		height: 12px;
		background: var(--on-night-muted);
	}
	a.current::before {
		width: 4px;
		background: var(--amber);
	}
	a:focus-visible {
		outline: 2px solid var(--amber);
		outline-offset: 0;
	}
	.tip {
		position: absolute;
		top: 26px;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.2rem 0.45rem;
		background: var(--paper);
		color: var(--ink);
		font-size: 0.75rem;
		white-space: nowrap;
		box-shadow: var(--paper-shadow);
		opacity: 0;
		pointer-events: none;
	}
	/* Near the ends, tooltips open inward so they stay on screen. */
	.tip.end {
		left: auto;
		right: 0;
		transform: none;
	}
	.tip.start {
		left: 0;
		transform: none;
	}
	a:hover .tip,
	a:focus-visible .tip {
		opacity: 1;
	}
	.worker {
		position: absolute;
		top: 66%;
		width: 20px;
		height: 25px;
		transform: translate(-50%, -100%);
		pointer-events: none;
	}
	.amber {
		fill: var(--amber);
	}
	.skin {
		fill: #f1d9c0;
	}
	.ink {
		fill: var(--on-night);
	}
	.leg {
		stroke: var(--on-night);
		stroke-width: 2;
		stroke-linecap: round;
	}

	/* Phones: just "9:19 AM · Timeline" and the line with its ticks. */
	@media (max-width: 640px) {
		.bar {
			gap: 0.75rem;
		}
		.now {
			min-width: 0;
			max-width: 46vw;
			overflow: hidden;
			text-overflow: ellipsis;
			font-size: 0.78rem;
		}
		.hour {
			display: none;
		}
		.track {
			margin-right: 0.5rem;
		}
		.line,
		li,
		.worker {
			top: 60%;
		}
	}
</style>
