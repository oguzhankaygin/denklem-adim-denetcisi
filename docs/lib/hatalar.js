import { ikili, sayi, yaz } from './ifade.js'
import { coz, karsilastir } from './denetim.js'

const kural = {
  isaret: ['İşaret hatası', 'Bir terimi karşı tarafa geçirirken işaretini değiştirmeyi kontrol et.'],
  dagitma: ['Dağıtma hatası', 'Parantez dışındaki çarpanı parantez içindeki her terimle çarpmayı kontrol et.'],
  bolme: ['Eksik bölme', 'İki tarafı bölerken toplama veya çıkarma içindeki her terimi bölmeyi kontrol et.'],
  kare: ['Kare açılımı hatası', 'Toplamın veya farkın karesinde iki terimin çarpımından gelen orta terimi kontrol et.'],
  kesir: ['Kesir toplama hatası', 'Kesirleri toplarken veya çıkarırken önce ortak payda oluşturmayı kontrol et.'],
  sifir: ['Sıfır kökü kaybı', 'Değişkene böldüğünde sıfır durumunu ayrı incele.']
}
const toplam = (a) => a.op === '+' || a.op === '-'
const ayni = (a, b) => yaz(a) === yaz(b)
const cikar = (a, b) => ikili('-', a, b)
const kare = (a) => ikili('^', a, sayi(2))
const kareAc = ({ op, a, b }) => ikili('+',
  ikili(op, kare(a), ikili('*', ikili('*', sayi(2), a), b)), kare(b))
function* ifadeDonusumleri(ast) {
  const { op, a, b } = ast
  if (op === '*') {
    for (const [carpan, parantez] of [[a, b], [b, a]]) {
      if (!toplam(parantez)) continue
      const sol = ikili('*', carpan, parantez.a), sag = ikili('*', carpan, parantez.b)
      const dogru = ikili(parantez.op, sol, sag)
      yield ['dagitma', ikili(parantez.op, sol, parantez.b), dogru]
      yield ['dagitma', ikili(parantez.op, parantez.a, sag), dogru]
    }
  }
  if (op === '^' && ayni(b, sayi(2)) && toplam(a)) {
    yield ['kare', ikili(a.op, kare(a.a), kare(a.b)), kareAc(a)]
    yield ['kare', ikili('+', kare(a.a), kare(a.b)), kareAc(a)]
  }
  if (toplam(ast) && a.op === '/' && b.op === '/' && !ayni(a.b, b.b)) {
    const pay = ikili(op, a.a, b.a)
    const dogru = ikili('/', ikili(op, ikili('*', a.a, b.b), ikili('*', b.a, a.b)), ikili('*', a.b, b.b))
    for (const payda of [a.b, b.b, ikili(op, a.b, b.b), ikili('*', a.b, b.b)]) {
      yield ['kesir', ikili('/', pay, payda), dogru]
    }
  }
  if (a) for (const [id, yanlis, dogru] of ifadeDonusumleri(a)) {
    yield [id, { ...ast, a: yanlis }, { ...ast, a: dogru }]
  }
  if (b) for (const [id, yanlis, dogru] of ifadeDonusumleri(b)) {
    yield [id, { ...ast, b: yanlis }, { ...ast, b: dogru }]
  }
}
function terimler(ast, ters = false) {
  if (ast.op === '+') return [...terimler(ast.a, ters), ...terimler(ast.b, ters)]
  if (ast.op === '-') return [...terimler(ast.a, ters), ...terimler(ast.b, !ters)]
  return [ters ? { op: 'neg', a: ast } : ast]
}
const birlestir = (ts) => ts.reduce((a, b) => ikili('+', a, b))
function* katsayilar(ast) {
  if (ast.op === 'sayi' && ast.deger.n && ast.deger.n !== ast.deger.d) yield ast
  if (ast.a) yield* katsayilar(ast.a)
  if (ast.b) yield* katsayilar(ast.b)
}
function* adaylar(sol, sag, hedef) {
  for (const [id, y, d] of ifadeDonusumleri(sol)) yield [id, y, sag, d, sag]
  for (const [id, y, d] of ifadeDonusumleri(sag)) yield [id, sol, y, sol, d]
  if (toplam(sol)) yield ['kare', ikili('+', kare(sol.a), kare(sol.b)), kare(sag), kare(sol), kare(sag)]
  if (toplam(sag)) yield ['kare', kare(sol), ikili('+', kare(sag.a), kare(sag.b)), kare(sol), kare(sag)]
  for (const [l, r, ters] of [[sol, sag, false], [sag, sol, true]]) {
    const ts = terimler(l)
    if (ts.length < 2) continue
    for (let i = 0; i < ts.length; i++) {
      const kalan = birlestir(ts.filter((_, j) => j !== i))
      const y = ikili('+', r, ts[i]), d = cikar(r, ts[i])
      yield ters ? ['isaret', y, kalan, d, kalan] : ['isaret', kalan, y, kalan, d]
    }
    const bolenler = new Map([...katsayilar(l), ...katsayilar(r),
      ...(hedef.sol ? katsayilar(hedef.sol) : []), ...(hedef.sag ? katsayilar(hedef.sag) : [])]
      .map(k => [String(k.deger), k]))
    for (const k of [...bolenler.values()].slice(0, 24)) {
      const bol = (a) => ikili('/', a, k)
      for (let i = 0; i < ts.length; i++) {
        const y = birlestir(ts.map((t, j) => j === i ? bol(t) : t))
        yield ters ? ['bolme', bol(r), y, bol(r), bol(l)] : ['bolme', y, bol(r), bol(l), bol(r)]
      }
    }
  }
}
function bilgi(id, sol, sag, x) {
  return { id, ad: kural[id][0], ipucu: kural[id][1], ornek: yaz(sol, x) + ' = ' + yaz(sag, x) }
}
export function hataTespit(adim) {
  if (!adim.kesin || !['denk-degil', 'cozum-kaybi', 'fazla-kok'].includes(adim.durum) ||
      !adim.oncekiDenklem?.sol) return null
  const { sol, sag, degisken } = adim.oncekiDenklem
  if (adim.durum === 'cozum-kaybi' && adim.once.kokler.some(k => k.anahtar === '0')) {
    const x = { op: 'x' }
    const y = coz({ sol: ikili('/', sol, x), sag: ikili('/', sag, x) }, true)
    if (y?.kesin && karsilastir(y, adim.sonra).durum === 'denk') {
      return bilgi('sifir', cikar(sol, sag), sayi(0), degisken)
    }
  }
  for (const [id, l, r, dl, dr] of adaylar(sol, sag, adim.denklem)) {
    const k = coz({ sol: l, sag: r }, true)
    if (!k?.kesin || karsilastir(k, adim.sonra).durum !== 'denk') continue
    const dogru = coz({ sol: dl, sag: dr }, true)
    if (dogru?.kesin && karsilastir(adim.once, dogru).durum === 'denk') return bilgi(id, dl, dr, degisken)
    if (id === 'kare') return bilgi(id, cikar(sol, sag), sayi(0), degisken)
  }
  return null
}
export function dogruOrnek(denklem) {
  if (!denklem?.sol) return null
  return yaz(cikar(denklem.sol, denklem.sag), denklem.degisken) + ' = 0'
}
