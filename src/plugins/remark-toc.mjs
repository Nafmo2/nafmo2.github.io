import Slugger from "github-slugger";

const DEFAULT_TOC_DEPTH = 2;

function escapeHtml(value) {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

/**
 * 見出し ID の生成元になるテキストを取り出す。
 * Astro の rehype-heading-ids と同じ結果になるよう、インラインコードや
 * 生の HTML タグの扱いを合わせている。
 */
function headingText(node) {
	let text = "";

	for (const child of node.children ?? []) {
		if (child.type === "text") {
			text += child.value.replace(/\{/g, "${");
		} else if (child.type === "inlineCode" || child.type === "code") {
			text += child.value;
		} else if (child.type === "html") {
			if (!/^\n?<.*>\n?$/.test(child.value)) {
				text += child.value.replace(/\{/g, "${");
			}
		} else if (child.children) {
			text += headingText(child);
		}
	}

	return text;
}

function collectHeadings(node, headings) {
	if (node.type === "heading") {
		headings.push(node);
	}

	for (const child of node.children ?? []) {
		collectHeadings(child, headings);
	}
}

/**
 * 見出しの並びを、深さに応じた入れ子構造に変換する。
 * 見出しレベルが飛んだ場合（h2 の次が h4 など）は、直前の見出しの子として扱う。
 */
function buildTocTree(entries) {
	const root = { depth: 1, children: [] };
	const stack = [root];

	for (const entry of entries) {
		while (stack.length > 1 && entry.depth <= stack[stack.length - 1].depth) {
			stack.pop();
		}

		const node = { ...entry, children: [] };
		stack[stack.length - 1].children.push(node);
		stack.push(node);
	}

	return root.children;
}

function renderTocTree(nodes) {
	const items = nodes.map(({ text, id, children }) => {
		const link = `<a href="#${escapeHtml(id)}">${escapeHtml(text)}</a>`;

		if (children.length === 0) {
			return `<li class="site-post-toc-item">${link}</li>`;
		}

		return [
			'<li class="site-post-toc-item">',
			link,
			renderTocTree(children),
			"</li>",
		].join("\n");
	});

	return ['<ul class="site-post-toc-list">', ...items, "</ul>"].join("\n");
}

/**
 * frontmatter の toc / tocDepth に従って、最初の h2 の直前に目次を挿入する。
 * 目次は記事の見出しから生成し、見出しの id も同じ slugger で確定させる。
 */
export default function remarkToc() {
	return (tree, file) => {
		const frontmatter = file.data.astro?.frontmatter ?? {};
		if (frontmatter.toc !== true) return;

		const tocDepth =
			typeof frontmatter.tocDepth === "number" &&
			Number.isFinite(frontmatter.tocDepth)
				? Math.floor(frontmatter.tocDepth)
				: DEFAULT_TOC_DEPTH;

		const headings = [];
		collectHeadings(tree, headings);

		const slugger = new Slugger();
		const entries = [];

		for (const heading of headings) {
			const text = headingText(heading);
			const existingId = heading.data?.hProperties?.id;
			const id =
				typeof existingId === "string" ? existingId : slugger.slug(text);

			if (typeof existingId !== "string") {
				heading.data = {
					...heading.data,
					hProperties: { ...heading.data?.hProperties, id },
				};
			}

			if (heading.depth >= 2 && heading.depth <= tocDepth) {
				entries.push({ depth: heading.depth, text, id });
			}
		}

		if (entries.length === 0) return;

		const firstH2 = tree.children.findIndex(
			(child) => child.type === "heading" && child.depth === 2,
		);
		if (firstH2 === -1) return;

		const tocTree = buildTocTree(entries);

		tree.children.splice(firstH2, 0, {
			type: "html",
			value: [
				'<nav class="site-post-toc" aria-labelledby="site-post-toc-title">',
				'<p class="site-post-toc-title" id="site-post-toc-title">目次</p>',
				renderTocTree(tocTree),
				"</nav>",
			].join("\n"),
		});
	};
}
