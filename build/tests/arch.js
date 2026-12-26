/**
 * The Architecture Tools' suites (build/tests/arch/*.js) run as one, against
 * a built copy of the site.
 *
 *   node build/tests/arch.js [--root <site>] [--port 8965] [--only <name>]
 *
 * Each file in build/tests/arch/ is a test of its own: it takes --base (the
 * address the tool folders hang from, here <site>/architecture/) and ends
 * with "N passed, M failed". This serves the site, runs them in turn and adds
 * the figures up. A file that prints no count counts as one failure.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { serve } = require('./serve.js');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const ROOT = path.resolve(opt('--root', path.join(__dirname, '..', '..')));
const PORT = Number(opt('--port', 8965));
const ONLY = opt('--only', '');

const run = (file, base) => new Promise((done) => {
  let out = '';
  const p = spawn(process.execPath, [file, '--base', base], { windowsHide: true });
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ out, code }));
});

(async () => {
  const dir = path.join(__dirname, 'arch');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f !== 'text-common.js' && /^[a-z0-9-]+\.js$/.test(f) && (!ONLY || f === ONLY + '.js')).sort() : [];
  if (!files.length) { console.log('no tests in build/tests/arch/\n0 passed, 1 failed'); process.exit(1); }
  const server = await serve(ROOT, PORT);
  let pass = 0, fail = 0;
  for (const f of files) {
    const r = await run(path.join(dir, f), 'http://127.0.0.1:' + PORT + '/architecture/');
    const all = [...r.out.matchAll(/(\d+) passed,\s*(\d+) failed/g)];
    const m = all[all.length - 1];
    const p = m ? Number(m[1]) : 0, q = m ? Number(m[2]) : 1;
    pass += p; fail += q || (r.code ? 1 : 0);
    console.log(f + ': ' + p + ' passed, ' + q + ' failed (exit ' + r.code + ')');
    if (q || r.code) console.log(r.out.split('\n').slice(-25).join('\n'));
  }
  if (server) server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
