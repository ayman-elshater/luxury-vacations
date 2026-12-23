p = '/workspace/lvapp/_patch7.py'
s = open(p, encoding='utf-8').read()
old_block = """ # ---- booking pricing uses per-night prices ----
 ("  const nightly = effectiveNightly(p);\\n  const base = Math.round(nightly * nights * 100) / 100;",
  "  const nightly = Math.round((stayBase(p, from, nights) / nights) * 100) / 100;\\n  const base = stayBase(p, from, nights);"),
])"""
new_block = """])

# الأسعار اليومية في الحجز والسلة
s = open(ROOT + 'server.js', encoding='utf-8').read()
old = "  const nightly = effectiveNightly(p);\\n  const base = Math.round(nightly * nights * 100) / 100;"
new = "  const base = stayBase(p, from, nights);\\n  const nightly = Math.round((base / nights) * 100) / 100;"
n = s.count(old)
if n != 2:
    print('pricing occurrences', n)
    sys.exit(1)
s = s.replace(old, new)
open(ROOT + 'server.js', 'w', encoding='utf-8').write(s)
print('ok pricing x2')"""
assert s.count(old_block) == 1
s = s.replace(old_block, new_block)
open(p, 'w', encoding='utf-8').write(s)
print('patched script')
