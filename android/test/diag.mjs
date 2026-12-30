// Runs the real app on a virtual phone and moves the phone's clock to prayer times.
import {execFileSync} from 'node:child_process'; import {writeFileSync, mkdirSync} from 'node:fs';
const PKG = 'io.github.mohamadalhallak.muezzinsham', OUT = process.argv[3] || 'out'; mkdirSync(OUT, {recursive: true});
const adb = (...a) => { try { return execFileSync('adb', a, {encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8}); } catch (e) { return (e.stdout || '') + (e.stderr || ''); } }, sh = c => adb('shell', c);
const sleep = ms => new Promise(r => setTimeout(r, ms)), res = []; const ok = (n, v, x = '') => { res.push([n, !!v]); console.log((v ? 'PASS ' : 'FAIL ') + n + (x === '' ? '' : '  · ' + String(x).trim().slice(0, 300))); };
const shot = n => writeFileSync(`${OUT}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], {maxBuffer: 1e8}));
let mark = 0; const log = () => adb('logcat', '-d', '-s', 'Muezzin:*', 'MuezzinTest:*').split('mark-' + mark + ';').pop(), clear = () => sh(`log -t MuezzinTest 'mark-${++mark};'`); // reads only what came after the last mark
const until = async (f, s) => { for (let i = 0; i < s * 2; i++) { const v = await f(); if (v) return v; await sleep(500); } return false; };
const heard = s => until(() => log().includes(s) && log(), s === 'finished' ? 130 : 40);
let ws, n = 0; const wait = new Map();
async function link() { try { ws?.close(); } catch {} const pid = await until(() => sh(`pidof ${PKG}`).trim(), 20); adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const t = await until(async () => { try { return (await (await fetch('http://localhost:9333/json')).json()).find(x => x.url.includes('muezzin-sham') && x.type === 'page'); } catch {} }, 30); ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; }); ws.onmessage = m => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); }; }
const js = e => new Promise(r => { const id = ++n, t = setTimeout(() => { console.log('     no answer from the page: ' + e.slice(0, 70)); r(null); }, 20000); wait.set(id, d => { clearTimeout(t); r(d.result?.result?.value ?? JSON.stringify(d.result?.exceptionDetails?.exception?.description || null)); }); ws.send(JSON.stringify({id, method: 'Runtime.evaluate', params: {expression: e, awaitPromise: true, returnByValue: true}})); });
const start = () => sh(`am start -W -n ${PKG}/.MainActivity`), home = () => sh('input keyevent 3'), dark = () => sh('input keyevent 223'), light = () => { sh('input keyevent 224'); sh('wm dismiss-keyguard'); };
const clock = ms => sh(`date @${Math.floor(ms / 1000)}`), audio = () => sh('dumpsys audio').split('\n').filter(l => /state:started/.test(l) && l.includes('MediaPlayer') | l.includes('USAGE_ALARM')).join(' ');
const service = () => /isForeground=true/.test(sh(`dumpsys activity services ${PKG}`)), awake = () => /mWakefulness=Awake/.test(sh('dumpsys power'));
const notes = () => sh('dumpsys notification --noredact').split('\n').filter(l => /android.title=/.test(l)).join(' ');


adb('root'); await sleep(2000); adb('wait-for-device'); let good = 0; const R = 5;
for (let i = 1; i <= R; i++) {
  adb('uninstall', PKG); adb('install', '-r', process.argv[2]); adb('logcat', '-c'); start(); await link(); await until(() => js(`document.querySelector('#count').textContent.length>6`), 30); await sleep(2500);
  const t0 = Date.now(); await js(`document.querySelector('#pickx').click()`); let seen = [], last = '';
  while (Date.now() - t0 < 7000) { const top = sh('dumpsys activity activities').match(/topResumedActivity=.*? ([\w.]+\/[\w.]+)/)?.[1] || '-'; if (top !== last) { seen.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + top.split('.').pop()); last = top; } await sleep(200); }
  const okay = last.includes('GrantPermissions'); good += okay; console.log(`TRY ${i} ${okay ? 'STAYS' : 'GONE'} : ${seen.join(' > ')}`);
  if (!okay || i === 1) console.log(adb('logcat', '-d', '-v', 'time').split('\n').filter(l => /GrantPerm|PermissionController|permissioncontroller|Muezzin|START u0|finish|ANR|Input dispatching|chromium|AndroidRuntime/i.test(l)).slice(-60).map(l => 'LOG ' + l.slice(0, 260)).join('\n'));
}
console.log(`RESULT ${good} of ${R} stay open`); process.exit(0);
