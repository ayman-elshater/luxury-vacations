/* صور الوحدات الحقيقية (صورة توضيحية) — ملف صغير مستقل عن data.js */
window.UNIT_IMAGES = {
  p1: 'city-gouna',
  p2: 'city-sokhna',
  p3: 'city-alamein',
  p4: 'city-marsa-alam',
  p5: 'city-nuweiba',
  p6: 'city-dahab',
  p7: 'city-safaga',
  p8: 'city-matrouh',
  p9: 'city-alex',
  p10: 'city-raselbar',
  p11: 'city-ismailia',
  p12: 'city-north-coast'
};


/* جاليري الوحدات: صور حقيقية بس — لا يوجد رسومات في مكان صورة */
window.UNIT_GALLERY = {
  p1: ['marassi/m09-balcony-canal', 'marassi/m12-resort-pool', 'marassi/m08-kitchen-white'],
  p2: ['marassi/m04-living-room', 'marassi/m05-kitchen-island', 'marassi/m06-bedroom'],
  p3: ['marassi/m08-kitchen-white', 'marassi/m12-resort-pool'],
  p4: ['marassi/m04-living-room', 'marassi/m06-bedroom'],
  p6: ['marassi/m08-kitchen-white', 'marassi/m09-balcony-canal'],
  p13: ['marassi/m11-marina-panorama', 'marassi/m12-resort-pool', 'marassi/m10-terrace-pool'],
  p5: ['alamein-umbrellas', 'alamein-hexa', 'alamein-beach']
};

/* صورة المكان: بتُستخدم لما الوحدة نفسها ملهاش صورة مرفوعة، عشان الزائر
   يشوف صورة حقيقية للمنطقة بدل مكان فاضي. البادج «صورة توضيحية» بيفضل ظاهر. */
window.LOC_IMG = {
  'marassi': 'marassi-beach',
  'hacienda-bay': 'city-north-coast',
  'hacienda-white': 'city-north-coast',
  'hacienda-blue': 'city-north-coast',
  'silver-sands': 'city-north-coast',
  'lavista': 'city-north-coast',
  'azha': 'city-north-coast',
  'zoya': 'city-north-coast',
  'gaya': 'city-north-coast',
  'dbay': 'city-north-coast',
  'swan-lake': 'city-north-coast',
  'mountain-view': 'city-north-coast',
  'fouka-bay': 'city-north-coast',
  'crystal-bay': 'city-north-coast',
  'amwaj': 'city-north-coast',
  'ghazala-bay': 'city-north-coast',
  'alamein': 'alamein-beach',
  'sidi-abdelrahman': 'city-matrouh',
  'ras-elhekma': 'city-matrouh-corniche',
  'alex-stanley': 'city-alex',
  'sokhna-porto': 'city-sokhna',
  'gouna-lagoon': 'city-gouna',
  'ismailia-canal': 'city-ismailia',
  'suez-corniche': 'city-suez'
};

function locImg(p) {
  const key = p && p.location ? String(p.location) : '';
  return (key && window.LOC_IMG && window.LOC_IMG[key]) || '';
}

function unitGallery(p) {
  const ov = (p && p.id && window.UNIT_PHOTO) ? window.UNIT_PHOTO[p.id] : null;
  const own = ov ? [ov] : ((p && p.photo) ? [p.photo] : ((p && p.id && window.UNIT_IMAGES) ? [window.UNIT_IMAGES[p.id]] : []));
  const extra = (p && p.id && window.UNIT_GALLERY && window.UNIT_GALLERY[p.id]) || [];
  const all = own.concat(extra).filter(Boolean);
  if (!all.length) {
    /* لا يوجد صور للوحدة نفسها: صورة المكان */
    const area = locImg(p);
    return area ? [area] : [];
  }
  return all.filter(function (v, i) { return all.indexOf(v) === i; });
}

window.UNIT_PHOTO = {
  p1: 'marassi/m11-marina-panorama',
  p2: 'marassi/m03-villa-garden',
  p3: 'marassi/m01-townhouses',
  p4: 'marassi/m07-lagoon-pool',
  p6: 'marassi/m12-resort-pool',
  p13: 'marassi/m09-balcony-canal'
};

function propPhoto(p, cls) {
  const c = cls || 'ph-img';
  const img = (p && p.id && window.UNIT_PHOTO ? window.UNIT_PHOTO[p.id] : null) || (p && p.photo) || (p && p.id && window.UNIT_IMAGES ? window.UNIT_IMAGES[p.id] : null) || locImg(p);
  if (img) {
    return '<img class="' + c + '" src="img/' + img + '.jpg" alt="" loading="lazy" onerror="this.remove()">';
  }
  /* ممنوع رسم توضيحي في مكان صورة: بنسيب مكان فاضي محايد */
  return '<div class="' + c + ' ph-none" style="background:var(--surface-2);min-height:120px"></div>';
}
