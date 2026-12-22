/* ===========================================================
   ساحلي — قائمة أماكن الساحل (مكان واحد للتعديل)
   كل مكان له اسم عربي واسم إنجليزي، والقيمة المستخدمة في البيانات
   هي المفتاح (id) عشان الفلترة تفضل ثابتة مهما اتغيّر الاسم.
   ضيف أو امسح من هنا فقط.
   =========================================================== */

const LOCATIONS = [
  { id: 'marassi',        ar: 'مراسي',                 en: 'Marassi' },
  { id: 'hacienda-bay',   ar: 'هاسيندا باي',           en: 'Hacienda Bay' },
  { id: 'hacienda-white', ar: 'هاسيندا وايت',          en: 'Hacienda White' },
  { id: 'hacienda-blue',  ar: 'هاسيندا بلو',           en: 'Hacienda Blue' },
  { id: 'silver-sands',   ar: 'سيلفر ساندز',           en: 'Silver Sands' },
  { id: 'lavista',        ar: 'لافيستا',               en: 'La Vista' },
  { id: 'azha',           ar: 'أزه',                   en: 'Azha' },
  { id: 'zoya',           ar: 'زويا',                  en: 'Zoya' },
  { id: 'gaya',           ar: 'جايا',                  en: 'Gaya' },
  { id: 'dbay',           ar: 'D-Bay',                 en: 'D-Bay' },
  { id: 'swan-lake',      ar: 'سوان ليك',              en: 'Swan Lake' },
  { id: 'mountain-view',  ar: 'ماونتن فيو رأس الحكمة', en: 'Mountain View Ras El Hekma' },
  { id: 'fouka-bay',      ar: 'فوكا باي',              en: 'Fouka Bay' },
  { id: 'crystal-bay',    ar: 'كريستال باي',           en: 'Crystal Bay' },
  { id: 'amwaj',          ar: 'أمواج',                 en: 'Amwaj' },
  { id: 'ghazala-bay',    ar: 'غزالة باي',             en: 'Ghazala Bay' },
  { id: 'alamein',        ar: 'العلمين',               en: 'El Alamein' },
  { id: 'sidi-abdelrahman', ar: 'سيدي عبد الرحمن',     en: 'Sidi Abdel Rahman' },
  { id: 'ras-elhekma',    ar: 'رأس الحكمة',            en: 'Ras El Hekma' }
];

/* خريطة العقارات التجريبية من المدن القديمة إلى مفاتيح القائمة */
const CITY_TO_LOCATION = {
  'العين السخنة': 'marassi', 'رأس سدر': 'amwaj', 'الجونة': 'hacienda-bay',
  'الغردقة': 'lavista', 'مرسى مطروح': 'alamein', 'سيدي عبد الرحمن': 'sidi-abdelrahman',
  'الساحل الشمالي': 'hacienda-white', 'شرم الشيخ': 'zoya'
};

const locByKey = (k) => LOCATIONS.find((x) => x.id === k) || null;
const locName = (k, lang) => { const l = locByKey(k); return l ? (lang === 'en' ? l.en : l.ar) : k; };
