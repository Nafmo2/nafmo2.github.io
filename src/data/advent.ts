import adventCsv from "./advent2026.csv?raw";

export interface AdventEntry {
	/** 12月の日（1〜25） */
	day: number;
	author: string;
	comment: string;
	title: string;
	url: string;
}

interface CsvRow {
	cells: string[];
	/** 1 始まりの行番号（警告用） */
	line: number;
}

const HEADER = ["day", "author", "comment", "title", "url"];

/**
 * ダブルクォートで囲まれた項目（カンマや改行を含められる）に対応した
 * 最小限の CSV 読み込み処理。項目内の "" は " として扱う。
 */
function parseCsv(text: string): CsvRow[] {
	const rows: CsvRow[] = [];
	let cells: string[] = [];
	let field = "";
	let inQuotes = false;
	let line = 1;
	let rowLine = 1;

	for (let i = 0; i < text.length; i += 1) {
		const char = text[i];

		if (inQuotes) {
			if (char === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i += 1;
				} else {
					inQuotes = false;
				}
			} else {
				if (char === "\n") line += 1;
				field += char;
			}
			continue;
		}

		if (char === '"') {
			inQuotes = true;
			continue;
		}

		if (char === ",") {
			cells.push(field);
			field = "";
			continue;
		}

		if (char === "\r") continue;

		if (char === "\n") {
			cells.push(field);
			rows.push({ cells, line: rowLine });
			cells = [];
			field = "";
			line += 1;
			rowLine = line;
			continue;
		}

		field += char;
	}

	if (inQuotes) {
		console.warn(
			`[advent] advent2026.csv ${rowLine}行目: ダブルクォートが閉じられていません。この行以降を無視します。`,
		);
		return rows;
	}

	if (field !== "" || cells.length > 0) {
		cells.push(field);
		rows.push({ cells, line: rowLine });
	}

	return rows;
}

function loadEntries(): AdventEntry[] {
	const rows = parseCsv(adventCsv.replace(/^\uFEFF/, ""));
	const header = rows.shift();

	if (
		!header ||
		header.cells.length !== HEADER.length ||
		header.cells.some((cell, index) => cell.trim() !== HEADER[index])
	) {
		console.warn(
			"[advent] advent2026.csv のヘッダー行が想定と異なります（day,author,comment,title,url）。",
		);
	}

	const entries: AdventEntry[] = [];
	const seen = new Set<number>();

	for (const row of rows) {
		if (row.cells.every((cell) => cell.trim() === "")) continue;

		if (row.cells.length !== HEADER.length) {
			console.warn(
				`[advent] advent2026.csv ${row.line}行目: 列数が ${HEADER.length} ではありません（${row.cells.length} 列）。この行を無視します。`,
			);
			continue;
		}

		const [dayText, author, comment, title, url] = row.cells.map((cell) =>
			cell.trim(),
		);
		const day = Number(dayText);

		if (
			!/^\d+$/.test(dayText) ||
			!Number.isInteger(day) ||
			day < 1 ||
			day > 25
		) {
			console.warn(
				`[advent] advent2026.csv ${row.line}行目: day が 1〜25 の数値ではありません（${dayText || "空"}）。この行を無視します。`,
			);
			continue;
		}

		if (!author) {
			console.warn(
				`[advent] advent2026.csv ${row.line}行目: author が空です。この行を無視します。`,
			);
			continue;
		}

		if (seen.has(day)) {
			console.warn(
				`[advent] advent2026.csv ${row.line}行目: day ${day} が重複しています。この行を無視します。`,
			);
			continue;
		}

		seen.add(day);
		entries.push({ day, author, comment, title, url });
	}

	return entries.sort((a, b) => a.day - b.day);
}

let cache: AdventEntry[] | undefined;

/** Advent Calendar 2026 の登録データ（day の昇順） */
export function getAdventEntries(): AdventEntry[] {
	cache ??= loadEntries();
	return cache;
}
