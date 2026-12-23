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
    { id: 'u-tenant3', role: 'tenant', name: 'كريم الشاذلي', phone: '01000000005', pin: '1234',
      nationalId: '29301101203451', since: '2025-03-11', verified: true,
      idDoc: { at: '2025-03-11T10:00:00.000Z', status: 'verified', ref: 'ID-K77LM' } },
    { id: 'u-tenant4', role: 'tenant', name: 'سارة عبد الرحمن', phone: '01000000006', pin: '1234',
      nationalId: '29104201209876', since: '2025-05-02', verified: true,
      idDoc: { at: '2025-05-02T10:00:00.000Z', status: 'verified', ref: 'ID-S31NV' } },
    { id: 'u-tenant5', role: 'tenant', name: 'طارق منصور', phone: '01000000007', pin: '1234',
      nationalId: '28809151201122', since: '2025-07-19', verified: true,
      idDoc: { at: '2025-07-19T10:00:00.000Z', status: 'verified', ref: 'ID-T58QW' } },
    { id: 'u-tenant6', role: 'tenant', name: 'نهى الجندي', phone: '01000000008', pin: '1234',
      nationalId: '29406201203344', since: '2025-09-08', verified: true,
      idDoc: { at: '2025-09-08T10:00:00.000Z', status: 'verified', ref: 'ID-N12RB' } },
    { id: 'u-tenant7', role: 'tenant', name: 'حسام الدين فتحي', phone: '01000000011', pin: '1234',
      nationalId: '28711151205566', since: '2026-01-14', verified: true,
      idDoc: { at: '2026-01-14T10:00:00.000Z', status: 'verified', ref: 'ID-H93PC' } },
    { id: 'u-tenant8', role: 'tenant', name: 'ياسمين الشريف', phone: '01000000012', pin: '1234',
      nationalId: '29602101207788', since: '2026-02-27', verified: true,
      idDoc: { at: '2026-02-27T10:00:00.000Z', status: 'verified', ref: 'ID-Y44KD' } },
    { id: 'u-admin', role: 'admin', name: 'إدارة ساحلي', phone: '01000000009', pin: '1234',
      nationalId: '', since: '2024-01-01', verified: true, idDoc: null }
  ];

  const tenantName = (id) => (users.filter((u) => u.id === id)[0] || {}).name || '';

  const properties = [
    {
      id: 'p1', ownerId: 'u-owner1', title: 'شاليه بانوراما البحر', location: 'marassi', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 37,
      area: 120, distance: 180, nightly: 3500, bedrooms: 2, bathrooms: 2, guests: 5,
      scenes: ['beach', 'pool', 'sunset'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة بحرية'],
      photo: 'marassi-marina-1',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه فيو بحر مباشر داخل قرية سياحية مسورة، شاطئ خاص ورمال ناعمة، مناسب للعائلات. الصور توضيحية ويمكن استبدالها بصور العقار الحقيقية.',
      rating: 4.8, reviews: 34, active: true,
      verification: 'inspected', inspectedAt: '2026-11-02T09:00:00.000Z'
    },
    {
      id: 'p2', ownerId: 'u-owner1', title: 'فيلا لؤلؤة هاسيندا', location: 'hacienda-bay', city: 'north-coast', type: 'villa', region: 'north-coast', likes: 52,
      area: 220, distance: 300, nightly: 40000, bedrooms: 3, bathrooms: 3, guests: 7,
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
      area: 95, distance: 60, nightly: 3000, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['beach', 'dunes', 'night'], amenities: ['شاطئ خاص', 'تكييف', 'مطبخ مجهز', 'ألعاب أطفال'],
      photo: 'city-alamein',
      mode: 'days', minNights: 2, maxNights: 21, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه على الشاطئ مباشرة، هادي ومناسب للأطفال، على بعد خطوات من الماء.',
      rating: 4.6, reviews: 47, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p4', ownerId: 'u-owner2', title: 'فيلا سيدي عبد الرحمن', location: 'sidi-abdelrahman', city: 'north-coast', type: 'villa', region: 'north-coast', likes: 18,
      area: 300, distance: 450, nightly: 65000, bedrooms: 4, bathrooms: 4, guests: 9,
      scenes: ['villa', 'pool', 'beach'], amenities: ['مسبح خاص', 'شاطئ خاص', 'تكييف', 'واي فاي', 'موقف سيارات', 'شواية', 'غسالة'],
      photo: 'city-marsa-alam',
      mode: 'weeks', minNights: 7, maxNights: 91, weekStart: 6, maxWeeks: 13,
      desc: 'فيلا كبيرة على البحر، الحجز بأسابيع كاملة من السبت إلى السبت، وتقبل حجز الموسم الصيفي كامل (١٣ أسبوع).',
      rating: 4.7, reviews: 12, active: true,
      verification: 'inspected', inspectedAt: '2026-09-30T09:00:00.000Z'
    },
    {
      id: 'p5', ownerId: 'u-owner2', title: 'شاليه العلمين بلو', location: 'alamein', city: 'alamein', type: 'chalet', region: 'north-coast', likes: 9,
      area: 110, distance: 900, nightly: 3000, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['dunes', 'beach', 'sunset'], amenities: ['تكييف', 'مطبخ مجهز', 'واي فاي', 'موقف سيارات'],
      photo: 'alamein-umbrellas',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه هادي في العلمين الجديدة، قريب من الشاطئ وأبراج العلمين، أسعار مناسبة للعائلات.',
      rating: 4.3, reviews: 29, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p6', ownerId: 'u-owner2', title: 'شاليه الساحل الشمالي', location: 'hacienda-white', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 12,
      area: 140, distance: 150, nightly: 4500, bedrooms: 3, bathrooms: 2, guests: 6,
      scenes: ['beach', 'night', 'pool'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'شرفة بحرية'],
      photo: 'city-dahab',
      mode: 'weeks', minNights: 7, maxNights: 14, weekStart: 5, maxWeeks: 2,
      desc: 'شاليه بإطلالة على البحر في قرية سياحية، الحجز أسبوع كامل من الجمعة للجمعة.',
      rating: 4.5, reviews: 18, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p7', ownerId: 'u-owner1', title: 'شاليه الغردقة', location: 'lavista', city: 'hurghada', type: 'chalet', region: 'red-sea', likes: 26,
      area: 100, distance: 40, nightly: 4000, bedrooms: 1, bathrooms: 1, guests: 3,
      scenes: ['beach', 'sunset', 'pool'], amenities: ['شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز'],
      photo: 'city-safaga',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه قريب من الشعب المرجانية، مناسب للغوص والأزواج.',
      rating: 4.7, reviews: 63, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p8', ownerId: 'u-owner2', title: 'فيلا شرم الشيخ', location: 'zoya', city: 'sharm', type: 'villa', region: 'red-sea', likes: 31,
      area: 260, distance: 700, nightly: 85000, bedrooms: 4, bathrooms: 3, guests: 8,
      scenes: ['villa', 'night', 'sunset'], amenities: ['مسبح خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'موقف سيارات', 'ألعاب أطفال'],
      photo: 'city-sharm',
      mode: 'days', minNights: 2, maxNights: 45, weekStart: 5, maxWeeks: 0,
      desc: 'فيلا عائلية بمسبح وحديقة، قريبة من نبق والمنطقة السياحية.',
      rating: 4.6, reviews: 9, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p9', ownerId: 'u-owner2', title: 'شقة ستانلي بإطلالة بحر', location: 'alex-stanley', city: 'alex', type: 'chalet', region: 'north-coast', likes: 44,
      area: 120, distance: 60, nightly: 3500, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['beach', 'night', 'sunset'], amenities: ['تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة بحرية', 'أسانسير'],
      photo: 'city-raselbar',
      mode: 'days', minNights: 2, maxNights: 21, weekStart: 5, maxWeeks: 0,
      desc: 'شقة على كورنيش الإسكندرية بفيو بحر مباشر، قريبة من المطاعم والترام.',
      rating: 4.6, reviews: 63, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p10', ownerId: 'u-owner2', title: 'شاليه بورتو السخنة', location: 'sokhna-porto', city: 'sokhna', type: 'chalet', region: 'red-sea', likes: 33,
      area: 95, distance: 120, nightly: 3500, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['pool', 'beach', 'sunset'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'ألعاب أطفال'],
      photo: 'city-ismailia',
      mode: 'days', minNights: 1, maxNights: 14, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه في قرية على خليج السويس، مسبح وشاطئ خاص وقريب من القاهرة.',
      rating: 4.2, reviews: 41, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p11', ownerId: 'u-owner1', title: 'فيلا بحيرات الجونة', location: 'gouna-lagoon', city: 'gouna', type: 'villa', region: 'red-sea', likes: 58,
      area: 180, distance: 90, nightly: 100000, bedrooms: 3, bathrooms: 2, guests: 6,
      scenes: ['pool', 'night', 'beach'], amenities: ['مسبح خاص', 'واي فاي', 'تكييف', 'مطبخ مجهز', 'موقف سيارات'],
      photo: 'city-alex',
      mode: 'days', minNights: 2, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'فيلا على بحيرات الجونة بمسبح خاص، هادية وقريبة من المارينا.',
      rating: 4.8, reviews: 37, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p12', ownerId: 'u-owner1', title: 'شاليه كورنيش السويس', location: 'suez-corniche', city: 'suez', type: 'chalet', region: 'red-sea', likes: 11,
      area: 105, distance: 200, nightly: 3000, bedrooms: 2, bathrooms: 1, guests: 4,
      scenes: ['sunset', 'beach', 'night'], amenities: ['تكييف', 'واي فاي', 'مطبخ مجهز'],
      photo: 'city-north-coast',
      mode: 'days', minNights: 1, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه هادي على كورنيش السويس، مناسب للعائلات والأسعار اقتصادية.',
      rating: 4.0, reviews: 15, active: true,
      verification: 'unverified', inspectedAt: null
    },
    {
      id: 'p13', ownerId: 'u-owner1', title: 'شاليه مارينا مراسي', location: 'marassi', city: 'north-coast', type: 'chalet', region: 'north-coast', likes: 29,
      area: 135, distance: 120, nightly: 4500, bedrooms: 2, bathrooms: 2, guests: 6,
      scenes: ['pool', 'beach', 'sunset'], amenities: ['مسبح', 'شاطئ خاص', 'تكييف', 'واي فاي', 'مطبخ مجهز', 'شرفة مارينا'],
      photo: 'marassi-marina-2',
      mode: 'days', minNights: 2, maxNights: 30, weekStart: 5, maxWeeks: 0,
      desc: 'شاليه بإطلالة على مارينا مراسي، قريب من المطاعم والممشى. الصور توضيحية ويمكن استبدالها بصور العقار الحقيقية.',
      rating: 4.7, reviews: 12, active: true,
      verification: 'unverified', inspectedAt: null
    }
  ];

  const d = (n) => new Date(now + n * day).toISOString().slice(0, 10);

  /* ---------- الحجوزات ---------- */
  /* الجدول تحت هو المصدر الوحيد لكل أرقام الحجز: الإيجار والمصاريف والجدية
     وجدول السداد والمدفوع كله بيتحسب من (سعر الليلة × عدد الليالي) — مفيش رقم
     محسوب بإيد في أي حجز. الترتيب: [الوحدة، المستأجر، الدخول بالأيام نسبة للنهاردة، الليالي، الحالة] */
  const RAW_BOOKINGS = [
    ['p1','u-tenant1',-545,7,0],
    ['p10','u-tenant2',-545,7,0],
    ['p11','u-tenant3',-545,5,0],
    ['p12','u-tenant4',-545,5,0],
    ['p13','u-tenant5',-545,5,0],
    ['p2','u-tenant6',-545,7,0],
    ['p3','u-tenant7',-545,7,0],
    ['p4','u-tenant8',-545,8,0],
    ['p5','u-tenant1',-545,5,0],
    ['p6','u-tenant2',-545,7,0],
    ['p7','u-tenant3',-545,6,0],
    ['p8','u-tenant4',-545,5,0],
    ['p9','u-tenant5',-545,6,0],
    ['p8','u-tenant6',-536,5,0],
    ['p12','u-tenant7',-535,5,0],
    ['p13','u-tenant8',-535,7,0],
    ['p5','u-tenant1',-535,7,0],
    ['p11','u-tenant2',-534,8,0],
    ['p2','u-tenant3',-534,7,0],
    ['p7','u-tenant4',-534,5,0],
    ['p9','u-tenant5',-534,7,0],
    ['p1','u-tenant6',-533,7,0],
    ['p10','u-tenant7',-533,7,0],
    ['p3','u-tenant8',-533,7,0],
    ['p6','u-tenant1',-533,8,0],
    ['p4','u-tenant2',-531,8,0],
    ['p8','u-tenant3',-526,7,0],
    ['p12','u-tenant4',-525,7,0],
    ['p7','u-tenant5',-524,7,0],
    ['p11','u-tenant6',-523,5,0],
    ['p13','u-tenant7',-523,6,0],
    ['p2','u-tenant8',-523,8,0],
    ['p5','u-tenant1',-523,7,0],
    ['p9','u-tenant2',-522,7,0],
    ['p10','u-tenant3',-521,5,0],
    ['p3','u-tenant4',-521,6,0],
    ['p1','u-tenant5',-520,8,0],
    ['p6','u-tenant6',-519,8,0],
    ['p4','u-tenant7',-517,6,0],
    ['p11','u-tenant8',-515,8,0],
    ['p8','u-tenant1',-514,5,0],
    ['p12','u-tenant2',-512,5,0],
    ['p13','u-tenant3',-512,7,0],
    ['p10','u-tenant4',-511,8,0],
    ['p2','u-tenant5',-511,5,0],
    ['p7','u-tenant6',-511,6,0],
    ['p3','u-tenant7',-510,8,0],
    ['p5','u-tenant8',-510,7,0],
    ['p9','u-tenant1',-510,5,0],
    ['p1','u-tenant2',-506,6,0],
    ['p4','u-tenant3',-505,7,0],
    ['p6','u-tenant4',-505,7,0],
    ['p11','u-tenant5',-504,5,0],
    ['p8','u-tenant6',-504,7,0],
    ['p2','u-tenant7',-502,7,0],
    ['p12','u-tenant8',-501,8,0],
    ['p13','u-tenant1',-499,8,0],
    ['p7','u-tenant2',-499,5,0],
    ['p9','u-tenant3',-499,5,0],
    ['p10','u-tenant4',-497,5,0],
    ['p5','u-tenant5',-497,5,0],
    ['p11','u-tenant6',-496,5,0],
    ['p3','u-tenant7',-496,6,0],
    ['p1','u-tenant8',-494,5,0],
    ['p6','u-tenant1',-492,7,0],
    ['p8','u-tenant2',-492,5,0],
    ['p2','u-tenant3',-491,7,0],
    ['p4','u-tenant4',-491,7,0],
    ['p11','u-tenant5',-488,5,0],
    ['p7','u-tenant6',-488,5,0],
    ['p9','u-tenant7',-488,7,0],
    ['p12','u-tenant8',-487,5,0],
    ['p10','u-tenant1',-486,8,0],
    ['p5','u-tenant2',-486,7,0],
    ['p13','u-tenant3',-485,5,0],
    ['p3','u-tenant4',-484,5,0],
    ['p1','u-tenant5',-482,8,0],
    ['p8','u-tenant6',-482,5,0],
    ['p11','u-tenant7',-480,6,0],
    ['p2','u-tenant8',-480,6,0],
    ['p6','u-tenant1',-478,7,0],
    ['p4','u-tenant2',-477,7,0],
    ['p7','u-tenant3',-476,8,0],
    ['p12','u-tenant4',-475,7,0],
    ['p9','u-tenant5',-475,5,0],
    ['p13','u-tenant6',-474,6,0],
    ['p3','u-tenant7',-473,5,0],
    ['p5','u-tenant8',-472,5,0],
    ['p11','u-tenant1',-467,8,0],
    ['p2','u-tenant2',-464,5,0],
    ['p8','u-tenant3',-464,7,0],
    ['p10','u-tenant4',-463,6,0],
    ['p1','u-tenant5',-457,7,0],
    ['p9','u-tenant6',-455,5,0],
    ['p6','u-tenant7',-454,6,0],
    ['p13','u-tenant8',-453,6,0],
    ['p3','u-tenant1',-453,5,0],
    ['p11','u-tenant2',-451,7,0],
    ['p12','u-tenant3',-451,7,0],
    ['p4','u-tenant4',-451,8,0],
    ['p7','u-tenant5',-451,7,0],
    ['p5','u-tenant6',-450,7,0],
    ['p2','u-tenant7',-448,7,0],
    ['p8','u-tenant8',-444,6,0],
    ['p10','u-tenant1',-442,7,0],
    ['p9','u-tenant2',-434,8,0],
    ['p1','u-tenant3',-432,6,0],
    ['p11','u-tenant4',-429,8,0],
    ['p2','u-tenant5',-419,6,0],
    ['p3','u-tenant6',-416,7,0],
    ['p13','u-tenant7',-415,5,0],
    ['p6','u-tenant8',-413,6,0],
    ['p12','u-tenant1',-410,8,0],
    ['p7','u-tenant2',-410,6,0],
    ['p8','u-tenant3',-410,8,0],
    ['p5','u-tenant4',-409,7,0],
    ['p11','u-tenant5',-406,5,0],
    ['p4','u-tenant6',-405,6,0],
    ['p10','u-tenant7',-404,5,0],
    ['p9','u-tenant8',-393,7,0],
    ['p2','u-tenant1',-391,5,0],
    ['p1','u-tenant2',-390,7,0],
    ['p11','u-tenant3',-386,7,0],
    ['p13','u-tenant4',-378,6,0],
    ['p3','u-tenant5',-377,7,0],
    ['p8','u-tenant6',-374,7,0],
    ['p6','u-tenant7',-372,7,0],
    ['p7','u-tenant8',-370,6,0],
    ['p10','u-tenant1',-368,8,0],
    ['p12','u-tenant2',-368,7,0],
    ['p5','u-tenant3',-368,8,0],
    ['p11','u-tenant4',-364,5,0],
    ['p2','u-tenant5',-364,5,0],
    ['p4','u-tenant6',-361,7,0],
    ['p9','u-tenant7',-353,7,0],
    ['p1','u-tenant8',-347,8,0],
    ['p11','u-tenant1',-344,7,0],
    ['p13','u-tenant2',-340,8,0],
    ['p8','u-tenant3',-340,7,0],
    ['p3','u-tenant4',-338,5,0],
    ['p2','u-tenant5',-337,8,0],
    ['p6','u-tenant6',-330,8,0],
    ['p7','u-tenant7',-330,8,0],
    ['p10','u-tenant8',-329,7,0],
    ['p12','u-tenant1',-327,6,0],
    ['p5','u-tenant2',-326,8,0],
    ['p11','u-tenant3',-322,8,0],
    ['p4','u-tenant4',-315,7,0],
    ['p9','u-tenant5',-313,5,0],
    ['p2','u-tenant6',-307,6,0],
    ['p8','u-tenant7',-306,7,0],
    ['p1','u-tenant8',-302,6,0],
    ['p3','u-tenant1',-301,6,0],
    ['p13','u-tenant2',-300,6,0],
    ['p11','u-tenant3',-299,5,0],
    ['p10','u-tenant4',-291,5,0],
    ['p7','u-tenant5',-288,7,0],
    ['p12','u-tenant6',-287,6,0],
    ['p6','u-tenant7',-287,6,0],
    ['p5','u-tenant8',-284,5,0],
    ['p11','u-tenant1',-279,5,0],
    ['p2','u-tenant2',-279,7,0],
    ['p9','u-tenant3',-275,7,0],
    ['p8','u-tenant4',-271,7,0],
    ['p4','u-tenant5',-270,7,0],
    ['p3','u-tenant6',-263,7,0],
    ['p13','u-tenant7',-262,6,0],
    ['p1','u-tenant8',-260,8,0],
    ['p11','u-tenant1',-259,7,0],
    ['p10','u-tenant2',-255,6,0],
    ['p2','u-tenant3',-250,6,0],
    ['p12','u-tenant4',-247,7,0],
    ['p7','u-tenant5',-247,7,0],
    ['p6','u-tenant6',-246,7,0],
    ['p5','u-tenant7',-245,8,0],
    ['p11','u-tenant8',-237,8,0],
    ['p8','u-tenant1',-237,5,0],
    ['p9','u-tenant2',-235,6,0],
    ['p13','u-tenant3',-224,7,0],
    ['p3','u-tenant4',-224,5,0],
    ['p4','u-tenant5',-224,6,0],
    ['p2','u-tenant6',-222,6,0],
    ['p11','u-tenant7',-221,8,0],
    ['p10','u-tenant8',-218,5,0],
    ['p8','u-tenant1',-217,5,0],
    ['p1','u-tenant2',-215,6,0],
    ['p9','u-tenant3',-211,7,0],
    ['p11','u-tenant4',-205,8,0],
    ['p12','u-tenant5',-205,6,0],
    ['p2','u-tenant6',-205,6,0],
    ['p7','u-tenant7',-205,8,0],
    ['p6','u-tenant8',-204,6,0],
    ['p3','u-tenant1',-202,7,0],
    ['p5','u-tenant2',-202,7,0],
    ['p13','u-tenant3',-200,5,0],
    ['p10','u-tenant4',-197,5,0],
    ['p4','u-tenant5',-197,7,0],
    ['p8','u-tenant6',-196,5,0],
    ['p9','u-tenant7',-196,5,0],
    ['p2','u-tenant8',-194,8,0],
    ['p11','u-tenant1',-193,5,0],
    ['p12','u-tenant2',-191,8,0],
    ['p6','u-tenant3',-190,5,0],
    ['p1','u-tenant4',-189,5,0],
    ['p7','u-tenant5',-189,6,0],
    ['p13','u-tenant6',-187,6,0],
    ['p3','u-tenant7',-187,5,0],
    ['p5','u-tenant8',-187,6,0],
    ['p10','u-tenant1',-184,8,0],
    ['p11','u-tenant2',-184,7,0],
    ['p8','u-tenant3',-183,8,0],
    ['p9','u-tenant4',-181,6,0],
    ['p2','u-tenant5',-180,7,0],
    ['p4','u-tenant6',-180,7,0],
    ['p6','u-tenant7',-175,7,0],
    ['p1','u-tenant8',-174,8,0],
    ['p12','u-tenant1',-173,7,0],
    ['p7','u-tenant2',-173,8,0],
    ['p11','u-tenant3',-172,7,0],
    ['p3','u-tenant4',-172,7,0],
    ['p13','u-tenant5',-171,7,0],
    ['p5','u-tenant6',-171,6,0],
    ['p10','u-tenant7',-166,7,0],
    ['p2','u-tenant8',-166,7,0],
    ['p8','u-tenant1',-166,7,0],
    ['p9','u-tenant2',-161,7,0],
    ['p11','u-tenant3',-160,5,0],
    ['p4','u-tenant4',-159,8,0],
    ['p6','u-tenant5',-155,7,0],
    ['p1','u-tenant6',-153,7,0],
    ['p12','u-tenant7',-153,6,0],
    ['p3','u-tenant8',-152,5,0],
    ['p5','u-tenant1',-152,6,0],
    ['p7','u-tenant2',-152,5,0],
    ['p13','u-tenant3',-151,7,0],
    ['p2','u-tenant4',-150,7,0],
    ['p11','u-tenant5',-149,6,0],
    ['p10','u-tenant6',-146,6,0],
    ['p8','u-tenant7',-146,5,0],
    ['p11','u-tenant8',-135,7,0],
    ['p2','u-tenant1',-131,5,0],
    ['p9','u-tenant2',-131,5,0],
    ['p4','u-tenant3',-128,7,0],
    ['p6','u-tenant4',-126,7,0],
    ['p12','u-tenant5',-125,7,0],
    ['p3','u-tenant6',-125,6,0],
    ['p7','u-tenant7',-125,6,0],
    ['p1','u-tenant8',-124,8,0],
    ['p5','u-tenant1',-124,6,0],
    ['p13','u-tenant2',-122,6,0],
    ['p8','u-tenant3',-120,8,0],
    ['p10','u-tenant4',-118,6,0],
    ['p11','u-tenant5',-118,7,0],
    ['p2','u-tenant6',-107,7,0],
    ['p11','u-tenant7',-76,7,0],
    ['p11','u-tenant8',-52,3,0],
    ['p8','u-tenant1',-1,9,3],
    ['p3','u-tenant2',0,8,3],
    ['p6','u-tenant3',0,8,3],
    ['p7','u-tenant4',0,8,3],
    ['p1','u-tenant5',1,7,1],
    ['p12','u-tenant6',1,7,1],
    ['p5','u-tenant7',1,7,2],
    ['p9','u-tenant8',1,7,1],
    ['p13','u-tenant1',3,5,1],
    ['p2','u-tenant2',3,5,2],
    ['p4','u-tenant3',3,5,1],
    ['p10','u-tenant4',5,3,1],
    ['p11','u-tenant5',5,3,1]
  ];
  const BOOKING_STATE = ['completed', 'confirmed', 'awaiting_owner', 'handed_over'];
  const BOOKING_LOG = {
    completed: ['تم حجز العقار ودفع جدية الحجز (محاكاة).', 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).',
      'أبلغ المالك بتسليم العقار.', 'أكد المستأجر الاستلام: تم تحويل الجدية للمالك وإرجاع الضمان.'],
    handed_over: ['تم حجز العقار ودفع جدية الحجز (محاكاة).', 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).',
      'أبلغ المالك بتسليم العقار.'],
    confirmed: ['تم حجز العقار ودفع جدية الحجز (محاكاة).', 'أكد المالك الحجز ودفع ضمان الحجز (محاكاة).'],
    awaiting_owner: ['تم حجز العقار ودفع جدية الحجز (محاكاة). بانتظار تأكيد المالك.']
  };
  const FEE_PCT = (CONFIG.POLICY && CONFIG.POLICY.ADMIN_FEE_PERCENT) || 10;
  const feeOfRent = (base) => Math.round(base * FEE_PCT) / 100;          /* ١٠٪ من قيمة الإقامة */
  const rateOfNight = (nightly) => Math.round(nightly * (100 + FEE_PCT)) / 100; /* ليلة + نصيبها من الـ١٠٪ */
  const propOf = (id) => properties.filter((p) => p.id === id)[0];
  const todayISO = new Date(now).toISOString().slice(0, 10);

  const bookings = RAW_BOOKINGS.map((r, i) => {
    const p = propOf(r[0]);
    const nightly = p.nightly;
    const nights = r[3];
    const base = nightly * nights;               /* قيمة الإقامة */
    const fee = feeOfRent(base);                 /* ١٠٪ من قيمة الإقامة */
    const total = base + fee;                    /* إجمالي الحجز */
    const rate = rateOfNight(nightly);           /* جدية = ليلة واحدة + نصيبها */
    const checkIn = d(r[2]);
    const checkOut = d(r[2] + nights);
    const state = BOOKING_STATE[r[4]];
    const month = Number(checkIn.slice(5, 7));
    const summer = month >= 6 && month <= 8;
    /* حجز لسه بانتظار المالك = اتعمل النهاردة (مهلة الـ٢٤ ساعة لسه شغالة) */
    const createdOff = r[4] === 2 ? -0.2 : Math.min(r[2] - 30, -1);
    const createdAt = iso(now + createdOff * day);
    const createdDay = createdAt.slice(0, 10);
    /* ميعاد كل مرحلة: مفيش ميعاد فات إلا في حجز خلص خلاص (عشان مايتلغيش تلقائيًا) */
    const due = (v) => (r[4] === 0 ? v : (v < todayISO ? todayISO : v));
    const steps = [{ key: 'dep', label: 'جدية الحجز — ليلة واحدة', amount: rate, due: createdDay }];
    if (summer) {
      const half = Math.round(total * 50) / 100;
      steps.push({ key: 'm1', label: 'تكملة لحد ٥٠٪ من الإجمالي', amount: Math.round((half - rate) * 100) / 100, due: due(d(r[2] - 30)) });
      steps.push({ key: 'm2', label: 'تكملة لحد ١٠٠٪ من الإجمالي', amount: Math.round((total - half) * 100) / 100, due: due(d(r[2] - 7)) });
    } else {
      steps.push({ key: 'full', label: 'سداد كامل قيمة الحجز', amount: Math.round((total - rate) * 100) / 100, due: due(createdDay) });
    }
    const paidUp = r[4] !== 2;                   /* كله مدفوع إلا اللي لسه بانتظار المالك */
    const pays = steps.filter((s) => s.key === 'dep' || paidUp).map((s) => ({
      kind: s.key === 'dep' ? 'deposit' : s.key,
      stepKey: s.key,
      amount: s.amount,
      status: s.key === 'dep' ? (r[4] === 0 ? 'released' : 'held') : 'paid',
      ref: 'SIM-' + String(100000 + i * 37).slice(0, 6),
      at: iso(now + createdOff * day)
    }));
    if (r[4] !== 2) {
      pays.push({ kind: 'guarantee', amount: nightly, status: r[4] === 0 ? 'returned' : 'held',
        ref: 'SIM-' + String(700000 + i * 53).slice(0, 6), at: iso(now + createdOff * day) });
    }
    const dueNow = steps.filter((s) => s.due <= todayISO).reduce((s2, s) => s2 + s.amount, 0);
    const logs = BOOKING_LOG[state].map((text, k) => ({ at: iso(now + Math.min(createdOff + k, -0.05) * day), text }));
    return {
      id: 'b' + (i + 1), code: 'BK-' + (1001 + i), propertyId: p.id, tenantId: r[1], ownerId: p.ownerId,
      checkIn, checkOut, nights, nightly, rent: total, base, deposit: rate, fee, rate, total, dueNow,
      guarantee: nightly, summer, state, createdAt, schedule: steps, pays, log: logs,
      sig: { name: tenantName(r[1]), at: createdAt, ref: 'SIG-' + (i * 7919 + 1000).toString(16).toUpperCase().slice(-6).padStart(6, '0') }
    };
  });


  /* الإشعارات مربوطة بحجوزات حقيقية من الجدول — مفيش كود مكتوب بإيد */
  const notifs = (function () {
    const own = bookings.filter((b) => b.ownerId === 'u-owner1');
    const wait = own.filter((b) => b.state === 'awaiting_owner').slice(-1)[0];
    const done = own.filter((b) => b.state === 'completed').slice(-1)[0];
    const out = [];
    if (wait) out.push({ id: 'n1', to: 'u-owner1', read: false, at: wait.createdAt,
      text: 'حجز جديد ' + wait.code + ' على «' + propOf(wait.propertyId).title + '». جدية الحجز ' + money(wait.deposit) + ' محتجزة ومضمونة لك، بانتظار تأكيدك.' });
    if (done) out.push({ id: 'n2', to: 'u-owner1', read: false, at: iso(now - 5 * day),
      text: 'أكدت ' + tenantName(done.tenantId) + ' استلام «' + propOf(done.propertyId).title + '». تم تحويل الجدية لك وإرجاع الضمان.' });
    return out;
  })();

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

  return { version: 14, users, properties, bookings, notifs, inspections, payments, messages, withdrawals: [], guaranteeRepays: [], session: null, favorites: [] };
}
