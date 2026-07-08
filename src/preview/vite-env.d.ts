/**
 * Ambient typing for Vite's `?url` import suffix, used by
 * `renderPreview.ts` to get a bundler-stable URL for the pdf.js worker
 * script (see the comment there and AGENTS.md's "Carry-forward flags").
 * `tsc` doesn't know about Vite's import-suffix conventions on its own, so
 * this tells it the default export of any `*?url` module is a string.
 */
declare module '*?url' {
  const src: string;
  export default src;
}
