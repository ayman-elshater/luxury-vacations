/* ===========================================================
   ساحلي — بيانات النسخة التجريبية + الرسومات التوضيحية
   كل الصور هنا رسومات SVG من إنشاء التطبيق (صور توضيحية).

   قاعدة المحتوى البصري (للمطوّر، لا تظهر في الواجهة):
   لا تُضاف صور أشخاص إطلاقًا. أي صورة تُضاف مستقبلًا تلتزم بقاعدة
   المحتوى المحتشم: نساء بحجاب وملابس محتشمة فقط، ولا ملابس سباحة
   ولا صور عارية. الصور الحالية كلها مناظر طبيعية بدون أشخاص.
   =========================================================== */

const CITIES = [
  'العين السخنة', 'رأس سدر', 'الجونة', 'الغردقة',
  'مرسى مطروح', 'سيدي عبد الرحمن', 'الساحل الشمالي', 'شرم الشيخ'
];

const AMENITIES = [
  'مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة بحرية',
  'موقف سيارات', 'ألعاب أطفال', 'شواية', 'غسالة'
];

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];


/* ---------- صور حقيقية للوحدات (صورة توضيحية) ---------- */
function propPhoto(p, cls) {
  const c = cls || 'ph-img';
  if (p && p.photo) {
    return `<img class="${c}" src="img/${p.photo}.jpg" alt="" loading="lazy" onerror="this.remove()">`;
  }
  return sceneSVG(p && p.scenes ? p.scenes[0] : 'beach');
}

/* ---------- رسومات توضيحية (SVG) ---------- */
let __uid = 0;

function sceneSVG(kind) {
  const u = 's' + (++__uid);
  const wrap = (inner) =>
    `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img">${inner}</svg>`;

  const sky = (a, b) => `<linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const sea = (a, b) => `<linearGradient id="sea${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const sand = (a, b) => `<linearGradient id="sand${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

  const umbrella = (x, y, c1 = '#e0703a', c2 = '#fdf6ec', s = 1) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <rect x="-2" y="-58" width="4" height="62" rx="2" fill="#8b6a49"/>
      <path d="M-46 -56 a46 40 0 0 1 92 0 z" fill="${c1}"/>
      <path d="M-23 -56 a23 26 0 0 1 46 0 z" fill="${c2}" opacity=".92"/>
      <path d="M0 -96 v40" stroke="${c1}" stroke-width="3"/>
    </g>`;

  const palm = (x, y, c = '#2f7d4f', trunk = '#7d5a3c', s = 1) => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0 q 10 -34 2 -66" stroke="${trunk}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g fill="${c}">
        <path d="M2 -66 q -26 -16 -46 -6 q 24 -2 44 12z"/>
        <path d="M2 -66 q 26 -18 48 -8 q -26 0 -44 14z"/>
        <path d="M2 -68 q -14 -30 -34 -34 q 18 12 30 38z"/>
        <path d="M2 -68 q 16 -28 38 -30 q -20 10 -32 34z"/>
        <path d="M2 -64 q 2 -30 -4 -44 q 14 16 12 44z"/>
      </g>
    </g>`;

  const waves = (y, color, op = .55) => `
    <path d="M0 ${y} q 40 -9 80 0 t 80 0 t 80 0 t 80 0 t 80 0" fill="none" stroke="${color}" stroke-width="3" opacity="${op}" stroke-linecap="round"/>
    <path d="M0 ${y + 20} q 50 8 100 0 t 100 0 t 100 0 t 100 0" fill="none" stroke="${color}" stroke-width="2.5" opacity="${op * .7}" stroke-linecap="round"/>`;

  const villa = (x, y, s = 1, roof = '#c4553d') => `
    <g transform="translate(${x} ${y}) scale(${s})">
      <rect x="0" y="0" width="150" height="76" rx="4" fill="#fdfaf3"/>
      <path d="M-10 2 L75 -40 L160 2 z" fill="${roof}"/>
      <rect x="16" y="18" width="26" height="22" rx="3" fill="#9fd6dd"/>
      <rect x="58" y="18" width="26" height="22" rx="3" fill="#9fd6dd"/>
      <rect x="100" y="18" width="26" height="22" rx="3" fill="#9fd6dd"/>
      <rect x="60" y="48" width="30" height="28" rx="3" fill="#0d5560" opacity=".75"/>
      <rect x="16" y="48" width="26" height="14" rx="2" fill="#e8dcc4"/>
      <rect x="100" y="48" width="26" height="14" rx="2" fill="#e8dcc4"/>
    </g>`;

  const sun = (x, y, r, c = '#ffd77a', halo = '#ffe8b0') =>
    `<circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="${halo}" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;

  switch (kind) {
    case 'beach':
      return wrap(`<defs>${sky('#c3e9f3', '#f0faf7')}${sea('#31b3c2', '#0d7f95')}${sand('#f7e8c9', '#e7d1a6')}</defs>
        <rect width="400" height="250" fill="url(#sky${u})"/>
        ${sun(316, 54, 24)}
        <rect y="108" width="400" height="72" fill="url(#sea${u})"/>
        ${waves(120, '#c8eef2', .7)}
        <path d="M0 176 h400 v74 H0z" fill="url(#sand${u})"/>
        <path d="M0 176 q 70 9 140 1 t 130 0 t 130 0 v8 H0z" fill="#e6cfa4" opacity=".85"/>
        ${umbrella(104, 214, '#e0703a', '#fdf6ec', 1)}
        <rect x="140" y="206" width="40" height="13" rx="5" fill="#2fb0c0" opacity=".92"/>
        ${palm(360, 214, '#2f7d4f', '#7d5a3c', 1.05)}`);

    case 'pool':
      return wrap(`<defs>${sky('#cfeaf6', '#f4fbfa')}${sea('#5fd0da', '#2aa7b8')}</defs>
        <rect width="400" height="250" fill="url(#sky${u})"/>
        ${sun(58, 44, 20)}
        <rect y="150" width="400" height="100" fill="#e9e2d3"/>
        ${villa(60, 74, .95, '#b8523c')}
        <rect x="40" y="168" width="320" height="62" rx="10" fill="url(#sea${u})"/>
        <path d="M60 186 q 30 -6 60 0 t 60 0 t 60 0 t 60 0" stroke="#d6f4f7" stroke-width="3" fill="none" opacity=".8" stroke-linecap="round"/>
        <path d="M60 206 q 34 6 68 0 t 68 0 t 68 0" stroke="#d6f4f7" stroke-width="2.5" fill="none" opacity=".55" stroke-linecap="round"/>
        <rect x="286" y="158" width="42" height="9" rx="4" fill="#fdfaf3"/>
        <rect x="286" y="150" width="9" height="12" rx="3" fill="#fdfaf3" opacity=".9"/>
        <rect x="330" y="158" width="42" height="9" rx="4" fill="#fdfaf3"/>
        <rect x="330" y="150" width="9" height="12" rx="3" fill="#fdfaf3" opacity=".9"/>
        ${palm(40, 168, '#2f7d4f', '#7d5a3c', .85)}`);

    case 'sunset':
      return wrap(`<defs>${sky('#f9c48a', '#f6a0a4')}${sea('#3f5f7a', '#123246')}</defs>
        <rect width="400" height="250" fill="url(#sky${u})"/>
        <circle cx="200" cy="128" r="72" fill="#ffd9a0" opacity=".28"/>
        <circle cx="200" cy="128" r="34" fill="#ffe1a6"/>
        <rect y="128" width="400" height="122" fill="url(#sea${u})"/>
        <path d="M170 140 h60 M160 152 h80 M176 164 h48 M186 176 h28" stroke="#ffd9a0" stroke-width="4" opacity=".65" stroke-linecap="round"/>
        <path d="M0 190 q 70 10 140 2 t 130 0 t 130 0 v58 H0z" fill="#e2c49a"/>
        ${palm(340, 236, '#1d4a3a', '#3d2f24', 1.15)}
        <g opacity=".9">
          <path d="M70 236 q 8 -30 2 -54" stroke="#3d2f24" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M72 182 q -22 -12 -40 -4 q 20 -2 38 10z" fill="#1d4a3a"/>
          <path d="M72 182 q 22 -14 42 -6 q -22 0 -38 12z" fill="#1d4a3a"/>
        </g>`);

    case 'dunes':
      return wrap(`<defs>${sky('#d8eef8', '#fbf6ea')}${sea('#3fbcc9', '#1b93a6')}${sand('#f4e2bd', '#dcbf8c')}</defs>
        <rect width="400" height="250" fill="url(#sky${u})"/>
        ${sun(300, 46, 22)}
        <rect y="96" width="400" height="46" fill="url(#sea${u})"/>
        ${waves(106, '#d4f2f5', .6)}
        <path d="M0 142 q 90 -22 180 4 t 220 -6 v110 H0z" fill="url(#sand${u})"/>
        <path d="M0 196 q 110 -30 210 6 t 190 -8 v56 H0z" fill="#e9d3a9" opacity=".85"/>
        ${umbrella(300, 210, '#1f8f9e', '#fdf6ec', .95)}
        <path d="M120 214 q 6 -18 0 -34" stroke="#7d5a3c" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M122 180 q -16 -8 -30 -2 q 14 -2 28 8z" fill="#2f7d4f"/>
        <path d="M122 180 q 16 -10 32 -4 q -16 0 -30 10z" fill="#2f7d4f"/>`);

    case 'villa':
      return wrap(`<defs>${sky('#cbeaf6', '#f6fcfb')}${sand('#f6ead0', '#e5d2ae')}</defs>
        <rect width="400" height="250" fill="url(#sky${u})"/>
        ${sun(74, 48, 20)}
        <rect y="176" width="400" height="74" fill="url(#sand${u})"/>
        ${villa(110, 100, 1.15, '#b8523c')}
        <circle cx="86" cy="184" r="22" fill="#3f8f5f"/>
        <circle cx="128" cy="188" r="18" fill="#357c52"/>
        <circle cx="330" cy="186" r="24" fill="#3f8f5f"/>
        <path d="M150 250 q 40 -56 74 -66" stroke="#e7d7b8" stroke-width="16" fill="none" stroke-linecap="round"/>
        ${palm(366, 236, '#2f7d4f', '#7d5a3c', .9)}`);

    case 'night':
      return wrap(`<defs>${sky('#12324f', '#0a2033')}${sea('#1d4b6b', '#0b2437')}</defs>
        <rect width="400" height="250" fill="url(#sky${u})"/>
        <g fill="#ffffff" opacity=".85">
          <circle cx="46" cy="40" r="1.8"/><circle cx="96" cy="24" r="1.4"/><circle cx="140" cy="52" r="1.6"/>
          <circle cx="210" cy="30" r="1.5"/><circle cx="268" cy="58" r="1.7"/><circle cx="330" cy="26" r="1.4"/>
          <circle cx="368" cy="70" r="1.6"/><circle cx="178" cy="72" r="1.3"/>
        </g>
        <circle cx="316" cy="56" r="26" fill="#ffeec2" opacity=".22"/>
        <circle cx="316" cy="56" r="18" fill="#ffeec2"/>
        <circle cx="308" cy="50" r="18" fill="#12324f"/>
        <rect y="132" width="400" height="118" fill="url(#sea${u})"/>
        <path d="M296 146 h40 M288 158 h56 M300 170 h34 M306 182 h24" stroke="#ffeec2" stroke-width="3" opacity=".5" stroke-linecap="round"/>
        <path d="M0 186 q 70 10 140 2 t 130 0 t 130 0 v62 H0z" fill="#2b3b46"/>
        <g transform="translate(96 214)">
          <rect x="-2" y="-52" width="4" height="56" rx="2" fill="#5a4a3d"/>
          <path d="M-40 -50 a40 34 0 0 1 80 0 z" fill="#e0703a" opacity=".9"/>
          <path d="M-20 -50 a20 22 0 0 1 40 0 z" fill="#fdf6ec" opacity=".85"/>
        </g>
        <g fill="#ffe9b8">
          <circle cx="60" cy="150" r="3"/><circle cx="120" cy="146" r="3"/><circle cx="180" cy="150" r="3"/>
          <circle cx="240" cy="146" r="3"/><circle cx="300" cy="150" r="3"/><circle cx="360" cy="146" r="3"/>
        </g>
        <path d="M52 148 q 60 -14 120 0 q 60 14 120 0 q 40 -10 60 -2" stroke="#8d8574" stroke-width="1.5" fill="none" opacity=".7"/>`);

    default:
      return wrap(`<rect width="400" height="250" fill="#dfeae9"/>`);
  }
}

const SCENE_NAMES = {
  beach: 'شاطئ وشمسية',
  pool: 'فيلا بمسبح',
  sunset: 'غروب على البحر',
  dunes: 'كثبان وشاطئ',
  villa: 'فيلا وحديقة',
  night: 'شاطئ بالليل'
};

/* ---------- البيانات التجريبية ---------- */
function seedData() {
  const now = Date.now();
  const iso = (d) => new Date(d).toISOString();
  const day = 86400000;

  const users = [
    { id: 'u-owner1', role: 'owner', name: 'محمود عبد العال', phone: '01000000002', pin: '1234',
      nationalId: '28401151203456', instaPay: 'mahmoud.owner@instapay', since: '2024-05-01', verified: true,
      idDoc: { at: '2024-05-01T10:00:00.000Z', status: 'verified', ref: 'ID-K21FA' } },
    { id: 'u-owner2', role: 'owner', name: 'هالة فؤاد', phone: '01000000003', pin: '1234',
      nationalId: '29003171204567', instaPay: 'hala.fouad@instapay', since: '2024-09-14', verified: true,
      idDoc: { at: '2024-09-14T10:00:00.000Z', status: 'verified', ref: 'ID-P83JD' } },
    { id: 'u-tenant1', role: 'tenant', name: 'أحمد سامي', phone: '01000000001', pin: '1234',
      nationalId: '29506201206789', since: '2025-06-20', verified: true,
      idDoc: { at: '2025-06-20T10:00:00.000Z', status: 'verified', ref: 'ID-M40QX' } },
    { id: 'u-tenant2', role: 'tenant', name: 'منى إبراهيم', phone: '01000000004', pin: '1234',
      nationalId: '29208151207890', since: '2025-08-02', verified: true,
      idDoc: { at: '2025-08-02T10:00:00.000Z', status: 'pending_review', ref: 'ID-T19BZ' } },
    { id: 'u-admin', role: 'admin', name: 'إدارة ساحلي', phone: '01000000009', pin: '1234',
      nationalId: '', since: '2024-01-01', verified: true, idDoc: null }
  ];

  const properties = [
    {
      id: 'p1', ownerId: 'u-owner1', title: 'شاليه بانوراما البحر', location: 'marassi', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 37,
      area: 120, distance: 180, nightly: 3200, bedrooms: 2, bathrooms: 2, guests: 5,
      scenes: ['beach', 'pool', 'sunset'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة بحرية'],
      photo: 'marassi-marina-1',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه فيو بحر مباشر داخل قرية سياحية مسورة، شاطئ خاص ورمال ناعمة، مناسب للعائلات. الصور توضيحية ويمكن استبدالها بصور العقار الحقيقية.',
      rating: 4.8, reviews: 34, active: true,
      verification: 'inspected', inspectedAt: '2026-11-02T09:00:00.000Z'
    },
    {
      id: 'p2', ownerId: 'u-owner1', title: 'فيلا لؤلؤة هاسيندا', location: 'hacienda-bay', city: 'north-coast', type: 'villa', region: 'north-coast', likes: 52,
      area: 220, distance: 300, nightly: 6500, bedrooms: 3, bathrooms: 3, guests: 7,
      scenes: ['pool', 'villa', 'sunset'], amenities: ['مسبح خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'موقف سيارات', 'شواية'],
      photo: 'city-sokhna',
      mode: 'weeks', minNights: 7, maxNights: 28, weekStart: 5, maxWeeks: 4,
      desc: 'فيلا مستقلة بمسبح خاص وحديقة، الحجز بأسابيع كاملة من الجمعة إلى الجمعة. قريبة من المارينا والمطاعم.',
      rating: 4.9, reviews: 21, active: true,
      offer: { price: 5200, from: new Date(now - 2 * day).toISOString().slice(0, 10), to: new Date(now + 20 * day).toISOString().slice(0, 10), minNights: 7, at: new Date(now - 2 * day).toISOString() },
      verification: 'inspected', inspectedAt: '2026-10-18T09:00:00.000Z'
    },
    {
      id: 'p3', ownerId: 'u-owner1', title: 'شاليه رملة بيضاء', location: 'amwaj', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 21,
      area: 95, distance: 60, nightly: 2400, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['beach', 'dunes', 'night'], amenities: ['شاطئ خاص', 'تكييف', 'مطبخ مجهز', 'ألعاب أطفال'],
      photo: 'city-alamein',
      mode: 'days', minNights: 2, maxNights: 21, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه على الشاطئ مباشرة، هادي ومناسب للأطفال، على بعد خطوات من الماء.',
      rating: 4.6, reviews: 47, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p4', ownerId: 'u-owner2', title: 'فيلا سيدي عبد الرحمن', location: 'sidi-abdelrahman', city: 'north-coast', type: 'villa', region: 'north-coast', likes: 18,
      area: 300, distance: 450, nightly: 9000, bedrooms: 4, bathrooms: 4, guests: 9,
      scenes: ['villa', 'pool', 'beach'], amenities: ['مسبح خاص', 'شاطئ خاص', 'تكييف', 'واي فاي', 'موقف سيارات', 'شواية', 'غسالة'],
      photo: 'city-marsa-alam',
      mode: 'weeks', minNights: 7, maxNights: 91, weekStart: 6, maxWeeks: 13,
      desc: 'فيلا كبيرة على البحر، الحجز بأسابيع كاملة من السبت إلى السبت، وتقبل حجز الموسم الصيفي كامل (١٣ أسبوع).',
      rating: 4.7, reviews: 12, active: true,
      verification: 'inspected', inspectedAt: '2026-09-30T09:00:00.000Z'
    },
    {
      id: 'p5', ownerId: 'u-owner2', title: 'شاليه العلمين بلو', location: 'alamein', city: 'alamein', type: 'chalet', region: 'north-coast', likes: 9,
      area: 110, distance: 900, nightly: 1900, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['dunes', 'beach', 'sunset'], amenities: ['تكييف', 'مطبخ مجهز', 'واي فاي', 'موقف سيارات'],
      photo: 'alamein-umbrellas',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه هادي في العلمين الجديدة، قريب من الشاطئ وأبراج العلمين، أسعار مناسبة للعائلات.',
      rating: 4.3, reviews: 29, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p6', ownerId: 'u-owner2', title: 'شاليه الساحل الشمالي', location: 'hacienda-white', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 12,
      area: 140, distance: 150, nightly: 4200, bedrooms: 3, bathrooms: 2, guests: 6,
      scenes: ['beach', 'night', 'pool'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'شرفة بحرية'],
      photo: 'city-dahab',
      mode: 'weeks', minNights: 7, maxNights: 14, weekStart: 5, maxWeeks: 2,
      desc: 'شاليه بإطلالة على البحر في قرية سياحية، الحجز أسبوع كامل من الجمعة للجمعة.',
      rating: 4.5, reviews: 18, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p7', ownerId: 'u-owner1', title: 'شاليه الغردقة', location: 'lavista', city: 'hurghada', type: 'chalet', region: 'red-sea', likes: 26,
      area: 100, distance: 40, nightly: 2900, bedrooms: 1, bathrooms: 1, guests: 3,
      scenes: ['beach', 'sunset', 'pool'], amenities: ['شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز'],
      photo: 'city-safaga',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه قريب من الشعب المرجانية، مناسب للغوص والأزواج.',
      rating: 4.7, reviews: 63, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p8', ownerId: 'u-owner2', title: 'فيلا شرم الشيخ', location: 'zoya', city: 'sharm', type: 'villa', region: 'red-sea', likes: 31,
      area: 260, distance: 700, nightly: 7500, bedrooms: 4, bathrooms: 3, guests: 8,
      scenes: ['villa', 'night', 'sunset'], amenities: ['مسبح خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'موقف سيارات', 'ألعاب أطفال'],
      photo: 'city-sharm',
      mode: 'days', minNights: 2, maxNights: 45, weekStart: 5, maxWeeks: 0,
      desc: 'فيلا عائلية بمسبح وحديقة، قريبة من نبق والمنطقة السياحية.',
      rating: 4.6, reviews: 9, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p9', ownerId: 'u-owner2', title: 'شقة ستانلي بإطلالة بحر', location: 'alex-stanley', city: 'alex', type: 'chalet', region: 'north-coast', likes: 44,
      area: 120, distance: 60, nightly: 2200, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['beach', 'night', 'sunset'], amenities: ['تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة بحرية', 'أسانسير'],
      photo: 'city-raselbar',
      mode: 'days', minNights: 2, maxNights: 21, weekStart: 5, maxWeeks: 0,
      desc: 'شقة على كورنيش الإسكندرية بفيو بحر مباشر، قريبة من المطاعم والترام.',
      rating: 4.6, reviews: 63, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p10', ownerId: 'u-owner2', title: 'شاليه بورتو السخنة', location: 'sokhna-porto', city: 'sokhna', type: 'chalet', region: 'red-sea', likes: 33,
      area: 95, distance: 120, nightly: 2600, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['pool', 'beach', 'sunset'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'ألعاب أطفال'],
      photo: 'city-ismailia',
      mode: 'days', minNights: 1, maxNights: 14, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه في قرية على خليج السويس، مسبح وشاطئ خاص وقريب من القاهرة.',
      rating: 4.2, reviews: 41, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p11', ownerId: 'u-owner1', title: 'فيلا بحيرات الجونة', location: 'gouna-lagoon', city: 'gouna', type: 'villa', region: 'red-sea', likes: 58,
      area: 180, distance: 90, nightly: 5200, bedrooms: 3, bathrooms: 2, guests: 6,
      scenes: ['pool', 'night', 'beach'], amenities: ['مسبح خاص', 'واي فاي', 'تكييف', 'مطبخ مجهز', 'موقف سيارات'],
      photo: 'city-alex',
      mode: 'days', minNights: 2, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'فيلا على بحيرات الجونة بمسبح خاص، هادية وقريبة من المارينا.',
      rating: 4.8, reviews: 37, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p12', ownerId: 'u-owner1', title: 'شاليه كورنيش السويس', location: 'suez-corniche', city: 'suez', type: 'chalet', region: 'red-sea', likes: 11,
      area: 105, distance: 200, nightly: 1500, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['sunset', 'beach', 'night'], amenities: ['تكييف', 'واي فاي', 'مطبخ مجهز'],
      photo: 'city-north-coast',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه هادي على كورنيش السويس، مناسب للعائلات والأسعار اقتصادية.',
      rating: 4.0, reviews: 15, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p13', ownerId: 'u-owner1', title: 'شاليه مارينا مراسي', location: 'marassi', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 29,
      area: 135, distance: 120, nightly: 4200, bedrooms: 2, bathrooms: 2, guests: 6,
      scenes: ['pool', 'beach', 'sunset'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة مارينا'],
      photo: 'marassi-marina-2',
      mode: 'days', minNights: 2, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه بإطلالة على مارينا مراسي، قريب من المطاعم والممشى. الصور توضيحية ويمكن استبدالها بصور العقار الحقيقية.',
      rating: 4.7, reviews: 12, active: true,
      verification: 'unverified', inspectedAt: null
    }
  ];

  const d = (n) => new Date(now + n * day).toISOString().slice(0, 10);

  const bookings = [
    {
      id: 'b1', code: 'BK-1041', propertyId: 'p1', tenantId: 'u-tenant1', ownerId: 'u-owner1',
      checkIn: d(-24), checkOut: d(-21), nights: 3, nightly: 3200, rent: 9600, deposit: 3200, fee: 320, total: 3520, guarantee: 3200,
      state: 'completed', createdAt: iso(now - 30 * day),
      sig: { name: 'أحمد سامي', at: iso(now - 30 * day), ref: 'SIG-7A21C9' },
      pays: [
        { kind: 'deposit', amount: 3200, status: 'released', ref: 'SIM-9F2C41', at: iso(now - 30 * day) },
        { kind: 'fee', amount: 320, status: 'paid', ref: 'SIM-9F2C41-F', at: iso(now - 30 * day) },
        { kind: 'guarantee', amount: 3200, status: 'returned', ref: 'SIM-3B7D10', at: iso(now - 29 * day) }
      ],
      log: [
        { at: iso(now - 30 * day), text: 'تم حجز الشاليه ودفع جدية الحجز (محاكاة).' },
        { at: iso(now - 29 * day), text: 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).' },
        { at: iso(now - 24 * day), text: 'أبلغ المالك بتسليم الشاليه.' },
        { at: iso(now - 21 * day), text: 'أكد المستأجر الاستلام: تم تحويل الجدية للمالك وإرجاع الضمان.' }
      ]
    },
    {
      id: 'b2', code: 'BK-1042', propertyId: 'p2', tenantId: 'u-tenant2', ownerId: 'u-owner1',
      checkIn: d(9), checkOut: d(16), nights: 7, nightly: 6500, rent: 45500, deposit: 6500, fee: 650, total: 7150, guarantee: 6500,
      state: 'confirmed', createdAt: iso(now - 6 * day),
      sig: { name: 'منى إبراهيم', at: iso(now - 6 * day), ref: 'SIG-4D88B2' },
      pays: [
        { kind: 'deposit', amount: 6500, status: 'held', ref: 'SIM-1A55E7', at: iso(now - 6 * day) },
        { kind: 'fee', amount: 650, status: 'paid', ref: 'SIM-1A55E7-F', at: iso(now - 6 * day) },
        { kind: 'guarantee', amount: 6500, status: 'held', ref: 'SIM-8C20F3', at: iso(now - 5 * day) }
      ],
      log: [
        { at: iso(now - 6 * day), text: 'تم حجز الفيلا ودفع جدية الحجز (محاكاة).' },
        { at: iso(now - 5 * day), text: 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).' }
      ]
    },
    {
      id: 'b3', code: 'BK-1043', propertyId: 'p3', tenantId: 'u-tenant1', ownerId: 'u-owner1',
      checkIn: d(4), checkOut: d(6), nights: 2, nightly: 2400, rent: 4800, deposit: 2400, fee: 240, total: 2640, guarantee: 2400,
      state: 'awaiting_owner', createdAt: iso(now - 2 * day),
      sig: { name: 'أحمد سامي', at: iso(now - 2 * day), ref: 'SIG-2E90AA' },
      pays: [{ kind: 'deposit', amount: 2400, status: 'held', ref: 'SIM-77B1C0', at: iso(now - 2 * day) },
        { kind: 'fee', amount: 240, status: 'paid', ref: 'SIM-77B1C0-F', at: iso(now - 2 * day) }],
      log: [
        { at: iso(now - 2 * day), text: 'تم حجز الشاليه ودفع جدية الحجز (محاكاة). بانتظار تأكيد المالك.' }
      ]
    },
    {
      id: 'b4', code: 'BK-1040', propertyId: 'p5', tenantId: 'u-tenant2', ownerId: 'u-owner2',
      checkIn: d(-10), checkOut: d(-7), nights: 3, nightly: 1900, rent: 5700, deposit: 1900, fee: 190, total: 2090, guarantee: 1900,
      state: 'cancelled_tenant', createdAt: iso(now - 14 * day),
      sig: { name: 'منى إبراهيم', at: iso(now - 14 * day), ref: 'SIG-5C31D7' },
      pays: [{ kind: 'deposit', amount: 1900, status: 'forfeited', ref: 'SIM-6E4A92', at: iso(now - 14 * day) },
        { kind: 'fee', amount: 190, status: 'paid', ref: 'SIM-6E4A92-F', at: iso(now - 14 * day) }],
      log: [
        { at: iso(now - 14 * day), text: 'تم حجز الشاليه ودفع جدية الحجز (محاكاة).' },
        { at: iso(now - 12 * day), text: 'ألغى المستأجر الحجز: جدية الحجز غير مستردة وتم تحويلها للمالك.' }
      ]
    },
    {
      id: 'b5', code: 'BK-1039', propertyId: 'p1', tenantId: 'u-tenant1', ownerId: 'u-owner1',
      checkIn: d(-40), checkOut: d(-37), nights: 3, nightly: 3200, rent: 9600, deposit: 3200, fee: 320, total: 3520, guarantee: 3200,
      state: 'cancelled_owner', createdAt: iso(now - 45 * day),
      sig: { name: 'أحمد سامي', at: iso(now - 45 * day), ref: 'SIG-9C11F4' },
      pays: [
        { kind: 'deposit', amount: 3200, status: 'refunded', ref: 'SIM-2D77A1', at: iso(now - 45 * day) },
        { kind: 'fee', amount: 320, status: 'paid', ref: 'SIM-2D77A1-F', at: iso(now - 45 * day) },
        { kind: 'guarantee', amount: 3200, status: 'deducted', ref: 'SIM-5F08B3', at: iso(now - 43 * day) }
      ],
      log: [
        { at: iso(now - 45 * day), text: 'تم حجز الشاليه ودفع جدية الحجز (محاكاة).' },
        { at: iso(now - 43 * day), text: 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).' },
        { at: iso(now - 41 * day), text: 'ألغى المالك الحجز: رجعت الجدية للمستأجر كاملة، واتعوّض من ضمان المالك.' }
      ]
    },
    {
      id: 'b6', code: 'BK-1044', propertyId: 'p1', tenantId: 'u-tenant1', ownerId: 'u-owner1',
      checkIn: d(20), checkOut: d(23), nights: 3, nightly: 3200, rent: 9600, deposit: 3200, fee: 320, total: 3520, guarantee: 3200,
      state: 'confirmed', createdAt: iso(now - 1 * day),
      sig: { name: 'أحمد سامي', at: iso(now - 1 * day), ref: 'SIG-6B04E1' },
      pays: [
        { kind: 'deposit', amount: 3200, status: 'held', ref: 'SIM-4C19D8', at: iso(now - 1 * day) },
        { kind: 'fee', amount: 320, status: 'paid', ref: 'SIM-4C19D8-F', at: iso(now - 1 * day) },
        { kind: 'guarantee', amount: 3200, status: 'held', ref: 'SIM-7A33E0', at: iso(now - 1 * day) }
      ],
      log: [
        { at: iso(now - 1 * day), text: 'تم حجز الشاليه ودفع جدية الحجز (محاكاة).' },
        { at: iso(now - 1 * day), text: 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).' }
      ]
    }
  ];

  const notifs = [
    { id: 'n1', to: 'u-owner1', text: 'حجز جديد BK-1043 على «شاليه رملة بيضاء». جدية الحجز ٢٬٦٤٠ ج.م محتجزة ومضمونة لك، بانتظار تأكيدك.', at: iso(now - 2 * day), read: false },
    { id: 'n2', to: 'u-owner1', text: 'أكدت منى إبراهيم استلام «فيلا لؤلؤة هاسيندا». تم تحويل الجدية لك وإرجاع الضمان.', at: iso(now - 5 * day), read: false }
  ];

  const inspections = [
    { id: 'ins-1', propertyId: 'p1', ownerId: 'u-owner1', status: 'completed', fee: CONFIG.INSPECTION_FEE_EGP,
      intentId: 'pi_seed01', inspector: 'طارق منصور', requestedAt: iso(now - 60 * day),
      paidAt: iso(now - 59 * day), visitAt: iso(now - 56 * day), notes: 'تمت الزيارة والتأكد من الشاليه والصور.',
      report: { photos: [{ scene: 'beach' }, { scene: 'pool' }, { scene: 'villa' }], video: null,
        summary: 'العقار موجود ومطابق للوصف. الشاطئ قريب كما هو مذكور، والمسبح يعمل.' } },
    { id: 'ins-2', propertyId: 'p2', ownerId: 'u-owner1', status: 'completed', fee: CONFIG.INSPECTION_FEE_EGP,
      intentId: 'pi_seed02', inspector: 'طارق منصور', requestedAt: iso(now - 40 * day),
      paidAt: iso(now - 39 * day), visitAt: iso(now - 37 * day), notes: 'الفيلا مطابقة للوصف.',
      report: { photos: [{ scene: 'villa' }, { scene: 'pool' }], video: null,
        summary: 'زيارة كاملة للفيلا والحديقة والمسبح. مطابقة للإعلان.' } },
    { id: 'ins-3', propertyId: 'p3', ownerId: 'u-owner1', status: 'paid', fee: CONFIG.INSPECTION_FEE_EGP,
      intentId: 'pi_seed03', inspector: 'طارق منصور', requestedAt: iso(now - 3 * day),
      paidAt: iso(now - 3 * day), visitAt: null, notes: '' },
    { id: 'ins-4', propertyId: 'p5', ownerId: 'u-owner2', status: 'unpaid', fee: CONFIG.INSPECTION_FEE_EGP,
      intentId: null, inspector: '', requestedAt: iso(now - 1 * day), paidAt: null, visitAt: null, notes: '' }
  ];

  const payments = [
    { id: 'pi_seed01', bookingId: 'b1', kind: 'deposit', amount: 3520, label: 'جدية حجز — شاليه بانوراما البحر',
      status: 'released', provider: 'sandbox', createdAt: iso(now - 30 * day), events: [{ at: iso(now - 21 * day), type: 'payment.released', payload: {} }] },
    { id: 'pi_seed02', bookingId: 'b2', kind: 'deposit', amount: 7150, label: 'جدية حجز — فيلا لؤلؤة هاسيندا',
      status: 'held', provider: 'sandbox', createdAt: iso(now - 6 * day), events: [{ at: iso(now - 6 * day), type: 'payment.held', payload: {} }] },
    { id: 'pi_seed03', bookingId: null, kind: 'inspection', amount: CONFIG.INSPECTION_FEE_EGP, label: 'رسوم فحص — شاليه رملة بيضاء',
      status: 'paid', provider: 'sandbox', createdAt: iso(now - 3 * day), events: [{ at: iso(now - 3 * day), type: 'payment.succeeded', payload: {} }] },
    { id: 'pi_seed04', bookingId: 'b4', kind: 'deposit', amount: 2090, label: 'جدية حجز — شاليه مرسى مطروح',
      status: 'forfeited', provider: 'sandbox', createdAt: iso(now - 14 * day), events: [{ at: iso(now - 12 * day), type: 'payment.forfeited', payload: {} }] }
  ];

  const messages = [
    { id: 'msg-1', bookingId: 'b2', from: 'u-tenant2', to: 'u-owner1',
      text: 'مساء الخير، هل الفيلا فيها مسبح خاص؟', at: iso(now - 5 * day) },
    { id: 'msg-2', bookingId: 'b2', from: 'u-owner1', to: 'u-tenant2',
      text: 'أهلًا، أيوه مسبح خاص وحديقة، والمفتاح هيتسلم من الأمن.', at: iso(now - 5 * day + 900000) }
  ];

  return { version: 12, users, properties, bookings, notifs, inspections, payments, messages, withdrawals: [], guaranteeRepays: [], session: null, favorites: [] };
}
