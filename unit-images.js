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

function propPhoto(p, cls) {
  const c = cls || 'ph-img';
  const img = (p && p.photo) || (p && p.id && window.UNIT_IMAGES ? window.UNIT_IMAGES[p.id] : null);
  if (img) {
    return '<img class="' + c + '" src="img/' + img + '.jpg" alt="" loading="lazy" onerror="this.remove()">';
  }
  return sceneSVG(p && p.scenes ? p.scenes[0] : 'beach');
}
