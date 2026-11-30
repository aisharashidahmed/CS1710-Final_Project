<script>
	import { onMount } from 'svelte';
	import * as d3 from 'd3';
	import { loadCompanies, loadHistory, loadProductivity, loadProfits, loadNecessities, sectorOrder, ratioLabel, SECTOR_EXAMPLES } from '#lib/data.js';
	import PayHistory from '#lib/PayHistory.svelte';
	import ProductivityPay from '#lib/ProductivityPay.svelte';
	import ProfitRiver from '#lib/ProfitRiver.svelte';
	import CompanyStrip from '#lib/CompanyStrip.svelte';
	import TimelineStory from '#lib/TimelineStory.svelte';
	import PayScatter from '#lib/PayScatter.svelte';
	import WorkdaysCard from '#lib/WorkdaysCard.svelte';
	// Teammates' charts (each person edits only their own file).
	import SlopeChart from '#lib/SlopeChart.svelte';
	import PovertyCards from '#lib/PovertyCards.svelte';
	import NecessitiesCard from '#lib/NecessitiesCard.svelte';
	import SectorRange from '#lib/SectorRange.svelte';
	import PayReceipt from '#lib/PayReceipt.svelte';
	import Placeholder from '#lib/Placeholder.svelte';
	import SectorBars from '#lib/SectorBars.svelte';
	// One Shift: the whole page is one workday.
	import '#lib/shift-theme.css';
	import PunchClock from '#lib/PunchClock.svelte';
	import ShiftBar from '#lib/ShiftBar.svelte';
	import ChapterBreak from '#lib/ChapterBreak.svelte';
	import SkyBackground from '#lib/SkyBackground.svelte';
	import PayGap from '#lib/PayGap.svelte';
	import { dataClock, payRatio, sectionTimes, clockLabel, durationLabel, possessive } from '#lib/shiftClock.js';
	import { searchName } from '#lib/BargainingKitMath.js';

	// Menu labels for the story sections, in page order.
	const sections = [
		{ id: 'hook', label: 'Start' },
		{ id: 'timeline', label: 'Timeline' },
		{ id: 'history', label: 'History' },
		{ id: 'sectors', label: 'Sectors' },
		{ id: 'drivers', label: 'CEO pay or worker pay?' },
		{ id: 'poverty', label: 'Poverty line / Basic needs' },
		{ id: 'message', label: 'Same industry' },
		{ id: 'profits', label: 'Where did the money go?' },
		{ id: 'receipt', label: 'Pay receipt' },
		{ id: 'action', label: 'Take action' }
	];

	// Every company, loaded once and shared by all the charts below.
	let data = $state.raw(null);

	// Sector rows stay in this order (highest median ratio first) in every chart.
	let order = $derived(data ? sectorOrder(data) : []);

	// Linking (highlight only): hovering a sector bar dims other sectors' dots.
	let hoveredSector = $state(null);

	// Filtering: clicking a sector bar keeps only that sector's companies (click again to clear).
	let selectedSector = $state(null);

	// The dot plot and the summary line read this subset; the bars keep every sector.
	let filtered = $derived(
		data && selectedSector ? data.filter((d) => d.sector === selectedSector) : data
	);

	// Company clicked in the scatterplot, shown in the workdays card. Amazon is shown first,
	// so the card has an answer before the reader clicks anything.
	let selectedTicker = $state('AMZN');
	let selectedCompany = $derived(data?.find((d) => d.ticker === selectedTicker) ?? null);

	// The shift's company: chosen at the punch clock (Amazon until the reader switches).
	// It drives the counters, the first data clock, the clock-out card and the pay receipt.
	// (Named shiftCompany because selectedCompany above already belongs to the scatterplot card.)
	let shiftTicker = $state('AMZN');
	let shiftCompany = $derived(data?.find((d) => d.ticker === shiftTicker) ?? null);
	let shiftName = $derived(shiftCompany ? searchName(shiftCompany.company) : 'Amazon');
	// Amazon's dollar figures are the fallback while the data loads.
	let clock = $derived(dataClock(payRatio(shiftCompany) ?? 212701169 / 32855));
	let times = $derived(sectionTimes(clock));
	const stamp = (id) => clockLabel(times[id]);
	// The typical S&P 500 company (190 to 1), for the closing line.
	const typicalClock = dataClock(190);
	const yearLabel = (y) => (y < 0 ? `${-y} BCE` : `${y}`);

	let history = $state.raw(null);
	let productivity = $state.raw(null);
	let profits = $state.raw(null);
	let necessities = $state.raw(null);

	onMount(async () => {
		[data, history, productivity, profits, necessities] = await Promise.all([
			loadCompanies(),
			loadHistory(),
			loadProductivity(),
			loadProfits(),
			loadNecessities()
		]);
	});
</script>

<svelte:head>
	<title>The CEO Pay Gap</title>
</svelte:head>

<SkyBackground {sections} {times} />
<ShiftBar {sections} {times} />

<main>
	<!-- Clock in -->
	<section id="hook" class="wall">
		<PunchClock data={data ?? []} company={shiftCompany} onpick={(c) => (shiftTicker = c.ticker)} />
	</section>

	<!-- Rising insight 1 -->
	{#if clock}
		<ChapterBreak
			time={clock.time}
			day={clock.day}
			tag="Timeline"
			sentence={clock.day === 1
				? `Only ${durationLabel(clock.workMinutes)} into the day, ${possessive(shiftName)} CEO has already earned what the median worker makes in a year. So how long would that worker need to earn the CEO's yearly pay?`
				: `By ${clock.time} on day ${clock.day}, ${possessive(shiftName)} CEO has already earned what the median worker makes in a year. So how long would that worker need to earn the CEO's yearly pay?`} />
	{/if}

	<section id="timeline" class="sheet wide">
		<p class="kicker stamp">{stamp('timeline')} · Timeline</p>
		<h2>How long would a worker need to earn the CEO's yearly pay?</h2>
		<p>
			A ratio of <strong>190 to 1</strong> means the <span class="worker">median worker</span> needs
			<strong>190 years</strong>. Count back from 2021 to find the year they would have had to start. Scroll, and the
			timeline zooms out.
		</p>
		<!-- The time card: punched holes down the left edge, IN and OUT stamps at the ends. -->
		<div class="timecard">
			<p class="punch-stamp mono">IN · {yearLabel(-4454)}</p>
			{#if data}
				<TimelineStory {data} />
			{:else}
				<Placeholder label="Loading timeline…" height={300} />
			{/if}
			<p class="punch-stamp out mono">OUT · 2021</p>
		</div>
	</section>

	<!-- Rising insight 2: real history, right after the imagined time of the timeline. -->
	<ChapterBreak
		time="10:00 AM"
		tag="History"
		sentence="An hour into the shift, the question is no longer just how big the gap is, but how it got this way.">
		<PayGap company={shiftCompany} name={shiftName} minutes={60} />
	</ChapterBreak>

	<section id="history" class="sheet">
		<p class="kicker stamp">{stamp('history')} · History since 1965</p>
		<h2>How did the gap get this big?</h2>
		<p>
			In 1965, CEOs at big U.S. companies made about <strong>21 times</strong> what a typical worker made. By 2021,
			<strong>408 times</strong>. Union membership fell from <span class="worker">28% to 10%</span>. Hover a year to see
			both.
		</p>
		{#if history}
			<PayHistory {history} />
		{/if}
		<details class="about">
			<summary>About this data</summary>
			<p>
				Two lines moving in opposite directions don't prove one caused the other, but a union is one of the few ways
				workers can push back on pay.
			</p>
			<p>
				These numbers come from the Economic Policy Institute, which studies the 350 largest U.S. companies and counts
				stock when the CEO cashes it in. That's why its 2021 ratio (408 to 1) is higher than the 190 to 1 at the
				typical S&amp;P 500 company in the rest of this page.
			</p>
		</details>
	</section>

	<!-- Rising insight 3 -->
	<ChapterBreak
		time="11:30 AM"
		tag="Sectors"
		sentence="As the morning goes on, zoom out from one company. How does the gap differ across entire industries?" />

	<section id="sectors" class="sheet wide clipping" style:--tilt="-0.6deg">
		<p class="kicker stamp">{stamp('sectors')} · Sectors</p>
		<h2>Which sectors have the biggest gaps?</h2>
		<p>
			A <strong>sector</strong> is a group of similar businesses, like banks or grocery chains. The
			<strong>bars</strong> show each sector's typical pay ratio. The <strong>dots</strong> show every company.
		</p>
		{#if data}
			{@const focus = hoveredSector ?? selectedSector}
			<!-- Bars and dots side by side, so linking and filtering show up next to the bar you touch. -->
			<div class="side-by-side">
				<div class="bars">
					<p class="hint">Hover a sector to highlight its companies. Click a sector to show only it.</p>
					<SectorBars
						{data}
						{order}
						{hoveredSector}
						{selectedSector}
						onhover={(s) => (hoveredSector = s)}
						onselect={(s) => (selectedSector = selectedSector === s ? null : s)}
					/>
					<p class="showing">
						Showing <strong>{filtered.length}</strong> companies in
						<strong>{selectedSector ?? 'all sectors'}</strong> · median pay ratio
						<strong>{ratioLabel(d3.median(filtered, (d) => d.ratio))}</strong>
						{#if selectedSector}
							· <button onclick={() => (selectedSector = null)}>Show all sectors</button>
						{/if}
					</p>
					<p class="sector-examples">
						{#if focus}
							<strong>{focus}</strong> includes {SECTOR_EXAMPLES[focus]}.
						{:else}
							Hover a sector to see what kinds of companies it includes.
						{/if}
					</p>
				</div>
				<div class="dots">
					<p class="hint">Each dot is one company. Hover a dot for its pay details.</p>
					<CompanyStrip data={filtered} {order} {hoveredSector} />
				</div>
			</div>
		{:else}
			<Placeholder label="Loading sectors…" height={300} />
		{/if}
	</section>

	<!-- Rising insight 4 -->
	<ChapterBreak
		time="12:00 PM"
		tag="CEO pay or worker pay?"
		sentence="Before lunch, look inside the gap itself: is it being driven by unusually high CEO pay, unusually low worker pay, or both?" />

	<section id="drivers" class="sheet wide clipping" style:--tilt="0.5deg">
		<p class="kicker stamp">{stamp('drivers')} · CEO pay or worker pay?</p>
		<h2>Is the gap caused by high CEO pay or low worker pay?</h2>
		<p>
			<strong>It can be either.</strong> Amazon's gap comes from its <span class="ceo">CEO's $212.7 million</span>.
			McDonald's CEO is only the <strong>125th-highest paid</strong>; its gap comes from a
			<span class="worker">median worker earning $8,897</span>.
		</p>
		{#if data}
			<!-- Card beside the scatterplot, so clicking a dot updates the card right next to it. -->
			<div class="side-by-side scatter-row">
				<div>
					<p class="hint">
						The card shows how long a CEO takes to earn their median worker's yearly pay. Click any
						dot to switch companies.
					</p>
					<WorkdaysCard company={selectedCompany} />
				</div>
				<div>
					<p class="hint">
						Each dot is one company. Dots above a dashed line have a higher pay ratio than that line.
						Hover a dot for its pay details.
					</p>
					<PayScatter {data} {selectedTicker} onselect={(t) => (selectedTicker = t)} />
				</div>
			</div>
		{:else}
			<Placeholder label="Loading companies…" height={420} />
		{/if}
		{#if data}
			<SlopeChart {data} />
		{/if}
	</section>

	<!-- Rising insight 5 -->
	<ChapterBreak
		time="12:30 PM"
		tag="Poverty line / Basic needs"
		sentence="Lunch break. A paycheck is more than a number, it has to cover food, housing, transportation, and health care.">
		<PayGap company={shiftCompany} name={shiftName} minutes={210} />
	</ChapterBreak>

	<section id="poverty" class="sheet clipping" style:--tilt="-0.4deg">
		<p class="kicker stamp">{stamp('poverty')} · Poverty line</p>
		<h2>At 34 companies, the median worker is paid below the poverty line</h2>
		<p>
			The bars rank these companies by median worker pay. The line marks the 2021 federal poverty guideline for a
			family of four.
		</p>
		{#if data}
			<PovertyCards {data} />
		{/if}
		<h3 class="sub-heading">Does the paycheck cover the basics?</h3>
		<p>
			Housing, food, transportation and health care, next to each person's yearly pay. Pick a company to compare its
			median worker with its CEO.
		</p>
		{#if data && necessities}
			<NecessitiesCard {data} {necessities} />
		{/if}
	</section>

	<!-- Main message -->
	<ChapterBreak
		time="2:00 PM"
		tag="Same industry"
		sentence="Back from lunch, compare companies doing similar work. If they're in the same sector, how different can their pay gaps still be?" />

	<section id="message" class="sheet">
		<p class="kicker stamp">{stamp('message')} · The main point</p>
		<h2>Same sector, different pay gaps</h2>
		<p>
			Each row joins the lowest and highest reported pay ratio in one sector. Select a sector to compare the two
			companies' CEO and median worker pay.
		</p>
		{#if data}
			<SectorRange {data} {order} />
		{/if}
	</section>

	<!-- What could be different: where the money went, then what sharing profits would mean. -->
	<ChapterBreak
		time="4:00 PM"
		tag="Where did the money go?"
		sentence="With one hour left in the shift, ask a bigger question: workers are producing more than ever, so where is that extra value going?" />

	<section id="profits" class="sheet">
		<p class="kicker stamp">{stamp('profits')} · Where did the money go?</p>
		<h2>Workers produce 4× more. Their pay grew 2.4×.</h2>
		<p>
			Until 1973, pay grew as fast as what workers produced. Since then, <strong>most of the extra value has gone to
			owners and profits</strong> (the shaded gap). Hover a year to compare.
		</p>
		{#if productivity}
			<ProductivityPay data={productivity} />
		{/if}
		<p class="source-note">
			Source: Economic Policy Institute, productivity and pay of U.S. workers, 1948–2024.
		</p>

		<h3 class="sub-heading">What if companies shared their profits with workers?</h3>
		<p>
			Pick a company and move the slider to share part of its 2021 profit <strong>equally among every
			employee</strong>. At most companies, even 10% is worth far more per worker than the CEO's
			<strong>entire</strong> paycheck.
		</p>
		{#if profits}
			<ProfitRiver data={profits} />
		{/if}
		<details class="about">
			<summary>About this data</summary>
			<p>
				This is a what-if: profit also pays for investment and goes to shareholders. Profit and employees come from
				each company's 2021 annual report (10-K) to the SEC; for companies whose year ends mid-year, it is the year
				ending in 2022, to match the pay data. Employee counts include part-time workers. We show 43 companies whose
				workers are mostly in the U.S., and left out franchise restaurants and hotels, whose employee counts leave out
				most of the people who work under their name.
			</p>
		</details>
	</section>

	<!-- Solution -->
	<ChapterBreak
		time="5:00 PM"
		tag="Pay receipt"
		sentence="Clock out. Now see what this full shift looks like next to the CEO's compensation — and take your company's numbers with you.">
		<div class="out-card mono" aria-label="Time card: in 9:00 AM, out 5:00 PM">
			<span>{shiftCompany?.company.toUpperCase() ?? 'AMAZON.COM, INC.'}</span>
			<span class="in">IN 9:00 AM</span>
			<span class="out">OUT 5:00 PM</span>
		</div>
		<PayGap company={shiftCompany} name={shiftName} minutes={480} />
	</ChapterBreak>

	<section id="receipt" class="sheet">
		<p class="kicker stamp">{stamp('receipt')} · Your company</p>
		<h2>Your shift's pay receipt</h2>
		<p>
			It starts on the company you clocked in at. Switch companies here if you like, and
			<strong>download it as an image</strong> to share.
		</p>
		{#if data}
			<PayReceipt {data} initial={shiftCompany} />
		{/if}
	</section>

	<ChapterBreak
		time="5:20 PM"
		tag="Take action"
		sentence="The shift is over, but the numbers can still be useful. Here's how workers can turn them into questions, comparisons, and bargaining points." />

	<section id="action" class="sheet">
		<p class="kicker stamp">{stamp('action')} · What you can do</p>
		<h2>Take action</h2>
		<p>
			Since 2018, the Dodd-Frank Act has required public companies to report their CEO-to-worker
			pay ratio, so <strong>any worker can look it up</strong>.
		</p>
		<!-- A checklist on paper. The boxes are for the reader only; nothing is saved. -->
		<ul class="checklist">
			<li>
				<input type="checkbox" id="step-0" />
				<label for="step-0"><strong>Find your company's ratio</strong> in its yearly proxy statement (search "pay ratio" in the company's DEF 14A filing on SEC EDGAR).</label>
			</li>
			<li>
				<input type="checkbox" id="step-1" />
				<label for="step-1"><strong>Compare it to competitors</strong> in the same sector, using the charts above.</label>
			</li>
			<li>
				<input type="checkbox" id="step-2" />
				<label for="step-2"><strong>Prepare with the bargaining kit.</strong> Pick your company on the <a href="#receipt">pay receipt</a>; the kit below it uses the same company. Choose what matters most to your coworkers, price a raise, use the links to check the latest numbers, then print the one-page draft and ask coworkers to sign it.</label>
			</li>
			<li>
				<input type="checkbox" id="step-3" />
				<label for="step-3"><strong>Bring the comparison to the table.</strong> If a competitor pays fairly, a smaller gap is possible.</label>
			</li>
			<li>
				<input type="checkbox" id="step-4" />
				<label for="step-4"><strong>Bargain together.</strong> In 2024, union workers earned about <span class="worker">13% more</span> than similar workers without a union. As union membership fell, the gap grew (see <a href="#history">10:00 AM, History</a>).</label>
			</li>
			<li>
				<input type="checkbox" id="step-5" />
				<label for="step-5"><strong>Ask where the profit goes.</strong> A company's profit is in its annual report (10-K). Divide it by the number of employees to see what even a small share would mean for each worker (see <a href="#profits">the profit river</a>).</label>
			</li>
		</ul>
	</section>

	<!-- Clock out: the last line, on the dusk sky. -->
	<div class="closing">
		<p class="stamp-night mono">{typicalClock.label}</p>
		<p>
			At the typical S&amp;P 500 company, the CEO has already earned the median worker's entire yearly pay
			<strong>before lunch on the second day</strong>.
		</p>
	</div>

	<footer>
		<p>
			<strong>Data:</strong> AFL-CIO Executive Paywatch (Kaggle copy), S&amp;P 500 companies, fiscal
			year 2021.
			{#if data}{data.length} companies loaded.{:else}Loading data…{/if}
			Each company chooses its own "median employee" (sometimes part-time or outside the U.S.), which
			explains some extreme ratios. History (Part 2), productivity and pay, and the union pay
			figure: Economic Policy Institute, State of Working America Data Library, 1948–2024. Company
			profit and employees: each company's 2021 annual report (10-K) on SEC EDGAR. Household spending on basic
			needs: Bureau of Labor Statistics, Consumer Expenditure Survey, 2021.
		</p>
		<p>
			<strong>Made by</strong> Ashle Sanchez, Aisha Ahmed and Kayleen Mukire for CS 1710: Data
			Visualization, Harvard University. ·
			<a href="https://github.com/aisharashidahmed/CS1710-Final_Project">Code on GitHub</a>
		</p>
	</footer>
</main>

<style>
	/* One Shift layout: the page is a column of paper sheets on the sky, with dark full-width
	   chapter breaks between them. Tokens live in src/lib/shift-theme.css. */
	main {
		padding: var(--bar-h) 0 0;
		line-height: 1.55;
	}

	section {
		scroll-margin-top: var(--bar-h);
	}

	/* Clock in: the dark wall, full width. */
	/* Clock in: open sky (the sun is just rising behind the skyline), full width. */
	.wall {
		width: 100vw;
		margin-left: calc(50% - 50vw);
	}

	/* Paper sheets for every chart and document. */
	.sheet {
		position: relative;
		box-sizing: border-box;
		width: min(1100px, calc(100% - 2rem));
		margin: 3.5rem auto;
		padding: clamp(1.25rem, 3.5vw, 3rem);
		background: var(--paper);
		color: var(--ink);
		border-radius: 4px;
		box-shadow: var(--paper-shadow);
	}
	.sheet.wide {
		width: min(1500px, calc(100% - 2rem));
	}

	/* Wide content that used to break out of the old 1200px column now fills its sheet. */
	.sheet :global(.scrolly),
	.side-by-side {
		width: auto;
		margin-left: 0;
	}
	/* Keep the timeline's sticky graphic below the shift bar. */
	#timeline :global(.graphic) {
		top: var(--bar-h);
	}
	@media (min-width: 901px) {
		#timeline :global(.graphic) {
			height: calc(100vh - var(--bar-h));
		}
	}
	/* Let the timeline figure shrink so its chart scrolls sideways inside its own box on phones,
	   instead of widening the whole page. */
	#timeline :global(.graphic > figure) {
		min-width: 0;
	}
	/* Narrow screens: the timeline stays pinned under the shift bar and is always on top. The step
	   cards scroll up from below and slide under it, so text never covers the chart. */
	@media (max-width: 900px) {
		#timeline :global(.graphic) {
			z-index: 3;
			padding-bottom: 0.5rem;
			background: var(--paper);
			box-shadow: 0 6px 10px -6px rgba(20, 24, 33, 0.25);
		}
		#timeline :global(.steps) {
			z-index: 1;
		}
		#timeline :global(.step) {
			background: var(--card);
		}
	}

	/* Magazine spreads: every sheet gets a big chapter number, an accent color taken from the sky
	   of its chapter break, a marker-style headline underline and a drop cap. The accents are
	   decoration only; red and blue still mean CEO and worker. */
	main {
		counter-reset: chapter;
	}
	.sheet {
		counter-increment: chapter;
		--accent: #8a5a00;
	}
	/* Accents avoid red, blue, purple and gray, which the charts use for CEO, worker, company, sector. */
	#history {
		--accent: #06707a;
	}
	#sectors,
	#drivers {
		--accent: #2f6f3e;
	}
	#poverty,
	#profits {
		--accent: #a3411a;
	}
	#message,
	#receipt,
	#action {
		--accent: var(--ink);
	}
	.kicker {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		margin: 0 0 0.6rem;
		padding-bottom: 0.5rem;
		border-bottom: 3px double var(--accent);
		font-size: 0.85rem;
	}
	.kicker::before {
		content: counter(chapter, decimal-leading-zero);
		font-family: var(--font-head);
		font-stretch: 75%;
		font-weight: 800;
		font-size: clamp(2.8rem, 6vw, 4.4rem);
		line-height: 0.8;
		letter-spacing: -0.03em;
		color: var(--accent);
	}
	.sheet h2 {
		font-size: clamp(2rem, 4.2vw, 3.3rem);
		line-height: 1.02;
		max-width: 22ch;
	}
	.sheet h2::after {
		content: '';
		display: block;
		width: 5rem;
		height: 6px;
		margin-top: 0.7rem;
		background: var(--accent);
	}
	.sheet > h2 + p::first-letter {
		float: left;
		margin: 0.08em 0.12em 0 0;
		font-family: var(--font-head);
		font-stretch: 75%;
		font-weight: 800;
		font-size: 3.4em;
		line-height: 0.8;
		color: var(--accent);
	}

	section > p {
		max-width: 46rem;
		font-size: 1.12rem;
	}

	h2 {
		margin: 0 0 0.75rem;
		font-size: clamp(1.7rem, 3.2vw, 2.5rem);
		line-height: 1.1;
	}

	/* "About this data": caveats live here, below the chart, never deleted. */
	.about {
		max-width: 46rem;
		margin-top: 1rem;
		padding-top: 0.6rem;
		border-top: 1px solid var(--hairline);
		font-size: 0.92rem;
		color: var(--ink-muted);
	}
	.about summary {
		cursor: pointer;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		color: var(--ink);
	}
	.about p {
		margin: 0.5rem 0 0;
	}
	summary:focus-visible {
		outline: 2px solid var(--company-dark);
		outline-offset: 2px;
	}

	/* The time card around the timeline: punched holes down the left edge. */
	.timecard {
		position: relative;
		margin-top: 1.5rem;
		padding: 1rem 0 1rem 2.6rem;
		border-top: 2px solid var(--ink);
		border-bottom: 2px solid var(--ink);
	}
	.timecard::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0.55rem;
		width: 14px;
		background: radial-gradient(circle at 50% 50%, #e4e7ed 0 4px, var(--hairline) 4px 5px, transparent 5.5px) 0 0 / 14px 34px repeat-y;
		opacity: 0.9;
	}
	.punch-stamp {
		display: inline-block;
		margin: 0.25rem 0;
		padding: 0.1rem 0.6rem;
		border: 2px solid var(--amber-ink);
		color: var(--amber-ink);
		font-weight: 600;
		letter-spacing: 0.06em;
		transform: rotate(-2deg);
	}
	.punch-stamp.out {
		transform: rotate(1.5deg);
	}

	/* Midday clippings: a slightly rotated paper backing with tape. Only the backing rotates,
	   so the charts stay straight and their hover positions stay correct. */
	.clipping {
		background: transparent;
		box-shadow: none;
		isolation: isolate;
	}
	.clipping::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--paper);
		border-radius: 2px;
		box-shadow: var(--paper-shadow);
		transform: rotate(var(--tilt, 0deg));
	}
	.clipping::after {
		content: '';
		position: absolute;
		top: -14px;
		left: 50%;
		width: 120px;
		height: 28px;
		background: rgba(232, 163, 61, 0.35);
		transform: translateX(-50%) rotate(calc(var(--tilt, 0deg) * -3));
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
	}

	/* Clock-out time card inside the last break. */
	.out-card {
		display: grid;
		gap: 0.35rem;
		margin-top: 0.75rem;
		padding: 0.8rem 1.2rem;
		background: var(--paper);
		color: var(--ink);
		border-radius: 2px;
		font-size: 0.85rem;
		text-align: left;
	}
	.out-card .in,
	.out-card .out {
		justify-self: start;
		padding: 0 0.4rem;
		border: 2px solid var(--amber-ink);
		color: var(--amber-ink);
		font-weight: 600;
		transform: rotate(-2deg);
	}

	/* Take action: a checklist on paper. */
	.checklist {
		display: grid;
		gap: 0;
		margin: 1.25rem 0 0;
		padding: 0;
		list-style: none;
		border-top: 2px solid var(--ink);
	}
	.checklist li {
		display: grid;
		grid-template-columns: 1.6rem 1fr;
		gap: 0.75rem;
		align-items: start;
		padding: 0.85rem 0;
		border-bottom: 1px solid var(--hairline);
	}
	.checklist input {
		width: 1.25rem;
		height: 1.25rem;
		margin: 0.2rem 0 0;
		accent-color: var(--ink);
	}
	.checklist input:checked + label {
		color: var(--ink-muted);
	}
	.checklist a {
		color: var(--company-dark);
	}

	/* The last line, on the dusk sky. */
	.closing {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		padding: 5rem max(16px, env(safe-area-inset-right, 0px)) 3rem max(16px, env(safe-area-inset-left, 0px));
		color: var(--on-night);
		text-align: center;
	}
	.closing p:last-child {
		max-width: 40rem;
		margin: 0;
		font-family: var(--font-head);
		font-stretch: 88%;
		font-weight: 800;
		font-size: clamp(1.6rem, 3.6vw, 2.6rem);
		line-height: 1.15;
		text-wrap: balance;
	}
	.stamp-night {
		margin: 0;
		color: var(--amber);
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	footer {
		width: min(1100px, calc(100% - 2rem));
		margin: 0 auto;
		padding: 1rem 0 3rem;
		font-size: 0.85rem;
		color: var(--on-night);
		text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
	}
	footer a {
		color: inherit;
	}

	.hint {
		margin: 1rem 0 0.25rem;
		font-size: 0.85rem;
		color: var(--ink-muted);
	}

	/* Wide screens: bars and dots side by side. */
	.side-by-side {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr);
		gap: 2.5rem;
		align-items: start;
	}

	.scatter-row {
		grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr);
	}

	.sector-examples {
		min-height: 3em;
		color: var(--ink-muted);
	}

	@media (max-width: 1000px) {
		.side-by-side {
			display: block;
		}

		.bars {
			max-width: 640px;
		}
	}

	.showing {
		margin-top: 2rem;
		padding: 0.5rem 0.75rem;
		border-left: 3px solid var(--sector-dark);
		background: var(--card);
	}

	.sub-heading {
		margin: 2.5rem 0 0.5rem;
		font-size: clamp(1.3rem, 2.2vw, 1.7rem);
	}

	.source-note {
		margin-top: 0.75rem;
		font-size: 0.9rem;
		color: var(--ink-muted);
	}

	@media (max-width: 640px) {
		.sheet {
			width: calc(100% - 1rem);
			margin: 2rem auto;
		}
		.timecard {
			padding-left: 1.8rem;
		}
		.timecard::before {
			left: 0.2rem;
		}
	}
</style>
