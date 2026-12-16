import test from 'node:test'
import assert from 'node:assert/strict'
import { ayristir } from '../docs/lib/ifade.js'
import { adimZinciri, ayristirAdim, coz, denetle, dogrula, kumeYaz } from '../docs/lib/denetim.js'

const kume = (d) => kumeYaz(coz(ayristir(d)))
const adim = (d, s) => denetle(d, [s]).adimlar[0]

test('Doğrusal, ikinci derece ve irrasyonel köklerin kesin karşılaştırması', () => {
  for (const [d, sonuc] of [
    ['3(x-2)+4=2x+7', '{9}'], ['x²+1=0', '∅'], ['(x-2)^2=0', '{2}'],
    ['x²+x-6=0', '{-3, 2}'], ['x=x', 'ℝ'], ['x=x+1', '∅'],
    ['9007199254740993x=9007199254740992', '{9007199254740992/9007199254740993}']
  ]) assert.equal(kume(d), sonuc, d)
  const irrasyonel = adim('x²=2', '3x²=6')
  assert.equal(irrasyonel.durum, 'denk')
  assert.equal(irrasyonel.kesin, true)
  assert.equal(adim('x²=2', 'x²=3').durum, 'denk-degil')
})

test('Rasyonel ifadeler özgün tanım kümesini korur', () => {
  for (const [d, sonuc] of [
    ['1/x=2', '{1/2}'], ['(x²-4)/(x-2)=0', '{-2}'], ['x/x=1', 'ℝ ∖ {0}'],
    ['1/(1/x)=x', 'ℝ ∖ {0}'], ['0/(x-x)=0', '∅'], ['(1/x)^0=1', 'ℝ ∖ {0}'],
    ['(x²-2)/(x²-2)=1', 'ℝ ∖ {(0 − √(8)) / 2, (0 + √(8)) / 2}'],
    ['1/(x²-2)=1/(x²-2)', 'ℝ ∖ {(0 − √(8)) / 2, (0 + √(8)) / 2}'],
    ['x^3/x=0', '∅'], ['(x-1)^3/(x-1)^2=0', '∅']
  ]) assert.equal(kume(d), sonuc, d)
  assert.equal(adim('x/x=1', 'x=x').durum, 'fazla-kok')
  assert.equal(adim('x=x', 'x/x=1').durum, 'cozum-kaybi')
  assert.equal(adim('x/x=1', 'x=0').durum, 'denk-degil')
})

test('Ardışık adım, son çözüm ve yerine koyma ayrı denetlenir', () => {
  const d = denetle('x²=x', ['x=1', 'x=0 veya x=1'])
  assert.deepEqual(d.adimlar.map(a => a.durum), ['cozum-kaybi', 'fazla-kok'])
  assert.equal(d.adimlar[1].final.durum, 'denk')
  assert.deepEqual(dogrula(d.ilk, d.adimlar[1].final.sonra).map(k => [String(k.sol), String(k.sag), k.esit]),
    [['0', '0', true], ['1', '1', true]])
  assert.equal(adim('x=-2', 'x²=4').durum, 'fazla-kok')
  assert.equal(adim('1/x=2', 'x=0').final.durum, 'denk-degil')
  const bozuk = denetle('t=2', ['t=', '', 't=2'])
  assert.deepEqual(bozuk.adimlar.map(a => a.durum), ['sozdizimi', 'bos', 'belirlenemedi'])
  assert.equal(bozuk.adimlar[2].final.durum, 'denk')
})

test('Çözüm kümesi girişleri ve geçersiz üyeler', () => {
  for (const s of ['x=2 veya x=-3', 'x=2 VEYA x=-3', 'x ∈ {2, -3}', 'x=2, x=-3', 'x ∈ {2; -3}', 'x ∈ {2,-3}']) {
    assert.equal(adim('x²+x=6', s).durum, 'denk', s)
  }
  assert.equal(adim('2t=5', 'T ∈ {2,5}').durum, 'denk')
  assert.equal(adim('x²+1=0', 'x ∈ {}').durum, 'denk')
  assert.equal(adim('x=1', 'x=1 veya x=1/0').durum, 'sozdizimi')
  assert.equal(adim('x=1', 'x=1/0').durum, 'sozdizimi')
  assert.throws(() => ayristirAdim('x=2 veya y=3'), e => e.konum === 9)
  assert.throws(() => ayristirAdim('x ∈ {2, x}'), e => e.konum === 8)
})

test('Tohumlu sayısal arama ve düşük güven', () => {
  const a = adim('√(x)=3', 'x=9')
  assert.equal(a.durum, 'denk')
  assert.equal(a.guven, 'orta')
  assert.equal(adim('√(x)=3', 'x=10').durum, 'denk-degil')
  assert.equal(adim('√(x)=-1', 'x=10').durum, 'belirlenemedi')
  assert.equal(adim('(√(x)-1.5)^2=0', 'x=2.25').durum, 'denk')
  assert.deepEqual(a.once, adim('√(x)=3', 'x=9').once)
})

test('Defter yazımları: ±, alt indis, Ç.K., ya da, sondaki nokta', () => {
  const sonuc = (problem, satir) => denetle(problem, [satir]).adimlar[0]
  for (const satir of ['x=±3', 'x₁=3, x₂=-3', 'x1=3, x2=-3', 'Ç.K.={3,-3}', 'ÇK={-3, 3}',
    'Çözüm kümesi = {-3, 3}', 'x=3 ya da x=-3', 'x=3 veya -3']) {
    const adim = sonuc('x^2=9', satir)
    assert.equal(adim.durum, 'denk', satir)
    assert.equal(adim.final?.durum, 'denk', satir)
  }
  assert.equal(sonuc('2x+3=7', 'x=2.').final.durum, 'denk')
  assert.equal(sonuc('x^2-4x-1=0', 'x=2±√5').final.durum, 'denk')
  assert.equal(sonuc('x^2=9', 'x=±4').durum, 'denk-degil')
  const hatali = sonuc('x^2=9', 'x=3 veya y')
  assert.equal(hatali.durum, 'sozdizimi')
})

test('Tek satırlık zincir ve çok satırlı yapıştırma adımlara bölünür', () => {
  assert.deepEqual(adimZinciri('2x = 4 ⇒ x = 2'), ['2x = 4', 'x = 2'])
  assert.deepEqual(adimZinciri('3x+1=7 => 3x=6 → x=2'), ['3x+1=7', '3x=6', 'x=2'])
  assert.deepEqual(adimZinciri('x² = 9\r\n\r\nx = 3 veya x = -3\n'), ['x² = 9', 'x = 3 veya x = -3'])
  assert.deepEqual(adimZinciri('x = 1 ± 2'), ['x = 1 ± 2'])
  const sonuc = denetle('2x + 1 = 5', adimZinciri('2x = 4 ⇒ x = 2'))
  assert.deepEqual(sonuc.adimlar.map(a => a.durum), ['denk', 'denk'])
  assert.equal(sonuc.adimlar[1].final.durum, 'denk')
})
