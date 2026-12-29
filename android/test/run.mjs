// Runs the real app on a virtual phone and moves the phone's clock to prayer times.
import {execFileSync} from 'node:child_process'; import {writeFileSync, mkdirSync} from 'node:fs';
const PKG = 'io.github.mohamadalhallak.muezzinsham', OUT = process.argv[3] || 'out'; mkdirSync(OUT, {recursive: true});
const adb = (...a) => { try { return execFileSync('adb', a, {encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8}); } catch (e) { return (e.stdout || '') + (e.stderr || ''); } }, sh = c => adb('shell', c);
const sleep = ms => new Promise(r => setTimeout(r, ms)), res = []; const ok = (n, v, x = '') => { res.push([n, !!v]); console.log((v ? 'PASS ' : 'FAIL ') + n + (x === '' ? '' : '  · ' + String(x).trim().slice(0, 300))); };
const shot = n => writeFileSync(`${OUT}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], {maxBuffer: 1e8}));
const log = () => adb('logcat', '-d', '-s', 'Muezzin:*', 'AndroidRuntime:E'), clear = () => adb('logcat', '-c');
const until = async (f, s) => { for (let i = 0; i < s * 2; i++) { const v = await f(); if (v) return v; await sleep(500); } return false; };
const heard = s => until(() => log().includes(s) && log(), s === 'finished' ? 130 : 40);
let ws, n = 0; const wait = new Map();
async function link() { try { ws?.close(); } catch {} const pid = await until(() => sh(`pidof ${PKG}`).trim(), 20); adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const t = await until(async () => { try { return (await (await fetch('http://localhost:9333/json')).json()).find(x => x.url.includes('muezzin-sham') && x.type === 'page'); } catch {} }, 30); ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; }); ws.onmessage = m => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); }; }
const js = e => new Promise(r => { const id = ++n, t = setTimeout(() => r('timeout'), 15000); wait.set(id, d => { clearTimeout(t); r(d.result?.result?.value ?? JSON.stringify(d.result?.exceptionDetails?.exception?.description || null)); }); ws.send(JSON.stringify({id, method: 'Runtime.evaluate', params: {expression: e, awaitPromise: true, returnByValue: true}})); });
const start = () => sh(`am start -W -n ${PKG}/.MainActivity`), home = () => sh('input keyevent 3'), dark = () => sh('input keyevent 223'), light = () => { sh('input keyevent 224'); sh('wm dismiss-keyguard'); };
const clock = ms => sh(`date @${Math.floor(ms / 1000)}`), audio = () => sh('dumpsys audio').split('\n').filter(l => /state:started/.test(l) && l.includes('MediaPlayer') | l.includes('USAGE_ALARM')).join(' ');
const service = () => /isForeground=true/.test(sh(`dumpsys activity services ${PKG}`)), awake = () => /mWakefulness=Awake/.test(sh('dumpsys power'));
const notes = () => sh('dumpsys notification --noredact').split('\n').filter(l => /android.title=/.test(l)).join(' ');

adb('root'); await sleep(2000); adb('wait-for-device'); sh('settings put global auto_time 0'); sh('settings put global auto_time_zone 0'); sh('cmd alarm set-timezone Europe/London; service call alarm 3 s16 Europe/London'); sh('svc power stayon false'); sh('settings put system screen_off_timeout 600000');
console.log('Android', sh('getprop ro.build.version.release').trim(), adb('install', '-r', process.argv[2]).trim().split('\n').pop()); clear();
start(); await link(); await sleep(3500);
ok('first open shows the city list', await js(`document.querySelector('#pick').open`)); shot('1-first-open');
ok('page runs from inside the app', await js(`location.href+' '+MZ.os+' '+!!muezzinPhone`), await js('location.href'));
await js(`document.querySelector('#pickx').click()`); await sleep(2500); const sdk = +sh('getprop ro.build.version.sdk'); const asks = sh('dumpsys activity activities').includes('GrantPermissionsActivity');
ok('asks to send alerts', sdk < 33 || asks); shot('2-permission'); if (sdk >= 33) { sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); sh('input keyevent 4'); } await sleep(1500);
start(); await sleep(1500); shot('3-home'); ok('sound on without a tap', (await js(`document.querySelector('#sound').innerText`)).includes('شغّال'), await js(`document.querySelector('#sound').innerText`));
ok('text and fonts', await js(`document.fonts.ready.then(()=>document.fonts.check('16px "Aref Ruqaa"')&&document.fonts.check('16px "IBM Plex Sans Arabic"'))`));
ok('quran loads', (await js(`fetch('data/quran.json').then(r=>r.json()).then(q=>q.length)`)) === 114);
ok('phone alarm set', /muezzinsham/.test(sh('dumpsys alarm')) && log().includes('next '), log().match(/next .*/)?.[0]);
// YouTube, before the clock moves
await js(`document.querySelector('#lib [data-play="'+[...document.querySelectorAll('#lib [data-play]')][3].dataset.play+'"]').click()`); await sleep(12000); console.log('INFO youtube', await js(`document.querySelector('#air').innerText+' iframe='+!!document.querySelector('.yt iframe')+' src='+(document.querySelector('.yt iframe')?.src||'').slice(0,60)`)); shot('4-youtube'); await js(`document.querySelector('#airstop').click()`);

const PL = JSON.parse(await js(`JSON.stringify(muezzin.buildPlan())`)), when = (t, from = 0) => PL.ev.find(e => e[0] > from && PL.kinds[e[1]].t.includes(t))[0];
let T = await js('Date.now()') + 3600e3;
// 1 reminder, phone locked and asleep, app process gone
let at = when('على أذان الظهر', T); home(); await sleep(1500); sh(`am kill ${PKG}`); await sleep(500); const dead = !sh(`pidof ${PKG}`).trim(); dark(); clear(); clock(at - 20000); await sleep(1500); sh('dumpsys deviceidle force-idle'); const idle = sh('dumpsys deviceidle get deep').trim();
let l = await heard('finished'); ok(`reminder on a locked phone (app closed=${dead}, sleep=${idle})`, l && l.includes('horn.mp3'), l && l.match(/playing .*/)?.[0]); ok('screen stayed off', !awake()); await sleep(1000); ok('reminder text left on screen', notes().includes('الظهر'), notes());
// 2 adhan ten minutes later, still asleep
at = when('أذان الظهر حسب', at); clear(); clock(at - 15000); l = await heard('playing '); const late = await sh('date +%s') * 1000 - at; ok('adhan on a locked phone', l && l.includes('umayyad-group.mp3'), l && l.match(/playing .*/)?.[0]); await sleep(4000); const a = audio(); ok('phone is really playing sound', /started/.test(a), a); ok('plays as a service', service()); console.log('INFO delay under', late, 'ms'); sh('dumpsys deviceidle unforce'); sh('input keyevent 224'); await sleep(1500); shot('5-adhan-locked');
light(); await sleep(800); start(); await link(); await sleep(3500); ok('app opened during the adhan shows it', (await js(`document.querySelector('#air').hidden?'':document.querySelector('#air b').textContent`)).includes('الظهر'), await js(`document.querySelector('#air b').textContent`)); shot('6-opened'); ok('no double sound', await js('muezzin.player.paused')); clear(); await js(`document.querySelector('#airstop').click()`); ok('stop button stops it', await until(() => log().includes('stopped'), 6)); await sleep(800); ok('nothing left playing', !/started/.test(audio()) && !service());
// 3 app open at the time: the page plays, not the phone
at = when('أذان العصر حسب', at); clear(); clock(at - 12000); ok('open page plays its own adhan', await until(async () => await js(`!muezzin.player.paused&&muezzin.player.src.includes('umayyad')`) === true, 30)); await sleep(3000); l = log(); ok('phone leaves it to the page', l.includes('open page plays') && !l.includes('playing '), l.match(/the open.*/)?.[0]);
ok('sound is kept alive for a locked screen', await until(() => service(), 8)); dark(); await sleep(6000); const t1 = await js('muezzin.player.currentTime'); await sleep(4000); const t2 = await js('muezzin.player.currentTime'); ok('page sound goes on with the screen off', t2 - t1 > 2.5, `${t1} -> ${t2}`); light(); await sleep(500); await js(`document.querySelector('#airstop').click()`); ok('and lets go afterwards', await until(() => !service(), 15));
// 4 silent phone
at = when('أذان المغرب حسب', at); home(); sh('cmd notification set_dnd none'); await sleep(800); const mode = sh('dumpsys audio').match(/mode \(external\) = (\w+)|ringer mode.*?(\w+)$/im)?.[0]; clear(); dark(); clock(at - 12000); l = await until(() => /silent alert|playing /.test(log()) && log(), 30); ok(`phone on silent: alert only (${mode})`, l && l.includes('silent alert'), l && l.match(/(silent|playing).*/)?.[0]); sh('cmd notification set_dnd off'); light(); await sleep(500);
// 5 fajr to the very end
at = when('أذان الفجر حسب', at); home(); await sleep(500); dark(); clear(); clock(at - 12000); l = await heard('finished'); ok('fajr adhan plays to its end', l && l.includes('adhan-fajr.mp3'), l && l.match(/playing .*/)?.[0]); await sleep(1500); ok('dua after the adhan', notes().includes('دعاء بعد'), notes()); sh('input keyevent 224'); await sleep(1200); shot('7-dua');
// 6 after a restart, without opening the app; first iftar of Ramadan
at = when('أذان المغرب حسب', Date.UTC(2027, 1, 12)); adb('reboot'); await sleep(8000); adb('wait-for-device'); await until(() => sh('getprop sys.boot_completed').trim() === '1', 120); adb('root'); await sleep(2000); adb('wait-for-device'); const armed = await until(() => log().includes('next '), 60); ok('alarm set again after a restart', armed, armed && log().match(/next .*/)?.[0]);
clear(); dark(); clock(at - 15000); l = await heard('playing '); ok('Ramadan iftar: cannon, then the adhan', l && /cannon.mp3.*umayyad-group.mp3/.test(l), l && l.match(/playing .*/)?.[0]); await sleep(7000); ok('sound is on', /started/.test(audio())); light(); await sleep(1000); start(); await link(); await sleep(4000); shot('8-ramadan'); await js(`document.querySelector('#airstop').click()`);
const crash = adb('logcat', '-d', '-s', 'AndroidRuntime:E'); ok('no crashes', !crash.includes(PKG), crash.slice(0, 1500));
const bad = res.filter(r => !r[1]).length; console.log(`${res.length - bad} of ${res.length} passed`); process.exit(bad ? 1 : 0);
