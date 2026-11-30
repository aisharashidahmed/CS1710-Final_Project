<script>
	import * as d3 from 'd3';
	import { YEAR_HOURS, durationLabel, possessive } from '#lib/shiftClock.js';

	// "Since 9:00 AM": what the CEO and the median worker have each earned so far in the shift,
	// shown inside every chapter break. Each break uses a different picture of the same gap:
	//   calendar  same money (one worker year), different time: 260 workdays vs a few minutes
	//   dots      one dot = the worker's pay so far; the CEO's pile has `ratio` dots
	//   tower     both amounts as stacks of $1 coins (2 mm each), measured in meters
	//   years     the CEO's pay so far, counted in whole years of the worker's pay
	//   race      two bars on one scale; a button zooms in until the worker's bar is visible
	//   meter     two rolling odometers
	//   checks    the day's two paychecks
	// Pay per minute = yearly pay ÷ (2,080 work hours × 60), the same work year the shift clock uses.
	// company = a row from data.js; minutes = shift minutes worked since 9:00 AM.
	let { company, name = 'Amazon', minutes, variant = 'dots' } = $props();

	const YEAR_MINUTES = YEAR_HOURS * 60;
	let ceoPay = $derived(company?.ceoPay ?? 212701169);
	let workerPay = $derived(company?.workerPay ?? 32855);
	let ratio = $derived(ceoPay / workerPay);
	let ceo = $derived((ceoPay * minutes) / YEAR_MINUTES);
	let worker = $derived((workerPay * minutes) / YEAR_MINUTES);
	let who = $derived(possessive(name));

	const usd = d3.format('$,.2f');
	const usd0 = d3.format('$,.0f');
	const count = d3.format(',.0f');
	const one = (x) => (x >= 100 ? count(x) : x >= 10 ? d3.format(',.1f')(x) : d3.format(',.2~f')(x));

	// Shown when the band scrolls into view. With reduced motion everything starts finished.
	let el;
	let shown = $state(false);
	let reduced = $state(false);
	$effect(() => {
		reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduced) {
			shown = true;
			return;
		}
		const io = new IntersectionObserver(
			([e]) => {
				if (e.isIntersecting) {
					shown = true;
					io.disconnect();
				}
			},
			{ threshold: 0.35 }
		);
		io.observe(el);
		return () => io.disconnect();
	});

	// ---- calendar: 260 workdays (52 weeks × 5 days). Both rows hold the same money: one worker year.
	const DAYS = 260;
	let ceoDays = $derived(minutes / (8 * 60)); // CEO workdays needed for one worker year

	// ---- dots: a canvas field, sized so the whole pile fits in the panel.
	let canvas = $state();
	let fieldW = $state(0);
	let dotCount = $derived(Math.max(1, Math.round(ratio)));
	let dotLayout = $derived.by(() => {
		const W = Math.max(200, fieldW);
		const H = Math.min(360, Math.max(140, W * 0.42));
		const s = Math.max(2, Math.min(16, Math.floor(Math.sqrt((W * H) / dotCount))));
		const cols = Math.max(1, Math.floor(W / s));
		const rows = Math.ceil(dotCount / cols);
		return { s, cols, rows, W: cols * s, H: rows * s };
	});
	$effect(() => {
		if (variant !== 'dots' || !canvas) return;
		const { s, cols, rows, W, H } = dotLayout;
		const dpr = devicePixelRatio || 1;
		canvas.width = W * dpr;
		canvas.height = H * dpr;
		const ctx = canvas.getContext('2d');
		ctx.scale(dpr, dpr);
		const color = '#ff8a95';
		const draw = (upto) => {
			ctx.clearRect(0, 0, W, H);
			ctx.fillStyle = color;
			for (let i = 0; i < upto; i++) {
				const x = (i % cols) * s;
				const y = Math.floor(i / cols) * s;
				if (s < 5) ctx.fillRect(x, y, s - 1, s - 1);
				else {
					ctx.beginPath();
					ctx.arc(x + s / 2, y + s / 2, s * 0.38, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		};
		if (!shown) return draw(0);
		if (reduced) return draw(dotCount);
		// Fill row by row over about 1.6 seconds.
		let frame;
		const t0 = performance.now();
		const tick = (t) => {
			const f = Math.min(1, (t - t0) / 1600);
			draw(Math.round(dotCount * d3.easeCubicInOut(f)));
			if (f < 1) frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});

	// ---- tower: $1 coins are 2.00 mm thick (U.S. Mint spec for the dollar coin).
	const COIN_M = 0.002;
	let ceoM = $derived(ceo * COIN_M);
	let workerM = $derived(worker * COIN_M);
	const LANDMARKS = [
		{ m: 1.7, label: 'A person · 1.7 m' },
		{ m: 93, label: 'Statue of Liberty · 93 m' },
		{ m: 381, label: 'Empire State Bldg · 381 m' }
	];
	const TOWER_H = 380;
	const unit = 56 / 1.7; // lens scale: pixels per meter, so a 1.7 m person is 56 px tall
	let towerScale = $derived(d3.scaleLinear().domain([0, Math.max(ceoM, 2)]).range([TOWER_H, 24]));
	let landmarks = $derived(LANDMARKS.filter((l) => l.m <= Math.max(ceoM, 2) * 1.02 && towerScale(0) - towerScale(l.m) > 14));
	const lengthLabel = (m) => (m >= 1 ? `${d3.format(',.0f')(m)} m` : `${d3.format('.1f')(m * 100)} cm`);
	const feetLabel = (m) => (m >= 1 ? `${d3.format(',.0f')(m * 3.281)} ft` : `${d3.format('.1f')(m * 39.37)} in`);

	// ---- years: the CEO's pay so far in whole worker-years.
	let years = $derived(ceo / workerPay);
	const pct = d3.format('.2~%');
	const yearsLabel = (y) => (y < 1 ? `${pct(y)} of a year` : `${one(y)} ${Math.abs(y - 1) < 0.005 ? 'year' : 'years'}`);
	let yearIcons = $derived(
		Array.from({ length: Math.max(1, Math.ceil(years)) }, (_, i) => Math.min(1, Math.max(0, years - i)))
	);

	// ---- race: shared scale; zoom makes the worker's bar the full width.
	let zoomed = $state(false);

	// ---- meter: rolling digits.
	const meterChars = (v) => [...usd(v)];
	const digits = (v) => String(Math.floor(v)).length;

	// ---- checks: amounts written out in words, as on a real check.
	const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
	const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
	function under1000(n) {
		const h = Math.floor(n / 100);
		const r = n % 100;
		const parts = [];
		if (h) parts.push(`${ONES[h]} hundred`);
		if (r) parts.push(r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? '-' + ONES[r % 10] : ''}`);
		return parts.join(' ');
	}
	function words(amount) {
		const dollars = Math.floor(amount);
		const cents = Math.round((amount - dollars) * 100);
		const groups = [
			[1e9, 'billion'],
			[1e6, 'million'],
			[1e3, 'thousand'],
			[1, '']
		];
		let n = dollars;
		const out = [];
		for (const [size, label] of groups) {
			const g = Math.floor(n / size);
			n %= size;
			if (g) out.push(`${under1000(g)}${label ? ' ' + label : ''}`);
		}
		const text = out.length ? out.join(' ') : 'zero';
		return `${text[0].toUpperCase()}${text.slice(1)} and ${String(cents).padStart(2, '0')}/100 dollars`;
	}
</script>

<figure class="gap" class:shown class:still={reduced} bind:this={el}>
	{#if variant === 'calendar'}
		<figcaption>
			<span class="label">Same money, different time</span>
			Both rows are one year of the median worker's pay, <span class="w">{usd0(workerPay)}</span>.
		</figcaption>
		<div class="cal-row">
			<p class="row-label"><span class="w">Median worker</span> <span class="dim">260 workdays</span></p>
			<div class="cal" role="img" aria-label="260 workday squares, all filled: the worker needs the whole year.">
				{#each { length: DAYS } as _, i}
					<span class="day full-w" style:--i={i}></span>
				{/each}
			</div>
		</div>
		<div class="cal-row">
			<p class="row-label"><span class="c">CEO</span> <span class="dim">{durationLabel(minutes)}</span></p>
			<div
				class="cal"
				role="img"
				aria-label="260 workday squares; the CEO fills {ceoDays < 1 ? 'only part of the first one' : `${one(ceoDays)} of them`}."
			>
				{#each { length: DAYS } as _, i}
					<span class="day">
						{#if i < Math.ceil(ceoDays)}
							<span class="fill-c" style:width="{Math.min(1, ceoDays - i) * 100}%"></span>
						{/if}
					</span>
				{/each}
			</div>
		</div>
		<p class="foot">
			One square = one 8-hour workday.
			{ceoDays < 1 ? 'The CEO needs only the red sliver.' : `The CEO needs ${one(ceoDays)} of them.`}
		</p>
	{:else if variant === 'dots'}
		<figcaption>
			<span class="label">Since 9:00 AM · {durationLabel(minutes)}</span>
			One dot <span class="swatch-w" aria-hidden="true"></span> = everything the median worker earned this morning:
			<strong class="w">{usd(worker)}</strong>. {who} CEO earned <strong class="c">{count(dotCount)} dots</strong>.
		</figcaption>
		<div class="dots-wrap" bind:clientWidth={fieldW}>
			<div class="worker-dot" style:width="{dotLayout.s}px" style:height="{dotLayout.s}px" aria-hidden="true"></div>
			<div role="img" aria-label="{count(dotCount)} red dots, each worth {usd(worker)}: the CEO's {usd0(ceo)} since 9 AM.">
				<canvas bind:this={canvas} style:width="{dotLayout.W}px" style:height="{dotLayout.H}px" aria-hidden="true"></canvas>
			</div>
		</div>
		<p class="foot"><span class="c">{usd0(ceo)}</span> for the CEO in the same {durationLabel(minutes)}.</p>
	{:else if variant === 'tower'}
		<figcaption>
			<span class="label">Since 9:00 AM, stacked in $1 coins</span>
			The worker's stack is <strong class="w">{lengthLabel(workerM)}</strong> ({feetLabel(workerM)}) tall. The CEO's is
			<strong class="c">{lengthLabel(ceoM)}</strong> ({feetLabel(ceoM)}).
		</figcaption>
		<svg class="tower" viewBox="0 0 420 {TOWER_H + 20}" role="img" aria-label="A coin stack {lengthLabel(ceoM)} tall for the CEO beside a {lengthLabel(workerM)} stack for the worker.">
			<defs>
				<pattern id="coins" width="10" height="5" patternUnits="userSpaceOnUse">
					<rect width="10" height="5" fill="#ff8a95" />
					<rect y="4" width="10" height="1" fill="#c0505d" />
				</pattern>
			</defs>
			{#each landmarks as l}
				<line x1="6" x2="300" y1={towerScale(l.m)} y2={towerScale(l.m)} class="mark" />
				<text x="6" y={towerScale(l.m) - 6} class="mark-label">{l.label}</text>
			{/each}
			<line x1="0" x2="420" y1={TOWER_H} y2={TOWER_H} class="ground" />
			<!-- The CEO's stack grows from the ground. -->
			<rect
				x="225"
				width="56"
				y={towerScale(ceoM)}
				height={TOWER_H - towerScale(ceoM)}
				fill="url(#coins)"
				class="stack"
			/>
			<text x="253" y={towerScale(ceoM) - 8} text-anchor="middle" class="stack-label c-fill">CEO · {lengthLabel(ceoM)}</text>
			<text x="364" y="364" text-anchor="middle" class="stack-label w-fill">worker · {lengthLabel(workerM)}</text>
			<!-- Magnifier: the worker's stack next to a person. -->
			<g transform="translate(364 290)">
				<!-- At the main scale the worker stack is under a pixel, so the lens shows it next to a person. -->
				<circle r="52" class="lens" />
				<line x1="37" y1="-37" x2="54" y2="-58" class="lens-handle" />
				<line x1="-44" x2="44" y1="36" y2="36" class="ground" />
				<!-- A 1.7 m person at the lens's scale -->
				<g transform="translate(-16 36)">
					<circle cy={-unit * 1.55} r={unit * 0.13} class="person" />
					<rect x={-unit * 0.14} y={-unit * 1.4} width={unit * 0.28} height={unit * 0.62} rx="3" class="person" />
					<rect x={-unit * 0.12} y={-unit * 0.8} width={unit * 0.09} height={unit * 0.8} class="person" />
					<rect x={unit * 0.03} y={-unit * 0.8} width={unit * 0.09} height={unit * 0.8} class="person" />
				</g>
				<rect x="6" width="16" y={36 - Math.min(80, Math.max(1, workerM * unit))} height={Math.min(80, Math.max(1, workerM * unit))} fill="#8cc0f2" />
				
			</g>
		</svg>
		<p class="foot">Each coin is 2 mm thick. Both stacks are drawn to the same scale; the lens zooms in on the worker's.</p>
	{:else if variant === 'years'}
		<figcaption>
			<span class="label">Lunch money since 9:00 AM</span>
			The median worker's morning: <strong class="w">{usd(worker)}</strong>. The CEO's morning:
			<strong class="c">{yearsLabel(years)}</strong> of the worker's pay.
		</figcaption>
		<ul class="years" aria-label="{yearsLabel(years)} in pay envelopes, each one year of the worker's pay ({usd0(workerPay)})">
			{#each yearIcons as f, i}
				<li class="env" style:--i={i} style:--f={f} aria-hidden="true">
					<svg viewBox="0 0 64 44">
						<rect x="1" y="1" width="62" height="42" rx="3" class="env-back" />
						<rect x="1" y="1" width={62 * f} height="42" rx="3" class="env-fill" />
						<path d="M1 4 L32 24 L63 4" class="env-flap" />
					</svg>
					<span class="mono">{f < 1 ? pct(f) : `Year ${i + 1}`}</span>
				</li>
			{/each}
		</ul>
		<p class="foot">One envelope = a full year of the worker's pay, {usd0(workerPay)}.</p>
	{:else if variant === 'race'}
		<figcaption>
			<span class="label">Since 9:00 AM · {durationLabel(minutes)}</span>
			Two bars on the same scale. {zoomed ? 'Zoomed in until the worker’s bar fills the box.' : 'Can you see the worker’s?'}
		</figcaption>
		<div class="race" class:zoomed>
			<div class="lane">
				<span class="lane-label c">CEO · {usd0(ceo)}</span>
				<div class="track"><div class="bar c-bar" style:--w="{zoomed ? 100 : 100}%"></div></div>
				{#if zoomed}
					<span class="runoff mono">and {one(ratio - 1)} more {ratio - 1 >= 1.005 ? 'boxes' : 'box'} this wide →</span>
				{/if}
			</div>
			<div class="lane">
				<span class="lane-label w">Median worker · {usd(worker)}</span>
				<div class="track">
					<div class="bar w-bar" style:--w="{zoomed ? 100 : Math.max(0.15, 100 / ratio)}%"></div>
				</div>
				{#if !zoomed}
					<span class="runoff mono">↑ {d3.format('.2~%')(1 / ratio)} of the CEO's bar</span>
				{/if}
			</div>
		</div>
		<button type="button" class="zoom" onclick={() => (zoomed = !zoomed)} aria-pressed={zoomed}>
			{zoomed ? 'Zoom back out' : `Zoom in ${count(ratio)}×`}
		</button>
	{:else if variant === 'meter'}
		<figcaption><span class="label">Since 9:00 AM · {durationLabel(minutes)}</span></figcaption>
		<div class="meters">
			{#each [{ who: 'Median worker', v: worker, cls: 'w' }, { who: 'CEO', v: ceo, cls: 'c' }] as m}
				<div class="meter">
					<p class="meter-who {m.cls}">{m.who}</p>
					<p class="odo mono" aria-label="{m.who}: {usd(m.v)}">
						{#each meterChars(m.v) as ch, i}
							{#if /\d/.test(ch)}
								<span class="wheel" aria-hidden="true">
									<span class="strip" style:--d={shown ? +ch : 0} style:--i={i}>
										{#each { length: 10 } as _, k}<span>{k}</span>{/each}
									</span>
								</span>
							{:else}
								<span class="sep" aria-hidden="true">{ch}</span>
							{/if}
						{/each}
					</p>
				</div>
			{/each}
		</div>
		<p class="foot">Same {durationLabel(minutes)}. The CEO's meter needs {digits(ceo) - digits(worker)} more digits.</p>
	{:else if variant === 'checks'}
		<figcaption><span class="label">Today's pay, 9:00 AM to 5:00 PM</span></figcaption>
		<div class="checks">
			{#each [{ to: 'Median worker', v: worker, cls: 'w' }, { to: 'CEO', v: ceo, cls: 'c' }] as k, i}
				<div class="check mono" style:--i={i}>
					<div class="check-top"><span>{company?.company ?? 'Amazon.com, Inc.'}</span><span>No. {1001 + i}</span></div>
					<div class="check-pay">
						<span class="dim">Pay to the order of</span>
						<strong class={k.cls}>{k.to}</strong>
						<span class="amt {k.cls}">{usd(k.v)}</span>
					</div>
					<p class="check-words">{words(k.v)}</p>
					<div class="check-memo"><span>Memo: one shift</span><span class="sig">✕ ____________</span></div>
				</div>
			{/each}
		</div>
	{/if}
</figure>

<style>
	/* A dark panel inside each colored break, so the red (CEO) and blue (worker) data colors read
	   the same on every background. The lighter tints are the same hues as --ceo and --worker. */
	.gap {
		box-sizing: border-box;
		width: min(760px, 100%);
		margin: 0.5rem 0 0;
		padding: 1.1rem clamp(0.9rem, 3vw, 1.5rem) 1rem;
		background: rgba(12, 14, 22, 0.82);
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 6px;
		color: var(--on-night);
		text-align: left;
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.3);
		backdrop-filter: blur(6px);
	}
	figcaption {
		margin: 0 0 0.9rem;
		font-size: 1.02rem;
		line-height: 1.45;
	}
	.label {
		display: block;
		margin-bottom: 0.3rem;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--amber);
	}
	.c {
		color: #ff8a95;
	}
	.w {
		color: #8cc0f2;
	}
	.c-fill {
		fill: #ff8a95;
	}
	.w-fill {
		fill: #8cc0f2;
	}
	.dim {
		color: var(--on-night-muted);
	}
	.foot {
		margin: 0.8rem 0 0;
		font-size: 0.85rem;
		color: var(--on-night-muted);
	}

	/* calendar */
	.cal-row + .cal-row {
		margin-top: 0.9rem;
	}
	.row-label {
		display: flex;
		justify-content: space-between;
		margin: 0 0 0.3rem;
		font-family: var(--font-mono);
		font-size: 0.82rem;
	}
	.cal {
		display: grid;
		grid-template-columns: repeat(52, 1fr);
		gap: 2px;
	}
	.day {
		position: relative;
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: 1px;
		background: rgba(255, 255, 255, 0.07);
	}
	.full-w {
		background: rgba(140, 192, 242, 0.12);
	}
	.full-w::after {
		content: '';
		position: absolute;
		inset: 0;
		background: #8cc0f2;
		transform: scale(0);
		transition: transform 260ms calc(var(--i) * 5ms) ease-out;
	}
	.shown .full-w::after {
		transform: scale(1);
	}
	.fill-c {
		position: absolute;
		inset: 0 auto 0 0;
		background: #ff8a95;
	}
	@media (max-width: 640px) {
		.cal {
			grid-template-columns: repeat(26, 1fr);
		}
	}

	/* dots */
	.dots-wrap {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.6rem;
		align-items: start;
	}
	.worker-dot,
	.swatch-w {
		border-radius: 50%;
		background: #8cc0f2;
		box-shadow: 0 0 0 3px rgba(140, 192, 242, 0.3);
	}
	.swatch-w {
		display: inline-block;
		width: 0.75em;
		height: 0.75em;
		vertical-align: -0.05em;
	}
	canvas {
		display: block;
		max-width: 100%;
	}

	/* tower */
	.tower {
		display: block;
		width: 100%;
		height: auto;
		max-height: 56vh;
	}
	.ground {
		stroke: var(--on-night-muted);
		stroke-width: 1.5;
	}
	.mark {
		stroke: rgba(255, 255, 255, 0.35);
		stroke-dasharray: 4 4;
	}
	.mark-label {
		fill: var(--on-night-muted);
		font: 14px var(--font-mono);
	}
	.stack-label {
		font: 600 14px var(--font-mono);
	}
	.stack {
		transform-box: fill-box;
		transform-origin: bottom;
		transform: scaleY(0);
		transition: transform 1600ms cubic-bezier(0.25, 0.8, 0.3, 1);
	}
	.shown .stack {
		transform: scaleY(1);
	}
	.lens {
		fill: rgba(20, 24, 33, 0.95);
		stroke: var(--amber);
		stroke-width: 3;
	}
	.lens-handle {
		stroke: var(--amber);
		stroke-width: 7;
		stroke-linecap: round;
	}
	.person {
		fill: var(--on-night-muted);
	}

	/* years */
	.years {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.env {
		display: grid;
		justify-items: center;
		gap: 0.2rem;
		width: 64px;
		font-size: 0.68rem;
		color: var(--on-night-muted);
		opacity: 0;
		transform: translateY(10px) rotate(-4deg);
		transition:
			opacity 300ms calc(var(--i) * 70ms),
			transform 400ms calc(var(--i) * 70ms) cubic-bezier(0.2, 1.4, 0.4, 1);
	}
	.shown .env {
		opacity: 1;
		transform: none;
	}
	.env svg {
		width: 64px;
		height: 44px;
	}
	.env-back {
		fill: rgba(255, 138, 149, 0.15);
		stroke: #ff8a95;
		stroke-width: 1.5;
	}
	.env-fill {
		fill: #ff8a95;
	}
	.env-flap {
		fill: none;
		stroke: rgba(12, 14, 22, 0.55);
		stroke-width: 1.5;
	}

	/* race */
	.race {
		display: grid;
		gap: 1rem;
	}
	.lane-label {
		display: block;
		margin-bottom: 0.25rem;
		font-family: var(--font-mono);
		font-size: 0.85rem;
	}
	.track {
		position: relative;
		height: 34px;
		background: rgba(255, 255, 255, 0.06);
		border-radius: 2px;
		overflow: hidden;
	}
	.bar {
		height: 100%;
		width: 0;
		transition: width 1200ms cubic-bezier(0.3, 0.7, 0.3, 1);
	}
	.shown .bar {
		width: var(--w);
	}
	.c-bar {
		background: repeating-linear-gradient(90deg, #ff8a95 0 18px, #f27583 18px 20px);
	}
	.zoomed .c-bar {
		/* Torn right edge: the bar keeps going past the box. */
		clip-path: polygon(0 0, 97% 0, 100% 20%, 96% 45%, 100% 70%, 97% 100%, 0 100%);
	}
	.w-bar {
		background: #8cc0f2;
	}
	.runoff {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.8rem;
		color: var(--amber);
	}
	.zoom {
		margin-top: 1rem;
		padding: 0.55rem 1.1rem;
		border: 2px solid var(--amber);
		background: transparent;
		color: var(--amber);
		font: 600 0.9rem var(--font-mono);
		cursor: pointer;
	}
	.zoom:hover,
	.zoom[aria-pressed='true'] {
		background: var(--amber);
		color: var(--night);
	}
	.zoom:focus-visible {
		outline: 3px solid #fff;
		outline-offset: 2px;
	}

	/* meter */
	.meters {
		display: grid;
		gap: 1rem;
	}
	.meter-who {
		margin: 0 0 0.3rem;
		font-family: var(--font-mono);
		font-size: 0.85rem;
	}
	.odo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 3px;
		margin: 0;
		font-size: clamp(1.5rem, 5vw, 2.6rem);
		font-weight: 600;
		line-height: 1;
	}
	.wheel {
		display: inline-block;
		height: 1.25em;
		width: 0.85em;
		overflow: hidden;
		background: linear-gradient(#0a0c12, #232a38 50%, #0a0c12);
		border-radius: 3px;
		color: #fff;
		text-align: center;
	}
	.strip {
		display: grid;
		transform: translateY(calc(var(--d) * -1.25em));
		transition: transform 1400ms calc(var(--i) * 80ms) cubic-bezier(0.3, 0.7, 0.2, 1);
	}
	.strip span {
		height: 1.25em;
		line-height: 1.25em;
	}
	.sep {
		color: var(--on-night-muted);
	}

	/* checks */
	.checks {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 1rem;
	}
	.check {
		display: grid;
		gap: 0.45rem;
		padding: 0.8rem 0.95rem;
		background: repeating-linear-gradient(135deg, #f4f1e6 0 6px, #efeadb 6px 12px);
		color: var(--ink);
		border-radius: 3px;
		font-size: 0.78rem;
		box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
		opacity: 0;
		transform: translateY(16px) rotate(calc(-1.5deg + var(--i) * 2.5deg));
		transition:
			opacity 400ms calc(var(--i) * 260ms),
			transform 500ms calc(var(--i) * 260ms) cubic-bezier(0.2, 1.2, 0.4, 1);
	}
	.shown .check {
		opacity: 1;
		transform: rotate(calc(-1deg + var(--i) * 2deg));
	}
	.check-top,
	.check-memo {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		color: var(--ink-muted);
	}
	.check-pay {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		gap: 0 0.5rem;
		border-bottom: 1px solid var(--ink-muted);
		padding-bottom: 0.3rem;
	}
	.check-pay .dim {
		grid-column: 1 / -1;
		color: var(--ink-muted);
	}
	.check .c {
		color: var(--ceo);
	}
	.check .w {
		color: var(--worker);
	}
	.amt {
		padding: 0.1rem 0.4rem;
		border: 1.5px solid currentColor;
		font-size: 1.05rem;
		font-weight: 600;
		background: var(--paper);
	}
	.check-words {
		margin: 0;
		font-style: italic;
		border-bottom: 1px solid var(--hairline);
		padding-bottom: 0.3rem;
	}
	.sig {
		font-family: var(--font-head);
	}

	/* Reduced motion: everything is drawn at its final state. */
	.still *,
	.still *::after {
		transition: none !important;
	}
</style>
