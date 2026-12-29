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
- A recording the visitor adds comes first, then the files in `audio/`, then YouTube (nasheed and suhoor).
- Visitors' recordings stay in their own browser.

## Files

| File | What it holds |
| --- | --- |
| `app.js` | Prayer times, the day's programme, sound, all sections. YouTube video ids are in `Y`. |
| `content.js` | Hadith and duas, cut from the source books |
| `cities.js`, `data/cities.json` | Featured cities, and 13,426 cities and towns |
| `data/quran.json` | The Quran (Uthmani script) with an English translation |
| `audio/` | Adhan recordings |

## Credits

- Prayer time calculation: [adhan-js](https://github.com/batoulapps/adhan-js), MIT
- Adhan: Ahmed Khalaf, [Athan](https://github.com/nandxorandor/Athan), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), volume levelled
- Quran text and translation: [The Noble Quran Encyclopedia](https://quranenc.com) through [quran-json](https://github.com/risan/quran-json), CC BY 4.0, tanween marks converted to standard Unicode
- Hadith: [hadith-api](https://github.com/fawazahmed0/hadith-api), public domain
- Cities: [GeoNames](https://www.geonames.org), CC BY 4.0
- Quran recitation: Mishary Alafasy, streamed from Islamic Network

Times can differ from a local mosque by a few minutes. The mosque's timetable comes first.
