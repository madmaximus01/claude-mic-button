// Every language Claude has: a window of the test's own, out of sight, with a button named as Claude names its microphone button there. The plugin has
// to find it, press it off and on, and read both right. Then the language of the words for some Windows settings.   node test_languages.js
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), { BUTTON, SHOWN, shown } = require('./words.js');
if (process.argv[2] === 'window') {
  const koffi = require('./koffi'), u = koffi.load('user32.dll'), F = (r, n, a) => u.func('__stdcall', n, r, a), names = BUTTON[Number(process.argv[3])];
  const Def = F('intptr', 'DefWindowProcW', ['intptr', 'uint32', 'intptr', 'intptr']), Text = F('int', 'SetWindowTextW', ['intptr', 'str16']), Create = F('intptr', 'CreateWindowExW', ['uint32', 'str16', 'str16', 'uint32', 'int', 'int', 'int', 'int', 'intptr', 'intptr', 'intptr', 'intptr']);
  const Proc = koffi.proto('__stdcall', 'P', 'intptr', ['intptr', 'uint32', 'intptr', 'intptr']); let on = 1, b = 0;
  const proc = koffi.register((h, m, w, l) => { if (m === 0x111 && b) { on ^= 1; Text(b, names[on]); return 0; } return Def(h, m, w, l); }, koffi.pointer(Proc));
  const Class = koffi.struct('C', { size: 'uint32', style: 'uint32', proc: koffi.pointer(Proc), a: 'int', b: 'int', inst: 'intptr', icon: 'intptr', cur: 'intptr', back: 'intptr', menu: 'intptr', name: 'str16', small: 'intptr' });
  F('uint16', 'RegisterClassExW', [koffi.pointer(Class)])({ size: koffi.sizeof(Class), style: 0, proc, a: 0, b: 0, inst: 0, icon: 0, cur: 0, back: 0, menu: 0, name: 'MicTest', small: 0 });
  const h = Create(0x08000080, 'MicTest', 'test', 0x80000000, -5000, 0, 300, 100, 0, 0, 0, 0); b = Create(0, 'BUTTON', names[1], 0x50000000, 10, 10, 200, 40, h, 0, 0, 0); F('int', 'ShowWindow', ['intptr', 'int'])(h, 4); console.log(h);
  const msg = Buffer.alloc(48), Peek = F('int', 'PeekMessageW', ['void *', 'intptr', 'uint32', 'uint32', 'uint32']), Go = F('intptr', 'DispatchMessageW', ['void *']); setInterval(() => { while (Peek(msg, 0, 0, 0, 1)) Go(msg); }, 5); process.stdin.on('end', () => process.exit()).resume();
} else (async () => {
  const bad = [], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mic')), line = (p) => new Promise((r) => { let t = ''; p.stdout.on('data', (d) => { t += d; if (t.includes('\n')) r(t.split('\n')[0]); }); });
  for (let k = 0; k < BUTTON.length; k++) {
    const w = spawn(process.execPath, [__filename, 'window', k]), h = (await line(w)).trim();
    const p = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, MIC_DIR: dir, MIC_TEST: '1', MIC_SEEN: '', MIC_WINDOW: h } }); await new Promise((r) => setTimeout(r, 1200));
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'test' } }) + '\n'); const a = JSON.parse(JSON.parse(await line(p)).result.content[0].text);
    const ok = a.one.now === 1 && a.two.now === 0; if (!ok) bad.push(`${BUTTON[k][1]}: ${JSON.stringify([a.one, a.two])}`); console.log(ok ? 'right' : 'WRONG', BUTTON[k].join(' | ')); p.stdin.end(); w.stdin.end();
  }
  for (const [t, l] of [['en-AU', 'en'], ['de-AT', 'de'], ['pt-PT', 'pt'], ['es-MX', 'es'], ['zh-CN', 'zh-hans'], ['zh-TW', 'zh-hant'], ['zh-Hant-HK', 'zh-hant'], ['nn-NO', 'nb'], ['ar-SA', 'en'], ['', 'en']]) if (shown(t) !== SHOWN[l]) bad.push(`${t} is not ${l}`);
  for (const [l, x] of Object.entries(SHOWN)) if (x.length < 3 || x.some((s) => !s) || x[0] === x[1]) bad.push(`words of ${l}`);
  fs.rmSync(dir, { recursive: true, force: true }); console.log(bad.length ? 'FAULTS: ' + bad.join('; ') : `languages: all right (${BUTTON.length} names of the button, words in ${Object.keys(SHOWN).length})`); process.exit(bad.length ? 1 : 0);
})();
