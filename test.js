// The plugin's own test (switch the extension off in Claude first: it holds the key): the key is there, a second plugin waits and takes
// it over when the first ends, both tools work, nothing of its own runs beside the script.   node test.js
const { spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mic')), log = () => { try { return fs.readFileSync(path.join(dir, 'log.txt'), 'utf8'); } catch { return ''; } };
const till = async (re, s) => { for (let k = 0; k < s * 10; k++) { if (re.test(log())) return true; await wait(100); } return false; };
(async () => {
  const bad = [], start = () => { const p = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, MIC_DIR: dir } }), got = {}; let r = ''; p.stdout.on('data', (d) => { r += d; const l = r.split('\n'); r = l.pop(); for (const x of l) { const m = JSON.parse(x); got[m.id] = m; } }); let n = 0;
    return { p, ask: async (method, params) => { const id = ++n; p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); for (let k = 0; k < 120 && !got[id]; k++) await wait(100); return got[id]; } }; };
  const a = start(); if (!(await a.ask('initialize', {})).result.serverInfo) bad.push('initialize');
  if (!(await till(new RegExp(`plugin ${a.p.pid}: key ready`), 5))) bad.push('switched on: no key');
  if ((await a.ask('tools/list')).result.tools.length !== 3) bad.push('tools');
  const say = async (n) => (await a.ask('tools/call', { name: n })).result.content[0].text;
  if (!/OFF/.test(await say('mic_key_off'))) bad.push('tool off'); if (!/ON/.test(await say('mic_key_on'))) bad.push('tool on'); console.log(await say('mic_key_status'));
  const b = start(); if (!(await till(new RegExp(`plugin ${b.p.pid}: waiting`), 5))) bad.push('the second did not wait');
  for (const s of ['server.js', 'key.js']) if (/child_process|\.exe\b(?!\$)/.test(fs.readFileSync(path.join(__dirname, s), 'utf8').replace(/\/\/.*/g, ''))) bad.push(`${s} starts a program`);
  a.p.kill(); if (!(await till(new RegExp(`plugin ${b.p.pid}: key ready`), 5))) bad.push('the first ended and the second did not take the key');
  b.p.stdin.end(); await wait(1500); if (b.p.exitCode !== 0) bad.push('switched off: it stayed');
  fs.rmSync(dir, { recursive: true, force: true }); console.log(bad.length ? 'FAULTS: ' + bad.join('; ') : 'plugin: all right'); process.exit(bad.length ? 1 : 0);
})();
