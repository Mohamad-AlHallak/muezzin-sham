'use strict';
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (n, c = 'i') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const MIN = 60000, DAY = 864e5;
/* set only inside the phone apps, which carry this page and take over while the screen is locked */
const APP = window.MZ?.os || '';
const phone = (cmd, arg = '') => { try { if (APP === 'android') return MuezzinNative.call(MZ.key, cmd, arg); if (APP) webkit.messageHandlers.muezzin.postMessage({cmd, arg}); } catch {} return ''; };

/* ---------- settings, kept in this browser ---------- */
const city = r => ({ar: r[1], en: r[2], cc: r[3], la: r[4], lo: r[5], tz: r[6]});
const S = {lang: 'ar', city: city(CITIES[0]), method: 'auto', asr: 'Shafi', h12: true, lead: 10, tone: 'horn', hij: 0, vol: .8, sound: false,
  group: 'ne', voice: 'dam', voiceF: 'khalaf-f', qari: 'alafasy', noon: true, loud: false, surah: 1, tr: false, qs: 30, adj: {fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0}};
let first = false;
try { const o = JSON.parse(localStorage.getItem('muezzin.v1') || '{}'); first = !o.city; if (APP && first) S.sound = true; Object.assign(S, o, {adj: {...S.adj, ...o.adj}}); } catch {}
const save = () => { try { localStorage.setItem('muezzin.v1', JSON.stringify(S)); } catch {} if (APP) sendPlan(); };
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
  day: e => T('من أناشيد رمضان الدمشقية', 'A Damascus Ramadan nasheed'), iftar: e => T('مدفع الإفطار ثم أذان المغرب', 'Iftar cannon, then the Maghrib adhan'), adhan: e => T(`أذان ${PR[e.p][0]}`, `${PR[e.p][1]} adhan`)};
const ICON = {suhoor: 'drum', imsak: 'cannon', remind: 'horn', nasheed: 'lantern', day: 'lantern', song: 'lantern', iftar: 'cannon'};
function programme(d, ram = isRam(d) || preview) {
  const t = times(S.city, d, true), L = S.lead * MIN, out = [];
  for (const p of FIVE) {
    if (ram && p === 'fajr') out.push({at: t.fajr - 60 * MIN, type: 'suhoor', p}, {at: t.fajr - L, type: 'imsak', p});
    else out.push({at: t[p] - L, type: ram && p === 'maghrib' ? 'nasheed' : 'remind', p});
    out.push({at: t[p], type: ram && p === 'maghrib' ? 'iftar' : 'adhan', p});
  }
  if (ram && S.noon) out.push({at: (t.sunrise + t.dhuhr) / 2, type: 'day', p: 'dhuhr', clip: 'ahlan'}, {at: (t.asr + t.maghrib) / 2, type: 'day', p: 'maghrib', clip: 'tajalla'});
  return out.filter(e => isFinite(e.at)).sort((a, b) => a.at - b.at);
}

/* ---------- sound ---------- */
const player = new Audio(); player.preload = 'auto'; player.playsInline = true;
/* a fifth of a second of silence. It must hold real samples: iPhone rejects an empty sound file */
const SILENT = (() => { const n = 1600, u = s => [...s].map(c => c.charCodeAt(0)), w = (v, l) => Array.from({length: l}, (_, i) => v >> 8 * i & 255); return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...u('RIFF'), ...w(36 + n, 4), ...u('WAVEfmt '), ...w(16, 4), ...w(1, 2), ...w(1, 2), ...w(8000, 4), ...w(8000, 4), ...w(1, 2), ...w(8, 2), ...u('data'), ...w(n, 4), ...Array(n).fill(128))); })();
let ac, master, unlocked = false, unlocking = null, nodes = [], lock = null;
/* browsers block sound until the first tap; an installed app is often allowed from the start */
const unlock = () => unlocking ||= (async () => {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) { ac = new C(); master = ac.createGain(); master.connect(ac.destination); level(); } }
  const woke = Promise.race([ac?.resume(), wait(400)]).catch(() => {}); let ok = true;
  if (!unlocked && player.paused && APP !== 'android') { player.ontimeupdate = player.onended = player.onerror = null; player.src = SILENT; try { await player.play(); player.pause(); } catch (e) { ok = e.name !== 'NotAllowedError'; } } // must start inside the tap itself
  await woke; unlocked = ok && (!!APP || !ac || ac.state === 'running'); loadYT(); awake(); // the apps are allowed to play from the start
})().finally(() => { unlocking = null; soundUI(); });
const awake = async () => { if (APP) return; try { if (S.sound && document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', awake);
function level() { const v = S.sound ? S.vol : 0; if (master) master.gain.value = v; player.volume = $('#qaudio').volume = S.vol; player.muted = $('#qaudio').muted = !S.sound; try { yt?.[S.sound ? 'unMute' : 'mute'](); yt?.setVolume(S.vol * 100); } catch {} if (live?.tagName === 'VIDEO') { live.muted = !S.sound; live.volume = S.vol; } else if (live && !S.sound) liveOff(); }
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

/* YouTube plays inside the page only where the site is hosted normally */
const WEB = !window.claude && (!!APP || /^https?:$/.test(location.protocol));
let yt = null, live = null, liveHold = false, ytOK = false, ytAsked = false;
/* the iPhone app has no web address of its own, which YouTube requires, so there the video sits in a small page on the site */
class FramedYT { constructor(box, o) { const f = this.f = document.createElement('iframe'); f.allow = 'autoplay; encrypted-media; fullscreen'; f.src = 'https://mohamad-alhallak.github.io/muezzin-sham/yt.html?v=' + o.videoId;
    this.on = e => { if (e.source !== f.contentWindow || !e.data || e.data.muezzinYT === undefined) return; const m = e.data.muezzinYT; if (m === 'ready') o.events.onReady({target: this}); else if (m === 'error') o.events.onError(); else o.events.onStateChange({data: m}); }; addEventListener('message', this.on); box.replaceWith(f); }
  send(...a) { this.f.contentWindow?.postMessage(a, '*'); } mute() { this.send('mute'); } unMute() { this.send('unMute'); } setVolume(v) { this.send('setVolume', v); } playVideo() { this.send('playVideo'); } pauseVideo() { this.send('pauseVideo'); } destroy() { removeEventListener('message', this.on); this.f.remove(); } }
function loadYT() { if (ytAsked || !WEB) return; ytAsked = true; if (APP === 'ios') { window.YT = {Player: FramedYT}; ytOK = navigator.onLine; ytAsked = ytOK; return; } window.onYouTubeIframeAPIReady = () => { ytOK = true; }; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytAsked = false; s.remove(); }; document.head.append(s); }
const ytReady = async () => { loadYT(); for (let i = 0; i < 40 && !ytOK && ytAsked; i++) await wait(200); return ytOK; };
function playYT(id) { return new Promise(done => { const box = $('#air .yt'); box.innerHTML = '<div></div>'; let ended = false; const end = ok => { if (!ended) { ended = true; clearTimeout(guard); const y = yt; yt = null; box.innerHTML = ''; try { y?.destroy(); } catch {} done(ok); } }; endNow = end;
  const guard = setTimeout(() => end(false), 15000);
  yt = new YT.Player(box.firstChild, {videoId: id, host: 'https://www.youtube-nocookie.com', playerVars: {autoplay: 1, playsinline: 1, rel: 0}, events: {onReady: e => { level(); e.target.playVideo(); }, onError: () => end(false), onStateChange: e => { if (e.data === 1) clearTimeout(guard); if (e.data === 0) end(true); }}}); }); }

let run = 0, phoneOn = 0, atDay = null, endNow = null, url = null, nowOn = null, begun = 0, hideAt = 0;
function hush(keepQuran) { run++; if (phoneOn) { phoneOn = 0; phone('stop'); } if (!keepQuran) $('#qaudio').pause(); endNow?.(false); endNow = null; player.pause(); player.ontimeupdate = null; for (const n of nodes) { try { n.stop(); } catch {} } nodes = []; try { yt?.destroy(); } catch {} yt = null; $('#air .yt').innerHTML = ''; $('#air .nowp').textContent = ''; liveOff(); }
function playFile(src, end, cue) { return new Promise(done => { endNow = done; player.src = src; player.onended = () => done(true); player.onerror = () => done(false); player.ontimeupdate = end && cue ? () => { if (player.currentTime >= end) { player.ontimeupdate = null; cue(); } } : null; player.play().catch(() => done(false)); }); }
const slotOf = e => ['nasheed', 'suhoor', 'day', 'song'].includes(e.type) ? e.type : e.p === 'fajr' ? 'adhanFajr' : 'adhan';
const today = () => atDay ?? Math.floor(Date.now() / DAY), turn = l => l.map((_, i) => l[(today() + i) % l.length]);
const clip = c => ({name: T(c.ar, c.en), src: c.src}), tube = ([id, name]) => ({name, id});
const vname = v => T(v.ar, v.en), canPlay = v => !!v.src || WEB;
const voiceFiles = v => v.src ? turn([].concat(v.src)).map(src => ({name: vname(v), src, end: v.end})) : [{name: vname(v), id: v.k}];
/* the chosen muezzin first, then a recording that ships with the site in case YouTube fails */
function voices(slot, p) {
  const f = slot === 'adhanFajr' ? 1 : undefined, all = VOICES.filter(v => v.f === f && canPlay(v)), want = f ? S.voiceF : S.voice, safe = all.find(v => v.src);
  const some = all.filter(v => !v.nd), v = want === 'daily' ? some[(today() * 5 + FIVE.indexOf(p)) % some.length] : all.find(x => x.k === want) || safe;
  return [...voiceFiles(v), ...(v.src ? [] : voiceFiles(safe))];
}
function sources(slot, e) {
  if (slot === 'song') return [e.item]; if (slot === 'day') return [clip(CLIPS[e.clip])];
  const mine = recs.filter(r => r.slot === slot); if (mine.length) return turn(mine).map(r => ({name: r.name, blob: r.blob}));
  if (slot === 'adhan' || slot === 'adhanFajr') return voices(slot, e.p);
  if (slot === 'suhoor') return [clip(CLIPS.sahar), ...(WEB ? turn(SONGS.suhoor).map(tube) : [])];
  const h = hijri(day), l = h.m === 9 && h.d > 25 ? [...turn(SONGS.wada), ...turn(SONGS.nasheed)] : turn(SONGS.nasheed);
  return [...(WEB ? l.map(tube) : []), clip(CLIPS.tajalla), clip(CLIPS.ahlan)];
}
async function playSlot(slot, e, me, all, cue) {
  let any = false, noYT = false;
  for (const s of sources(slot, e)) { if (me !== run) break; let ok; if (s.id && (noYT ||= !await ytReady())) continue; if (me !== run) break;
    $('#air .nowp').textContent = T('يُسمع الآن: ', 'Playing: ') + s.name;
    if (s.blob) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(s.blob); ok = await playFile(url); } else ok = s.src ? await playFile(s.src, s.end, cue) : await playYT(s.id);
    any ||= ok; if (ok && !all) break; }
  if (me === run) $('#air .nowp').textContent = '';
  return any;
}
const pick = l => l[today() % l.length];
const dua = k => DUAS.find(d => d.k === k);
const WORDS = {fajr: ['725', '656', '574'], dhuhr: ['527', '528', '645'], asr: ['574', '528', '233'], maghrib: ['521', '1957', '615'], isha: ['656', '645', '615']};
const wordFor = p => { const n = pick(WORDS[p]); return HADITH.find(h => h.ra.endsWith(' ' + n)); };
const wordsOf = e => e.type === 'day' ? pick(HADITH.filter(h => h.t === 'fast')) : e.type === 'adhan' || e.type === 'iftar' ? HADITH.find(h => h.ra === 'صحيح البخاري 611') : e.type === 'nasheed' ? dua('iftar') : e.type === 'suhoor' || e.type === 'imsak' ? HADITH.find(h => h.ra === 'صحيح البخاري 1923') : wordFor(e.p);
function headline(e) {
  const big = {adhan: T(`حان الآن موعد أذان ${PR[e.p][0]} حسب توقيت ${cname(S.city)}`, `It is time for ${PR[e.p][1]} in ${cname(S.city)}`), remind: T(`بقي ${S.lead} دقائق على أذان ${PR[e.p][0]}`, `${S.lead} minutes until ${PR[e.p][1]}`),
    nasheed: T(`بقي ${S.lead} دقائق على الإفطار، مع توفيق المنجد`, `${S.lead} minutes until iftar, with Tawfiq al-Munajjid`), suhoor: T('وقت السحور، والفجر بعد ساعة', 'Time for suhoor. Fajr is in one hour'), day: T('رمضان كريم، مع توفيق المنجد', 'Ramadan kareem, with Tawfiq al-Munajjid'), imsak: T(`الإمساك: بقي ${S.lead} دقائق على الفجر`, `Imsak: ${S.lead} minutes until Fajr`)};
  return big[e.type === 'iftar' ? 'adhan' : e.type]; }
async function broadcast(e, test) {
  if (live && !test) liveHold = true; if (test) liveHold = false;
  hush(); const me = run, alive = () => me === run; nowOn = e; begun = Date.now(); hideAt = begun + (S.lead + 2) * MIN;
  if (e.type === 'song') { showAir(e, e.title, null); if (!S.sound) return; await unlock(); if (!alive() || !unlocked) return; const ok = await playSlot('song', e, me, false); if (alive()) { if (ok) { $('#air').hidden = true; nowOn = null; } else $('#air small').textContent = T('تعذّر التشغيل هنا. جرّب تسجيلًا آخر أو افتحه في يوتيوب.', 'It would not play here. Try another, or open it on YouTube.'); } return; }
  const w = wordsOf(e), big = headline(e);
  showAir(e, (test ? T('تجربة: ', 'Test: ') : '') + big, w);
  if (e.type === 'iftar' || e.type === 'imsak') cannonShow();
  if (liveHold && ['remind', 'imsak', 'day'].includes(e.type)) hideAt = Date.now() + 45000; // the live channel comes back soon after
  if (!S.sound) return; await unlock(); if (!alive() || !unlocked) return; // the first tap starts it, see below
  let played = true, told = false;
  const after = async () => { if (told || !alive()) return; told = true; showAir(e, T('دعاء بعد الأذان', 'Dua after the adhan'), dua('adhan')); if (e.type === 'iftar') { await wait(45000); if (alive()) showAir(e, T('دعاء الإفطار', 'Dua when breaking the fast'), dua('iftar')); } };
  if (e.type === 'remind') { tone(); return; }
  if (e.type === 'imsak') { cannon(); return; }
  if (e.type === 'iftar') { cannon(); await wait(4200); if (!alive()) return; }
  if (['nasheed', 'suhoor', 'day'].includes(e.type)) { if (e.type !== 'day') { tone(); await wait(2600); if (!alive()) return; } played = await playSlot(slotOf(e), e, me, e.type !== 'day'); }
  else { played = await playSlot(slotOf(e), e, me, false, after); if (!played && alive()) tone('chime'); }
  if (!alive()) return;
  if (!played) $('#air small').append(' · ' + T('تعذّر تشغيل التسجيل، تحقق من الاتصال', 'The recording would not play, check your connection'));
  if (e.type === 'iftar' || e.type === 'adhan') { if (!played) await wait(20000); if (liveHold) hideAt = Math.min(hideAt, Date.now() + 90000); after(); }
}
/* plays one recording on request; pressing play is also asking for sound */
function playItem(item) { S.sound = true; save(); soundUI(); broadcast({type: 'song', item, title: item.name, at: 0}, true); }
function cannonShow() { const m = $('#mosque'); m.classList.remove('boom'); void m.getBoundingClientRect(); m.classList.add('boom'); }
function showAir(e, title, w) {
  $('#air').hidden = false; $('#air .big use').setAttribute('href', '#i-' + (ICON[e.type] || 'mosque')); $('#air b').textContent = title;
  $('#air .q').hidden = !w; $('#air small').textContent = ''; if (w) $('#air .q').textContent = T(w.ar, w.en); $('#air .q').style.font = S.lang === 'en' ? '17px/1.6 "IBM Plex Sans Arabic",sans-serif' : ''; if (w) $('#air small').textContent = T(w.ra, w.re); airBtn();
}
const waiting = () => S.sound && !unlocked, TAP = () => T('اضغط لتشغيل الصوت', 'Tap for sound');
function airBtn() { $('#airsound').textContent = waiting() && !unlocking ? TAP() : S.sound ? T('اكتم الصوت', 'Mute') : T('الصوت مكتوم، شغّله', 'Muted, turn on'); }
$('#airstop').onclick = () => { hush(); $('#air').hidden = true; nowOn = null; };
/* live channel: gives way to the adhan, then comes back */
function liveOff() { if (!live) return; live.onerror = live.onplaying = null; if (live.pause) { live.pause(); live.removeAttribute('src'); live.load(); } live.remove(); live = null; paintLive(); }
async function liveOn() { hush(); $('#air').hidden = true; nowOn = null; S.sound = true; save(); soundUI(); unlock(); const say = t => { $('#livemsg').textContent = t; }, v = document.createElement('video');
  if (!v.canPlayType('application/vnd.apple.mpegurl')) return livePage();
  live = v; Object.assign(v, {controls: true, playsInline: true, autoplay: true, src: LIVE.src}); level(); paintLive(); $('#livebox').replaceChildren(v); say(T('جارٍ فتح البث…', 'Opening the broadcast…'));
  const guard = setTimeout(() => { if (live === v && !v.currentTime) livePage(); }, 20000); v.onplaying = () => { clearTimeout(guard); say(''); }; v.onerror = () => { clearTimeout(guard); if (live === v) livePage(); }; v.play().catch(() => {}); }
/* backup: the channel's own live page in a frame. Its sound cannot be reached from here, so muting closes it */
function livePage() { liveOff(); const f = live = document.createElement('iframe'); f.src = LIVE.page; f.allow = 'autoplay; fullscreen; encrypted-media'; f.title = T('قناة رياض الصالحين، بث مباشر', 'Riyad al-Saliheen TV, live'); paintLive(); $('#livebox').replaceChildren(f); $('#livemsg').textContent = T('هذه صفحة القناة نفسها. اضغط زر التشغيل فيها.', 'This is the channel’s own page. Press play inside it.'); }
function paintLive() { const on = !!live; $('#livebtn').hidden = $('#livebox').hidden = $('#live .tv p').hidden = !WEB; $('#livebtn').textContent = on ? T('أوقف البث', 'Stop the broadcast') : T('شغّل البث المباشر', 'Watch live'); if (!on) { $('#livebox').innerHTML = icon('live', 'i'); $('#livemsg').textContent = ''; }
  $('#livelinks').innerHTML = [[LIVE.page, 'موقع القناة', 'Channel website'], [LIVE.yt, 'برامجها على يوتيوب', 'Programmes on YouTube'], [LIVE.fb, 'صفحتها على فيسبوك', 'On Facebook']].map(([u, a, e]) => `<a href="${u}" target="_blank" rel="noopener">${T(a, e)}</a>`).join(''); }
$('#livebtn').onclick = () => { liveHold = false; if (live) { liveOff(); } else liveOn(); };
async function setSound(on) { if (!on && phoneOn) { phoneOn = 0; phone('stop'); } S.sound = on; save(); level(); soundUI(); if (on) { await unlock(); keepOffline().catch(() => {}); } else { try { lock?.release(); } catch {} } level(); if (on && nowOn && player.paused && !yt) broadcast(nowOn, nowOn.type === 'song'); }
$('#sound').onclick = $('#airsound').onclick = () => { if (Date.now() - firstTap > 900) setSound(!S.sound); }; // the tap that starts the sound must not also mute it
function soundUI() { const b = $('#sound'), ask1 = waiting() && !unlocking; b.setAttribute('aria-pressed', S.sound && !ask1); b.querySelector('use').setAttribute('href', S.sound ? '#i-sound' : '#i-mute'); b.querySelector('span').textContent = ask1 ? TAP() : S.sound ? T('الصوت شغّال', 'Sound on') : T('الصوت مكتوم', 'Sound off'); airBtn(); }
let firstTap = 0;
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, async e => { if (!waiting() || e.type === 'touchend' && e.target.closest?.('a, button, input, select, label')) return; // on a button the click does it: work during the touch makes iPhone drop the click
  const was = nowOn; firstTap = Date.now(); await unlock();
  if (unlocked && was && nowOn === was && Date.now() - begun < 180000 && player.paused && !yt && !e.target.closest?.('#airstop, [data-try], [data-play]')) broadcast(nowOn, nowOn.type === 'song'); }, true);

/* ---------- live screen ---------- */
let day, T0, T1, prog, dayKey = '', last = Date.now(), nextUp;
function loadDay() { const c = S.city, d = partsIn(Date.now(), c.tz); day = d; dayKey = d.join() + c.la + c.lo; T0 = times(c, d, true); T1 = times(c, addDays(d, 1), true); const Tm = times(c, addDays(d, -1), true); T0.prevIsha = Tm.isha;
  prog = programme(d); queue = [...programme(addDays(d, -1)), ...prog, ...programme(addDays(d, 1))]; }
let queue = [];
function tick() {
  const n = Date.now(); if (partsIn(n, S.city.tz).join() + S.city.la + S.city.lo !== dayKey) { loadDay(); paint(); }
  const due = queue.filter(e => e.at > last && e.at <= n && n - e.at < 120000).pop(); last = n;
  if (due && seen()) broadcast(due); else if (due && !APP.startsWith('a') && !player.paused | !qa.paused | !!live | !!yt) { hush(); $('#air').hidden = true; nowOn = null; } // after sleep only the newest item plays
  if (APP === 'android') tellPlaying();
  if (nowOn && n > hideAt && player.paused && !yt) { $('#air').hidden = true; nowOn = null; }
  if (liveHold && !nowOn) { liveHold = false; if (S.sound) liveOn(); }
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
function what(e) {
  if (e.type === 'remind') return T(`${S.tone === 'horn' ? 'زمّور' : 'نغمة'} ثم دعاء أو حديث على الشاشة`, `${S.tone === 'horn' ? 'Horn' : 'Chime'}, then a dua or hadith on screen`);
  if (e.type === 'imsak') return T('طلقة مدفع واحدة', 'One cannon shot');
  const k = slotOf(e), l = sources(k, e), n = l[0].name;
  return e.type === 'iftar' ? T('مدفع، ثم ', 'Cannon, then ') + n : e.type === 'adhan' ? n : T('يشغّل: ', 'plays: ') + n;
}
let listed = [];
function paintProg() { const n = Date.now(), tom = prog.every(e => e.at < n); listed = tom ? programme(addDays(day, 1)) : prog; const up = listed.find(e => e.at > n);
  $('#today h2').textContent = tom ? T('برنامج الغد يعمل وحده', 'Tomorrow, on its own') : T('برنامج اليوم يعمل وحده', 'Today, on its own');
  $('#prog').innerHTML = listed.map((e, i) => `<li class="${e === up ? 'up' : e.at < n ? 'past' : ''}"><time>${clock(e.at, undefined, false)}</time>${icon(ICON[e.type] || e.p)}<div><h3>${TITLES[e.type](e)}</h3><p>${esc(what(e))}</p></div><button data-try="${i}">${T('جرّب', 'Try')}</button></li>`).join(''); }
$('#prog').onclick = e => { const b = e.target.closest('[data-try]'); if (b) { broadcast(listed[b.dataset.try], true); } };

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
const SLOTS = [['nasheed', 'lantern', ['قبل أذان المغرب في رمضان', 'Before Maghrib in Ramadan'], ['يعمل توفيق المنجد من نفسه. ملفك يحل محله ويتوقف عند المدفع.', 'Tawfiq al-Munajjid already plays. Your file replaces him and stops at the cannon.']],
  ['suhoor', 'drum', ['وقت السحور', 'Suhoor'], ['وقائع السحر أو منير عقلة. يبدأ قبل الفجر بساعة.', 'Suhoor broadcasts or Munir Aqla. Starts an hour before Fajr.']],
  ['adhan', 'mosque', ['الأذان', 'Adhan'], ['ملفك يحل محل المؤذن الذي اخترته أعلاه.', 'Your file replaces the muezzin you chose above.']], ['adhanFajr', 'fajr', ['أذان الفجر', 'Fajr adhan'], ['اختر تسجيلًا فيه «الصلاة خير من النوم».', 'Pick one with “prayer is better than sleep”.']]];
function paintSlots() { $('#slots').innerHTML = SLOTS.map(([k, i, t, d]) => `<div class="slot"><h3>${icon(i)}${T(...t)}</h3><p>${T(...d)}</p><ul data-list="${k}"></ul><label class="pickfile">${T('أضف تسجيلًا من جهازك', 'Add a recording')}<input id="file-${k}" type="file" accept="audio/*,.mp3,.m4a" multiple data-slot="${k}"></label></div>`).join(''); paintRecs(); }
// redraws only the lists, so a second file picked meanwhile is not lost
function paintRecs() { for (const u of $$('[data-list]')) u.innerHTML = recs.filter(r => r.slot === u.dataset.list).map(r => `<li><span>${esc(r.name)}</span><button data-del="${r.id}">${T('حذف', 'Remove')}</button></li>`).join(''); }
$('#slots').onchange = async e => { const k = e.target.dataset.slot; if (!k) return; let ok = 0; const files = [...e.target.files]; e.target.value = '';
  for (const f of files) { try { await tx('readwrite', s => s.add({slot: k, name: f.name, blob: new Blob([f], {type: f.type || 'audio/mpeg'})})); ok++; } catch {} }
  await loadRecs(); paintRecs(); paintVoices(); paintLib(); paintProg(); $('#recmsg').textContent = ok === files.length ? T('حُفظ التسجيل على هذا الجهاز وسيعمل في وقته.', 'Saved on this device. It will play at its time.') : T('لم يسمح المتصفح بحفظ الملف. جرّب متصفحًا آخر أو ملفًا أصغر.', 'The browser would not store the file. Try another browser or a smaller file.'); };
$('#slots').onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; try { await tx('readwrite', s => s.delete(+b.dataset.del)); } catch {} await loadRecs(); paintRecs(); paintVoices(); paintLib(); paintProg(); };
/* lists of recordings: press to hear, and for muezzins press to choose */
const yv = id => 'https://www.youtube.com/watch?v=' + id; let ITEMS = [];
const asItem = x => Array.isArray(x) ? tube(x) : x.u ? {name: T(x.ar, x.en), u: x.u} : clip(x);
function rowOf(it, by, pickBtn = '') { const inside = `${icon(it.u ? 'link' : 'play')}<span dir="auto">${esc(it.name)}${by ? `<small>${esc(by)}</small>` : ''}</span>`;
  return `<li>${it.src || it.id && WEB ? `<button class="hear" data-play="${ITEMS.push(it) - 1}">${inside}</button>` : `<a class="hear" href="${it.u || yv(it.id)}" target="_blank" rel="noopener">${inside}</a>`}${pickBtn}</li>`; }
function paintLib() { ITEMS = ITEMS.slice(0, voicesUpTo); $('#lib').innerHTML = LIBRARY.map(([t, l]) => `<div><h4>${T(...t)}</h4><ul>${l.map(x => rowOf(asItem(x))).join('')}</ul></div>`).join('');
  $('#nashnote').textContent = WEB ? T('اضغط أي تسجيل لتسمعه هنا. وفي رمضان تعمل هذه الأناشيد وحدها في وقتها.', 'Press any recording to hear it here. In Ramadan they play by themselves at their time.') : T('المقاطع الثلاثة الأولى تعمل هنا، والباقي يفتح في يوتيوب. وفي رمضان تعمل المقاطع وحدها في وقتها.', 'The first three clips play here and the rest open on YouTube. In Ramadan the clips play by themselves.'); }
let voicesUpTo = 0;
function paintVoices() { ITEMS = []; const col = f => { const cur = f ? S.voiceF : S.voice; return Object.entries(PLACES).map(([p, t]) => { const l = VOICES.filter(v => v.p === p && !v.f === !f); return l.length ? `<div><h4>${T(...t)}</h4><ul>${l.map(v => rowOf(voiceFiles(v)[0], v.by && T(...v.by), canPlay(v) ? `<button class="pickv" data-v="${v.k}" data-f="${f}" aria-pressed="${cur === v.k}">${cur === v.k ? T('مختار', 'Chosen') : T('اختره', 'Choose')}</button>` : '')).join('')}</ul></div>` : ''; }).join(''); };
  $('#voices').innerHTML = col(0); $('#voicesF').innerHTML = col(1); voicesUpTo = ITEMS.length;
  const mine = k => recs.some(r => r.slot === k) ? T('تسجيلك الخاص', 'your own recording') : null, nm = (k, w) => mine(k) || (w === 'daily' ? T('مؤذن مختلف كل يوم', 'a different one each day') : vname(VOICES.find(v => v.k === w && canPlay(v)) || VOICES.find(v => v.src && !v.f === (k === 'adhan'))));
  paintPhone(); $('#voicenow').innerHTML = `${icon('mosque')}<p>${T('أذان الصلوات: ', 'Adhan: ')}<b>${esc(nm('adhan', S.voice))}</b></p>${icon('fajr')}<p>${T('أذان الفجر: ', 'Fajr adhan: ')}<b>${esc(nm('adhanFajr', S.voiceF))}</b></p>`;
  const d = $('#daily'), on = S.voice === 'daily'; d.setAttribute('aria-pressed', on); d.textContent = on ? T('مؤذن مختلف كل يوم: شغّال', 'A different muezzin each day: on') : T('مؤذن مختلف كل يوم', 'A different muezzin each day'); d.hidden = !WEB; }
$('#daily').onclick = () => { const on = S.voice !== 'daily'; S.voice = on ? 'daily' : 'dam'; S.voiceF = on ? 'daily' : 'khalaf-f'; save(); paintVoices(); paintLib(); paintProg(); };
document.addEventListener('click', e => { const p = e.target.closest('[data-play]'), v = e.target.closest('[data-v][data-f]'); if (p) playItem(ITEMS[p.dataset.play]);
  if (v) { S[v.dataset.f === '1' ? 'voiceF' : 'voice'] = v.dataset.v; save(); paintVoices(); paintLib(); paintProg(); keepOffline().catch(() => {}); $(`[data-v="${v.dataset.v}"][data-f="${v.dataset.f}"]`).focus({preventScroll: true}); } });

/* ---------- Quran ---------- */
let Q = null, loading = null; const NUM = n => String(n).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]);
const bare = s => s.replace(/[\u0610-\u061a\u064b-\u065f\u06d6-\u06ed\u08d3-\u08ff\u0640]/g, '').replace(/\u0670/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
function quran() { return loading ||= (async () => { const r = await fetch('data/quran.json'); if (!r.ok) throw 0; const total = 2.2; let got = 0; const rd = r.body.getReader(), parts = [];
  for (;;) { const {done, value} = await rd.read(); if (done) break; got += value.length; parts.push(value); if (!Q) $('#qtext').textContent = T(`جارٍ تحميل المصحف، ${(got / 1e6).toFixed(1)} من ${total} ميغابايت`, `Loading the Quran, ${(got / 1e6).toFixed(1)} of ${total} MB`); }
  Q = JSON.parse(await new Blob(parts).text()); return Q; })().catch(e => { loading = null; $('#qtext').textContent = T('تعذّر تحميل المصحف. تحقق من الاتصال ثم اختر السورة مرة أخرى.', 'The Quran could not load. Check your connection and pick the surah again.'); throw e; }); }
async function openSurah(n, hit) { S.surah = n; save(); const s = SURAHS[n - 1]; $('#qname').textContent = T('سورة ' + s[1], `${s[2]} · ${s[1]}`); $('#qhear').href = 'https://quran.com/' + n; recite(hit); list(); try { await quran(); } catch { return; } if (S.surah !== n) return;
  const q = Q[n - 1], box = $('#qtext'); box.style.setProperty('--qs', S.qs + 'px');
  box.innerHTML = (n !== 1 && n !== 9 ? `<span class="bsm">${Q[0].ar[0]}</span>` : '') + q.ar.map((a, i) => `<span class="v" id="v${i + 1}"${hit === i + 1 ? ' data-hit' : ''}>${esc(a)}</span> <span class="n">﴿${NUM(i + 1)}﴾</span> ${S.tr ? `<span class="en">${i + 1}. ${esc(q.en[i])}</span>` : ''}`).join('');
  box.scrollTop = hit ? $('#v' + hit).offsetTop - box.offsetTop - 40 : 0; markVerse(); }
/* recitation: one file per surah, or verse by verse with the verse marked */
const QA = 'https://cdn.islamic.network/quran/', qa = $('#qaudio'), ahead = new Audio(); let qkey = '', verse = 0; ahead.preload = 'auto';
const qari = () => QARI.find(q => q[0] === S.qari) || QARI[0], opening = () => S.surah !== 1 && S.surah !== 9 && !qari()[4] ? 0 : 1; // 0 = the basmala on its own
const verseUrl = v => { const q = qari(); let g = 1; if (v) for (let i = 0; i < S.surah - 1; i++) g += SURAHS[i][5]; return `${QA}audio/${q[3]}/ar.${q[0]}/${v ? g + v - 1 : 1}.mp3`; };
function recite(hit) { $('#qwho').hidden = qa.hidden = !WEB; $('#qhear').hidden = WEB; if (!WEB) return; const q = qari(), key = S.surah + q[0]; if (key === qkey && !hit) return; qkey = key;
  if (q[3]) toVerse(hit || opening(), false); else { verse = -1; qa.src = `${QA}audio-surah/128/ar.${q[0]}/${S.surah}.mp3`; markVerse(); } }
function toVerse(v, play) { verse = v; qa.src = verseUrl(v); if (play) qa.play().catch(() => {}); if (v < SURAHS[S.surah - 1][5]) ahead.src = verseUrl(v + 1); markVerse(play); }
function markVerse(follow) { for (const x of $$('#qtext .on')) x.classList.remove('on'); const n = SURAHS[S.surah - 1][5], el = verse > 0 && $('#v' + verse); $('#qverse').textContent = !WEB || verse < 0 ? '' : verse ? T(`الآية ${verse} من ${n}`, `Verse ${verse} of ${n}`) : T('البسملة', 'Basmala');
  if (!el || !follow) return; el.classList.add('on'); const box = $('#qtext'), top = el.offsetTop - box.offsetTop; if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 90) box.scrollTop = top - 40; }
qa.onended = () => { if (verse < 0) return; if (verse < SURAHS[S.surah - 1][5]) toVerse(verse + 1, true); else toVerse(opening(), false); };
qa.onplay = () => { if (nowOn?.type === 'song' || live) { hush(true); $('#air').hidden = true; nowOn = null; liveHold = false; } if (!S.sound) setSound(true); if (verse >= 0) markVerse(true); };
qa.onerror = () => { if (qa.getAttribute('src')) $('#qverse').textContent = T('تعذّر تحميل التلاوة، تحقق من الاتصال', 'The recitation would not load, check your connection'); };
$('#qwho').onchange = e => { const on = !qa.paused; S.qari = e.target.value; save(); recite(); if (on) qa.play().catch(() => {}); };
$('#qtext').onclick = e => { const v = e.target.closest('.v'); if (v && WEB && qari()[3] && !String(getSelection())) toVerse(+v.id.slice(1), true); };
function paintQari() { $('#qwho').innerHTML = QARI.map(q => `<option value="${q[0]}"${q[0] === qari()[0] ? ' selected' : ''}>${T(q[1], q[2])}</option>`).join(''); $('#qwho').setAttribute('aria-label', T('القارئ', 'Reciter')); }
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
   + sel('hij', T('تعديل التاريخ الهجري', 'Shift the Hijri date'), [[-2, T('ناقص يومين', '−2 days')], [-1, T('ناقص يوم', '−1 day')], [0, T('حسب أم القرى', 'Umm al-Qura calendar')], [1, T('زائد يوم', '+1 day')], [2, T('زائد يومين', '+2 days')]], S.hij) + sel('h12', T('شكل الساعة', 'Clock'), [[true, T('12 ساعة', '12-hour')], [false, T('24 ساعة', '24-hour')]], S.h12) + (APP === 'android' ? sel('loud', T('إذا كان الهاتف على الصامت', 'When the phone is on silent'), [[false, T('إشعار من دون صوت', 'Notification without sound')], [true, T('شغّل الأذان بصوته', 'Play the adhan aloud')]], S.loud) : '') + sel('noon', T('أناشيد نهار رمضان', 'Nasheed during the Ramadan day'), [[true, T('مرتان في اليوم', 'Twice a day')], [false, T('بدونها', 'Off')]], S.noon)
   + `<label>${T('مستوى الصوت', 'Volume')}<input id="o-vol" type="range" min="0.05" max="1" step="0.05" value="${S.vol}"></label><fieldset><legend>${T(`تعديل كل صلاة بالدقائق في ${cname(S.city)}`, `Minutes to add or take away in ${cname(S.city)}`)}</legend>${KEYS.map(k => `<label>${pname(k)}<input id="a-${k}" type="number" min="-60" max="60" step="1" value="${S.adj[k]}"></label>`).join('')}</fieldset>`; }
$('#opts').onchange = e => { const [a, k] = e.target.id.split('-'), v = e.target.value; if (a === 'a') S.adj[k] = Math.max(-60, Math.min(60, Math.round(+v) || 0)); else S[k] = ['h12', 'noon', 'loud'].includes(k) ? v === 'true' : ['lead', 'hij', 'vol'].includes(k) ? +v : v;
  save(); level(); if (k === 'vol' || k === 'tone') { if (S.sound) unlock().then(() => tone()); if (k === 'vol') return; } last = Date.now(); loadDay(); const id = e.target.id; paint(); $('#' + id)?.focus({preventScroll: true}); };

/* ---------- paint everything ---------- */
function statics() { document.documentElement.lang = S.lang; document.documentElement.dir = T('rtl', 'ltr'); for (const el of $$('[data-en]')) { el.dataset.ar ??= el.textContent; el.textContent = T(el.dataset.ar, el.dataset.en); } $('#lang').textContent = T('English', 'العربية'); $('#lang').dataset.s = T('EN', 'ع'); $('#lang').lang = T('en', 'ar'); $('#tickstop').setAttribute('aria-label', T('أوقف الشريط', 'Pause the ticker'));
  $('#more').textContent = T('ابحث في 13 ألف مدينة وبلدة', 'Search 13,000 cities and towns'); $('#qnote').textContent = T('المصحف كاملًا، 114 سورة، بالرسم العثماني.', 'All 114 surahs in Uthmani script, with the English meaning.'); $('#qtr').setAttribute('aria-pressed', S.tr);
  $('#foot').innerHTML = T('<p>المواقيت محسوبة فلكيًا على جهازك بمكتبة adhan. قد تختلف عن مسجدك بدقائق، فالمعتمد هو جدول مسجدك.</p><p>النص القرآني من موسوعة القرآن الكريم، والأحاديث من كتبها مع رقم كل حديث، والمدن من GeoNames.</p><p>تسجيلات رابطة المنشدين وتوفيق المنجد وسائر المؤذنين والقراء حقوقها لأصحابها. التلاوات من Islamic Network.</p><p>أذان أحمد خلف من <a href="https://github.com/nandxorandor/Athan" target="_blank" rel="noopener">مشروعه</a>، رخصة <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>', '<p>Times are calculated on your device with the adhan library. They can differ from your mosque by a few minutes; your mosque’s timetable comes first.</p><p>Quran text from the Noble Quran Encyclopedia, hadith cut from the source books with their numbers, cities from GeoNames.</p><p>Recordings of the Damascus munshids, muezzins and reciters belong to their owners. Recitations stream from Islamic Network.</p><p>Ahmed Khalaf’s adhan is from <a href="https://github.com/nandxorandor/Athan" target="_blank" rel="noopener">his project</a>, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>') + `<p>${T('للمقارنة', 'Compare with')}: <a href="https://www.mawaqit.net/ar" target="_blank" rel="noopener">Mawaqit</a> · <a href="https://timesprayer.com" target="_blank" rel="noopener">Timesprayer</a> · <a href="https://athaan.org" target="_blank" rel="noopener">Athaan</a></p>`; }
function paint() {
  nextUp = nextPrayer(Date.now()); const h = hijri(day), eid = h.m === 10 && h.d <= 3 || h.m === 12 && h.d >= 10 && h.d <= 13;
  $('#city span').textContent = place(S.city); $('#dates').textContent = `${eid ? T('عيد مبارك! ', 'Eid Mubarak! ') : ''}${gdate(day)}${T('، الموافق ', ', ')}${h.d} ${T(...HM[h.m - 1])} ${h.y}`;
  $('#citynote').textContent = T('مواقيت اليوم بتوقيت كل مدينة، والصلاة القادمة ملوّنة. اضغط اسم المدينة لتصبح مدينتك.', 'Today’s times on each city’s own clock, with the next prayer marked. Press a city to make it yours.');
  paintTimes(); paintProg(); paintRam(); paintSlots(); paintVoices(); paintLib(); paintLive(); paintQari(); paintWords(); paintBoard(); paintOpts(); ticker(); sky(); soundUI();
}
/* ---------- phone apps: the day's programme for a locked phone ---------- */
let ph = {notif: true, on: 0}, sent = '', sending = 0, wasOn = null, offFor = 0;
const seen = () => APP === 'android' ? phone('visible') === '1' : APP ? document.visibilityState === 'visible' : true;
const shipped = e => voices(slotOf(e), e.p).find(v => v.src).src, BELL = () => `phone/${S.tone === 'horn' ? 'horn' : 'chime'}.mp3`, GUN = 'phone/cannon.mp3';
const phoneFiles = e => ({remind: () => [BELL()], imsak: () => [GUN], suhoor: () => [BELL(), CLIPS.sahar.src], nasheed: () => [BELL(), CLIPS.tajalla.src, CLIPS.ahlan.src], day: () => [CLIPS[e.clip].src], adhan: () => [shipped(e)], iftar: () => [GUN, shipped(e)]})[e.type]();
const base = f => f.split('/').pop().replace('.mp3', '');
/* 400 days ahead, so a phone that is never opened keeps calling. Times are absolute, texts are numbered to keep it small */
function buildPlan() {
  const kinds = [], ki = {}, words = [], wi = {}, ev = [], now = Date.now(), d0 = partsIn(now, S.city.tz), put = (l, m, k, v) => m[k] ??= l.push(v()) - 1, W = w => ({q: T(w.ar, w.en), s: T(w.ra, w.re)});
  try { for (let i = -1; i < 400; i++) { const d = addDays(d0, i);
    for (const e of programme(d, isRam(d))) { if (e.at <= now) continue; atDay = Math.floor(e.at / DAY); const f = phoneFiles(e), t = headline(e), w = wordsOf(e), call = e.type === 'adhan' || e.type === 'iftar';
      ev.push([e.at, put(kinds, ki, e.type + t + f, () => ({t, f, call, i: e.type === 'iftar' ? 'iftar-' + base(f[1]) : base(f[1] || f[0])})), put(words, wi, w.ra, () => W(w))]); } } } finally { atDay = null; }
  const more = T('افتح «مؤذن الشام» لتستمر المواقيت', 'Open the app to keep the adhan going'); // the last item of all
  ev.push([(ev.at(-1)?.[0] || now) + MIN, kinds.push({t: more, f: [], call: false, i: ''}) - 1, words.push({q: '', s: ''}) - 1]);
  return {v: 1, sound: S.sound, vol: S.vol, loud: S.loud, kinds, words, ev, after: {t: T('دعاء بعد الأذان', 'Dua after the adhan'), ...W(dua('adhan'))}, stop: T('إيقاف', 'Stop'), name: T('مؤذن الشام', 'Muezzin of Damascus'), playing: T('يعمل الآن', 'Playing now'), channel: T('الأذان والتذكير', 'Adhan and reminders'), renew: {t: more}};
}
function sendPlan() { clearTimeout(sending); sending = setTimeout(() => { const k = JSON.stringify([S.lang, S.city, S.method, S.asr, S.lead, S.tone, S.hij, S.vol, S.sound, S.loud, S.voice, S.voiceF, S.noon, S.adj, dayKey]); if (k === sent) return; sent = k; phone('plan', JSON.stringify(buildPlan())); }, 500); }
/* what the page itself plays goes on with the screen off, so the phone must know about it */
function tellPlaying() { const on = !player.paused && !player.src.startsWith('data:') || !qa.paused || !!live && !live.paused; offFor = on ? 0 : offFor + 1; if (on === wasOn || !on && offFor < 5) return; if (wasOn === null && !on) { wasOn = false; return; } wasOn = on; phone(on ? 'playing' : 'quiet', on ? (!qa.paused ? T('سورة ' + SURAHS[S.surah - 1][1], SURAHS[S.surah - 1][2]) : live ? T('قناة رياض الصالحين', 'Riyad al-Saliheen TV') : $('#air b').textContent) : ''); }
function paintPhone() { const b = $('#phonebox'); $('#allow').hidden = !APP || ph.notif; $('#allow').textContent = T('فعّل إشعارات الأذان', 'Turn on adhan alerts'); b.hidden = !APP; if (!APP) return;
  const f = [S.voice, S.voiceF].some(k => k === 'daily' || VOICES.some(v => v.k === k && !v.src)), nm = [...new Set(['dhuhr', 'fajr'].map(p => voices(p === 'fajr' ? 'adhanFajr' : 'adhan', p).find(v => v.src).name))].join(T('، والفجر ', ', and for Fajr '));
  b.innerHTML = `<b>${T('عندما يكون الهاتف مقفلًا:', 'When the phone is locked:')}</b> ` + (APP === 'android' ? T(`يعمل الأذان كاملًا: ${esc(nm)}.`, `the full adhan plays: ${esc(nm)}.`) : T(`يصلك إشعار مع أول الأذان، نحو نصف دقيقة: ${esc(nm)}. اضغطه لتسمع الأذان كاملًا.`, `you get an alert with the first half minute of the adhan: ${esc(nm)}. Tap it to hear all of it.`)) + (f ? ' ' + T('تسجيلات يوتيوب تعمل والتطبيق مفتوح فقط.', 'YouTube recordings play only while the app is open.') : '') + (S.sound ? '' : ' ' + T('الصوت مكتوم الآن، فتصل الإشعارات صامتة.', 'Sound is off now, so alerts arrive silently.')); }
$('#allow').onclick = () => phone('ask');
if (APP) { const quiet = () => { hush(); $('#air').hidden = true; nowOn = null; };
  document.addEventListener('visibilitychange', () => { try { yt?.[document.hidden ? 'pauseVideo' : 'playVideo'](); } catch {} });
  $('#pick').addEventListener('close', () => { if (first) { first = false; save(); phone('ask'); } });
  window.muezzinPhone = {quiet, last: () => { last = Date.now(); },
    /* the phone reports: are alerts allowed, and which adhan is it playing itself (0 = none) */
    state(o) { ph = {...ph, ...o}; paintPhone(); const e = ph.on && queue.find(x => x.at === ph.on); if (e && !phoneOn && seen()) { quiet(); phoneOn = ph.on; nowOn = e; begun = Date.now(); hideAt = e.at + 9 * MIN; showAir(e, headline(e), wordsOf(e)); } else if (!ph.on && phoneOn) { const x = nowOn; phoneOn = 0; if (x && (x.type === 'adhan' || x.type === 'iftar')) { hideAt = Date.now() + 2 * MIN; showAir(x, T('دعاء بعد الأذان', 'Dua after the adhan'), dua('adhan')); } else { $('#air').hidden = true; nowOn = null; } } },
    /* a tapped alert: play that item from its beginning */
    opened(at) { const e = queue.find(x => Math.abs(x.at - at) < 1500); last = Date.now(); if (e && nowOn !== e && Date.now() - at < 30 * MIN) broadcast(e); }}; }
$('#lang').onclick = () => { S.lang = T('en', 'ar'); save(); statics(); paint(); paintApp(); openSurah(S.surah); };

const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(42);
$('#stars').innerHTML = Array.from({length: 70}, () => `<i style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 100).toFixed(1)}%;opacity:${(.25 + rnd() * .7).toFixed(2)};scale:${(.4 + rnd() * .7).toFixed(2)}"></i>`).join('');
$('#lights').innerHTML = Array.from({length: 150}, () => { const x = rnd() * 1440, y = 120 + rnd() * 110 + Math.abs(x - 720) * .03; return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(.8 + rnd() * 1.4).toFixed(1)}" opacity="${(.3 + rnd() * .6).toFixed(2)}"/>`; }).join('');
statics(); loadDay(); paint(); tick(); setInterval(tick, 1000); setInterval(() => { sky(); paintBoard(); paintProg(); paintTimes(); }, MIN);
loadRecs().then(() => { paintRecs(); paintVoices(); paintLib(); paintProg(); });
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); openSurah(S.surah); } }, {rootMargin: '900px'}).observe($('#quran'));
if (S.sound) unlock(); // succeeds where the browser already trusts the site

/* ---------- as an app: icon on the home screen, works offline ---------- */
const inApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; let ask = null;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
function paintApp() { const droid = /Android/.test(navigator.userAgent), web = WEB && !APP; $('#install').hidden = !web || inApp() || droid; $('#getapk').hidden = !web || isApple(); $('#pwa').hidden = !droid || inApp(); $('#apkpc').hidden = droid; paintPhone(); $('#install').textContent = T('ثبّته كتطبيق', 'Install as an app');
  const me = isApple() ? 0 : droid ? 1 : 2;
  const how = [[T('آيفون وآيباد', 'iPhone and iPad'), T('افتح الموقع في Safari.|اضغط زر المشاركة (مربع وسهم إلى الأعلى). قد تجده داخل زر النقاط الثلاث.|اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».', 'Open the site in Safari.|Press Share (a square with an arrow). It may be inside the three-dots button.|Choose “Add to Home Screen”, then “Add”.')],
    [T('أندرويد', 'Android'), T('افتح الموقع في Chrome.|اضغط قائمة النقاط الثلاث.|اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Open the site in Chrome.|Open the three-dots menu.|Choose “Install app” or “Add to Home screen”.')],
    [T('الكمبيوتر', 'Computer'), T('افتح الموقع في Chrome أو Edge.|اضغط رمز التثبيت في طرف شريط العنوان.', 'Open the site in Chrome or Edge.|Press the install icon at the end of the address bar.')]];
  $('#howto').innerHTML = [how[me], ...how.filter((_, i) => i !== me)].map(([t, l]) => `<h4>${t}</h4><ol>${l.split('|').map(x => `<li>${x}</li>`).join('')}</ol>`).join(''); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { ask = null; $('#install').hidden = true; });
$('#getapk').onclick = () => $('#apk').showModal(); $('#apkx').onclick = () => $('#apk').close(); $('#pwa').onclick = () => { $('#apk').close(); $('#install').onclick(); };
$('#install').onclick = async () => { if (ask) { const a = ask; ask = null; a.prompt(); return; } $('#how').showModal(); }; $('#howx').onclick = () => $('#how').close();
paintApp();
/* save what the day needs, so the adhan plays without internet; the Quran too once installed */
async function keepOffline() { if (!WEB || APP || !(S.sound || inApp())) return; const w = (await navigator.serviceWorker.ready).active; const a = [...voices('adhan', 'dhuhr'), ...voices('adhanFajr', 'fajr'), ...Object.values(CLIPS)].map(x => x.src).filter(Boolean);
  w?.postMessage({keep: [...new Set(a), ...(inApp() ? ['data/quran.json', 'data/cities.json'] : [])]}); }
if (WEB && !APP && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(keepOffline, () => {});
if (APP) { sendPlan(); phone('ready'); if (first) openPick(); }
window.muezzin = {player, buildPlan, save, nextPrayer, reload: () => { last = Date.now(); loadDay(); paint(); }, get unlocked() { return unlocked; }, sources, get live() { return live; }, broadcast, programme, times, S, get queue() { return queue; }}; // for testing from the console
}
