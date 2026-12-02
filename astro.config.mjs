// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkToc from './src/plugins/remark-toc.mjs';

// https://astro.build/config
export default defineConfig({
	site: "https://nafmo.dev",
	markdown: {
		// 目次を remark プラグインで本文に挿入するため unified を使う
		processor: unified({
			remarkPlugins: [remarkToc],
		}),
	},
});
