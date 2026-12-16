import { ayristir, hesapla, ikili, Kesir, karekok, hata } from './ifade.js'
import { prng } from './alistirma.js'

const sifir = new Kesir(0n)
const bir = new Kesir(1n)
const tek = [bir]
const derece = (p) => p.length - 1
function polinom(p) {
  while (p.length && !p.at(-1).n) p.pop()
  if (p.length > 33 || p.some(k => k.n.toString().length + k.d.toString().length > 4096)) {
    throw new RangeError('Polinom sınırı aşıldı')
  }
  return p
}
const topla = (a, b, cikar = false) => polinom(Array.from(
  { length: Math.max(a.length, b.length) },
  (_, i) => (a[i] ?? sifir)[cikar ? 'sub' : 'add'](b[i] ?? sifir)
))
function carp(a, b) {
  if (!a.length || !b.length) return []
  if (derece(a) + derece(b) > 32) throw new RangeError('Polinom derecesi büyük')
  const p = Array(a.length + b.length - 1).fill(sifir)
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) p[i + j] = p[i + j].add(a[i].mul(b[j]))
  }
  return polinom(p)
}
function kalan(p, q) {
  while (p.length && derece(p) >= derece(q)) {
    const terim = Array(derece(p) - derece(q)).fill(sifir).concat(p.at(-1).div(q.at(-1)))
    p = topla(p, carp(q, terim), true)
  }
  return p
}
const sabit = (p) => ({ p, q: tek, engel: [] })
function rasyonel(ast) {
  const { op, a, b, deger } = ast
  if (op === 'sayi') return sabit(polinom([deger]))
  if (op === 'x') return sabit([sifir, bir])
  const l = rasyonel(a)
  if (op === 'neg') return { ...l, p: l.p.map(k => k.neg()) }
  if (op === 'kok') {
    if (derece(l.p) > 0 || derece(l.q) > 0) throw new RangeError('Değişkenli kök')
    if (!l.q.length || l.engel.some(p => !p.length)) return { ...l, p: [] }
    const k = (l.p[0] ?? sifir).div(l.q[0])
    const n = karekok(k.n), d = karekok(k.d)
    if (k.n < 0n) return { ...l, p: [], engel: [...l.engel, []] }
    if (n === null || d === null) throw new RangeError('İrrasyonel katsayı')
    return { ...sabit(polinom([new Kesir(n, d)])), engel: l.engel }
  }
  const r = rasyonel(b)
  const engel = [...l.engel, ...r.engel]
  if (op === '^') {
    if (derece(r.p) > 0 || derece(r.q) !== 0) throw new RangeError('Sabit olmayan üs')
    const us = (r.p[0] ?? sifir).div(r.q[0])
    if (us.d !== 1n || us.n < -32n || us.n > 32n) throw new RangeError('Desteklenmeyen üs')
    let p = tek, q = tek
    const ters = us.n < 0n
    if (ters) engel.push(l.p)
    for (let i = 0n; i < (ters ? -us.n : us.n); i++) {
      p = carp(p, ters ? l.q : l.p)
      q = carp(q, ters ? l.p : l.q)
    }
    return { p, q, engel }
  }
  if (op === '/') return { p: carp(l.p, r.q), q: carp(l.q, r.p), engel: [...engel, r.p] }
  if (op === '*') return { p: carp(l.p, r.p), q: carp(l.q, r.q), engel }
  return { p: topla(carp(l.p, r.q), carp(r.p, l.q), op === '-'), q: carp(l.q, r.q), engel }
}
function kesirKok(k) {
  return { anahtar: String(k), metin: String(k), deger: k, polinom: [k.neg(), bir] }
}
function kokler(p) {
  if (derece(p) < 1) return []
  if (derece(p) === 1) return [kesirKok(p[0].neg().div(p[1]))]
  if (derece(p) !== 2) throw new RangeError('İkinci derece sınırı aşıldı')
  const c = p[0].div(p[2]), b = p[1].div(p[2])
  const iki = new Kesir(2n)
  const delta = b.mul(b).sub(c.mul(new Kesir(4n)))
  if (delta.n < 0n) return []
  const n = karekok(delta.n), d = karekok(delta.d)
  if (n !== null && d !== null) {
    const k = new Kesir(n, d)
    return [...new Set(n ? [-1, 1] : [1])].map(isaret =>
      kesirKok(b.neg().add(isaret < 0 ? k.neg() : k).div(iki)))
  }
  const kare = Math.sqrt(+delta)
  const buyuk = (-Number(b) + (b.n < 0n ? kare : -kare)) / 2
  return [-1, 1].map(isaret => ({
    anahtar: [c, b, isaret].join('|'),
    metin: '(' + b.neg() + (isaret < 0 ? ' − ' : ' + ') + '√(' + delta + ')) / 2',
    deger: (isaret < 0) === (b.n >= 0n) ? buyuk : Number(c) / buyuk,
    polinom: [c, b, bir]
  }))
}
const kume = (kokler, tum = false, kesin = true, guven = null) => ({
  kokler: [...new Map(kokler.map(k => [k.anahtar, k])).values()], tum, kesin, guven
})
// Öğrencilerin defterde kullandığı yazımları denetçinin anladığı biçime çevirir.
export function yazimiSadelestir(metin, degisken = 'x') {
  const d = degisken
  let m = metin.trim().replace(/(?<=[\p{L}\d)}])\s*\.$/u, '')
  m = m.replace(/^(?:ç\.?\s*k\.?|çözüm\s+kümesi)\s*=\s*(\{[^}]*\})$/iu, d + ' ∈ $1')
  m = m.replace(new RegExp('(?<![\\p{L}\\d])' + d + '(?:[₀-₉]+|\\d+)(?=\\s*=)', 'gu'), d)
  m = m.replace(/\s+ya\s*da\s+/giu, ' veya ')
  m = m.replace(new RegExp('(\\s+veya\\s+)(?!' + d + '\\s*=)', 'giu'), '$1' + d + '=')
  const pm = new RegExp('^\\s*' + d + '\\s*=([^±]*)±([^±]*)$', 'u').exec(m)
  if (pm) m = `${d}=${pm[1]}+(${pm[2]}) veya ${d}=${pm[1]}-(${pm[2]})`.replace(/=\+/, '=')
  return m
}

// Defterde tek satıra yazılan "2x = 4 ⇒ x = 2" zincirini ve çok satırlı yapıştırmayı adımlara böler.
export function adimZinciri(metin) {
  return metin.split(/\s*(?:⇒|⟹|⇔|→|=>|\r?\n)\s*/u).map(s => s.trim()).filter(Boolean)
}

export function ayristirAdim(metin, degisken = 'x') {
  try {
    return ayristirAdimHam(metin, degisken)
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e
    const sade = yazimiSadelestir(metin, degisken)
    if (sade === metin) throw e
    try { return ayristirAdimHam(sade, degisken) } catch { throw e }
  }
}

function ayristirAdimHam(metin, degisken) {
  const harf = /^(\p{L})\s*∈\s*\{([^}]*)\}\s*$/u.exec(metin.trim())
  if (metin.length > 1000) throw hata('Satır en fazla 1.000 karakter olabilir', 1000)
  const listeMetni = harf ? harf[2] : metin
  const ayirac = harf ? /;|,\s+|,(?!\d)|(?<!\d),/gu : /\s+[vV][eE][yY][aA]\s+|,\s*(?=\p{L}\s*=)/gu
  const ayraclar = [...listeMetni.matchAll(ayirac)]
  if (!harf && !ayraclar.length) {
    const d = ayristir(metin, degisken)
    if (sonucSatiri(d)) sonucDegeri(d.sag, metin.indexOf('=') + 1)
    return d
  }
  if (harf && harf[1].toLocaleLowerCase('tr') !== degisken) {
    throw hata('Beklenen değişken ' + degisken, metin.indexOf(harf[1]))
  }
  const liste = []
  const taban = harf ? metin.indexOf('{') + 1 : 0
  const onEk = harf ? harf[1] + '=' : ''
  if (harf && !listeMetni.trim()) return { degisken, liste }
  let bas = 0
  for (const { index, 0: ayir } of [...ayraclar, { index: listeMetni.length, 0: '' }]) {
    const parca = listeMetni.slice(bas, index)
    try {
      const d = ayristir(onEk + parca, degisken)
      if (d.sol.op !== 'x' || degiskenVar(d.sag)) {
        throw hata('Çözümü değişken = sayı biçiminde yaz', onEk.length + parca.search(/\S/))
      }
      sonucDegeri(d.sag, onEk.length + (harf ? parca.search(/\S/) : parca.indexOf('=') + 1))
      liste.push(d.sag)
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e
      throw hata(e.message.replace(/ \(konum \d+\)$/, ''), taban + bas + Math.max(0, e.konum - onEk.length))
    }
    bas = index + ayir.length
  }
  return { degisken, liste }
}
export function degiskenVar(ast) {
  return ast.op === 'x' || Boolean(ast.a && degiskenVar(ast.a)) || Boolean(ast.b && degiskenVar(ast.b))
}
function sonucDegeri(ast, konum) {
  let deger
  try { deger = hesapla(ast) } catch { throw hata('Çözümde tanımsız değer', konum) }
  if (!(deger instanceof Kesir) && !Number.isFinite(deger)) throw hata('Çözümde reel sayı bekleniyor', konum)
  return deger
}
function listeCoz(liste) {
  const degerler = liste.map(ast => sonucDegeri(ast, 0))
  const kesin = degerler.every(d => d instanceof Kesir)
  return kume(degerler.map(d => d instanceof Kesir ? kesirKok(d) : sayisalKok(d)), false, kesin, kesin ? null : 'orta')
}
const sayisalKok = (x) => ({ anahtar: String(x), metin: String(+x.toPrecision(9)), deger: x })
function sayisalCoz(sol, sag) {
  const rng = prng(48317)
  function ornek(x) {
    try {
      const a = +hesapla(sol, x), b = +hesapla(sag, x)
      return Number.isFinite(a) && Number.isFinite(b) ? a - b : NaN
    } catch { return NaN }
  }
  const noktalar = [...Array.from({ length: 129 }, (_, i) => i - 64)]
  for (const olcek of [1, 16, 256, 4096]) {
    for (let i = 0; i < 64; i++) noktalar.push((rng() * 2 - 1) * olcek)
  }
  noktalar.sort((a, b) => a - b)
  const degerler = noktalar.map(ornek)
  const gecerli = degerler.filter(Number.isFinite)
  const yaklasik = []
  const ekle = (x) => {
    const f = ornek(x)
    if (Math.abs(f) <= 1e-8 && !yaklasik.some(y => yakin(x, y))) yaklasik.push(x)
  }
  if (gecerli.length >= 50 && gecerli.every(f => f === 0)) {
    // Örnekleme bir özdeşliğin tanım kümesini kanıtlayamaz.
    return kume([], true, false, 'düşük')
  }
  for (let i = 0; i < noktalar.length; i++) {
    let a = noktalar[i - 1], b = noktalar[i], fa = degerler[i - 1]
    const fb = degerler[i]
    if (fb === 0) ekle(b)
    if (!Number.isFinite(fa) || !Number.isFinite(fb) || Math.sign(fa) * Math.sign(fb) !== -1) continue
    for (let j = 0; j < 56; j++) {
      const m = (a + b) / 2, fm = ornek(m)
      if (!Number.isFinite(fm)) break
      if (fm === 0) { a = b = m; break }
      if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm } else b = m
    }
    ekle((a + b) / 2)
  }
  // Çift katlı köklerde artık işaret değiştirmez; yerel dipleri ayrıca tara.
  for (let i = 1; i < noktalar.length - 1; i++) {
    const [fa, fm, fb] = degerler.slice(i - 1, i + 2)
    if (![fa, fm, fb].every(Number.isFinite) || !fm || Math.sign(fa) !== Math.sign(fb) ||
        Math.sign(fm) !== Math.sign(fa) || Math.abs(fm) >= Math.min(Math.abs(fa), Math.abs(fb))) continue
    let a = noktalar[i - 1], b = noktalar[i + 1]
    for (let j = 0; j < 64; j++) {
      const l = a + (b - a) / 3, r = b - (b - a) / 3
      if (Math.abs(ornek(l)) < Math.abs(ornek(r))) b = r
      else a = l
    }
    const x = (a + b) / 2
    if (Math.abs(ornek(x)) < Math.abs(fm) * 1e-6) ekle(x)
  }
  return kume(yaklasik.map(sayisalKok), false, false, yaklasik.length ? 'orta' : 'düşük')
}
export function coz(d, sadeceKesin = false) {
  if (d.liste) return listeCoz(d.liste)
  try {
    let { p, q, engel } = rasyonel(ikili('-', d.sol, d.sag))
    if (!q.length || engel.some(e => !e.length)) return kume([])
    // Her payda çarpanı bölme veya negatif üs sırasında engellere kaydedilir.
    engel = engel.filter(e => derece(e) > 0)
    if (!p.length) return kume(engel.flatMap(kokler), true)
    // Paydadaki ortak çarpanlar kök olamaz. Sadeleştirme sırasında yasakları koru.
    for (const e of engel) {
      let a = p, b = e
      while (b.length) [a, b] = [b, kalan(a, b)]
      if (derece(a) < 1) continue
      for (;;) {
        const pay = []
        let r = p
        while (derece(r) >= derece(a)) {
          const i = derece(r) - derece(a)
          pay[i] = r.at(-1).div(a.at(-1))
          r = topla(r, carp(a, Array(i).fill(sifir).concat(pay[i])), true)
        }
        if (r.length) break
        p = Array.from(pay, k => k ?? sifir)
      }
    }
    return kume(kokler(p).filter(k => !engel.some(e => kalan(e, k.polinom).length === 0)))
  } catch (e) {
    if (!(e instanceof RangeError)) throw e
    return sadeceKesin ? null : sayisalCoz(d.sol, d.sag)
  }
}
const yakin = (a, b) => Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b))
export function karsilastir(once, sonra) {
  const kesin = once.kesin && sonra.kesin
  const ortak = (k, l) => kesin ? k.anahtar === l.anahtar : yakin(+k.deger, +l.deger)
  const fark = (a, b) => a.kokler.some(k => !b.kokler.some(l => ortak(k, l)))
  let kayip, fazla
  if (once.tum === sonra.tum) {
    kayip = once.tum ? fark(sonra, once) : fark(once, sonra)
    fazla = once.tum ? fark(once, sonra) : fark(sonra, once)
  } else {
    kayip = once.tum || once.kokler.some(k => sonra.kokler.some(l => ortak(k, l)))
    fazla = sonra.tum || sonra.kokler.some(k => once.kokler.some(l => ortak(k, l)))
  }
  const guven = kesin ? null : [once, sonra].some(k => k.guven === 'düşük') ? 'düşük' : 'orta'
  const durum = guven === 'düşük' ? 'belirlenemedi'
    : kayip && fazla ? 'denk-degil' : kayip ? 'cozum-kaybi' : fazla ? 'fazla-kok' : 'denk'
  return { durum, once, sonra, kesin, guven }
}
export function kumeYaz(k) {
  const metin = k.kokler.length ? '{' + k.kokler.map(r => r.metin).join(', ') + '}' : '∅'
  return k.tum ? 'ℝ' + (k.kokler.length ? ' ∖ ' + metin : '') : metin
}
export const sonucSatiri = (d) => Boolean(d.liste || (d.sol.op === 'x' && !degiskenVar(d.sag)))

export function denetle(problem, satirlar) {
  let ilk, bas, once, onceCoz
  try { ilk = ayristir(problem); bas = coz(ilk); once = ilk; onceCoz = bas } catch (e) {
    if (!(e instanceof SyntaxError)) throw e
    return { problemHatasi: e.message, adimlar: [] }
  }
  const adimlar = satirlar.map((satir, i) => {
    if (!satir.trim()) return { sira: i + 1, durum: 'bos' }
    try {
      const denklem = ayristirAdim(satir, ilk.degisken)
      const kumem = coz(denklem)
      const sonuc = once ? karsilastir(onceCoz, kumem) : { durum: 'belirlenemedi' }
      const adim = { ...sonuc, sira: i + 1, oncekiDenklem: once, denklem }
      if (sonucSatiri(denklem)) adim.final = karsilastir(bas, kumem)
      once = denklem
      onceCoz = kumem
      return adim
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e
      once = null
      return { sira: i + 1, durum: 'sozdizimi', mesaj: e.message }
    }
  })
  return { ilk, bas, adimlar }
}
export function dogrula(denklem, kumem) {
  return kumem.kokler.map(k => {
    let sol, sag
    try { sol = hesapla(denklem.sol, k.deger) } catch { sol = NaN }
    try { sag = hesapla(denklem.sag, k.deger) } catch { sag = NaN }
    return { kok: k.metin, sol, sag, esit: sol instanceof Kesir && sag instanceof Kesir
      ? String(sol) === String(sag) : yakin(+sol, +sag) }
  })
}
