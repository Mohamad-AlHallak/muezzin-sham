/* Who is heard on the site. src = a file in audio/, id = a YouTube video, end = second where the adhan itself finishes, nd = not in the daily turn */
const PLACES = {sham: ['دمشق، الجامع الأموي', 'Damascus, Umayyad Mosque'], halab: ['حلب، الجامع الأموي الكبير', 'Aleppo, Great Umayyad Mosque'], makkah: ['مكة المكرمة', 'Makkah'], madinah: ['المدينة المنورة', 'Madinah'],
  quds: ['القدس، المسجد الأقصى', 'Jerusalem, Al-Aqsa Mosque'], misr: ['مصر', 'Egypt'], more: ['أصوات أخرى', 'More voices']};
const VOICES = [
  {k: 'dam', p: 'sham', ar: 'أذان الأموي الجماعي، رابطة دمشق', en: 'Group adhan, the Damascus league', by: ['توفيق المنجد وحمزة شكور وسليمان داود', 'Tawfiq al-Munajjid, Hamza Shakour, Suleiman Dawood'], src: 'audio/umayyad-group.mp3', end: 200},
  {k: 'tr__MvP6x0c', p: 'sham', ar: 'توفيق المنجد، أذان المغرب', en: 'Tawfiq al-Munajjid, Maghrib'},
  {k: 'jahxYg0lekY', p: 'sham', ar: 'رابطة المنشدين، أذان المغرب الجماعي', en: 'Rabitat al-Munshidin, group Maghrib'},
  {k: '6sgHeCEFepc', p: 'sham', ar: 'الأذان الجماعي للجامع الأموي', en: 'Umayyad Mosque group adhan'},
  {k: 'YuYuMJIZ5D8', p: 'sham', ar: 'الأذان من الجامع الأموي بدمشق', en: 'Adhan from the Umayyad Mosque'},
  {k: 'eLCy0aUIOAo', p: 'sham', ar: 'الأذان الجماعي في الجامع الأموي الكبير', en: 'Group adhan, Great Umayyad Mosque'},
  {k: 'AvNjF674Az4', p: 'halab', ar: 'محمد أنيس وعمر صابوني وأحمد حسن حفار', en: 'Muhammad Anis, Omar Sabouni, Ahmad Hassan Haffar'},
  {k: 'KVPHK2tGXo8', p: 'halab', ar: 'الأذان من الجامع الأموي الكبير', en: 'Adhan from the Great Mosque'},
  {k: 'QfYECRuhmzU', p: 'halab', ar: 'حسن حفار', en: 'Hassan Haffar'},
  {k: 'WHQM-wO73ec', p: 'makkah', ar: 'علي أحمد ملا', en: 'Ali Ahmed Mulla'},
  {k: 'CC21hm_Qor0', p: 'makkah', ar: 'علي أحمد ملا، أذان العشاء 1446', en: 'Ali Ahmed Mulla, Isha 1446'},
  {k: 'uu_EW7B4YCE', p: 'madinah', ar: 'عصام بخاري', en: 'Essam Bukhari'},
  {k: '2iJn5D5jUj8', p: 'madinah', ar: 'عبدالمجيد السريحي', en: 'Abdulmajeed al-Surayhi'},
  {k: 'It4KzAl3jck', p: 'quds', ar: 'ناجي قزاز', en: 'Naji Qazzaz'},
  {k: 'BOmGerWuya8', p: 'quds', ar: 'عادل القضماني، أذان المغرب', en: 'Adel al-Qudmani, Maghrib'},
  {k: 't1nkIHiZQKQ', p: 'quds', ar: 'عزام الدويك، أذان العشاء', en: 'Azzam al-Duwaik, Isha'},
  {k: 'FcU9ws3ni9g', p: 'quds', ar: 'محمد رشاد الشريف', en: 'Muhammad Rashad al-Sharif'},
  {k: 'AvXZRyB49DA', p: 'misr', ar: 'محمد رفعت', en: 'Muhammad Rifat'},
  {k: 'yI54AZvHUEA', p: 'misr', ar: 'عبد الباسط عبد الصمد، 1962', en: 'Abdul Basit Abdus Samad, 1962'},
  {k: 'muPC-T8oW9A', p: 'more', ar: 'مشاري العفاسي', en: 'Mishary Alafasy'},
  {k: '53HDvvyP_HY', nd: 1, p: 'more', ar: 'جامع السلطان أحمد، إسطنبول', en: 'Sultan Ahmed Mosque, Istanbul'},
  {k: 'khalaf', p: 'more', ar: 'أحمد خلف', en: 'Ahmed Khalaf', src: ['audio/adhan-1.mp3', 'audio/adhan-2.mp3']},
  {k: 'khalaf-f', f: 1, p: 'more', ar: 'أحمد خلف', en: 'Ahmed Khalaf', src: 'audio/adhan-fajr.mp3'},
  {k: 'odIFPs5AnEY', f: 1, p: 'sham', ar: 'أذان صلاة الصبح', en: 'Dawn adhan'},
  {k: 'ZwlYqOR4Ox0', f: 1, nd: 1, p: 'sham', ar: 'أذان الفجر من الأموي، قناة السورية', en: 'Umayyad Mosque Fajr, Al Souriya TV'},
  {k: 'gIg-a2cqvCo', f: 1, p: 'halab', ar: 'أحمد جاكيري', en: 'Ahmad Jakiri'},
  {k: '8M-YqDwrF2s', f: 1, p: 'makkah', ar: 'علي أحمد ملا', en: 'Ali Ahmed Mulla'},
  {k: 'NSEqj2B7-7c', f: 1, p: 'madinah', ar: 'عبدالمجيد السريحي', en: 'Abdulmajeed al-Surayhi'},
  {k: 'JtqfqA5kEUQ', f: 1, p: 'quds', ar: 'زهير الصباح', en: 'Zuhair al-Sabbah'},
  {k: 'Ftl7qSjFy7w', f: 1, p: 'misr', ar: 'عبد الباسط عبد الصمد', en: 'Abdul Basit Abdus Samad'},
  {k: '7s0XcspsYTI', f: 1, p: 'more', ar: 'مشاري العفاسي', en: 'Mishary Alafasy'}];

/* short clips that ship with the site */
const CLIPS = {tajalla: {src: 'audio/ramadan-tajalla.mp3', ar: 'رمضان تجلى وابتسم (مقطع)', en: 'Ramadan tajalla wa-btasam (clip)'}, ahlan: {src: 'audio/ramadan-ahlan.mp3', ar: 'يا فرحتي بلقاك، رمضان أهلًا (مقطع)', en: 'Ya farhati bi-liqak (clip)'},
  sahar: {src: 'audio/munajjid-suhoor.mp3', ar: 'أذان السحور بصوت توفيق المنجد (مقطع)', en: 'Suhoor adhan, Tawfiq al-Munajjid (clip)'}};
/* full recordings on YouTube, by when they belong in Ramadan */
const SONGS = {
  nasheed: [['QYoI0Czsgfs', 'رمضان تجلى وابتسما، المنجد وداود وشكور'], ['v7w3q495_t8', 'يا فرحتي بلقاك، رمضان أهلًا'], ['XgMdSFq_R0c', 'رمضان تجلى وابتسم'], ['EExaCknmQSI', 'رمضان تجلى وابتسم (تفريدة)'], ['kOmq5S5f5qU', 'وصلة مدائح وابتهالات، رمضان 1978'], ['rnr9MgTaWIs', 'ابتهالات رمضان تجلى']],
  wada: [['8EKE7B6f4PU', 'فودّعوه، إحياء ليلة القدر'], ['gz9ETX4w5XQ', 'فودّعوه ثم قولوا له، وداع رمضان'], ['-ZUOwro_r2k', 'عجلت أوقات النوى، وداع رمضان'], ['RXDO2ONB5cY', 'موشحات وتغاريد في وداع رمضان وليلة القدر']],
  suhoor: [['8kE7VUOzFBM', 'إلهي يا إله الكون، من المسجد الأموي'], ['eOHHzmwoEvo', 'روّح فؤادك، ابتهالات السحر'], ['SQbM4QVmDuw', 'بحمدك يا إلهي بدأت قولي'], ['ZniAe7IqFGk', 'مولاي ضاقت بي الأرجاء'], ['Hbr1sfx0I88', 'أغيب وذو اللطائف، يا ليالي رمضان'], ['SrE9BkG7oH0', 'فترة السحور من المسجد الأموي']]};
const LIBRARY = [
  [['توفيق المنجد ورابطة المنشدين', 'Tawfiq al-Munajjid and his group'], [CLIPS.tajalla, CLIPS.ahlan, CLIPS.sahar, ...SONGS.nasheed, ['wvbH5Vb-5lk', 'هات يا حويد الركب'], ['jFtt54Zdj_w', 'أناشيد رمضانية من السبعينات']]],
  [['ابتهالات السحر من الأموي', 'Pre-dawn supplications'], SONGS.suhoor],
  [['ليلة القدر ووداع رمضان', 'Laylat al-Qadr and farewell to Ramadan'], SONGS.wada],
  [['حمزة شكور', 'Hamza Shakour'], [['T85wO8amM9k', 'وصلة من الأناشيد والابتهالات والتواشيح'], ['4DfQt_qRkXU', 'سبحانك ربي سبحانك']]],
  [['منير عقلة', 'Munir Aqla'], [['Znka4pjALOY', 'تفريدة نادرة: يا من ملكتم مهجتي'], ['JtECqRoVx0w', 'على بيت الله'], {ar: 'صفحته على فيسبوك', en: 'His Facebook page', u: 'https://www.facebook.com/muneer.uqla/'}]],
  [['وقائع السحر من الجامع الأموي', 'Suhoor broadcasts, Umayyad Mosque'], [['WPw5YuENWt4', 'فترة السحر 15 رمضان 1447، قناة رياض الصالحين'], ['sKC9bVaMwuc', 'فترة السحر 1 رمضان'], ['nMPs5UuQV0A', 'فترة السحر 6 رمضان'], ['y056FRC6-YQ', 'فترة السحر 11 رمضان'], ['bB2OWQ5sXWo', 'فترة السحر 12 رمضان'], ['mQh3ibXAFO8', 'فترة السحر 24 رمضان'], ['AP6chzGF73k', 'فترة السحر 27 رمضان']]],
  [['مقاطع مختارة من فيسبوك', 'Picked Facebook clips'], [{ar: 'المقطع الأول', en: 'First clip', u: 'https://www.facebook.com/share/v/1BsrvUCQdz/'}, {ar: 'المقطع الثاني', en: 'Second clip', u: 'https://www.facebook.com/share/v/153LoX2VFga/'}, {ar: 'المقطع الثالث', en: 'Third clip', u: 'https://www.facebook.com/share/r/19sP8Lt4PS/'}, {ar: 'المقطع الرابع', en: 'Fourth clip', u: 'https://www.facebook.com/share/r/1Ctjo7FkdF/'}]]];
/* the channel's own public stream, as played on riyadalsalihin.tv/live */
const LIVE = {src: 'https://riyadalsalihin.site:13334/app/stream/ts:master.m3u8', page: 'https://riyadalsalihin.tv/live', yt: 'https://www.youtube.com/@riyadalsalihintv', fb: 'https://www.facebook.com/riyadalsalihin.tv/'};
/* id, Arabic, English, kbps of the verse files (0 = one file per surah), 1 when verse 1 already opens with the basmala */
const QARI = [['alafasy', 'مشاري العفاسي', 'Mishary Alafasy', 0], ['aymanswoaid', 'أيمن سويد (دمشق)', 'Ayman Swoaid (Damascus)', 64], ['husary', 'محمود خليل الحصري', 'Mahmoud al-Husary', 128], ['husarymujawwad', 'الحصري، مجوّد', 'Al-Husary, mujawwad', 128], ['minshawi', 'محمد صديق المنشاوي', 'Muhammad al-Minshawi', 128],
  ['abdulbasitmurattal', 'عبد الباسط عبد الصمد، مرتّل', 'Abdul Basit, murattal', 0], ['abdulbasitmujawwad', 'عبد الباسط عبد الصمد، مجوّد', 'Abdul Basit, mujawwad', 0], ['abdurrahmaansudais', 'عبد الرحمن السديس', 'Abdurrahman as-Sudais', 192], ['saoodshuraym', 'سعود الشريم', 'Saud al-Shuraim', 64], ['mahermuaiqly', 'ماهر المعيقلي', 'Maher al-Muaiqly', 128],
  ['muhammadayyoub', 'محمد أيوب', 'Muhammad Ayyub', 128], ['hudhaify', 'علي الحذيفي', 'Ali al-Hudhaify', 128], ['ahmedajamy', 'أحمد العجمي', 'Ahmed al-Ajamy', 128, 1], ['shaatree', 'أبو بكر الشاطري', 'Abu Bakr al-Shatri', 128], ['hanirifai', 'هاني الرفاعي', 'Hani ar-Rifai', 192], ['abdullahbasfar', 'عبد الله بصفر', 'Abdullah Basfar', 0], ['muhammadjibreel', 'محمد جبريل', 'Muhammad Jibreel', 128]];
