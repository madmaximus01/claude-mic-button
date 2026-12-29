// Mic button for Claude: a small MCP server in plain Node. While the extension is on, Alt+~ mutes and unmutes the microphone of Claude's voice call;
// switched off, the key is free again. The key itself lives in key.js, on two threads. Claude gets three tools: on, off, status.
// key_off.txt (beside this file) takes the key away while the extension stays on; the tool mic_key_off writes it.
const fs = require('fs'), path = require('path'), { Worker } = require('worker_threads');
const DIR = process.env.MIC_DIR || __dirname, OFF = path.join(DIR, 'key_off.txt');
const KEY = path.join(__dirname, 'key.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const flag = new Int32Array(new SharedArrayBuffer(32)), asks = new Map(); let hands, keys, no = 0, failed = ''; const words = [];
function start() {
  failed = ''; flag.fill(0); if (process.env.MIC_TEST && !process.env.MIC_SEEN) flag[4] = 1;
  const make = (role) => { const w = new Worker(KEY, { workerData: { role, dir: DIR, flag } }); w.on('error', (e) => { failed = `${role}: ${e.message}`; }); return w; };
  hands = make('hands'); keys = make('keys');
  hands.on('message', (m) => { if (m.failed) failed = m.failed; const f = asks.get(m.id); if (f) { asks.delete(m.id); f(m); } });
  keys.on('message', (m) => { if (m.failed) failed = m.failed; if (m.press) hands.postMessage(m); if (m.words !== undefined) words.push(m); });
}
const ask = (m) => new Promise((r) => { const id = ++no; asks.set(id, r); hands.postMessage({ id, ...m }); setTimeout(() => { if (asks.delete(id)) r({ now: 2, fault: 'no answer' }); }, 9000); });
// (the key's thread takes its dot by the clock along)
async function end() { flag[3] = 1; for (let k = 0; k < 15 && flag[3] !== 2; k++) await wait(100); }
async function on() { try { fs.unlinkSync(OFF); } catch { /* it was on */ } await end(); await Promise.all([hands.terminate(), keys.terminate()]); start(); await wait(1500); return !failed; }
async function off() { fs.writeFileSync(OFF, 'The mic mute key is off while this file is here.\n'); await wait(1500); return !flag[2]; }
const muted = async () => { const m = await ask({}); return m.fault ? `The mic could not be read: ${m.fault}.` : ["Claude's mic is on.", "Claude's mic is muted.", 'No voice call is open.'][m.now]; };
const TOOLS = [
  ['mic_key_on', "Puts Claude's mic mute key there: Alt+~ and the dot by the clock. For \"turn the mic button on\"."],
  ['mic_key_off', "Takes Claude's mic mute key away. For \"turn the mic button off\"."],
  ['mic_key_status', 'Says whether the mic mute key is there, and whether the mic is muted.'],
].map(([name, description]) => ({ name, description, inputSchema: { type: 'object', properties: {} } }));
async function call(name) {
  if (name === 'mic_key_on') return (await on()) ? 'The mic key is ON: Alt+~ or the dot by the clock.' : `It did not start: ${failed}`;
  if (name === 'mic_key_off') return (await off()) ? 'The mic key is OFF.' : 'It did not close.';
  if (name === 'mic_key_status') return `The mic key is ${fs.existsSync(OFF) || failed ? 'OFF' : 'ON'}${failed ? ` (${failed})` : ''}. ${await muted()}`;
  if (name === 'press' && process.env.MIC_TEST) { const t = Date.now(); flag[1] = 9; flag[5] = 1; while (flag[1] === 9 && Date.now() - t < 8000) await wait(20); return JSON.stringify({ now: ['on', 'off', 'no call'][flag[1]] || 'NO ANSWER', ms: Date.now() - t }); }
  if (name === 'test' && process.env.MIC_TEST) return JSON.stringify({ key: flag[2], failed, words, one: await ask({ press: 1, quiet: 1, who: 'test' }), two: await ask({ press: 1, quiet: 1, who: 'test' }) });
  throw new Error(`no tool ${name}`);
}
const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
async function hear(m) {
  if (m.id === undefined) return;
  try {
    if (m.method === 'initialize') return send({ id: m.id, result: { protocolVersion: (m.params || {}).protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'Mic button', version: '2.1.0' } } });
    if (m.method === 'ping') return send({ id: m.id, result: {} });
    if (m.method === 'tools/list') return send({ id: m.id, result: { tools: TOOLS } });
    if (m.method === 'tools/call') { const t = await call(m.params.name); return send({ id: m.id, result: { content: [{ type: 'text', text: t }], isError: /did not/.test(t) } }); }
    send({ id: m.id, error: { code: -32601, message: `no method ${m.method}` } });
  } catch (e) { send({ id: m.id, error: { code: -32603, message: String(e.message || e) } }); }
}
let rest = '';
process.stdin.setEncoding('utf8').on('data', (d) => { rest += d; const l = rest.split('\n'); rest = l.pop(); for (const x of l) if (x.trim()) { let m; try { m = JSON.parse(x); } catch { continue; } hear(m); } }).on('end', async () => { await end(); process.exit(0); });
if (!process.env.MIC_KEEP) try { fs.unlinkSync(OFF); } catch { /* switched on in Claude = the key is there */ }
start();
