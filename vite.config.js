import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* What a posted link shows. Sites that preview links need a full address, so give the build one: SITE_URL=https://example.com/modeler/ npm run build */
const preview = { name: 'link-preview', transformIndexHtml(html) {
  const site = process.env.SITE_URL ? process.env.SITE_URL.replace(/\/*$/, '/') : '', text = k => /<title>(.*?)<\/title>/.exec(html) && (k === 'title' ? /<title>(.*?)<\/title>/ : /name="description" content="(.*?)"/).exec(html)[1], tag = (property, content) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' });
  return [tag('og:type', 'website'), tag('og:site_name', 'Factorio Modeler'), tag('og:title', text('title')), tag('og:description', text('description')), ...(site ? [tag('og:url', site)] : []), tag('og:image', site + 'share.png'), tag('og:image:width', '1200'), tag('og:image:height', '630'), tag('og:image:alt', 'A small factory drawn as linked machines, with the machines and rates each step needs'), { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' }];
} };

/* Text tiles instead of Wube's art, also on a computer that has the sheet: NO_ICONS=1 npm run build, or the same with deploy */
const plain = { name: 'no-icons', enforce: 'pre', transform(code, id) { if (process.env.NO_ICONS && /\/src\/icons\.js$/.test(id)) return { code: code.replaceAll('./generated/', './no-icons/'), map: null }; } };

/* "build" makes the website in dist/, which works from the top of a domain or from any folder. "offline" makes one self-contained page that opens by double-clicking. */
export default defineConfig(({ mode }) => mode === 'offline' ? { plugins: [viteSingleFile()], publicDir: false, build: { outDir: 'offline' } } : { base: './', plugins: [plain, preview] });
