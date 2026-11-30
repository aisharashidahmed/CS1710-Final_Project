// Time math for the "One Shift" story. Pure functions, so they can be checked with plain Node.
//
// The reader's shift starts at 9:00 AM. A worker's year is 2,080 work hours (52 weeks × 40 hours).
// The CEO earns the median worker's whole year after 2080 / ratio of those hours, where
// ratio = CEO pay ÷ median worker pay (the same ratio the pay receipt uses).
// We add those hours to 9:00 AM in 8-hour workdays (9 to 5). Past 5 PM the count rolls to Day 2, Day 3…

export const YEAR_HOURS = 2080;
export const SHIFT_START = 9 * 60; // minutes after midnight
export const SHIFT_MINUTES = 8 * 60;

// Pay ratio from the dollar figures. Null if either is missing.
export function payRatio(c) {
	return c && c.ceoPay > 0 && c.workerPay > 0 ? c.ceoPay / c.workerPay : null;
}

// Work hours the CEO needs to earn the median worker's year.
export function ceoHoursForWorkerYear(ratio) {
	return YEAR_HOURS / ratio;
}

// The data clock: { day, minutes (after midnight), label, workMinutes } for a pay ratio.
// Minutes are rounded to the nearest whole minute before splitting into days.
// A time that lands exactly on 5:00 PM stays on that day instead of rolling to 9:00 AM next day.
export function dataClock(ratio) {
	if (!(ratio > 0)) return null;
	const workMinutes = Math.round(ceoHoursForWorkerYear(ratio) * 60);
	let day = Math.floor(workMinutes / SHIFT_MINUTES);
	let into = workMinutes % SHIFT_MINUTES;
	if (into === 0 && day > 0) {
		day -= 1;
		into = SHIFT_MINUTES;
	}
	const minutes = SHIFT_START + into;
	return { day: day + 1, minutes, workMinutes, time: clockLabel(minutes), label: dayLabel(day + 1, minutes) };
}

// 557 → "9:17 AM"
export function clockLabel(minutes) {
	const h24 = Math.floor(minutes / 60) % 24;
	const m = minutes % 60;
	const h = h24 % 12 === 0 ? 12 : h24 % 12;
	return `${h}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

// "9:19 AM" on day 1, "Day 2 · 11:57 AM" after that.
export function dayLabel(day, minutes) {
	return day > 1 ? `Day ${day} · ${clockLabel(minutes)}` : clockLabel(minutes);
}

// 19 → "19 minutes"; 711 → "11 hours 51 minutes"
export function durationLabel(totalMinutes) {
	const h = Math.floor(totalMinutes / 60);
	const m = totalMinutes % 60;
	const part = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
	if (h === 0) return part(m, 'minute');
	return m === 0 ? part(h, 'hour') : `${part(h, 'hour')} ${part(m, 'minute')}`;
}

// "12:30 PM" → 750. Used for the fixed chapter times.
export function parseClock(label) {
	const [, h, m, ap] = label.match(/(\d+):(\d+)\s*(AM|PM)/);
	return ((+h % 12) + (ap === 'PM' ? 12 : 0)) * 60 + +m;
}

// Where each section sits on the shift (minutes after midnight). The timeline's time comes from
// the data clock when it lands early on day 1; otherwise it sits at 9:30.
export function sectionTimes(clock) {
	const timeline = clock && clock.day === 1 && clock.minutes < 10 * 60 ? clock.minutes : 9 * 60 + 30;
	return {
		hook: 9 * 60,
		timeline,
		history: 10 * 60,
		sectors: 11 * 60 + 30,
		drivers: 12 * 60,
		poverty: 12 * 60 + 30,
		message: 14 * 60,
		profits: 16 * 60,
		receipt: 17 * 60,
		action: 17 * 60 + 20
	};
}

// "Amazon" → "Amazon's", "McDonald's" → "McDonald's", "Lowe's" → "Lowe's", "Paychex" → "Paychex's"
export function possessive(name) {
	return /'s$/i.test(name) ? name : `${name}'s`;
}
