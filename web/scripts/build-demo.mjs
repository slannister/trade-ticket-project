// Bundle the same React page as a portable snapshot for reviewers without Node or Python.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = mkdtempSync(join(tmpdir(), 'portfolio-'));
try {
  const entry = [
    'import { createRoot } from "react-dom/client";',
    'import App from "./app/page";',
    'import "./app/globals.css";',
    'createRoot(document.getElementById("app")).render(<App/>);',
  ].join('\n');
  const cli = process.env.ESBUILD_BIN;
  execFileSync(cli || 'npx', [
    ...(cli ? [] : ['--yes', 'esbuild@0.28.1']), '--bundle', '--minify', '--loader=tsx',
    '--jsx=automatic', '--define:process.env.NEXT_PUBLIC_PORTABLE="1"',
    '--define:process.env.NODE_ENV="production"', '--legal-comments=inline',
    '--outfile=' + join(out, 'app.js'),
  ], { input: entry, stdio: ['pipe', 'inherit', 'inherit'] });
  const css = readFileSync(join(out, 'app.css'), 'utf8');
  const script = readFileSync(join(out, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
  const title = 'TikSwap · 票券體驗';
  const licenses = ['react','react-dom'].map(name => readFileSync('node_modules/' + name + '/LICENSE', 'utf8'));
  mkdirSync('../demo', {recursive:true});
  writeFileSync('../demo/index.html', `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>${title}</title><style>${css}</style></head>
<body><div id="app"></div><noscript>請開啟 JavaScript 以使用互動展示。</noscript>
<!-- ${[...new Set(licenses)].join('\n')} -->
<script>${script}</script></body></html>\n`);
} finally {
  rmSync(out, {recursive:true, force:true});
}
