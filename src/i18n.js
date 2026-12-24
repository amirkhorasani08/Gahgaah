// UI languages: fa (فارسی), prs (دری), ps (پشتو), ar (العربية), en (English).
(function (root) {
  const P = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
  const MONTHS = {
    jalali: {
      fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
      ar: ['فروردين', 'أرديبهشت', 'خرداد', 'تير', 'مرداد', 'شهريور', 'مهر', 'آبان', 'آذر', 'دي', 'بهمن', 'إسفند'],
      en: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
    },
    afghan: {
      fa: ['حمل', 'ثور', 'جوزا', 'سرطان', 'اسد', 'سنبله', 'میزان', 'عقرب', 'قوس', 'جدی', 'دلو', 'حوت'],
      ps: ['وری', 'غویی', 'غبرگولی', 'چنګاښ', 'زمری', 'وږی', 'تله', 'لړم', 'لیندۍ', 'مرغومی', 'سلواغه', 'کب'],
      ar: ['الحمل', 'الثور', 'الجوزاء', 'السرطان', 'الأسد', 'السنبلة', 'الميزان', 'العقرب', 'القوس', 'الجدي', 'الدلو', 'الحوت'],
      en: ['Hamal', 'Sawr', 'Jawza', 'Saratan', 'Asad', 'Sunbula', 'Mizan', 'Aqrab', 'Qaws', 'Jadi', 'Dalw', 'Hut'],
    },
    hijri: {
      fa: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'],
      ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
      en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Akhira', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah'],
    },
    gregorian: {
      fa: P,
      prs: ['جنوری', 'فبروری', 'مارچ', 'اپریل', 'می', 'جون', 'جولای', 'آگست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
      ps: ['جنوري', 'فبروري', 'مارچ', 'اپرېل', 'مۍ', 'جون', 'جولای', 'اګست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
      ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
      en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    },
  };
  // Dari/Pashto fall back to the Persian list where they share names.
  const monthName = (cal, m, lang) => {
    const t = MONTHS[cal];
    const list = t[lang] || (lang === 'prs' || lang === 'ps' ? t.fa : null) || t.fa;
    return list[m - 1];
  };

  // by JS getDay(): Sun..Sat
  const WEEKDAYS = {
    fa: ['یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'],
    prs: ['یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'],
    ps: ['اتوار', 'ګل', 'نهه', 'شورو', 'زیارت', 'جمعه', 'خالي'],
    ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  };
  // grid header, Saturday first
  const WD_SHORT = {
    fa: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'],
    prs: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'],
    ps: ['خ', 'ا', 'ګ', 'ن', 'ش', 'ز', 'ج'],
    ar: ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'],
    en: ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'],
  };

  const S = {
    fa: {
      next: 'ماه بعد', prev: 'ماه قبل', today: 'برگشت به امروز', settings: 'تنظیمات', back: 'بازگشت', lang: 'زبان',
      brand: 'گهگاه', cityTitle: 'شهر برای اوقات شرعی', current: 'فعلی:', search: 'جستجو', ph: 'نام شهر یا مختصات (مثلاً 34.58, 50.91)',
      prayerTitle: 'اوقات شرعی', method: 'روش محاسبه', showWhich: 'کدام اوقات نمایش داده شود:',
      calTitle: 'تقویم', mainCal: 'تقویم اصلی', look: 'ظاهر', opacity: 'شفافیت', autostart: 'اجرا همراه با ویندوز', delay: 'مکث قبل از باز شدن',
      about: 'درباره', version: 'نسخه', aboutText: 'تقویم شمسی، قمری، میلادی و افغانی با مناسبت‌ها و اوقات شرعی؛ با نگه‌داشتن ماوس روی ساعت ویندوز باز می‌شود.',
      x: 'ایکس (توییتر)', searching: 'در حال جستجو…', locating: 'در حال پیدا کردن نام محل…', notFound: 'چیزی پیدا نشد', badCoords: 'مختصات نامعتبر است',
      offline: 'اتصال اینترنت برقرار نیست', saved: '✓ ذخیره شد:', until: '{p} تا {t}', hm: '{h} ساعت و {m} دقیقه', m: '{m} دقیقه',
      fajr: 'اذان صبح', sunrise: 'طلوع آفتاب', dhuhr: 'اذان ظهر', asr: 'نماز عصر', maghrib: 'اذان مغرب', isha: 'نماز عشا',
      cal_jalali: 'هجری شمسی', cal_hijri: 'هجری قمری', cal_gregorian: 'میلادی', cal_afghan: 'شمسی (ماه‌های افغانی)',
      m7: 'مؤسسه ژئوفیزیک دانشگاه تهران', m0: 'شیعه اثنی‌عشری (قم)', m4: 'ام‌القری (مکه)', m5: 'سازمان مساحت مصر', m1: 'دانشگاه علوم اسلامی کراچی',
      t_violet: 'بنفش', t_win11: 'ویندوز ۱۱', t_win11light: 'ویندوز ۱۱ روشن', t_mono: 'سیاه و سفید', t_ocean: 'اقیانوس', t_sunset: 'غروب', t_forest: 'جنگل', t_rose: 'گلبهی',
      checkUpdate: 'بررسی نسخه جدید', checking: 'در حال بررسی…', updateAvailable: 'نسخه جدید موجود است', upToDate: 'نسخه شما به‌روز است', updateError: 'بررسی نسخه جدید ممکن نشد', getUpdate: 'دریافت نسخه جدید', updateFromSettings: 'از تنظیمات دانلود کنید',
      fsTitle: 'باز شدن روی برنامه تمام‌صفحه', fsPlayers: 'فقط پلیرها', fsAll: 'همه نرم‌افزارها', fsHint: 'وقتی برنامه‌ای تمام‌صفحه است و ماوس به گوشه می‌رود، تقویم باز نشود؛ پنجره‌های خود ویندوز و فایل اکسپلورر همیشه مستثنا هستند.', trayHint: 'آیکون گهگاه کنار ساعت نوار وظیفه می‌نشیند؛ اگر داخل بخش پنهان (فلش ^) بود، آن را با ماوس کنار ساعت بکشید.',
      trayShow: 'نمایش تقویم', trayQuit: 'خروج', tip: 'گهگاه — تقویم',
    },
    prs: {
      next: 'ماه بعد', prev: 'ماه قبل', today: 'برگشت به امروز', settings: 'تنظیمات', back: 'بازگشت', lang: 'زبان',
      brand: 'گهگاه', cityTitle: 'شهر برای اوقات نماز', current: 'فعلی:', search: 'جستجو', ph: 'نام شهر یا مختصات (مثلاً 34.52, 69.18)',
      prayerTitle: 'اوقات نماز', method: 'روش محاسبه', showWhich: 'کدام اوقات نشان داده شود:',
      calTitle: 'تقویم', mainCal: 'تقویم اصلی', look: 'نمای ظاهری', opacity: 'شفافیت', autostart: 'اجرا همراه با ویندوز', delay: 'مکث پیش از باز شدن',
      about: 'درباره', version: 'نسخه', aboutText: 'تقویم شمسی، قمری، میلادی و افغانی با مناسبت‌ها و اوقات نماز؛ با نگه‌داشتن ماوس روی ساعت ویندوز باز می‌شود.',
      x: 'ایکس (تویتر)', searching: 'در حال جستجو…', locating: 'در حال یافتن نام محل…', notFound: 'چیزی یافت نشد', badCoords: 'مختصات نادرست است',
      offline: 'انترنت وصل نیست', saved: '✓ ذخیره شد:', until: '{p} تا {t}', hm: '{h} ساعت و {m} دقیقه', m: '{m} دقیقه',
      fajr: 'اذان صبح', sunrise: 'طلوع آفتاب', dhuhr: 'اذان پیشین', asr: 'نماز دیگر', maghrib: 'اذان شام', isha: 'نماز خفتن',
      cal_jalali: 'هجری شمسی', cal_hijri: 'هجری قمری', cal_gregorian: 'میلادی', cal_afghan: 'شمسی (ماه‌های افغانی)',
      m7: 'مؤسسه ژئوفیزیک دانشگاه تهران', m0: 'شیعه اثنی‌عشری (قم)', m4: 'ام‌القری (مکه)', m5: 'سازمان مساحت مصر', m1: 'دانشگاه علوم اسلامی کراچی',
      t_violet: 'بنفش', t_win11: 'ویندوز ۱۱', t_win11light: 'ویندوز ۱۱ روشن', t_mono: 'سیاه و سفید', t_ocean: 'بحر', t_sunset: 'غروب', t_forest: 'جنگل', t_rose: 'گلابی',
      checkUpdate: 'بررسی نسخه جدید', checking: 'در حال بررسی…', updateAvailable: 'نسخه جدید موجود است', upToDate: 'نسخه شما به‌روز است', updateError: 'بررسی نسخه جدید ممکن نشد', getUpdate: 'دریافت نسخه جدید', updateFromSettings: 'از تنظیمات دانلود کنید',
      fsTitle: 'باز شدن روی برنامه تمام‌صفحه', fsPlayers: 'فقط پلیرها', fsAll: 'همه نرم‌افزارها', fsHint: 'وقتی برنامه‌ای تمام‌صفحه است و ماوس به گوشه می‌رود، تقویم باز نشود؛ پنجره‌های خود ویندوز و فایل اکسپلورر همیشه مستثنا هستند.', trayHint: 'آیکون گهگاه کنار ساعت نوار وظیفه می‌نشیند؛ اگر داخل بخش پنهان (فلش ^) بود، آن را با ماوس کنار ساعت بکشید.',
      trayShow: 'نمایش تقویم', trayQuit: 'خروج', tip: 'گهگاه — تقویم',
    },
    ps: {
      next: 'بله میاشت', prev: 'تېره میاشت', today: 'نن ته ستنېدل', settings: 'امستنې', back: 'شاته', lang: 'ژبه',
      brand: 'گهگاه', cityTitle: 'د لمانځه وختونو لپاره ښار', current: 'اوسنی:', search: 'لټون', ph: 'د ښار نوم یا مختصات (لکه 34.52, 69.18)',
      prayerTitle: 'د لمانځه وختونه', method: 'د محاسبې طریقه', showWhich: 'کوم وختونه وښودل شي:',
      calTitle: 'کلیز', mainCal: 'اصلي کلیز', look: 'بڼه', opacity: 'روڼتیا', autostart: 'له وینډوز سره پیلول', delay: 'د خلاصېدو مخکې ځنډ',
      about: 'په اړه', version: 'نسخه', aboutText: 'لمریز، سپوږمیز، میلادي او افغاني کلیز له مناسبتونو او د لمانځه وختونو سره؛ د وینډوز پر ساعت د موږک په ساتلو خلاصېږي.',
      x: 'ایکس (ټویټر)', searching: 'لټون روان دی…', locating: 'د ځای نوم موندل کېږي…', notFound: 'هېڅ ونه موندل شو', badCoords: 'مختصات سم نه دي',
      offline: 'انټرنېټ نشته', saved: '✓ خوندي شو:', until: '{p} ته {t} پاتې', hm: '{h} ساعته او {m} دقیقې', m: '{m} دقیقې',
      fajr: 'سهار اذان', sunrise: 'لمرخاته', dhuhr: 'ماسپښین اذان', asr: 'مازدیګر', maghrib: 'ماښام اذان', isha: 'ماسخوتن',
      cal_jalali: 'لمریز هجري', cal_hijri: 'سپوږمیز هجري', cal_gregorian: 'میلادي', cal_afghan: 'لمریز (افغاني میاشتې)',
      m7: 'د تهران پوهنتون د جیوفزیک انستیتیوت', m0: 'شیعه اثنی‌عشري (قم)', m4: 'ام‌القری (مکه)', m5: 'د مصر د مساحت اداره', m1: 'د کراچۍ د اسلامي علومو پوهنتون',
      t_violet: 'بنفش', t_win11: 'وینډوز ۱۱', t_win11light: 'وینډوز ۱۱ روښانه', t_mono: 'تور او سپین', t_ocean: 'سمندر', t_sunset: 'لمرلوېده', t_forest: 'ځنګل', t_rose: 'ګلابي',
      checkUpdate: 'د نوې نسخې کتل', checking: 'کتل روان دي…', updateAvailable: 'نوې نسخه شته', upToDate: 'ستاسو نسخه تازه ده', updateError: 'د نوې نسخې کتل ونه شول', getUpdate: 'نوې نسخه ترلاسه کړئ', updateFromSettings: 'له تنظیماتو یې ښکته کړئ',
      fsTitle: 'پر بشپړ سکرین پروګرام خلاصېدل', fsPlayers: 'یوازې پلیرونه', fsAll: 'ټول پروګرامونه', fsHint: 'کله چې پروګرام بشپړ سکرین وي او موږک کونج ته لاړ شي، کلیز دې نه خلاصېږي؛ د وینډوز خپلې کړکۍ او فایل اکسپلورر تل مستثنا دي.', trayHint: 'د گهگاه آیکون د ساعت ترڅنګ وي؛ که په پټه برخه (^) کې وي، په موږک یې د ساعت ترڅنګ راکاږئ.',
      trayShow: 'کلیز ښودل', trayQuit: 'وتل', tip: 'گهگاه — کلیز',
    },
    ar: {
      next: 'الشهر التالي', prev: 'الشهر السابق', today: 'العودة إلى اليوم', settings: 'الإعدادات', back: 'رجوع', lang: 'اللغة',
      brand: 'گهگاه', cityTitle: 'المدينة لأوقات الصلاة', current: 'الحالية:', search: 'بحث', ph: 'اسم المدينة أو الإحداثيات (مثل 21.42, 39.82)',
      prayerTitle: 'أوقات الصلاة', method: 'طريقة الحساب', showWhich: 'الأوقات المعروضة:',
      calTitle: 'التقويم', mainCal: 'التقويم الأساسي', look: 'المظهر', opacity: 'الشفافية', autostart: 'التشغيل مع ويندوز', delay: 'التأخير قبل الظهور',
      about: 'حول', version: 'الإصدار', aboutText: 'تقويم هجري شمسي وقمري وميلادي وأفغاني مع المناسبات وأوقات الصلاة؛ يظهر بإبقاء الفأرة على ساعة ويندوز.',
      x: 'إكس (تويتر)', searching: 'جارٍ البحث…', locating: 'جارٍ تحديد اسم المكان…', notFound: 'لم يتم العثور على نتائج', badCoords: 'إحداثيات غير صالحة',
      offline: 'لا يوجد اتصال بالإنترنت', saved: '✓ تم الحفظ:', until: '{p} بعد {t}', hm: '{h} ساعة و{m} دقيقة', m: '{m} دقيقة',
      fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
      cal_jalali: 'هجري شمسي', cal_hijri: 'هجري قمري', cal_gregorian: 'ميلادي', cal_afghan: 'شمسي (الأشهر الأفغانية)',
      m7: 'معهد الجيوفيزياء بجامعة طهران', m0: 'الشيعة الإثنا عشرية (قم)', m4: 'أم القرى (مكة)', m5: 'الهيئة المصرية العامة للمساحة', m1: 'جامعة العلوم الإسلامية بكراتشي',
      t_violet: 'بنفسجي', t_win11: 'ويندوز 11', t_win11light: 'ويندوز 11 فاتح', t_mono: 'أبيض وأسود', t_ocean: 'المحيط', t_sunset: 'الغروب', t_forest: 'الغابة', t_rose: 'وردي',
      checkUpdate: 'التحقق من وجود إصدار جديد', checking: 'جارٍ التحقق…', updateAvailable: 'يوجد إصدار جديد', upToDate: 'إصدارك محدّث', updateError: 'تعذّر التحقق من الإصدار الجديد', getUpdate: 'تنزيل الإصدار الجديد', updateFromSettings: 'قم بتنزيله من الإعدادات',
      fsTitle: 'الظهور فوق برنامج بملء الشاشة', fsPlayers: 'المشغّلات فقط', fsAll: 'كل البرامج', fsHint: 'عندما يكون برنامج بملء الشاشة وتذهب الفأرة إلى الزاوية، لا يظهر التقويم؛ نوافذ ويندوز نفسها ومستكشف الملفات مستثناة دائمًا.', trayHint: 'أيقونة گهگاه بجانب الساعة في شريط المهام؛ إذا كانت في القسم المخفي (^) فاسحبها بالفأرة إلى جانب الساعة.',
      trayShow: 'عرض التقويم', trayQuit: 'خروج', tip: 'گهگاه — التقويم',
    },
    en: {
      next: 'Next month', prev: 'Previous month', today: 'Back to today', settings: 'Settings', back: 'Back', lang: 'Language',
      brand: 'Gahgaah', cityTitle: 'City for prayer times', current: 'Current:', search: 'Search', ph: 'City name or coordinates (e.g. 35.69, 51.39)',
      prayerTitle: 'Prayer times', method: 'Calculation method', showWhich: 'Times to show:',
      calTitle: 'Calendar', mainCal: 'Main calendar', look: 'Appearance', opacity: 'Opacity', autostart: 'Start with Windows', delay: 'Delay before opening',
      about: 'About', version: 'Version', aboutText: 'Solar Hijri, lunar Hijri, Gregorian and Afghan calendar with occasions and prayer times; opens when you rest the mouse on the Windows clock.',
      x: 'X (Twitter)', searching: 'Searching…', locating: 'Finding the place name…', notFound: 'Nothing found', badCoords: 'Invalid coordinates',
      offline: 'No internet connection', saved: '✓ Saved:', until: '{p} in {t}', hm: '{h} h {m} min', m: '{m} min',
      fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
      cal_jalali: 'Solar Hijri (Persian)', cal_hijri: 'Lunar Hijri', cal_gregorian: 'Gregorian', cal_afghan: 'Solar Hijri (Afghan months)',
      m7: 'Institute of Geophysics, University of Tehran', m0: "Shia Ithna-Ashari (Qum)", m4: 'Umm al-Qura (Makkah)', m5: 'Egyptian General Authority of Survey', m1: 'University of Islamic Sciences, Karachi',
      t_violet: 'Violet', t_win11: 'Windows 11', t_win11light: 'Windows 11 Light', t_mono: 'Black & White', t_ocean: 'Ocean', t_sunset: 'Sunset', t_forest: 'Forest', t_rose: 'Rose',
      checkUpdate: 'Check for new version', checking: 'Checking…', updateAvailable: 'A new version is available', upToDate: 'You are up to date', updateError: 'Could not check for updates', getUpdate: 'Get the new version', updateFromSettings: 'Download it from Settings',
      fsTitle: 'Opening over a fullscreen app', fsPlayers: 'Players only', fsAll: 'All apps', fsHint: 'When an app is fullscreen and the mouse goes to the corner, the calendar will not open; Windows’ own windows and File Explorer are always exempt.', trayHint: 'The Gahgaah icon sits next to the taskbar clock; if it is in the hidden overflow (^), drag it next to the clock.',
      trayShow: 'Show calendar', trayQuit: 'Quit', tip: 'Gahgaah — calendar',
    },
  };

  const LANGS = [
    { id: 'fa', name: 'فارسی', dir: 'rtl' },
    { id: 'prs', name: 'دری', dir: 'rtl' },
    { id: 'ps', name: 'پشتو', dir: 'rtl' },
    { id: 'ar', name: 'العربية', dir: 'rtl' },
    { id: 'en', name: 'English', dir: 'ltr' },
  ];
  const DIGITS = { fa: '۰۱۲۳۴۵۶۷۸۹', prs: '۰۱۲۳۴۵۶۷۸۹', ps: '۰۱۲۳۴۵۶۷۸۹', ar: '٠١٢٣٤٥٦٧٨٩' };
  const digits = (s, lang) => { const d = DIGITS[lang]; return d ? String(s).replace(/\d/g, (x) => d[x]) : String(s); };
  const tr = (lang, key, vars) => {
    let s = (S[lang] && S[lang][key]) || S.fa[key] || key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  };
  const api = { MONTHS, monthName, WEEKDAYS, WD_SHORT, S, LANGS, digits, tr };
  if (typeof module !== 'undefined') module.exports = api; else root.I18N = api;
})(this);
