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


/* جاليري الوحدات: صور حقيقية بس — مفيش رسومات في مكان صورة */
window.UNIT_GALLERY = {
  p1: ['marassi-marina-1', 'marassi-beach', 'marassi-marina-2'],
  p13: ['unit-marina-panorama', 'unit-terrace', 'unit-balcony-pergola'],
  p5: ['alamein-umbrellas', 'alamein-hexa', 'alamein-beach']
};

function unitGallery(p) {
  const ov = (p && p.id && window.UNIT_PHOTO) ? window.UNIT_PHOTO[p.id] : null;
  const own = ov ? [ov] : ((p && p.photo) ? [p.photo] : ((p && p.id && window.UNIT_IMAGES) ? [window.UNIT_IMAGES[p.id]] : []));
  const extra = (p && p.id && window.UNIT_GALLERY && window.UNIT_GALLERY[p.id]) || [];
  const all = own.concat(extra).filter(Boolean);
  return all.filter(function (v, i) { return all.indexOf(v) === i; });
}

window.UNIT_PHOTO = {
  p2: 'unit-villa-minimal',
  p6: 'unit-lagoon-pool',
  p13: 'unit-marina-panorama'
};

function propPhoto(p, cls) {
  const c = cls || 'ph-img';
  const img = (p && p.id && window.UNIT_PHOTO ? window.UNIT_PHOTO[p.id] : null) || (p && p.photo) || (p && p.id && window.UNIT_IMAGES ? window.UNIT_IMAGES[p.id] : null);
  if (img) {
    return '<img class="' + c + '" src="img/' + img + '.jpg" alt="" loading="lazy" onerror="this.remove()">';
  }
  /* ممنوع رسم توضيحي في مكان صورة: بنسيب مكان فاضي محايد */
  return '<div class="' + c + ' ph-none" style="background:#e7eef0;min-height:120px"></div>';
}
