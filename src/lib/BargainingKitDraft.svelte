<script>
	import { onMount } from 'svelte';
	import { buildDraft, draftPlainText, FINE_PRINT, SIGN_LINES } from '#lib/BargainingKitMath.js';

	// Part 5: a one-page draft proposal. The reader writes "why this matters" in their own
	// words; we never generate it. Nothing typed here is stored, sent or put in the URL.
	let { company, summary, outcome, priority, raiseText, questions } = $props();

	const id = $props.id();
	let preparedBy = $state('');
	let why = $state('');
	let date = $state('');
	let status = $state('');

	// Today's date is set in the browser (the page itself is pre-rendered at build time).
	onMount(() => {
		date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
	});

	let draft = $derived(
		buildDraft({ company, summary, outcome, priority, raiseText, preparedBy, why, questions, date })
	);
	let ready = $derived(why.trim().length > 0);

	// Print only the draft: a copy of it is moved to the end of <body>, and while printing
	// everything else is hidden (see the @media print rules below).
	function portal(node) {
		document.body.appendChild(node);
		return { destroy: () => node.remove() };
	}
	function print() {
		const html = document.documentElement;
		html.classList.add('kit-printing');
		const done = () => html.classList.remove('kit-printing');
		window.addEventListener('afterprint', done, { once: true });
		window.print();
		// Most browsers block on print(); remove the class right away in case afterprint never fires.
		setTimeout(done, 1000);
	}

	async function copyText() {
		const text = draftPlainText(draft);
		try {
			await navigator.clipboard.writeText(text);
			status = 'Copied. Paste it into an email or a document.';
		} catch {
			status = 'Your browser blocked copying. Use Print / Save as PDF instead.';
		}
	}
	$effect(() => {
		draft;
		status = '';
	});
</script>

{#snippet doc()}
	<header>
		<p class="kind">Petition</p>
		<h4>{draft.title}</h4>
		<p class="meta">{draft.meta.join(' · ')}</p>
	</header>
	<h5>The numbers</h5>
	<dl class="numbers">
		{#each draft.numbers as [k, v], i}
			<dt>{k}</dt>
			<dd class:ceo={i === 0} class:worker={i === 1} class:company={i === 2}>{v}</dd>
		{/each}
	</dl>
	<h5>Our priority</h5>
	<p>{draft.priority}</p>
	<h5>Why it matters to us</h5>
	<p class:empty={!draft.why}>{draft.why || 'Write one experience in your own words in the form.'}</p>
	<h5>Our proposal</h5>
	<p>{draft.proposal}</p>
	<h5>Questions for our representative</h5>
	<ol>
		{#each draft.questions as q}<li>{q}</li>{/each}
	</ol>
	<h5>Signed by coworkers</h5>
	<div class="signs">
		<span>Name</span><span>Signature</span>
		{#each { length: SIGN_LINES } as _}<span class="line"></span><span class="line"></span>{/each}
	</div>
	<ul class="fine">
		{#each FINE_PRINT as f}<li>{f}</li>{/each}
	</ul>
{/snippet}

<div class="two-col">
	<form class="form" onsubmit={(e) => e.preventDefault()}>
		<label for="{id}-by">Prepared by / unit <span class="opt">(optional)</span></label>
		<input id="{id}-by" type="text" bind:value={preparedBy} autocomplete="off" placeholder="e.g. Local 123, night shift" />

		<label for="{id}-why">Why this matters to us <span class="req">(required)</span></label>
		<p class="help" id="{id}-why-help">
			Write one experience in your own words: a bill you could not pay, a shift that changed at the last minute, a
			coworker who left. A real story persuades more than numbers alone.
		</p>
		<textarea id="{id}-why" rows="6" bind:value={why} required aria-describedby="{id}-why-help {id}-privacy"></textarea>

		<p class="privacy" id="{id}-privacy">
			What you type stays in your browser. It is not saved, sent anywhere or put in the page address.
		</p>

		<div class="buttons">
			<button type="button" onclick={print} disabled={!ready}>Print / Save as PDF</button>
			<button type="button" onclick={copyText} disabled={!ready}>Copy as text</button>
		</div>
		<p class="status" role="status">
			{#if !ready}Write why this matters to you to print or copy the draft.{:else}{status}{/if}
		</p>
	</form>

	<article class="draft" aria-label="Preview of the draft proposal">
		{@render doc()}
	</article>
</div>

<!-- Print-only copy of the draft (hidden on screen). -->
<div class="kit-print-root draft" use:portal aria-hidden="true">
	{@render doc()}
</div>

<style>
	.two-col {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
		gap: 1.5rem;
		align-items: start;
	}
	@media (max-width: 640px) {
		.two-col {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.form label {
		display: block;
		margin-top: 0.8rem;
		font-weight: 700;
	}
	.opt,
	.req {
		font-weight: 400;
		color: #666;
		font-size: 0.9rem;
	}
	.help,
	.privacy {
		margin: 0.2rem 0 0.4rem;
		font-size: 0.9rem;
		color: #555;
	}
	input,
	textarea {
		box-sizing: border-box;
		width: 100%;
		padding: 0.45rem 0.6rem;
		border: 1px solid #bbb;
		border-radius: 4px;
		background: var(--bg);
		font: inherit;
		font-size: 1rem;
	}
	input:focus-visible,
	textarea:focus-visible {
		outline: 3px solid var(--company-dark);
		outline-offset: 1px;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.8rem;
	}
	.buttons button {
		padding: 0.5rem 1rem;
		font-size: 0.95rem;
		background: var(--sector-dark);
		border-color: var(--sector-dark);
		color: #fff;
	}
	.buttons button:hover {
		background: #000;
	}
	.buttons button:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	button:focus-visible {
		outline: 3px solid var(--company-dark);
		outline-offset: 2px;
	}
	.status {
		min-height: 1.4em;
		font-size: 0.9rem;
		color: #555;
	}

	/* The draft page, on screen and on paper. */
	/* A petition on paper: a heavy header rule, a typewriter heading, big signature lines. */
	.draft {
		padding: 1.4rem 1.6rem;
		background: var(--paper, #fff);
		border: 1px solid var(--hairline, #ddd);
		box-shadow: 0 3px 10px rgba(0, 0, 0, 0.12);
		font-size: 0.9rem;
		line-height: 1.4;
	}
	.draft :global(header) {
		padding-bottom: 0.6rem;
		border-bottom: 3px double var(--ink, #222);
	}
	.draft :global(.kind) {
		margin: 0 0 0.2rem;
		font-family: var(--font-mono, monospace);
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: var(--ink-muted, #555);
	}
	.draft :global(h4) {
		margin: 0;
		font-family: var(--font-mono, monospace);
		font-weight: 600;
		font-size: 1.15rem;
	}
	.draft :global(h5) {
		margin: 0.8rem 0 0.2rem;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #555;
	}
	.draft :global(p) {
		margin: 0;
	}
	.draft :global(.meta) {
		color: #555;
	}
	.draft :global(.empty) {
		color: #888;
		font-style: italic;
	}
	.draft :global(.numbers) {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.1rem 1rem;
		margin: 0;
	}
	.draft :global(dt) {
		color: #444;
	}
	.draft :global(dd) {
		margin: 0;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.draft :global(dd.company) {
		color: var(--company-dark);
	}
	.draft :global(ol) {
		margin: 0;
		padding-left: 1.3rem;
	}
	.draft :global(.signs) {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0 1.5rem;
		font-size: 0.8rem;
		color: #555;
	}
	.draft :global(.signs .line) {
		height: 2.3rem;
		border-bottom: 1px solid #555;
	}
	.draft :global(.fine) {
		margin: 0.8rem 0 0;
		padding-left: 1rem;
		font-size: 0.72rem;
		color: #555;
	}

	.kit-print-root {
		display: none;
	}
	@media print {
		:global(html.kit-printing body > *:not(.kit-print-root)) {
			display: none !important;
		}
		:global(html.kit-printing body) {
			background: none;
		}
		:global(html.kit-printing .kit-print-root) {
			display: block;
			padding: 0;
			background: none;
			box-shadow: none;
			font-size: 10pt;
			line-height: 1.3;
			color: #000;
		}
		:global(html.kit-printing .kit-print-root .signs .line) {
			height: 0.3in;
		}
	}
</style>
