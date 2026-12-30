# مؤذن الشام · Sham Muezzin

موقع مواقيت الصلاة بروح دمشق: أذان في وقته، تذكير قبله بعشر دقائق، زر كتم، شريط أدعية وأحاديث، القرآن كاملًا، ووضع رمضان فيه السحور ومدفع الإمساك وتوفيق المنجد قبل المغرب ثم مدفع الإفطار.

A prayer times website with a Damascus feel, in Arabic and English. No build step and no server code: the files in this folder are the site.

## Put it online with GitHub Pages

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
3. After a minute or two the address appears on the same page.

GitHub's free plan serves Pages from public repositories only.

## Run it on your computer

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` by double-click does not work, because the Quran and city data are fetched as files.

## How sound works

- The page must stay open with the sound button on. A closed website cannot play the adhan.
- A recording the visitor adds comes first, then the muezzin they chose. If YouTube fails, a file from `audio/` plays instead.
- The live channel stops for the adhan and comes back after it.
- Visitors' recordings stay in their own browser.

## As an app

The site installs from the browser (**ثبّته كتطبيق**) with its own icon and works offline. `sw.js` saves the files. When you change the page files, raise `V` in `sw.js` and the `?v=` numbers in `index.html` together. Give a changed recording a new file name.

## Phone apps

**[Download for Android](https://mohamad-alhallak.github.io/muezzin-sham/download/muezzin-sham.apk)** (12.8 MB, Android 8 or newer). This is version 1.1. For a new version, replace `download/muezzin-sham.apk` with the newly signed file.

`android/` and `ios/` are small apps that carry a copy of this site and work offline. The page works out the programme for the next 400 days (`buildPlan` in `app.js`) and gives it to the phone, which rings at each time while locked.

| | Android 8 or newer | iPhone, iOS 15 or newer |
| --- | --- | --- |
| Locked phone | Plays the full recording | Alert with the first 29 seconds (Apple's limit). Tapping it plays the whole recording |
| Never opened again | Rings for 400 days | Rings for about 8 days, longer when iOS refreshes it |
| Build | `android/build.sh out.apk`, then sign | Open `ios/Muezzin.xcodeproj` in Xcode |

GitHub builds both on every change and tests them on virtual phones (`.github/workflows/`). Sign every Android version with the same key, or phones will refuse the update. For a new version, raise both numbers in `android/version.txt`, or the two version settings in Xcode. YouTube recordings play only while the app is open.

## Files

| File | What it holds |
| --- | --- |
| `app.js` | Prayer times, the day's programme, sound, all sections |
| `voices.js` | Muezzins, nasheeds, Quran reciters and the live channel. Add or remove one here. |
| `content.js` | Hadith and duas, cut from the source books |
| `cities.js`, `data/cities.json` | Featured cities, and 13,426 cities and towns |
| `data/quran.json` | The Quran (Uthmani script) with an English translation |
| `manifest.webmanifest`, `sw.js`, `icons/` | App name and icon, offline support |
| `phone/` | Horn, chime and cannon as files, for the Android app |
| `fonts.css`, `fonts/` | Fonts, SIL Open Font License |
| `yt.html` | Lets the iPhone app show YouTube recordings |
| `audio/` | Adhan recordings |
| `download/` | The signed Android app behind the download button |

## Credits

- Prayer time calculation: [adhan-js](https://github.com/batoulapps/adhan-js), MIT
- Adhan: Ahmed Khalaf, [Athan](https://github.com/nandxorandor/Athan), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), volume levelled
- Quran text and translation: [The Noble Quran Encyclopedia](https://quranenc.com) through [quran-json](https://github.com/risan/quran-json), CC BY 4.0, tanween marks converted to standard Unicode
- Hadith: [hadith-api](https://github.com/fawazahmed0/hadith-api), public domain
- Cities: [GeoNames](https://www.geonames.org), CC BY 4.0
- Other recordings in `audio/`: see `audio/CREDITS.txt`. They are not under a free licence.
- Quran recitation: 17 recitations streamed from [Islamic Network](https://islamic.network)
- Live TV: the public stream of [Riyad al-Saliheen TV](https://riyadalsalihin.tv/live)

Times can differ from a local mosque by a few minutes. The mosque's timetable comes first.
