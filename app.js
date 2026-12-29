'use strict';
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (n, c = 'i') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const MIN = 60000, DAY = 864e5;

/* ---------- settings, kept in this browser ---------- */
const city = r => ({ar: r[1], en: r[2], cc: r[3], la: r[4], lo: r[5], tz: r[6]});
const S = {lang: 'ar', city: city(CITIES[0]), method: 'auto', asr: 'Shafi', h12: true, lead: 10, tone: 'horn', hij: 0, vol: .8, sound: false,
  group: 'ne', surah: 1, tr: false, qs: 30, adj: {fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0}};
try { const o = JSON.parse(localStorage.getItem('muezzin.v1') || '{}'); Object.assign(S, o, {adj: {...S.adj, ...o.adj}}); } catch {}
const save = () => { try { localStorage.setItem('muezzin.v1', JSON.stringify(S)); } catch {} };
let preview = false; // shows Ramadan mode now, never saved
const T = (ar, en) => S.lang === 'ar' ? ar : en;

/* ---------- prayer times ---------- */
const PR = {fajr: ['الفجر', 'Fajr'], sunrise: ['الشروق', 'Sunrise'], dhuhr: ['الظهر', 'Dhuhr'], asr: ['العصر', 'Asr'], maghrib: ['المغرب', 'Maghrib'], isha: ['العشاء', 'Isha']};
const KEYS = Object.keys(PR), FIVE = KEYS.filter(k => k !== 'sunrise');
const pname = k => T(...PR[k]);
const METHODS = {MoonsightingCommittee: ['لجنة رؤية الهلال (بريطانيا)', 'Moonsighting Committee (UK)'], MuslimWorldLeague: ['رابطة العالم الإسلامي', 'Muslim World League'], Egyptian: ['الهيئة المصرية (مصر والشام)', 'Egyptian Authority (Egypt, Levant)'],
  UmmAlQura: ['أم القرى (السعودية)', 'Umm al-Qura (Saudi Arabia)'], Dubai: ['الإمارات', 'UAE'], Qatar: ['قطر', 'Qatar'], Kuwait: ['الكويت', 'Kuwait'], Karachi: ['جامعة كراتشي', 'Karachi'], Turkey: ['ديانت (تركيا)', 'Diyanet (Türkiye)'],
  Singapore: ['سنغافورة وماليزيا وإندونيسيا', 'Singapore, Malaysia, Indonesia'], NorthAmerica: ['أمريكا الشمالية ISNA', 'North America ISNA'], Tehran: ['طهران', 'Tehran'], France12: ['فرنسا 12°', 'France 12°'], Morocco: ['المغرب 19°/17°', 'Morocco 19°/17°']};
const CUSTOM = {France12: [12, 12], Morocco: [19, 17]};
const BY = {}; for (const [m, l] of Object.entries({MoonsightingCommittee: 'GB IE', Egyptian: 'EG SY LB JO PS IL IQ SD LY SO DJ', UmmAlQura: 'SA YE BH', Dubai: 'AE', Qatar: 'QA', Kuwait: 'KW', Karachi: 'PK IN BD AF LK NP', Turkey: 'TR', Singapore: 'SG MY ID BN', NorthAmerica: 'US CA', Tehran: 'IR', France12: 'FR', Morocco: 'MA'})) for (const c of l.split(' ')) BY[c] = m;
const methodOf = c => S.method === 'auto' ? BY[c.cc] || 'MuslimWorldLeague' : S.method;

const dtf = {}; const fmt = (loc, o) => dtf[loc + JSON.stringify(o)] ||= new Intl.DateTimeFormat(loc, o);
const partsIn = (ms, tz) => { const o = {}; for (const p of fmt('en-GB', {timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric'}).formatToParts(ms)) o[p.type] = +p.value; return [o.year, o.month, o.day]; };
const addDays = ([y, m, d], n) => { const t = new Date(Date.UTC(y, m - 1, d + n)); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; };
const noon = d => Date.UTC(d[0], d[1] - 1, d[2], 12);
const hijri = d => { const o = {}; for (const p of fmt('en-u-ca-islamic-umalqura', {timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric'}).formatToParts(noon(d) + S.hij * DAY)) o[p.type] = parseInt(p.value); return {d: o.day, m: o.month, y: o.year}; };
const HM = [['محرم','Muharram'],['صفر','Safar'],['ربيع الأول','Rabi al-Awwal'],['ربيع الآخر','Rabi al-Thani'],['جمادى الأولى','Jumada al-Ula'],['جمادى الآخرة','Jumada al-Akhirah'],['رجب','Rajab'],['شعبان','Shaban'],['رمضان','Ramadan'],['شوال','Shawwal'],['ذو القعدة','Dhu al-Qadah'],['ذو الحجة','Dhu al-Hijjah']];
const isRam = d => hijri(d).m === 9;

function times(c, d, own) {
  const A = adhan, k = methodOf(c), co = new A.Coordinates(c.la, c.lo);
  let p; if (CUSTOM[k]) { p = A.CalculationMethod.Other(); [p.fajrAngle, p.ishaAngle] = CUSTOM[k]; } else p = A.CalculationMethod[k]();
  p.madhab = A.Madhab[S.asr]; p.highLatitudeRule = A.HighLatitudeRule.recommended(co); p.polarCircleResolution = A.PolarCircleResolution.AqrabYaum;
  if (own) p.adjustments = {...S.adj};
  if (k === 'UmmAlQura' && isRam(d)) p.adjustments.isha += 30;
  const t = new A.PrayerTimes(co, new Date(d[0], d[1] - 1, d[2]), p), o = {};
  for (const x of KEYS) o[x] = +t[x];
  return o;
}
const clock = (ms, tz = S.city.tz, suffix = true) => { if (!isFinite(ms)) return '–';
  const p = {}; for (const x of fmt('en-GB', {timeZone: tz, hour: 'numeric', minute: '2-digit', hourCycle: 'h23'}).formatToParts(ms)) p[x.type] = x.value;
  let h = +p.hour; if (!S.h12) return String(h).padStart(2, '0') + ':' + p.minute;
  const s = h < 12 ? T('ص', 'am') : T('م', 'pm'); h = h % 12 || 12; return h + ':' + p.minute + (suffix ? ' ' + s : ''); };
const gdate = (d, o = {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}) => fmt(T('ar-SY-u-nu-latn', 'en-GB'), {timeZone: 'UTC', ...o}).format(noon(d));
const cname = c => T(c.ar || c.en, c.en);
const regions = {}; const region = cc => { try { return (regions[S.lang] ||= new Intl.DisplayNames([S.lang], {type: 'region'})).of(cc); } catch { return cc; } };
const place = c => c.en === 'Jerusalem' ? cname(c) : `${cname(c)}${T('،', ',')} ${region(c.cc)}`;

/* ---------- the day's programme: what plays, and when ---------- */
const TITLES = {
  suhoor: e => T('وقائع السحر وابتهالات الجامع الأموي', 'Suhoor: pre-dawn supplications'), imsak: e => T('مدفع الإمساك', 'Imsak cannon'),
  remind: e => T(`تذكير قبل أذان ${PR[e.p][0]}`, `Reminder before ${PR[e.p][1]}`), nasheed: e => T('توفيق المنجد قبل أذان المغرب', 'Tawfiq al-Munajjid before Maghrib'),
  iftar: e => T('مدفع الإفطار ثم أذان المغرب', 'Iftar cannon, then the Maghrib adhan'), adhan: e => T(`أذان ${PR[e.p][0]}`, `${PR[e.p][1]} adhan`)};
const ICON = {suhoor: 'drum', imsak: 'cannon', remind: 'horn', nasheed: 'lantern', iftar: 'cannon'};
function programme(d, ram = isRam(d) || preview) {
  const t = times(S.city, d, true), L = S.lead * MIN, out = [];
  for (const p of FIVE) {
    if (ram && p === 'fajr') out.push({at: t.fajr - 60 * MIN, type: 'suhoor', p}, {at: t.fajr - L, type: 'imsak', p});
    else out.push({at: t[p] - L, type: ram && p === 'maghrib' ? 'nasheed' : 'remind', p});
    out.push({at: t[p], type: ram && p === 'maghrib' ? 'iftar' : 'adhan', p});
  }
  return out.filter(e => isFinite(e.at)).sort((a, b) => a.at - b.at);
}

/* ---------- sound ---------- */
const player = new Audio(); player.preload = 'auto'; player.playsInline = true;
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let ac, master, unlocked = false, nodes = [];
async function unlock() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); master = ac.createGain(); master.connect(ac.destination); level(); }
  try { await ac.resume(); } catch {}
  if (!unlocked) { unlocked = true; if (player.paused && !player.src) { player.src = SILENT; try { await player.play(); } catch { unlocked = false; } } }
  loadYT(); try { await navigator.wakeLock?.request('screen'); } catch {}
}
function level() { const v = S.sound ? S.vol : 0; if (master) master.gain.value = v; player.volume = $('#qaudio').volume = S.vol; player.muted = $('#qaudio').muted = !S.sound; try { yt?.[S.sound ? 'unMute' : 'mute'](); yt?.setVolume(S.vol * 100); } catch {} }
const keep = n => (nodes.push(n), n);
function cannon() { // blast, low boom, then the echo off Mount Qasioun
  if (!ac) return; const t = ac.currentTime + .05, len = 3, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / ac.sampleRate * 2.6);
  const out = ac.createGain(); out.gain.value = .95; out.connect(master);
  for (const [dt, g, f] of [[0, 1, 1500], [.62, .3, 520], [1.25, .14, 330]]) {
    const s = keep(ac.createBufferSource()), lp = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = b; lp.type = 'lowpass'; lp.frequency.setValueAtTime(f, t + dt); lp.frequency.exponentialRampToValueAtTime(70, t + dt + 1.6); a.gain.value = g; s.connect(lp).connect(a).connect(out); s.start(t + dt);
    const o = keep(ac.createOscillator()), h = ac.createGain(); o.frequency.setValueAtTime(95, t + dt); o.frequency.exponentialRampToValueAtTime(30, t + dt + .9); h.gain.setValueAtTime(g * .9, t + dt); h.gain.exponentialRampToValueAtTime(.001, t + dt + 1.5); o.connect(h).connect(out); o.start(t + dt); o.stop(t + dt + 1.6);
  }
  const m = $('#mosque'); m.classList.remove('boom'); void m.getBoundingClientRect(); m.classList.add('boom');
}
function tone(kind = S.tone) {
  if (!ac) return; const t = ac.currentTime + .05;
  if (kind === 'horn') for (const [dt, d] of [[0, .55], [.8, 1.1]]) for (const f of [233, 294]) {
    const o = keep(ac.createOscillator()), lp = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 1100; g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(.16, t + dt + .06); g.gain.setValueAtTime(.16, t + dt + d - .1); g.gain.linearRampToValueAtTime(0, t + dt + d); o.connect(lp).connect(g).connect(master); o.start(t + dt); o.stop(t + dt + d + .05);
  } else [392, 494, 587, 784].forEach((f, i) => [1, 2, 3].forEach(h => { const o = keep(ac.createOscillator()), g = ac.createGain(), s = t + i * .42; o.frequency.value = f * h; g.gain.setValueAtTime(.2 / h ** 1.6, s); g.gain.exponentialRampToValueAtTime(.0005, s + 2.2 / h); o.connect(g).connect(master); o.start(s); o.stop(s + 2.3); }));
}
const wait = ms => new Promise(r => setTimeout(r, ms));

/* recordings the visitor adds, stored on this device only */
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('muezzin', 1); r.onupgradeneeded = () => r.result.createObjectStore('rec', {keyPath: 'id', autoIncrement: true}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const db = await idb(); return new Promise((ok, no) => { const t = db.transaction('rec', mode), q = f(t.objectStore('rec')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
let recs = [];
const loadRecs = async () => { try { recs = await tx('readonly', s => s.getAll()); } catch { recs = []; } };

/* adhan recordings shipped beside the page, see audio/CREDITS.txt */
const K = ['بصوت أحمد خلف', 'recited by Ahmed Khalaf'];
const BUNDLED = {adhan: [1, 2].map(n => ({src: `audio/adhan-${n}.mp3`, ar: K[0], en: K[1]})), adhanFajr: [{src: 'audio/adhan-fajr.mp3', ar: K[0], en: K[1]}], nasheed: [], suhoor: []};
/* originals on YouTube: played inside the page only where the site is hosted normally */
const Y = {
  adhan: [['YuYuMJIZ5D8', 'الأذان من الجامع الأموي بدمشق'], ['IJH5fMv9ALA', 'أذان الأموي الجماعي بصوت رابطة دمشق'], ['eLCy0aUIOAo', 'الأذان الجماعي في الجامع الأموي الكبير']],
  maghrib: [['tr__MvP6x0c', 'أذان المغرب بصوت توفيق المنجد'], ['jahxYg0lekY', 'أذان المغرب الجماعي، رابطة المنشدين في الجامع الأموي']],
  adhanFajr: [['odIFPs5AnEY', 'أذان صلاة الصبح']],
  nasheed: [['EExaCknmQSI', 'رمضان تجلى وابتسم (تفريدة)'], ['XgMdSFq_R0c', 'رمضان تجلى وابتسم'], ['rnr9MgTaWIs', 'ابتهالات رمضان تجلى'], ['QYoI0Czsgfs', 'توفيق المنجد وسليمان داود وحمزة شكور']],
  suhoor: [['8kE7VUOzFBM', 'إلهي يا إله الكون، من المسجد الأموي'], ['eOHHzmwoEvo', 'روّح فؤادك، ابتهالات السحر'], ['ZniAe7IqFGk', 'مولاي ضاقت بي الأرجاء'], ['SQbM4QVmDuw', 'بحمدك يا إلهي بدأت قولي']]};
let yt = null, ytOK = false, ytAsked = false;
function loadYT() { if (ytAsked || window.claude || !/^https?:$/.test(location.protocol)) return; ytAsked = true; window.onYouTubeIframeAPIReady = () => { ytOK = true; }; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s); }
function playYT(id) { return new Promise(done => { const box = $('#air .yt'); box.innerHTML = '<div></div>'; let ended = false; const end = ok => { if (!ended) { ended = true; done(ok); } }; endNow = end;
  const guard = setTimeout(() => end(false), 15000);
  yt = new YT.Player(box.firstChild, {videoId: id, host: 'https://www.youtube-nocookie.com', playerVars: {autoplay: 1, playsinline: 1, rel: 0}, events: {onReady: e => { level(); e.target.playVideo(); }, onError: () => end(false), onStateChange: e => { if (e.data === 1) clearTimeout(guard); if (e.data === 0) end(true); }}}); }); }

let run = 0, endNow = null, url = null, nowOn = null, hideAt = 0;
function hush() { run++; $('#qaudio').pause(); endNow?.(false); endNow = null; player.pause(); for (const n of nodes) { try { n.stop(); } catch {} } nodes = []; try { yt?.destroy(); } catch {} yt = null; $('#air .yt').innerHTML = ''; }
function playFile(src) { return new Promise(done => { endNow = done; player.src = src; player.onended = () => done(true); player.onerror = () => done(false); player.play().catch(() => done(false)); }); }
const slotOf = e => e.type === 'nasheed' || e.type === 'suhoor' ? e.type : e.p === 'fajr' ? 'adhanFajr' : 'adhan';
function sources(slot, p) {
  const mine = recs.filter(r => r.slot === slot); if (mine.length) return mine.map(r => ({name: r.name, blob: r.blob}));
  if (BUNDLED[slot].length) return BUNDLED[slot].map(b => ({name: T(b.ar, b.en), src: b.src}));
  const l = p === 'maghrib' && slot === 'adhan' ? [...Y.maghrib, ...Y.adhan] : Y[slot]; return ytOK ? l.map(([id, name]) => ({name, id})) : [];
}
async function playSlot(slot, p, me, all) {
  const l = sources(slot, p); if (!l.length) return false;
  const start = Math.floor(Date.now() / DAY) % l.length; let any = false;
  for (let i = 0; i < l.length && me === run; i++) { const s = l[(start + i) % l.length]; let ok;
    if (s.blob) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(s.blob); ok = await playFile(url); } else ok = s.src ? await playFile(s.src) : await playYT(s.id);
    any ||= ok; if (ok && !all) break; }
  return any;
}
const pick = l => l[Math.floor(Date.now() / DAY) % l.length];
const dua = k => DUAS.find(d => d.k === k);
const WORDS = {fajr: ['725', '656', '574'], dhuhr: ['527', '528', '645'], asr: ['574', '528', '233'], maghrib: ['521', '1957', '615'], isha: ['656', '645', '615']};
const wordFor = p => { const n = pick(WORDS[p]); return HADITH.find(h => h.ra.endsWith(' ' + n)); };
async function broadcast(e, test) {
  hush(); const me = run, alive = () => me === run; nowOn = e; hideAt = Date.now() + (S.lead + 2) * MIN;
  const evening = e.type === 'nasheed' || e.type === 'iftar';
  const w = e.type === 'adhan' || e.type === 'iftar' ? HADITH.find(h => h.ra === 'صحيح البخاري 611') : e.type === 'nasheed' ? dua('iftar') : e.type === 'suhoor' || e.type === 'imsak' ? HADITH.find(h => h.ra === 'صحيح البخاري 1923') : wordFor(e.p);
  const big = {adhan: T(`حان الآن موعد أذان ${PR[e.p][0]} حسب توقيت ${cname(S.city)}`, `It is time for ${PR[e.p][1]} in ${cname(S.city)}`), remind: T(`بقي ${S.lead} دقائق على أذان ${PR[e.p][0]}`, `${S.lead} minutes until ${PR[e.p][1]}`),
    nasheed: T(`بقي ${S.lead} دقائق على الإفطار، مع توفيق المنجد`, `${S.lead} minutes until iftar, with Tawfiq al-Munajjid`), suhoor: T('وقت السحور', 'Time for suhoor'), imsak: T(`الإمساك: بقي ${S.lead} دقائق على الفجر`, `Imsak: ${S.lead} minutes until Fajr`)};
  big.iftar = big.adhan; showAir(e, (test ? T('تجربة: ', 'Test: ') : '') + big[e.type], w);
  if (e.type === 'iftar' || e.type === 'imsak') cannonShow();
  if (!S.sound) return; await unlock(); if (!alive()) return;
  let played = true;
  if (e.type === 'remind') { tone(); return; }
  if (e.type === 'imsak') { cannon(); return; }
  if (e.type === 'iftar') { cannon(); await wait(4200); if (!alive()) return; }
  if (evening && e.type === 'nasheed' || e.type === 'suhoor') { tone(); await wait(2600); if (!alive()) return; played = await playSlot(slotOf(e), e.p, me, true); }
  else { played = await playSlot(slotOf(e), e.p, me, false); if (!played && alive()) tone('chime'); }
  if (!alive()) return;
  if (!played) $('#air small').append(' · ' + T('لا يوجد تسجيل لهذه الفقرة بعد، أضفه من قسم الأناشيد', 'No recording for this yet, add one under Nasheed'));
  if (e.type === 'iftar' || e.type === 'adhan') { if (!played) await wait(20000); if (alive()) { showAir(e, T('دعاء بعد الأذان', 'Dua after the adhan'), dua('adhan')); if (e.type === 'iftar') { await wait(45000); if (alive()) showAir(e, T('دعاء الإفطار', 'Dua when breaking the fast'), dua('iftar')); } } }
}
function cannonShow() { const m = $('#mosque'); m.classList.remove('boom'); void m.getBoundingClientRect(); m.classList.add('boom'); }
function showAir(e, title, w) {
  $('#air').hidden = false; $('#air .big use').setAttribute('href', '#i-' + (ICON[e.type] || 'mosque')); $('#air b').textContent = title;
  $('#air .q').textContent = T(w.ar, w.en); $('#air .q').style.font = S.lang === 'en' ? '17px/1.6 "IBM Plex Sans Arabic",sans-serif' : ''; $('#air small').textContent = T(w.ra, w.re); airBtn();
}
function airBtn() { $('#airsound').textContent = S.sound ? T('اكتم الصوت', 'Mute') : T('الصوت مكتوم، شغّله', 'Muted, turn on'); }
$('#airstop').onclick = () => { hush(); $('#air').hidden = true; nowOn = null; };
async function setSound(on) { S.sound = on; save(); level(); soundUI(); if (on) await unlock(); level(); if (on && nowOn && player.paused && !yt) broadcast(nowOn); }
$('#sound').onclick = () => setSound(!S.sound); $('#airsound').onclick = () => setSound(!S.sound);
function soundUI() { const b = $('#sound'); b.setAttribute('aria-pressed', S.sound); b.querySelector('use').setAttribute('href', S.sound ? '#i-sound' : '#i-mute'); b.querySelector('span').textContent = S.sound ? T('الصوت شغّال', 'Sound on') : T('الصوت مكتوم', 'Sound off'); airBtn(); }
$('#qaudio').onplay = () => { if (!S.sound) setSound(true); };
addEventListener('pointerdown', () => { if (S.sound && !unlocked) unlock(); });

/* ---------- live screen ---------- */
let day, T0, T1, prog, dayKey = '', last = Date.now(), nextUp;
function loadDay() { const c = S.city, d = partsIn(Date.now(), c.tz); day = d; dayKey = d.join() + c.la + c.lo; T0 = times(c, d, true); T1 = times(c, addDays(d, 1), true); const Tm = times(c, addDays(d, -1), true); T0.prevIsha = Tm.isha;
  prog = programme(d); queue = [...programme(addDays(d, -1)), ...prog, ...programme(addDays(d, 1))]; }
let queue = [];
function tick() {
  const n = Date.now(); if (partsIn(n, S.city.tz).join() + S.city.la + S.city.lo !== dayKey) { loadDay(); paint(); }
  const due = queue.filter(e => e.at > last && e.at <= n && n - e.at < 120000).pop(); last = n; if (due) broadcast(due); // after sleep only the newest item plays
  if (nowOn && n > hideAt && player.paused && !yt) { $('#air').hidden = true; nowOn = null; }
  const u = nextPrayer(n); if (!nextUp || u.k !== nextUp.k || u.at !== nextUp.at) { nextUp = u; paintTimes(); paintProg(); }
  let s = Math.max(0, Math.ceil((u.at - n) / 1000)); const f = x => String(x).padStart(2, '0'); $('#count').textContent = `${Math.floor(s / 3600)}:${f(Math.floor(s / 60) % 60)}:${f(s % 60)}`;
}
function nextPrayer(n) { if (T0.prevIsha > n) return {k: 'isha', at: T0.prevIsha}; for (const k of FIVE) if (T0[k] > n) return {k, at: T0[k]}; return {k: 'fajr', at: T1.fajr}; }
function sky() {
  const n = Date.now(), t = T0, h = $('#hero'), s = n < t.fajr || n > t.isha ? 'night' : n < t.sunrise + 15 * MIN ? 'dawn' : n < t.asr ? 'day' : n < t.maghrib - 35 * MIN ? 'late' : n < t.maghrib + 40 * MIN ? 'dusk' : 'night';
  h.dataset.sky = s; let f = (n - t.sunrise) / (t.maghrib - t.sunrise); if (f < 0 || f > 1 || s === 'night') f = .62; const x = 12 + f * 42, y = s === 'night' ? 9 : 52 - Math.sin(f * Math.PI) * 44;
  $('#orb').style.cssText = `--x:${x.toFixed(1)};--y:${y.toFixed(1)}`;
}
const paintTimes = () => { const n = Date.now(), tom = nextUp.at === T1.fajr, t = tom ? T1 : T0; $('#times').innerHTML = KEYS.map(k => `<div class="${nextUp.at === t[k] ? 'on' : t[k] < n ? 'past' : ''}">${icon(k)}<span>${tom && k === 'fajr' ? T('فجر الغد', 'Fajr tomorrow') : pname(k)}</span><b>${clock(t[k], undefined, false)}</b><small>${S.h12 ? clock(t[k]).split(' ')[1] || '' : '&nbsp;'}</small></div>`).join('');
  $('#next').textContent = T(`${PR[nextUp.k][0]} بعد`, `${PR[nextUp.k][1]} in`); };
const ytName = {adhan: ['الأذان الجماعي من الجامع الأموي', 'the Umayyad Mosque adhan'], adhanFajr: ['أذان الفجر', 'the Fajr adhan'], nasheed: ['توفيق المنجد', 'Tawfiq al-Munajjid'], suhoor: ['ابتهالات السحر من الأموي', 'suhoor from the Umayyad Mosque']};
function what(e) {
  if (e.type === 'remind') return T(`${S.tone === 'horn' ? 'زمّور' : 'نغمة'} ثم دعاء أو حديث على الشاشة`, `${S.tone === 'horn' ? 'Horn' : 'Chime'}, then a dua or hadith on screen`);
  if (e.type === 'imsak') return T('طلقة مدفع واحدة', 'One cannon shot');
  const k = slotOf(e), l = sources(k, e.p), n = l.length ? pick(l).name : null;
  return (e.type === 'iftar' ? T('مدفع، ثم ', 'Cannon, then ') : '') + (n ? (e.type === 'iftar' || e.type === 'adhan' ? n : T('يشغّل: ', 'plays: ') + n) : e.type === 'adhan' || e.type === 'iftar' ? T('نغمة هادئة إلى أن تضيف تسجيل أذان', 'a soft chime until you add an adhan recording') : T('بانتظار تسجيل تضيفه', 'waiting for a recording you add'));
}
let listed = [];
function paintProg() { const n = Date.now(), tom = prog.every(e => e.at < n); listed = tom ? programme(addDays(day, 1)) : prog; const up = listed.find(e => e.at > n);
  $('#today h2').textContent = tom ? T('برنامج الغد يعمل وحده', 'Tomorrow, on its own') : T('برنامج اليوم يعمل وحده', 'Today, on its own');
  $('#prog').innerHTML = listed.map((e, i) => `<li class="${e === up ? 'up' : e.at < n ? 'past' : ''}"><time>${clock(e.at, undefined, false)}</time>${icon(ICON[e.type] || e.p)}<div><h3>${TITLES[e.type](e)}</h3><p>${esc(what(e))}</p></div><button data-try="${i}">${T('جرّب', 'Try')}</button></li>`).join(''); }
$('#prog').onclick = e => { const b = e.target.closest('[data-try]'); if (b) { if (S.sound) unlock(); broadcast(listed[b.dataset.try], true); } };

/* ---------- Ramadan ---------- */
function ramadan() { const t = partsIn(Date.now(), S.city.tz); let days = [];
  for (let i = -30; i < 420; i++) { const d = addDays(t, i); if (isRam(d)) days.push(d); else if (days.length) { if (noon(days.at(-1)) >= noon(t)) break; days = []; } }
  return days; }
function paintRam() {
  const days = ramadan(), t = day, inR = isRam(t), left = Math.round((noon(days[0]) - noon(t)) / DAY), y = hijri(days[0]).y, idx = days.findIndex(d => d.join() === t.join());
  document.body.classList.toggle('ram-on', inR || preview);
  $('#ramhead').textContent = inR ? T('رمضان كريم، اليوم', 'Ramadan, day') : T(`بقي على رمضان ${y}`, `Until Ramadan ${y}`);
  $('#ramnum').textContent = inR ? idx + 1 : left + ' ' + (S.lang === 'en' ? left === 1 ? 'day' : 'days' : left === 1 ? 'يوم' : left === 2 ? 'يومان' : left <= 10 ? 'أيام' : 'يومًا'); if (S.lang === 'ar' && left === 2 && !inR) $('#ramnum').textContent = 'يومان';
  $('#ramsub').textContent = inR ? T(`من ${days.length} يومًا، والعيد المتوقع ${gdate(addDays(days.at(-1), 1))}`, `of ${days.length}; Eid is expected on ${gdate(addDays(days.at(-1), 1))}`) : T(`أول أيامه المتوقع ${gdate(days[0])}`, `Expected to begin on ${gdate(days[0])}`);
  $('#ramayah').innerHTML = `${esc(RAMADAN_AYAH.ar)}<span class="en">${S.lang === 'en' ? esc(RAMADAN_AYAH.en) : ''}</span><cite>${T(RAMADAN_AYAH.ra, RAMADAN_AYAH.re)}</cite>`;
  const d = inR ? t : days[0], a = times(S.city, d, true), b = times(S.city, addDays(d, 1), true), third = a.maghrib + (b.fajr - a.maghrib) * 2 / 3;
  const odd = days.filter((x, i) => i >= 20 && i % 2 === 0).map(x => addDays(x, -1));
  $('#ramicons').innerHTML = [['drum', T('المسحراتي والسحور', 'Suhoor'), clock(a.fajr - 60 * MIN)], ['cannon', T('الإمساك', 'Imsak'), clock(a.fajr - S.lead * MIN)], ['quran', T('الفجر وبداية الصوم', 'Fajr, the fast begins'), clock(a.fajr)], ['dates', T('الإفطار على تمر', 'Iftar with dates'), clock(a.maghrib)], ['lantern', T('العشاء ثم التراويح', 'Isha, then Tarawih'), clock(a.isha)], ['beads', T('الثلث الأخير من الليل', 'Last third of the night'), clock(third)], ['star', T('أول ليالي القدر المرجوّة', 'First odd night of the last ten'), gdate(odd[0], {day: 'numeric', month: 'long'})]].map(([i, l, v]) => `<div>${icon(i)}<span>${l}</span><b>${v}</b></div>`).join('');
  $('#imshead').textContent = T(`إمساكية رمضان ${y}، ${cname(S.city)}`, `Ramadan ${y} timetable, ${cname(S.city)}`);
  $('#ims').innerHTML = `<thead><tr>${[T('اليوم', 'Day'), T('التاريخ', 'Date'), T('الإمساك', 'Imsak'), ...KEYS.map(pname)].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>` + days.map((d, i) => { const a = times(S.city, d, true); return `<tr class="${d.join() === t.join() ? 'on' : ''}"><td>${i + 1}</td><td>${gdate(d, {weekday: 'short', day: 'numeric', month: 'short'})}</td><td class="key">${clock(a.fajr - S.lead * MIN, undefined, false)}</td>${KEYS.map(k => `<td class="${k === 'maghrib' ? 'key' : ''}">${clock(a[k], undefined, false)}</td>`).join('')}</tr>`; }).join('') + '</tbody>';
  const p = $('#preview'); p.hidden = inR; p.setAttribute('aria-pressed', preview); p.textContent = preview ? T('أوقف معاينة رمضان', 'Stop Ramadan preview') : T('شاهد الموقع في رمضان', 'See it in Ramadan mode');
}
$('#preview').onclick = () => { preview = !preview; loadDay(); paint(); if (preview) broadcast({type: 'iftar', p: 'maghrib', at: 0}, true); };

/* ---------- nasheed and recordings ---------- */
const SLOTS = [['nasheed', 'lantern', ['قبل أذان المغرب في رمضان', 'Before Maghrib in Ramadan'], ['توفيق المنجد أو غيره. يبدأ مع التذكير ويتوقف عند المدفع.', 'Tawfiq al-Munajjid or others. Starts with the reminder, stops at the cannon.']],
  ['suhoor', 'drum', ['وقت السحور', 'Suhoor'], ['وقائع السحر، منير عقلة. يبدأ قبل الفجر بساعة.', 'Suhoor recordings, Munir Aqla. Starts an hour before Fajr.']],
  ['adhan', 'mosque', ['الأذان', 'Adhan'], ['يعمل الآن بصوت أحمد خلف. أضف أذان الأموي ليحل محله.', 'Now recited by Ahmed Khalaf. Add the Umayyad adhan to replace it.']], ['adhanFajr', 'fajr', ['أذان الفجر', 'Fajr adhan'], ['وفيه «الصلاة خير من النوم»، بصوت أحمد خلف.', 'With “prayer is better than sleep”, recited by Ahmed Khalaf.']]];
function paintSlots() { $('#slots').innerHTML = SLOTS.map(([k, i, t, d]) => `<div class="slot"><h3>${icon(i)}${T(...t)}</h3><p>${T(...d)}</p><ul data-list="${k}"></ul><label class="pickfile">${T('أضف تسجيلًا من جهازك', 'Add a recording')}<input id="file-${k}" type="file" accept="audio/*,.mp3,.m4a" multiple data-slot="${k}"></label></div>`).join(''); paintRecs(); }
// redraws only the lists, so a second file picked meanwhile is not lost
function paintRecs() { for (const u of $$('[data-list]')) u.innerHTML = recs.filter(r => r.slot === u.dataset.list).map(r => `<li><span>${esc(r.name)}</span><button data-del="${r.id}">${T('حذف', 'Remove')}</button></li>`).join(''); }
$('#slots').onchange = async e => { const k = e.target.dataset.slot; if (!k) return; let ok = 0; const files = [...e.target.files]; e.target.value = '';
  for (const f of files) { try { await tx('readwrite', s => s.add({slot: k, name: f.name, blob: new Blob([f], {type: f.type || 'audio/mpeg'})})); ok++; } catch {} }
  await loadRecs(); paintRecs(); paintProg(); $('#recmsg').textContent = ok === files.length ? T('حُفظ التسجيل على هذا الجهاز وسيعمل في وقته.', 'Saved on this device. It will play at its time.') : T('لم يسمح المتصفح بحفظ الملف. جرّب متصفحًا آخر أو ملفًا أصغر.', 'The browser would not store the file. Try another browser or a smaller file.'); };
$('#slots').onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; try { await tx('readwrite', s => s.delete(+b.dataset.del)); } catch {} await loadRecs(); paintRecs(); paintProg(); };
const yv = id => 'https://www.youtube.com/watch?v=' + id, ys = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const LIB = [[['توفيق المنجد', 'Tawfiq al-Munajjid'], [...Y.nasheed, ...Y.suhoor, Y.maghrib[0]].map(([i, n]) => [n, yv(i)])],
  [['مؤذنو الجامع الأموي', 'Umayyad Mosque muezzins'], [...[Y.maghrib[1], ...Y.adhan].map(([i, n]) => [n, yv(i)]), ['قصة أذان الجوقة في المسجد الأموي', yv('cyA3WvatKrM')]]],
  [['وقائع السحر وقناة رياض الصالحين', 'Suhoor broadcasts, Riyad al-Saliheen TV'], [['فترة السحر 15 رمضان 1447، قناة رياض الصالحين', yv('WPw5YuENWt4')], ['فترة السحر 1 رمضان، مسجد بني أمية الكبير', yv('sKC9bVaMwuc')], ['فترة السحر 11 رمضان', yv('y056FRC6-YQ')], ['فترة السحر 24 رمضان', yv('mQh3ibXAFO8')], ['ابحث عن المزيد', ys('فترة السحر رمضان قناة رياض الصالحين')]]],
  [['منير عقلة', 'Munir Aqla'], [['لا يرتضي الله حبًا ليس يصحبه حب النبي', yv('tf4pK5gm1R4')], ['تفريدة نادرة: يا من ملكتم مهجتي', yv('Znka4pjALOY')], ['على بيت الله', yv('JtECqRoVx0w')], ['صفحته على فيسبوك', 'https://www.facebook.com/muneer.uqla/'], ['ابحث: منير عقلة في رمضان', ys('منير عقلة رمضان السحر الجامع الأموي')]]],
  [['مقاطع مختارة من فيسبوك', 'Picked Facebook clips'], [['المقطع الأول', 'https://www.facebook.com/share/v/1BsrvUCQdz/'], ['المقطع الثاني', 'https://www.facebook.com/share/v/153LoX2VFga/'], ['المقطع الثالث', 'https://www.facebook.com/share/r/19sP8Lt4PS/'], ['المقطع الرابع', 'https://www.facebook.com/share/r/1Ctjo7FkdF/']]]];
function paintLib() { $('#lib').innerHTML = LIB.map(([t, l]) => `<div><h4>${T(...t)}</h4>${l.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener" dir="rtl">${esc(n)}</a>`).join('')}</div>`).join('');
  $('#nashnote').textContent = window.claude ? T('الأذان جاهز. وللأناشيد والسحر أضف ملف الصوت مرة واحدة فيعمل وحده في وقته، ويبقى على جهازك ولا يراه أحد.', 'The adhan is ready. For nasheed and suhoor, add an audio file once and it plays by itself at its time. It stays on your device.') : T('التسجيلات الأصلية تعمل من يوتيوب في وقتها. وإن أضفت ملفك الخاص فله الأولوية، ويبقى على جهازك.', 'The originals play from YouTube at their time. A file you add takes priority and stays on your device.'); }

/* ---------- Quran ---------- */
let Q = null, loading = null; const NUM = n => String(n).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);
const bare = s => s.replace(/[\u0610-\u061a\u064b-\u065f\u06d6-\u06ed\u08d3-\u08ff\u0640]/g, '').replace(/\u0670/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
function quran() { return loading ||= (async () => { const r = await fetch('data/quran.json'); if (!r.ok) throw 0; const total = 2.2; let got = 0; const rd = r.body.getReader(), parts = [];
  for (;;) { const {done, value} = await rd.read(); if (done) break; got += value.length; parts.push(value); if (!Q) $('#qtext').textContent = T(`جارٍ تحميل المصحف، ${(got / 1e6).toFixed(1)} من ${total} ميغابايت`, `Loading the Quran, ${(got / 1e6).toFixed(1)} of ${total} MB`); }
  Q = JSON.parse(await new Blob(parts).text()); return Q; })().catch(e => { loading = null; $('#qtext').textContent = T('تعذّر تحميل المصحف. تحقق من الاتصال ثم اختر السورة مرة أخرى.', 'The Quran could not load. Check your connection and pick the surah again.'); throw e; }); }
async function openSurah(n, hit) { S.surah = n; save(); const s = SURAHS[n - 1]; $('#qname').textContent = T('سورة ' + s[1], `${s[2]} · ${s[1]}`); $('#qhear').href = 'https://quran.com/' + n; if (!window.claude) { $('#qaudio').hidden = false; $('#qhear').hidden = true; $('#qaudio').src = `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${n}.mp3`; } list(); try { await quran(); } catch { return; } if (S.surah !== n) return;
  const q = Q[n - 1], box = $('#qtext'); box.style.setProperty('--qs', S.qs + 'px');
  box.innerHTML = (n !== 1 && n !== 9 ? `<span class="bsm">${Q[0].ar[0]}</span>` : '') + q.ar.map((a, i) => `<span class="v" id="v${i + 1}"${hit === i + 1 ? ' data-hit' : ''}>${esc(a)}</span> <span class="n">﴿${NUM(i + 1)}﴾</span> ${S.tr ? `<span class="en">${i + 1}. ${esc(q.en[i])}</span>` : ''}`).join('');
  box.scrollTop = hit ? $('#v' + hit).offsetTop - box.offsetTop - 40 : 0; }
function list() { const f = $('#qfind').value.trim(), k = bare(f), box = $('#qlist');
  const l = SURAHS.filter(s => !k || bare(s[1]).includes(k) || s[2].toLowerCase().includes(k) || String(s[0]) === f);
  let h = l.map(s => `<button data-s="${s[0]}"${s[0] === S.surah ? ' aria-current="true"' : ''}><i>${s[0]}</i><span>${T(s[1], s[2])}<small>${T(s[4] ? 'مدنية،' : 'مكية،', s[4] ? 'Madinan,' : 'Makkan,')} ${s[5]} ${T('آية', 'verses')}</small></span></button>`).join('');
  if (k.length > 2 && Q) { const en = /[a-z]/.test(k), r = []; for (const c of Q) { (en ? c.en : c.ar).forEach((a, i) => { if (r.length < 60 && (en ? a.toLowerCase() : bare(a)).includes(k)) r.push([c.id, i + 1, a]); }); } h += r.map(([c, v, a]) => `<button data-s="${c}" data-v="${v}"><span class="${en ? '' : 'q'}">${esc(a.length > 110 ? a.slice(0, 110) + '…' : a)}<small>${T(SURAHS[c - 1][1], SURAHS[c - 1][2])} ${v}</small></span></button>`).join(''); }
  box.innerHTML = h || `<p>${T('لا نتيجة. جرّب كلمة أقصر من دون تشكيل.', 'Nothing found. Try a shorter word.')}</p>`; if (!k) { const c = box.querySelector('[aria-current]'); if (c) box.scrollTop = c.offsetTop - box.offsetTop - 60; } }
$('#qfind').oninput = () => { list(); if (!Q) quran().then(list, () => {}); };
$('#qlist').onclick = e => { const b = e.target.closest('[data-s]'); if (b) openSurah(+b.dataset.s, +b.dataset.v || 0); };
$('#qprev').onclick = () => openSurah(S.surah > 1 ? S.surah - 1 : 114); $('#qnext').onclick = () => openSurah(S.surah < 114 ? S.surah + 1 : 1);
$('#qtr').onclick = e => { S.tr = !S.tr; e.currentTarget.setAttribute('aria-pressed', S.tr); openSurah(S.surah); };
const size = d => { S.qs = Math.min(52, Math.max(22, S.qs + d)); save(); $('#qtext').style.setProperty('--qs', S.qs + 'px'); }; $('#qminus').onclick = () => size(-3); $('#qplus').onclick = () => size(3);

/* ---------- hadith, duas ---------- */
let topic = 'all'; const TOPICS = {all: ['الكل', 'All'], fast: ['الصيام ورمضان', 'Fasting and Ramadan'], pray: ['الصلاة والأذان', 'Prayer and adhan'], good: ['القرآن والأخلاق', 'Quran and character']};
const srcLine = (x, i, l) => `<div class="src"><a href="${x.u}" target="_blank" rel="noopener">${T(x.ra, x.re)}</a>${x.ga ? `<span>${T(x.ga + ' (الألباني)', x.ge + ' (al-Albani)')}</span>` : ''}<button data-copy="${l}${i}">${T('انسخ', 'Copy')}</button></div>`;
function paintWords() {
  $('#hchips').innerHTML = Object.entries(TOPICS).map(([k, t]) => `<button data-t="${k}" aria-pressed="${k === topic}">${T(...t)}</button>`).join('');
  $('#hlist').innerHTML = HADITH.map((x, i) => topic === 'all' || x.t === topic ? `<article class="card"><p>${T('الراوي: ' + x.na, x.ne)}</p><p class="q" dir="rtl">${esc(x.ar)}</p>${S.lang === 'en' ? `<p>${esc(x.en)}</p>` : ''}${srcLine(x, i, 'h')}</article>` : '').join('');
  $('#dlist').innerHTML = DUAS.map((x, i) => `<article class="card"><b>${T(x.ta, x.te)}</b><p class="${x.q ? 'ay q' : 'q'}" dir="rtl">${esc(x.ar)}</p>${S.lang === 'en' ? `<p>${esc(x.en)}</p>` : ''}${srcLine(x, i, 'd')}</article>`).join('');
  const l = isRam(day) || preview ? HADITH.filter(h => h.t === 'fast') : HADITH, x = pick(l); $('#hday').innerHTML = `<b>${T('حديث اليوم', 'Hadith of the day')}</b><p class="q" dir="rtl">${esc(x.ar)}</p>${S.lang === 'en' ? `<p>${esc(x.en)}</p>` : ''}<span>${T('رواه ' + x.na, x.ne)} · <a href="${x.u}" target="_blank" rel="noopener">${T(x.ra, x.re)}</a></span>`;
}
$('#hchips').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { topic = b.dataset.t; paintWords(); } };
document.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; const k = b.dataset.copy, x = (k[0] === 'h' ? HADITH : DUAS)[k.slice(1)]; try { await navigator.clipboard.writeText(`${x.ar}\n${S.lang === 'en' ? x.en + '\n' : ''}${T(x.ra, x.re)}`); b.textContent = T('نُسخ', 'Copied'); } catch { b.textContent = T('حدّد النص وانسخه', 'Select the text to copy'); } });
function ticker() {
  const r = isRam(day) || preview, o = Math.floor(Date.now() / DAY), take = (l, n) => Array.from({length: Math.min(n, l.length)}, (_, i) => l[(o + i) % l.length]);
  const items = [['pin', T(`مواقيت ${cname(S.city)} اليوم`, `${cname(S.city)} today`), FIVE.map(k => `${pname(k)} ${clock(T0[k], undefined, false)}`).join('   ')], ...(r ? [['cannon', T('الإفطار', 'Iftar'), clock(T0.maghrib)], ['dates', T('دعاء الإفطار', 'Iftar dua'), T(dua('iftar').ar, dua('iftar').en)]] : [])];
  const hs = take(HADITH.filter(h => h.ar.length < 130 && (!r || h.t === 'fast')), 5), ds = take(DUAS.filter(d => !d.q && d.ar.length < 130), 4); for (let i = 0; i < 5; i++) { if (hs[i]) items.push([r ? 'lantern' : 'star', T(hs[i].ra, hs[i].re), T(hs[i].ar, hs[i].en)]); if (ds[i]) items.push(['beads', T(ds[i].ta, ds[i].te), T(ds[i].ar, ds[i].en)]); }
  const one = items.map(([i, b, t]) => `<span>${icon(i)}<b>${esc(b)}</b>${esc(t)}</span>`).join(''), el = $('.run'); el.innerHTML = one + one.replace(/<span>/g, '<span aria-hidden="true">'); el.style.setProperty('--shift', S.lang === 'ar' ? '50%' : '-50%'); el.style.setProperty('--dur', Math.max(60, el.scrollWidth / 2 / 55) + 's');
}
$('#tickstop').onclick = e => { const off = $('#ticker').classList.toggle('off'); e.currentTarget.setAttribute('aria-pressed', off); e.currentTarget.querySelector('use').setAttribute('href', off ? '#i-play' : '#i-pause'); };

/* ---------- world cities ---------- */
const same = (a, b) => a.la === b.la && a.lo === b.lo;
function paintBoard() { $('#gchips').innerHTML = Object.entries(GROUPS).map(([k, t]) => `<button data-g="${k}" aria-pressed="${k === S.group}">${T(...t)}</button>`).join(''); const n = Date.now();
  $('#board').innerHTML = `<thead><tr><th scope="col">${T('المدينة', 'City')}</th><th scope="col">${T('الآن', 'Now')}</th>${KEYS.map(k => `<th scope="col">${pname(k)}</th>`).join('')}</tr></thead><tbody>` + CITIES.map((r, i) => { if (r[0] !== S.group) return ''; const c = city(r), me = same(c, S.city), t = times(c, partsIn(n, c.tz), me), up = FIVE.find(k => t[k] > n) || 'fajr'; return `<tr class="${me ? 'me' : ''}"><td><button data-c="${i}">${esc(cname(c))}</button></td><td>${clock(n, c.tz)}</td>${KEYS.map(k => `<td class="${k === up ? 'up' : ''}">${clock(t[k], c.tz, false)}</td>`).join('')}</tr>`; }).join('') + '</tbody>'; }
$('#gchips').onclick = e => { const b = e.target.closest('[data-g]'); if (b) { S.group = b.dataset.g; save(); paintBoard(); } };
$('#board').onclick = e => { const b = e.target.closest('[data-c]'); if (b) choose(city(CITIES[b.dataset.c])); };
let world = null, shown = [];
const flat = s => bare(s.normalize('NFD').replace(/[\u0300-\u036f‘’'`-]/g, '')).replace(/^ال/, '');
function find() { const q = flat($('#find').value.trim()); let h = '';
  if (!q) { shown = CITIES.map(city); let i = 0; for (const [g, t] of Object.entries(GROUPS)) { h += `<h4>${T(...t)}</h4>`; for (const r of CITIES) if (r[0] === g) h += `<button data-i="${i++}">${esc(cname(city(r)))}</button>`; } }
  else { shown = CITIES.map(city).filter(c => flat(c.ar).includes(q) || flat(c.en).includes(q)); if (world) { const more = []; for (const w of world) { if (w.f.includes(q) && !shown.some(c => Math.abs(c.la - w.r[2]) < .02 && Math.abs(c.lo - w.r[3]) < .02)) more.push(w); } more.sort((a, b) => b.f.startsWith(q) - a.f.startsWith(q)); shown.push(...more.slice(0, 40).map(({r}) => ({en: r[0], cc: r[1], la: r[2], lo: r[3], tz: r[4]}))); }
    h = shown.map((c, i) => `<button data-i="${i}"><span>${esc(cname(c))}</span><small>${c.en === 'Jerusalem' ? '' : esc(region(c.cc))}</small></button>`).join('') || `<p>${world ? T('لم نجد المدينة. جرّب اسمها بالإنجليزية أو أقرب مدينة كبيرة.', 'Not found. Try the nearest larger town.') : T('جارٍ تحميل مدن العالم…', 'Loading world cities…')}</p>`; }
  $('#found').innerHTML = h; }
async function openPick() { $('#pick').showModal(); $('#find').value = ''; find(); if (!world) try { const r = await (await fetch('data/cities.json')).json(); world = r.map(x => ({r: x, f: flat(x[0])})); find(); } catch {} }
$('#city').onclick = openPick; $('#more').onclick = openPick; $('#pickx').onclick = () => $('#pick').close(); $('#find').oninput = find;
$('#found').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { choose(shown[b.dataset.i]); $('#pick').close(); } };
function choose(c) { S.city = c; for (const k of KEYS) S.adj[k] = 0; save(); last = Date.now(); loadDay(); paint(); }

/* ---------- options ---------- */
const sel = (id, l, opts, v) => `<label>${l}<select id="o-${id}">${opts.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
function paintOpts() { const auto = METHODS[BY[S.city.cc] || 'MuslimWorldLeague'];
  $('#opts').innerHTML = sel('method', T('طريقة الحساب', 'Calculation method'), [['auto', T('تلقائي: ', 'Automatic: ') + T(...auto)], ...Object.entries(METHODS).map(([k, t]) => [k, T(...t)])], S.method) + sel('asr', T('وقت العصر', 'Asr time'), [['Shafi', T('الجمهور (شافعي ومالكي وحنبلي)', 'Standard (Shafi, Maliki, Hanbali)')], ['Hanafi', T('حنفي (أبعد)', 'Hanafi (later)')]], S.asr)
   + sel('lead', T('التذكير قبل الأذان', 'Reminder before the adhan'), [5, 10, 15, 20].map(n => [n, n + ' ' + T(n > 10 ? 'دقيقة' : 'دقائق', 'minutes')]), S.lead) + sel('tone', T('صوت التذكير', 'Reminder sound'), [['horn', T('زمّور', 'Horn')], ['chime', T('نغمة هادئة', 'Soft chime')]], S.tone)
   + sel('hij', T('تعديل التاريخ الهجري', 'Shift the Hijri date'), [[-2, T('ناقص يومين', '−2 days')], [-1, T('ناقص يوم', '−1 day')], [0, T('حسب أم القرى', 'Umm al-Qura calendar')], [1, T('زائد يوم', '+1 day')], [2, T('زائد يومين', '+2 days')]], S.hij) + sel('h12', T('شكل الساعة', 'Clock'), [[true, T('12 ساعة', '12-hour')], [false, T('24 ساعة', '24-hour')]], S.h12)
   + `<label>${T('مستوى الصوت', 'Volume')}<input id="o-vol" type="range" min="0.05" max="1" step="0.05" value="${S.vol}"></label><fieldset><legend>${T(`تعديل كل صلاة بالدقائق في ${cname(S.city)}`, `Minutes to add or take away in ${cname(S.city)}`)}</legend>${KEYS.map(k => `<label>${pname(k)}<input id="a-${k}" type="number" min="-60" max="60" step="1" value="${S.adj[k]}"></label>`).join('')}</fieldset>`; }
$('#opts').onchange = e => { const [a, k] = e.target.id.split('-'), v = e.target.value; if (a === 'a') S.adj[k] = Math.max(-60, Math.min(60, Math.round(+v) || 0)); else S[k] = k === 'h12' ? v === 'true' : ['lead', 'hij', 'vol'].includes(k) ? +v : v;
  save(); level(); if (k === 'vol' || k === 'tone') { if (S.sound) unlock().then(() => tone()); if (k === 'vol') return; } last = Date.now(); loadDay(); const id = e.target.id; paint(); $('#' + id)?.focus({preventScroll: true}); };

/* ---------- paint everything ---------- */
function statics() { document.documentElement.lang = S.lang; document.documentElement.dir = T('rtl', 'ltr'); for (const el of $$('[data-en]')) { el.dataset.ar ??= el.textContent; el.textContent = T(el.dataset.ar, el.dataset.en); } $('#lang').textContent = T('English', 'العربية'); $('#lang').lang = T('en', 'ar'); $('#tickstop').setAttribute('aria-label', T('أوقف الشريط', 'Pause the ticker'));
  $('#more').textContent = T('ابحث في 13 ألف مدينة وبلدة', 'Search 13,000 cities and towns'); $('#qnote').textContent = T('المصحف كاملًا، 114 سورة، بالرسم العثماني.', 'All 114 surahs in Uthmani script, with the English meaning.'); $('#qtr').setAttribute('aria-pressed', S.tr);
  $('#foot').innerHTML = T('<p>المواقيت محسوبة فلكيًا على جهازك بمكتبة adhan. قد تختلف عن مسجدك بدقائق، فالمعتمد هو جدول مسجدك.</p><p>النص القرآني من موسوعة القرآن الكريم، والأحاديث من كتبها مع رقم كل حديث، والمدن من GeoNames.</p><p>الأذان بصوت <a href="https://github.com/nandxorandor/Athan" target="_blank" rel="noopener">أحمد خلف</a>، رخصة <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>', '<p>Times are calculated on your device with the adhan library. They can differ from your mosque by a few minutes; your mosque’s timetable comes first.</p><p>Quran text from the Noble Quran Encyclopedia, hadith cut from the source books with their numbers, cities from GeoNames.</p><p>Adhan recited by <a href="https://github.com/nandxorandor/Athan" target="_blank" rel="noopener">Ahmed Khalaf</a>, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>') + `<p>${T('للمقارنة', 'Compare with')}: <a href="https://www.mawaqit.net/ar" target="_blank" rel="noopener">Mawaqit</a> · <a href="https://timesprayer.com" target="_blank" rel="noopener">Timesprayer</a> · <a href="https://athaan.org" target="_blank" rel="noopener">Athaan</a></p>`; }
function paint() {
  nextUp = nextPrayer(Date.now()); const h = hijri(day), eid = h.m === 10 && h.d <= 3 || h.m === 12 && h.d >= 10 && h.d <= 13;
  $('#city span').textContent = place(S.city); $('#dates').textContent = `${eid ? T('عيد مبارك! ', 'Eid Mubarak! ') : ''}${gdate(day)}${T('، الموافق ', ', ')}${h.d} ${T(...HM[h.m - 1])} ${h.y}`;
  $('#citynote').textContent = T('مواقيت اليوم بتوقيت كل مدينة، والصلاة القادمة ملوّنة. اضغط اسم المدينة لتصبح مدينتك.', 'Today’s times on each city’s own clock, with the next prayer marked. Press a city to make it yours.');
  paintTimes(); paintProg(); paintRam(); paintSlots(); paintLib(); paintWords(); paintBoard(); paintOpts(); ticker(); sky(); soundUI();
}
$('#lang').onclick = () => { S.lang = T('en', 'ar'); save(); statics(); paint(); openSurah(S.surah); };

const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(42);
$('#stars').innerHTML = Array.from({length: 70}, () => `<i style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 100).toFixed(1)}%;opacity:${(.25 + rnd() * .7).toFixed(2)};scale:${(.4 + rnd() * .7).toFixed(2)}"></i>`).join('');
$('#lights').innerHTML = Array.from({length: 150}, () => { const x = rnd() * 1440, y = 120 + rnd() * 110 + Math.abs(x - 720) * .03; return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(.8 + rnd() * 1.4).toFixed(1)}" opacity="${(.3 + rnd() * .6).toFixed(2)}"/>`; }).join('');
statics(); loadDay(); paint(); tick(); setInterval(tick, 1000); setInterval(() => { sky(); paintBoard(); paintProg(); paintTimes(); }, MIN);
loadRecs().then(() => { paintRecs(); paintProg(); });
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); openSurah(S.surah); } }, {rootMargin: '900px'}).observe($('#quran'));
if (!window.claude && S.sound) loadYT();
window.muezzin = {player, broadcast, programme, times, S, get queue() { return queue; }}; // for testing from the console
}
