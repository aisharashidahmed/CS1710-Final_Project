// Calculations and rules for the Bargaining Kit (under the pay receipt).
// Pure functions with no Svelte or DOM, so they can be checked with plain Node.
//
// Every ratio in the kit is calculated as CEO pay ÷ median worker pay, the same as the pay
// receipt's headline. Using one formula for "now" and "after the raise" means a $0 raise
// never moves a company. (The reported ratio can differ slightly; see reports/pay-ratio-audit.md.)

import * as d3 from 'd3';

export const DATA_YEAR = 2021;
// 2021 federal poverty guideline for a family of four (same line as `below_poverty`).
export const POVERTY_LINE = 26500;

export const PRIORITIES = [
	{ id: 'wages', label: 'Higher wages' },
	{ id: 'raises', label: 'Regular raises' },
	{ id: 'benefits', label: 'Better benefits' },
	{ id: 'hours', label: 'Predictable hours' }
];

export const RAISE_MODES = {
	dollars: { min: 0, max: 10000, step: 250, start: 2000 },
	percent: { min: 0, max: 20, step: 0.5, start: 5 }
};

const ok = (n) => Number.isFinite(n) && n > 0;
const money = d3.format('$,.0f');
const ratioText = (r) => `${d3.format(',')(Math.round(r))}:1`;
const pct = (p) => `${d3.format(p < 1 ? '.2~f' : p < 10 ? '.1~f' : ',.0f')(p)}%`;

// ---------- Basic formulas ----------

// Pay ratio: CEO pay divided by median worker pay. Null if either is missing.
export function payRatio(ceoPay, workerPay) {
	return ok(ceoPay) && ok(workerPay) ? ceoPay / workerPay : null;
}

// Raise per worker in dollars. Percent mode takes a share of the median worker's pay.
export function raiseDollars(mode, amount, workerPay) {
	if (!Number.isFinite(amount) || amount < 0) return 0;
	return mode === 'percent' ? (workerPay * amount) / 100 : amount;
}

// New median pay = old median pay + raise.
export function newWorkerPay(workerPay, raise) {
	return workerPay + raise;
}

// Cost of giving every employee the same raise = raise × employees.
export function raiseCost(raise, employees) {
	return ok(employees) ? raise * employees : null;
}

// Cost as a percent of the year's net income (profit). Null if the company lost money.
export function shareOfProfit(cost, netIncome) {
	return cost != null && ok(netIncome) ? (cost / netIncome) * 100 : null;
}

// ---------- Sector comparison ----------

// Companies in the same sector, each with its calculated ratio, sorted from smallest gap to largest.
export function sectorPeers(data, company) {
	if (!company) return [];
	return data
		.filter((d) => d.sector === company.sector)
		.map((d) => ({ ...d, ratio: payRatio(d.ceoPay, d.workerPay) ?? d.ratio }))
		.sort((a, b) => d3.ascending(a.ratio, b.ratio));
}

// Position in the sector, counting from the largest gap: #1 = the largest gap.
// `ratio` is the selected company's ratio; every other company keeps its own.
export function sectorRank(peers, ticker, ratio) {
	const others = peers.filter((d) => d.ticker !== ticker);
	return 1 + others.filter((d) => d.ratio > ratio).length;
}

// Everything the peer strip and proposal need about the sector.
export function sectorSummary(peers, company) {
	if (!company || !peers.length) return null;
	const self = peers.find((d) => d.ticker === company.ticker);
	const others = peers.filter((d) => d.ticker !== company.ticker);
	const ratio = self.ratio;
	const smaller = others.filter((d) => d.ratio < ratio);
	return {
		count: peers.length,
		ratio,
		median: d3.median(peers, (d) => d.ratio),
		// Number of other companies in the sector with a smaller gap.
		smallerCount: smaller.length,
		// Lowest-ratio company other than the selected one.
		lowest: others[0] ?? null,
		// Up to two companies just below the selected one (closest first).
		nextLower: smaller.slice(-2).reverse(),
		rank: sectorRank(peers, company.ticker, ratio)
	};
}

// ---------- The raise ----------

// All outputs of the raise calculator. `profit` is the company's row in profits.csv, or null.
export function raiseOutcome(company, peers, mode, amount, profit) {
	if (!company || !ok(company.workerPay) || !ok(company.ceoPay)) return null;
	const raise = raiseDollars(mode, amount, company.workerPay);
	const pay = newWorkerPay(company.workerPay, raise);
	const ratio = payRatio(company.ceoPay, pay);
	const before = payRatio(company.ceoPay, company.workerPay);
	const cost = profit ? raiseCost(raise, profit.employees) : null;
	return {
		raise,
		newPay: pay,
		newRatio: ratio,
		rankNow: sectorRank(peers, company.ticker, before),
		rankNew: sectorRank(peers, company.ticker, ratio),
		count: peers.length,
		cost,
		profitShare: profit ? shareOfProfit(cost, profit.netIncome) : null,
		employees: profit?.employees ?? null,
		netIncome: profit?.netIncome ?? null
	};
}

// How the raise reads in a sentence: "$2,000 a year" or "5% (about $1,643 a year at the median)".
export function raiseLabel(mode, amount, raise) {
	if (mode === 'percent') return `${pct(amount)} (about ${money(raise)} a year at the median)`;
	return `${money(raise)} a year`;
}

// ---------- Question bank ----------

// How far apart the CEO pay rank and the ratio rank must be (out of 492) before we say
// one of them drives the gap. About one-fifth of the list.
export const RANK_GAP = 100;

// Questions to ask in bargaining, picked by rules from the company's numbers and the priority.
// Edit the wording here. Returns 4 to 6 strings.
export const PRIORITY_QUESTIONS = {
	wages: [
		'What is the lowest hourly wage in our unit, and how many of us earn it?',
		'Will the company agree to a wage floor that rises with the cost of living?'
	],
	raises: [
		'Can raises be scheduled every year in the contract rather than decided case by case?',
		'Will yearly raises at least match inflation, so our pay does not fall behind?'
	],
	benefits: [
		'How much of the health insurance premium does the company pay now, and how much do we pay?',
		'How many paid sick days and vacation days do we get, and can that grow with years of service?'
	],
	hours: [
		'How far in advance are schedules posted, and can the contract set a minimum notice?',
		'Can the contract guarantee a minimum number of hours a week for workers who want them?'
	]
};

export const ALWAYS_QUESTION =
	'What is the current pay ratio in the latest proxy statement, and how was the median employee chosen?';

export function questionBank({ company, summary, outcome, priority, raiseText }) {
	if (!company || !summary) return [];
	const rules = [];

	// 1. The gap is larger than the sector's typical company.
	if (summary.ratio > summary.median && summary.lowest) {
		rules.push(
			`Why is our gap larger than ${searchName(summary.lowest.company)}'s (${ratioText(summary.lowest.ratio)})?`
		);
	}

	// 2. The median worker is paid below the poverty line.
	if (company.belowPoverty) {
		rules.push(
			`Our median worker earns below the federal poverty line for a family of four. ` +
				`What would a wage floor above ${money(POVERTY_LINE)} cost?`
		);
	}

	// 3. What drives the gap. Rank 1 = highest. A ratio rank much higher (smaller number) than the
	//    CEO pay rank means low worker pay drives the gap; the reverse means high CEO pay does.
	if (company.ceoPayRank - company.ratioRank >= RANK_GAP) {
		rules.push(
			'Our gap comes mainly from low pay at the bottom, not only high pay at the top. ' +
				'What is the plan to raise base pay?'
		);
	} else if (company.ratioRank - company.ceoPayRank >= RANK_GAP) {
		rules.push(
			`Our CEO's pay ranks #${company.ceoPayRank} of 492 in the S&P 500, even though our gap is smaller than most. ` +
				`How is the CEO's pay set, and are our raises tied to the same results?`
		);
	}

	// 4. What the raise would cost, if we have profit data. Otherwise, ask for it.
	if (outcome?.profitShare != null && outcome.raise > 0) {
		rules.push(
			`Sharing a raise of ${raiseText} with every worker would cost ${pct(outcome.profitShare)} ` +
				`of ${DATA_YEAR} profit. Can the company commit to it?`
		);
	} else {
		rules.push(
			'How many people work for the company, and what was its profit last year? Both are in the annual report (10-K).'
		);
	}

	// Priority questions fill the remaining room (at least one), then the question we always ask.
	const room = Math.max(1, 5 - rules.length);
	return [...rules, ...PRIORITY_QUESTIONS[priority].slice(0, room), ALWAYS_QUESTION];
}

// ---------- Draft proposal ----------

// Proposal paragraph for the chosen priority. "____" marks details the rep must decide.
export function proposalText(priority, outcome, raiseText) {
	const hasRaise = outcome && outcome.raise > 0;
	const raise = hasRaise
		? `a raise of ${raiseText} for every worker, which would bring our median pay to ${money(outcome.newPay)}`
		: 'a raise of $____ a year for every worker';
	switch (priority) {
		case 'raises':
			return (
				`We propose ${raise} in the first year of the contract, followed by a raise of at least ____% ` +
				`every year after that, written into the contract and not decided case by case.`
			);
		case 'benefits':
			return (
				`We propose that the company spend ` +
				(hasRaise
					? `${money(outcome.raise)} more a year on each worker, the same as raising our median pay to ${money(outcome.newPay)},`
					: '$____ more a year on each worker')
				+ ` on benefits: ____ (for example, a larger share of health insurance premiums, ____ paid sick days, or a retirement match of ____%).`
			);
		case 'hours':
			return (
				`We propose that schedules be posted at least ____ days in advance, that workers who want them be ` +
				`guaranteed at least ____ hours a week, and that shifts canceled with less than ____ hours' notice be paid. ` +
				`We also propose ${raise}.`
			);
		default:
			return `We propose ${raise}. The lowest-paid workers in our unit should earn at least $____ an hour, starting ____.`;
	}
}

// ---------- Research links ----------

// Our tickers are from 2022. EDGAR's lookup still knows almost all of them; these two it does not.
// Checked against sec.gov on 2026-11-29.
const EDGAR_TICKER = { DISCA: 'WBD', BLL: 'BALL' };

// EDGAR writes class tickers with a dash (BRK.B → BRK-B).
export function edgarTicker(ticker) {
	return (EDGAR_TICKER[ticker] ?? ticker).replace('.', '-');
}

// Short name for search boxes: "Amazon.com, Inc." → "Amazon", "The Walt Disney Company" → "Walt Disney".
export function searchName(name) {
	return name
		.split(',')[0]
		.replace(/^The\s+/i, '')
		.replace(/\.com$/i, '')
		.replace(/\s+(Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.?|plc|Ltd\.?|Limited|N\.V\.|Holdings?)$/i, '')
		.trim();
}

// Research links, all checked in a browser on 2026-11-29.
//   Prefilled: EDGAR company filings by ticker (DEF 14A and 10-K), NLRB case search by name.
//   Fallback:  OSHA establishment search. Its prefilled results URL works, but OSHA puts it behind a
//              "confirm you are human" check, so we link to the plain search page and show the name to type.
//   Not used:  EDGAR full-text search with `entityName=<name>` fills in the box but returns
//              "No results found" unless the name exactly matches EDGAR's own entity label.
export function researchLinks(company) {
	const t = encodeURIComponent(edgarTicker(company.ticker));
	const name = searchName(company.company);
	const edgar = (type) => `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${t}&type=${type}&dateb=&owner=include&count=40`;
	return [
		{
			id: 'proxy',
			title: 'Latest proxy statement (DEF 14A)',
			what: 'The current CEO pay and pay ratio. Open the newest filing and search it for "pay ratio".',
			href: edgar('DEF+14A'),
			prefilled: true
		},
		{
			id: '10k',
			title: 'Annual report (10-K)',
			what: 'Profit ("net income") and the number of employees. Search the newest filing for "employees".',
			href: edgar('10-K'),
			prefilled: true
		},
		{
			id: 'nlrb',
			title: 'NLRB case search',
			what: 'Labor disputes and union elections filed with the National Labor Relations Board.',
			href: `https://www.nlrb.gov/search/case/${encodeURIComponent(name)}`,
			prefilled: true
		},
		{
			id: 'osha',
			title: 'OSHA establishment search',
			what: 'Workplace safety inspections and violations. Type the name into the "Establishment" box.',
			href: 'https://www.osha.gov/ords/imis/establishment.html',
			prefilled: false,
			searchFor: name
		}
	];
}

// Everything the one-page draft shows. Both the on-screen preview and the plain-text copy
// are built from this object, so they always say the same thing.
export const FINE_PRINT = [
	'Each company chooses its own median employee, who is sometimes part-time or outside the U.S.',
	`Data is from fiscal year ${DATA_YEAR}: AFL-CIO Executive Paywatch (Kaggle copy) and SEC 10-K filings. ` +
		'Ratios are CEO pay divided by median worker pay.',
	'This is a starting point for discussion with a union representative, not a legal document.'
];
export const SIGN_LINES = 8;

export function buildDraft({ company, summary, outcome, priority, raiseText, preparedBy, why, questions, date }) {
	const label = PRIORITIES.find((p) => p.id === priority)?.label ?? '';
	return {
		title: `Draft proposal: ${company.company}`,
		meta: [`Fiscal year ${DATA_YEAR} data`, date, preparedBy?.trim() ? `Prepared by ${preparedBy.trim()}` : null].filter(
			Boolean
		),
		numbers: [
			['CEO pay', money(company.ceoPay)],
			['Median worker pay', money(company.workerPay)],
			['Pay ratio', ratioText(summary.ratio)],
			[`${company.sector} median ratio`, ratioText(summary.median)],
			[
				'Lowest ratio in the sector',
				summary.lowest ? `${summary.lowest.company} (${ratioText(summary.lowest.ratio)})` : 'this company'
			]
		],
		priority: label,
		why: why?.trim() ?? '',
		proposal: proposalText(priority, outcome, raiseText),
		questions
	};
}

// Plain-text version of the draft for "Copy as text". Lines stay short enough for email.
export function draftPlainText(d) {
	const rule = '-'.repeat(40);
	const out = [d.title.toUpperCase(), d.meta.join(' · '), rule, 'THE NUMBERS'];
	for (const [k, v] of d.numbers) out.push(`  ${k}: ${v}`);
	out.push('', 'OUR PRIORITY', `  ${d.priority}`);
	out.push('', 'WHY IT MATTERS TO US', `  ${d.why || '____'}`);
	out.push('', 'OUR PROPOSAL', `  ${d.proposal}`);
	out.push('', 'QUESTIONS FOR OUR REPRESENTATIVE');
	d.questions.forEach((q, i) => out.push(`  ${i + 1}. ${q}`));
	out.push('', 'SIGNED BY COWORKERS', '  Name                          Signature');
	for (let i = 0; i < SIGN_LINES; i++) out.push('  ____________________________  ____________________________');
	out.push('', rule);
	for (const f of FINE_PRINT) out.push(`* ${f}`);
	return out.join('\n');
}
