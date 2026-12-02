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

		const items = entries
			.map(
				({ depth, text, id }) =>
					`<li class="site-post-toc-item site-post-toc-depth-${depth}"><a href="#${escapeHtml(id)}">${escapeHtml(text)}</a></li>`,
			)
			.join("\n");

		tree.children.splice(firstH2, 0, {
			type: "html",
			value: [
				'<nav class="site-post-toc" aria-labelledby="site-post-toc-title">',
				'<p class="site-post-toc-title" id="site-post-toc-title">目次</p>',
				'<ol class="site-post-toc-list">',
				items,
				"</ol>",
				"</nav>",
			].join("\n"),
		});
	};
}
