// The mic mute key itself, inside the plugin. Two threads of the plugin's own script:
//   keys   waits for Alt and the key left of 1 (` ~) or a click on the dot by the clock; while Claude's button is pressed it puts the game back in
//          front; then the words at the top of the screen, for 1.3 seconds
//   hands  finds the microphone button of Claude's own voice call and presses it, so only Claude is muted, not Discord
// It talks to Windows through koffi (MIT, koffi/LICENSE.txt).
const { parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path'), koffi = require('./koffi'), { BUTTON, shown } = require('./words.js');
const { role, dir, flag } = workerData, LOG = path.join(dir, 'log.txt'), OFFFILE = path.join(dir, 'key_off.txt');      // flag[0]: 1 while a press is under way
const say = (s) => { try { if (fs.existsSync(LOG) && fs.statSync(LOG).size > 50000) fs.unlinkSync(LOG); fs.appendFileSync(LOG, `${new Date().toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' })} ${s}\r\n`); } catch { /* no log then */ } };
const nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const user = koffi.load('user32.dll'), kernel = koffi.load('kernel32.dll');
const f = (lib, r, n, a) => lib.func('__stdcall', n, r, a);
const GetForegroundWindow = f(user, 'intptr', 'GetForegroundWindow', []), GetWindowThreadProcessId = f(user, 'uint32', 'GetWindowThreadProcessId', ['intptr', 'void *']);
const OpenProcess = f(kernel, 'intptr', 'OpenProcess', ['uint32', 'int', 'uint32']), CloseHandle = f(kernel, 'int', 'CloseHandle', ['intptr']);
const QueryName = f(kernel, 'int', 'QueryFullProcessImageNameW', ['intptr', 'uint32', 'void *', 'void *']);
const owner = (h) => {                       // the program a window belongs to: "claude", "PathOfExileSteam"
  const p = Buffer.alloc(4); GetWindowThreadProcessId(h, p); const o = OpenProcess(0x1000, 0, p.readUInt32LE()); if (!o) return 'none';
  const b = Buffer.alloc(1040), n = Buffer.alloc(4); n.writeUInt32LE(520); const ok = QueryName(o, 0, b, n); CloseHandle(o);
  return ok ? path.basename(b.toString('utf16le', 0, n.readUInt32LE() * 2)).replace(/\.exe$/i, '') : 'none';
};
const ClassName = f(user, 'int', 'GetClassNameW', ['intptr', 'void *', 'int']);
const kind = (h) => { const b = Buffer.alloc(200); return b.toString('utf16le', 0, ClassName(h, b, 99) * 2); };
// (by its kind too: the plugin is a claude.exe itself, and asking its own words at the top of the screen for the button made both threads wait for
// each other: the second press did nothing)
// (MIC_WINDOW: test.js puts a window of its own in Claude's place, to try the button's name in every language)
const isClaude = (h) => (process.env.MIC_WINDOW ? h === Number(process.env.MIC_WINDOW) : kind(h).startsWith('Chrome_WidgetWin') && owner(h).toLowerCase() === 'claude');

function hands() {
  const ole = koffi.load('ole32.dll'), aut = koffi.load('oleaut32.dll');
  const guid = (s) => { const h = s.replace(/[{}-]/g, ''), b = Buffer.alloc(16); b.writeUInt32LE(parseInt(h.slice(0, 8), 16), 0); b.writeUInt16LE(parseInt(h.slice(8, 12), 16), 4); b.writeUInt16LE(parseInt(h.slice(12, 16), 16), 6); Buffer.from(h.slice(16), 'hex').copy(b, 8); return b; };
  f(ole, 'int32', 'CoInitializeEx', ['void *', 'uint32'])(null, 0);
  const SysAllocString = f(aut, 'intptr', 'SysAllocString', ['str16']), SysFreeString = f(aut, 'void', 'SysFreeString', ['void *']);
  const protos = new Map(), proto = (a) => { const k = a.join(); if (!protos.has(k)) protos.set(k, koffi.proto('__stdcall', `m${protos.size}`, 'int32', ['void *', ...a])); return protos.get(k); };
  const at = (p, off = 0) => koffi.decode(p, off, 'void *');      // the pointer that stands at an address
  const call = (o, slot, a, ...v) => koffi.call(at(at(o), slot * 8), proto(a), o, ...v);
  const out = () => Buffer.alloc(8), got = (b) => (b.readBigInt64LE() ? at(b) : null);
  const free = (o) => { if (o) call(o, 2, []); };
  const make = f(ole, 'int32', 'CoCreateInstance', ['void *', 'void *', 'uint32', 'void *', 'void *']), r = out();
  const hr = make(guid('ff48dba4-60ef-4201-aa87-54103eef594e'), null, 1, guid('30cbe57d-d9d0-452a-ab13-7ac5ac4825ee'), r); if (hr) throw new Error(`UI Automation ${hr}`);
  const uia = got(r), ON = BUTTON.map((x) => x[0]), OFF = BUTTON.map((x) => x[1]);      // the button's name says what a press does, in whatever language Claude is set to
  const is = (prop, type, val) => { const v = Buffer.alloc(24), c = out(); v.writeUInt16LE(type, 0); if (type === 3) v.writeInt32LE(val, 8); else v.writeBigInt64LE(BigInt(SysAllocString(val)), 8); const e = call(uia, 23, ['int32', 'void *', 'void *'], prop, v, c); if (e) throw new Error(`condition ${e}`); return got(c); };
  const pair = (slot, a, b) => { const c = out(); call(uia, slot, ['void *', 'void *', 'void *'], a, b, c); return got(c); };
  const IsMic = pair(25, is(30003, 3, 50000), [...ON, ...OFF].map((n) => is(30005, 8, n)).reduce((a, b) => pair(28, a, b)));
  const name = (e) => { const b = out(); if (!e || call(e, 23, ['void *'], b)) return ''; const s = got(b); if (!s) return ''; const t = koffi.decode(b, 'str16'); SysFreeString(s); return t; };
  const GetTopWindow = f(user, 'intptr', 'GetTopWindow', ['intptr']), GetWindow = f(user, 'intptr', 'GetWindow', ['intptr', 'uint32']), IsWindowVisible = f(user, 'int', 'IsWindowVisible', ['intptr']);
  let kept = null;
  const forget = () => { free(kept); kept = null; };
  function button() {
    if (kept && [...ON, ...OFF].includes(name(kept))) return kept; forget();
    // (the first look wakes the window's list of buttons, and that can take a while: with two looks a press said "no call" in the middle of one)
    for (let k = 0; k < 7; k++) {
      const w = []; for (let h = GetTopWindow(0); h; h = GetWindow(h, 2)) if (IsWindowVisible(h) && isClaude(h)) w.push(h);
      for (const h of w) { const e = out(), b = out(); if (call(uia, 6, ['intptr', 'void *'], h, e) || !got(e)) continue; const bad = call(got(e), 5, ['int32', 'void *', 'void *'], 4, IsMic, b); free(got(e)); if (!bad && got(b)) return (kept = got(b)); }
      if (k < 6) nap(500);
    }
    return null;
  }
  const state = () => { const n = name(button()); return OFF.includes(n) ? 0 : ON.includes(n) ? 1 : 2; };       // 0 mic on, 1 mic off, 2 no call
  function push(b) {
    const u = out(), i = out(); if (call(b, 16, ['int32', 'void *'], 10000, u) || !got(u)) return 'no press';
    const e = call(got(u), 0, ['void *', 'void *'], guid('fb377fbe-8ea6-46d5-9c73-6499642d3059'), i); free(got(u)); if (e) return `press ${e}`;
    const x = call(got(i), 3, []); free(got(i)); return x ? `press ${x >>> 0}` : '';
  }
  function press() {
    const was = state(); if (was === 2) return 2;
    for (let k = 0; ; k++) {                               // (the call draws the button anew now and then: an old copy can't be pressed)
      const b = button(); if (b && !(was ? ON : OFF).includes(name(b))) { const now = state(); if (now < 2) return now; }        // turned already, by hand
      const why = b ? push(b) : 'gone'; if (!why) break;
      say(`try ${k + 1} failed: ${why}`); forget(); if (k === 9) throw new Error("the button can't be pressed"); nap(150);
    }
    for (let i = 0; i < 25; i++) { nap(80); const now = state(); if (now !== was) return now; }
    return was;
  }
  const PlaySound = f(koffi.load('winmm.dll'), 'int', 'PlaySoundW', ['str16', 'intptr', 'uint32']);
  parentPort.on('message', (m) => {
    let now = 2, fault = null;
    try { now = m.press ? press() : state(); } catch (e) { fault = e.message; }
    if (m.press) { Atomics.store(flag, 1, now); nap(150); Atomics.store(flag, 0, 0); say(fault ? `pressed, fault: ${fault}` : `pressed: ${['mic on', 'mic off', 'no call open'][now]} (in ${m.who})`); }
    forget(); parentPort.postMessage({ id: m.id, now, fault });
    if (m.press && now < 2 && !m.quiet) PlaySound(path.join(__dirname, now ? 'off.wav' : 'on.wav'), 0, 0x20002);
  });
  parentPort.postMessage({ ready: 'hands' });
  try { button(); forget(); } catch { /* the press looks again */ }      // (so the first press finds it awake)
}

function keys() {
  const PLACE = 0x29;                                      // found by its place: UK and US / Australian layouts give it different codes
  const MapVirtualKeyEx = f(user, 'uint32', 'MapVirtualKeyExW', ['uint32', 'uint32', 'intptr']), GetKeyboardLayoutList = f(user, 'int', 'GetKeyboardLayoutList', ['int', 'void *']), GetKeyboardLayout = f(user, 'intptr', 'GetKeyboardLayout', ['uint32']);
  const RegisterHotKey = f(user, 'int', 'RegisterHotKey', ['intptr', 'int', 'uint32', 'uint32']), UnregisterHotKey = f(user, 'int', 'UnregisterHotKey', ['intptr', 'int']);
  const PeekMessage = f(user, 'int', 'PeekMessageW', ['void *', 'intptr', 'uint32', 'uint32', 'uint32']), DispatchMessage = f(user, 'intptr', 'DispatchMessageW', ['void *']), Wait = f(user, 'uint32', 'MsgWaitForMultipleObjects', ['uint32', 'void *', 'int', 'uint32', 'uint32']);
  const SetForegroundWindow = f(user, 'int', 'SetForegroundWindow', ['intptr']), Lock = f(user, 'int', 'LockSetForegroundWindow', ['uint32']);
  const g = koffi.load('gdi32.dll'), Create = f(user, 'intptr', 'CreateWindowExW', ['uint32', 'str16', 'str16', 'uint32', 'int', 'int', 'int', 'int', 'intptr', 'intptr', 'intptr', 'intptr']), Destroy = f(user, 'int', 'DestroyWindow', ['intptr']);
  const Show = f(user, 'int', 'ShowWindow', ['intptr', 'int']), Metrics = f(user, 'int', 'GetSystemMetrics', ['int']), GetDC = f(user, 'intptr', 'GetDC', ['intptr']), ReleaseDC = f(user, 'int', 'ReleaseDC', ['intptr', 'intptr']);
  const Layered = f(user, 'int', 'UpdateLayeredWindow', ['intptr', 'intptr', 'void *', 'void *', 'intptr', 'void *', 'uint32', 'void *', 'uint32']), MemDC = f(g, 'intptr', 'CreateCompatibleDC', ['intptr']), Bitmap = f(g, 'intptr', 'CreateCompatibleBitmap', ['intptr', 'int', 'int']), DropDC = f(g, 'int', 'DeleteDC', ['intptr']);
  const FillRect = f(user, 'int', 'FillRect', ['intptr', 'void *', 'intptr']), DrawText = f(user, 'int', 'DrawTextW', ['intptr', 'str16', 'int', 'void *', 'uint32']), Brush = f(g, 'intptr', 'CreateSolidBrush', ['uint32']), Font = f(g, 'intptr', 'CreateFontW', ['int', 'int', 'int', 'int', 'int', 'uint32', 'uint32', 'uint32', 'uint32', 'uint32', 'uint32', 'uint32', 'uint32', 'str16']);
  const Select = f(g, 'intptr', 'SelectObject', ['intptr', 'intptr']), Drop = f(g, 'int', 'DeleteObject', ['intptr']), Ink = f(g, 'uint32', 'SetTextColor', ['intptr', 'uint32']), Back = f(g, 'int', 'SetBkMode', ['intptr', 'int']);
  // the language Windows is set to
  const tag = Buffer.alloc(170), WORDS = shown(process.env.MIC_LANG || (f(kernel, 'int', 'LCIDToLocaleName', ['uint32', 'void *', 'int', 'uint32'])(f(kernel, 'uint16', 'GetUserDefaultUILanguage', [])(), tag, 85, 0) ? tag.toString('utf16le').split('\0')[0] : 'en'));
  let sign = '~';                                          // what stands on the key left of 1: ~ in English, ^ in German
  let note = 0, until = 0, clicked = 0, dot = 0, look1 = 2;
  // the dot by the clock (green on, red off, grey no call), as the program before had it: a click on it is the key
  const DefProc = f(user, 'intptr', 'DefWindowProcW', ['intptr', 'uint32', 'intptr', 'intptr']), Notify = f(koffi.load('shell32.dll'), 'int', 'Shell_NotifyIconW', ['uint32', 'void *']), again = f(user, 'uint32', 'RegisterWindowMessageW', ['str16'])('TaskbarCreated');
  const Proc = koffi.proto('__stdcall', 'MicProc', 'intptr', ['intptr', 'uint32', 'intptr', 'intptr']);
  const proc = koffi.register((h, m, w, l) => { if (m === 0x8001) { if (Number(l) === 0x202) clicked = 1; return 0; } if (m === again) { dot = 0; return 0; } return DefProc(h, m, w, l); }, koffi.pointer(Proc));
  const Class = koffi.struct('MicClass', { size: 'uint32', style: 'uint32', proc: koffi.pointer(Proc), a: 'int', b: 'int', inst: 'intptr', icon: 'intptr', cur: 'intptr', back: 'intptr', menu: 'intptr', name: 'str16', small: 'intptr' });
  const CLASS = 'ClaudeMicButton'; f(user, 'uint16', 'RegisterClassExW', [koffi.pointer(Class)])({ size: koffi.sizeof(Class), style: 0, proc, a: 0, b: 0, inst: 0, icon: 0, cur: 0, back: 0, menu: 0, name: CLASS, small: 0 });
  const home = Create(0x80, CLASS, '', 0x80000000, 0, 0, 0, 0, 0, 0, 0, 0);          // (never shown: the dot's clicks come here)
  const CreateIcon = f(user, 'intptr', 'CreateIcon', ['intptr', 'int', 'int', 'uint8', 'uint8', 'void *', 'void *']);
  const icons = [[55, 130, 25], [30, 30, 190], [128, 128, 128]].map((c) => {          // a disc with an M
    const px = Buffer.alloc(32 * 32 * 4), line = (x, y, ax, ay, bx, by) => { const k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)); };
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const a = Math.max(0, Math.min(1, 15.5 - Math.hypot(x - 15.5, y - 15.5))), w = Math.max(0, Math.min(1, 2 - Math.min(line(x, y, 9.5, 22, 9.5, 10), line(x, y, 9.5, 10, 15.5, 18), line(x, y, 15.5, 18, 21.5, 10), line(x, y, 21.5, 10, 21.5, 22))));
      for (let k = 0; k < 3; k++) px[(y * 32 + x) * 4 + k] = Math.round(c[k] + (255 - c[k]) * w); px[(y * 32 + x) * 4 + 3] = Math.round(a * 255);
    }
    return CreateIcon(0, 32, 32, 1, 32, Buffer.alloc(128), px);
  });
  function show(now) {                                     // now -1: away with it
    const b = Buffer.alloc(976); b.writeUInt32LE(976, 0); b.writeBigInt64LE(BigInt(home), 8); b.writeUInt32LE(1, 16);
    if (now < 0) { if (dot) Notify(2, b); dot = 0; return; }
    b.writeUInt32LE(7, 20); b.writeUInt32LE(0x8001, 24); b.writeBigInt64LE(BigInt(icons[now]), 32); b.write(`${WORDS[now]}: Alt+${sign}`, 40, 254, 'utf16le');
    if (Notify(dot ? 1 : 0, b)) dot = 1; look1 = now;
  }
  const quiet = () => { if (note) Destroy(note); note = 0; };
  function tell(now) {                                     // the words at the top of the screen: never takes the keyboard or mouse
    // (drawn once and handed to Windows as a picture. Drawn straight onto the window it asked to be drawn anew without end, so it stayed)
    const scr = GetDC(0), dc = MemDC(scr), fo = Font(-24, 0, 0, 0, 700, 0, 0, 0, 1, 0, 0, 4, 0, WORDS[3] || 'Segoe UI'), of = Select(dc, fo), room = Buffer.alloc(16); DrawText(dc, WORDS[now], -1, room, 0x420);      // (how wide the words are)
    quiet(); const w = Math.max(420, room.readInt32LE(8) + 60), h = 64, box = Buffer.alloc(16), size = Buffer.alloc(8), at = Buffer.alloc(8), from = Buffer.alloc(8); box.writeInt32LE(w, 8); box.writeInt32LE(h, 12); size.writeInt32LE(w, 0); size.writeInt32LE(h, 4); at.writeInt32LE((Metrics(0) - w) >> 1, 0); at.writeInt32LE(Atomics.load(flag, 4) ? -4000 : 60, 4);      // (test.js: out of sight)
    note = Create(0x08000000 | 0x20 | 0x80 | 0x8 | 0x80000, CLASS, '', 0x80000000, 0, 0, w, h, 0, 0, 0, 0);
    const bm = Bitmap(scr, w, h), br = Brush([0x327819, 0x1e1eaa, 0x696969][now]), ob = Select(dc, bm);
    FillRect(dc, box, br); Ink(dc, 0xffffff); Back(dc, 1); DrawText(dc, WORDS[now], -1, box, 0x25);
    const ok = note && Layered(note, 0, at, size, dc, from, 0, Buffer.from([0, 0, 230, 0]), 2); Select(dc, of); Select(dc, ob); for (const x of [fo, br, bm]) Drop(x); DropDC(dc); ReleaseDC(0, scr);
    if (!ok) say('the words could not be shown'); Show(note, 4); until = Date.now() + 1300;
  }
  const KeyEvent = f(user, 'void', 'keybd_event', ['uint8', 'uint8', 'uint32', 'uintptr']);
  function pressed() {
    const front = GetForegroundWindow(), who = owner(front), t0 = Date.now(); let since = -1, lost = 0, to = '';
    // Claude in front takes Alt going down and up with nothing between for "open the File menu" (~ never reaches it): an empty key between tells it
    // that Alt was part of a shortcut. Only to Claude: a game never gets a key from here
    if (who.toLowerCase() === 'claude') { KeyEvent(0xE8, 0, 0, 0); KeyEvent(0xE8, 0, 2, 0); }
    // Claude comes to the front when its button is pressed, even while locked: put the game back the moment it does
    Lock(1); Atomics.store(flag, 0, 1); parentPort.postMessage({ press: 1, who });
    const guard = front && who.toLowerCase() !== 'claude';
    while (Atomics.load(flag, 0) || (since >= 0 && Date.now() - t0 < 4000)) {
      if (guard) { if (GetForegroundWindow() === front) { if (since >= 0) { lost += Date.now() - since; since = -1; } } else { if (since < 0) { since = Date.now(); to = owner(GetForegroundWindow()); } Lock(2); SetForegroundWindow(front); } }
      nap(1); if (Date.now() - t0 > 15000) break;
    }
    Lock(2); if (to) say(`${to} was in front of ${who} for ${lost} ms; now in front: ${owner(GetForegroundWindow())}`); const now = Atomics.load(flag, 1); tell(now); show(now);
    while (PeekMessage(msg, 0, 0x312, 0x312, 1)) { /* pressed again while it was at it: not a press of its own, as before */ } clicked = 0;
  }
  let mine = [], told = ''; const msg = Buffer.alloc(48);
  function take() {                                        // (Claude runs the plugin twice; the first has the key, the other waits for it)
    const l = Buffer.alloc(256), n = GetKeyboardLayoutList(32, l), all = new Set(); for (let i = 0; i < n; i++) { const vk = MapVirtualKeyEx(PLACE, 1, l.readBigInt64LE(i * 8)); if (vk) all.add(vk); }
    const c = MapVirtualKeyEx(MapVirtualKeyEx(PLACE, 1, GetKeyboardLayout(0)), 2, GetKeyboardLayout(0)) & 0xffff; sign = c > 32 && c !== 96 ? String.fromCharCode(c) : '~';
    for (const vk of all) if (RegisterHotKey(0, vk, 0x4001, vk)) mine.push(vk);
    const s = mine.length ? 'key ready' : 'waiting: another has the key'; if (s !== told) { told = s; say(`plugin ${process.pid}: ${s}`); } Atomics.store(flag, 2, mine.length ? 1 : 0);
  }
  const drop = () => { quiet(); show(-1); for (const vk of mine) UnregisterHotKey(0, vk); mine = []; told = ''; Atomics.store(flag, 2, 0); };
  parentPort.postMessage({ ready: 'keys' });
  if (flag[4]) for (let k = 0; k < 3; k++) { tell(k); show(k); const t = Date.now(); while (note && Date.now() - t < 5000) turn(); parentPort.postMessage({ words: k, ms: Date.now() - t, dot }); }      // (test.js)
  function turn() {
    if (note && Date.now() > until) quiet(); if (mine.length && !dot) show(look1);
    Wait(0, null, 0, note ? 100 : 250, 0x4ff);
    for (let k = 0; k < 50 && PeekMessage(msg, 0, 0, 0, 1); k++) {
      if (msg.readUInt32LE(8) === 0x312) { if (MapVirtualKeyEx(PLACE, 1, GetKeyboardLayout(GetWindowThreadProcessId(GetForegroundWindow(), Buffer.alloc(4)))) === Number(msg.readBigInt64LE(16))) clicked = 1; } else DispatchMessage(msg);
    }
    if (clicked || Atomics.exchange(flag, 5, 0)) { clicked = 0; pressed(); }      // (flag 5: test.js presses)
  }
  for (let look = 0; !Atomics.load(flag, 3);) {           // (flag 3: the plugin ends, take the dot along)
    if (Date.now() >= look) { look = Date.now() + 1000; const off = fs.existsSync(OFFFILE); if (off && mine.length) { drop(); say('key taken away'); } else if (!off && !mine.length) take(); }
    turn();
  }
  drop(); Atomics.store(flag, 3, 2);
}
try { (role === 'keys' ? keys : hands)(); } catch (e) { say(`${role}: ${e.stack}`); parentPort.postMessage({ failed: `${role}: ${e.message}` }); }
