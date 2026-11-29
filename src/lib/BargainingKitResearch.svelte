<script>
	import { researchLinks, DATA_YEAR } from '#lib/BargainingKitMath.js';

	// Part 4: where to check the company's current numbers, and the questions to ask.
	// Which links are prefilled and which fall back is explained in researchLinks().
	let { company, questions } = $props();

	let links = $derived(researchLinks(company));
	let copied = $state('');

	async function copy(text) {
		try {
			await navigator.clipboard.writeText(text);
			copied = text;
		} catch {
			copied = '';
		}
	}
	$effect(() => {
		company;
		copied = '';
	});
</script>

<p>
	Our numbers are from fiscal year {DATA_YEAR}. Before bargaining, check the latest figures in the company's own
	filings and public records. Each link opens in a new tab.
</p>
<ul class="links">
	{#each links as l (l.id)}
		<li id="kit-link-{l.id}">
			<a href={l.href} target="_blank" rel="noopener noreferrer">{l.title}<span class="sr-only"> (opens in a new tab)</span></a>
			<span class="what">{l.what}</span>
			{#if !l.prefilled}
				<span class="search-for">
					Search for: <strong>{l.searchFor}</strong>
					<button type="button" onclick={() => copy(l.searchFor)} aria-label="Copy {l.searchFor}">Copy</button>
					<span class="copied" role="status">{copied === l.searchFor ? 'Copied' : ''}</span>
				</span>
			{/if}
		</li>
	{/each}
</ul>

<h4>Questions to ask</h4>
<ol class="questions">
	{#each questions as q}<li>{q}</li>{/each}
</ol>

<style>
	.links {
		list-style: none;
		padding: 0;
		margin: 0.5rem 0 1rem;
		display: grid;
		gap: 0.6rem;
	}
	.links li {
		padding: 0.6rem 0.8rem;
		background: var(--card);
		border-radius: 6px;
	}
	.links a {
		display: block;
		font-weight: 700;
		color: var(--company-dark);
	}
	.links a:focus-visible {
		outline: 3px solid var(--company-dark);
		outline-offset: 2px;
	}
	.what {
		display: block;
		font-size: 0.9rem;
		color: #444;
	}
	.search-for {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.3rem;
		font-size: 0.9rem;
	}
	.copied {
		color: var(--company-dark);
		font-weight: 600;
	}
	h4 {
		margin: 1rem 0 0.3rem;
		font-size: 1rem;
	}
	.questions {
		margin: 0;
		padding-left: 1.4rem;
	}
	.questions li {
		margin-bottom: 0.35rem;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
