#!/usr/bin/env node
/**
 * Reporte de consumo de tokens del bot de Telegram (canal Telegram → DSH headless).
 *
 * Uso:
 *   node scripts/telegram-bot/usage.mjs                 # últimos 30 días
 *   node scripts/telegram-bot/usage.mjs --days 7
 *   node scripts/telegram-bot/usage.mjs --json
 *   node scripts/telegram-bot/usage.mjs --file /ruta/usage.jsonl
 *
 * Lee ~/.ouroboros/usage.jsonl (una línea por mensaje, la escribe bot.mjs).
 * Si existe ~/.ouroboros/prices.json, calcula un costo estimado.
 * Los tokens son exactos; el costo real depende del plan de tu proveedor.
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);

function option(name, fallback) {
	const index = args.indexOf(name);
	return index >= 0 && args[index + 1] !== undefined ? args[index + 1] : fallback;
}

const days = Math.max(1, Number(option('--days', '30')) || 30);
const file = option(
	'--file',
	process.env.USAGE_FILE || join(homedir(), '.ouroboros', 'usage.jsonl')
);
const asJson = args.includes('--json');
const timeZone = 'America/Mexico_City';

if (!existsSync(file)) {
	console.error(`No hay registro de uso en ${file}`);
	console.error('Se crea con el primer mensaje que reciba el bot.');
	process.exit(1);
}

const records = readFileSync(file, 'utf8')
	.split('\n')
	.filter(Boolean)
	.map((line) => {
		try {
			return JSON.parse(line);
		} catch {
			return null;
		}
	})
	.filter(Boolean)
	.filter((record) => Date.parse(record.ts) >= Date.now() - days * 86_400_000);

const zero = () => ({
	messages: 0,
	input: 0,
	cacheRead: 0,
	cacheWrite: 0,
	output: 0,
	total: 0,
	durationMs: 0
});

function add(acc, record) {
	acc.messages += 1;
	acc.input += Number(record.input ?? 0);
	acc.cacheRead += Number(record.cacheRead ?? 0);
	acc.cacheWrite += Number(record.cacheWrite ?? 0);
	acc.output += Number(record.output ?? 0);
	acc.total += Number(record.total ?? 0);
	acc.durationMs += Number(record.durationMs ?? 0);
	return acc;
}

const totals = records.reduce(add, zero());
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const dayFor = new Intl.DateTimeFormat('en-CA', { timeZone });
const byDay = new Map();
const byChat = new Map();
for (const record of records) {
	const day = dayFor.format(new Date(record.ts));
	if (!byDay.has(day)) byDay.set(day, zero());
	add(byDay.get(day), record);
	const chat = String(record.chatId ?? 'desconocido');
	if (!byChat.has(chat)) byChat.set(chat, zero());
	add(byChat.get(chat), record);
}

const pricesFile = join(dirname(file), 'prices.json');
let cost = null;
let currency = 'USD';
if (existsSync(pricesFile)) {
	try {
		const prices = JSON.parse(readFileSync(pricesFile, 'utf8'));
		const perMillion = prices.perMillion ?? {};
		currency = prices.currency ?? 'USD';
		const rate = (name) => Number(perMillion[name] ?? 0);
		cost =
			(totals.input / 1_000_000) * rate('input') +
			(totals.cacheRead / 1_000_000) * rate('cacheRead') +
			(totals.cacheWrite / 1_000_000) * rate('cacheWrite') +
			(totals.output / 1_000_000) * rate('output');
	} catch {
		cost = null;
	}
}

function formatTokens(value) {
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
	if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
	return String(Math.round(value));
}

const report = {
	periodDays: days,
	file,
	timeZone,
	messages: totals.messages,
	tokens: {
		input: totals.input,
		cacheRead: totals.cacheRead,
		cacheWrite: totals.cacheWrite,
		output: totals.output,
		total: totals.total
	},
	averageTokensPerMessage: totals.messages === 0 ? 0 : Math.round(totals.total / totals.messages),
	averageSecondsPerMessage:
		totals.messages === 0 ? 0 : Number((totals.durationMs / totals.messages / 1000).toFixed(1)),
	estimatedCost: cost === null ? null : { currency, amount: Number(cost.toFixed(4)) },
	byDay: [...byDay.entries()]
		.sort(([a], [b]) => b.localeCompare(a))
		.map(([day, value]) => ({ day, ...value })),
	byChat: [...byChat.entries()]
		.sort(([, a], [, b]) => b.total - a.total)
		.map(([chatId, value]) => ({ chatId, ...value }))
};

if (asJson) {
	console.log(JSON.stringify(report, null, 2));
	process.exit(0);
}

if (totals.messages === 0) {
	console.log(`Sin mensajes medidos en los últimos ${days} días.`);
	process.exit(0);
}

const lines = [
	`Periodo: últimos ${days} días · ${plural(totals.messages, 'mensaje', 'mensajes')}`,
	`Tokens: ${formatTokens(totals.input)} entrada · ${formatTokens(totals.cacheRead)} caché · ${formatTokens(totals.cacheWrite)} escritura · ${formatTokens(totals.output)} salida · ${formatTokens(totals.total)} total`,
	`Promedio: ${formatTokens(report.averageTokensPerMessage)} tokens/mensaje · ${report.averageSecondsPerMessage} s`,
	cost === null
		? 'Costo estimado: sin prices.json (copia scripts/telegram-bot/prices.example.json a ~/.ouroboros/prices.json)'
		: `Costo estimado: ${currency} ${cost.toFixed(4)} (según prices.json; el cobro real lo define tu proveedor)`,
	'',
	'Por día:',
	...report.byDay.map(
		(day) =>
			`  ${day.day}  ${String(day.messages).padStart(3)} ${day.messages === 1 ? 'mensaje ' : 'mensajes'}  ${formatTokens(day.input).padStart(7)} entrada  ${formatTokens(day.cacheRead).padStart(7)} caché  ${formatTokens(day.output).padStart(7)} salida`
	),
	'',
	'Por chat:',
	...report.byChat.map(
		(chat) =>
			`  ${chat.chatId.padEnd(16)} ${String(chat.messages).padStart(3)} ${chat.messages === 1 ? 'mensaje ' : 'mensajes'}  ${formatTokens(chat.total).padStart(7)} tokens`
	)
];

console.log(lines.join('\n'));
