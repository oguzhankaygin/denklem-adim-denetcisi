import test from 'node:test'
import assert from 'node:assert/strict'
import { soruKarti, tekrarUyarisi, calismaPlani, planMarkdown, planAyari } from '../docs/lib/plan.js'

test('Soru kartı adım numaralarını korur ve hata türüne özgü sorular ekler', () => {
  const veri = { problem: '2(x + 3) = 10', adimlar: ['', '2x + 3 = 10'], ilkHata: { sira: 2 }, ipucu: 'Her terimi çarp.' }
  const kart = soruKarti({ ...veri, hataTuru: { id: 'dagitma', ad: 'Dağıtma hatası' } })
  assert.match(kart, /Problem: 2\(x \+ 3\) = 10/)
  assert.match(kart, /Adımlarım:\n2\. 2x \+ 3 = 10/)
  assert.match(kart, /Sorunlu adım: 2\. 2x \+ 3 = 10/)
  assert.match(kart, /Tespit edilen hata türü: Dağıtma hatası/)
  assert.match(kart, /İpucu: Her terimi çarp\./)
  assert.match(kart, /Kendim denediğim:\n\n$/)
  for (const [tur, desen] of [
    ['isaret', /işareti hangi işlemde/], ['dagitma', /hangi terimlerle çarpmalıyım/],
    ['kare', /orta terim/], ['bolme', /hangi terimleri bölmeliyim/], ['sifir', /sıfırın kök/],
    ['başka', /hangi işlemi kontrol etmeliyim/]
  ]) {
    const metin = soruKarti({ ...veri, hataTuru: tur })
    assert.match(metin, desen)
    assert.equal(metin.match(/^- /gm).length, 2)
  }
})

test('Tekrar uyarıları eşiği içerir ve sık hatalar önce gelir', () => {
  const hatalar = new Map([['İşaret hatası', 3], ['Dağıtma hatası', 2], ['Eksik bölme', 5]])
  const uyari = tekrarUyarisi(hatalar)
  assert.equal(uyari.length, 2)
  assert.match(uyari[0], /Eksik bölme · Bu hatayı 5 kez yaptın/)
  assert.match(uyari[1], /İşaret hatası · Bu hatayı 3 kez yaptın/)
  assert.equal(tekrarUyarisi(hatalar, 4).length, 1)
})

const planla = (ayar = {}) => calismaPlani({
  sinavTarihi: '2026-12-04', bugun: '2026-11-30', gunlukDakika: 30, ...ayar
})

test('İstanbul günü UTC gece yarısından önce değişir, sınav günü plana girmez', () => {
  const once = planla({ bugun: new Date('2026-11-30T20:59:59Z') })
  const sonra = planla({ bugun: new Date('2026-11-30T21:00:00Z') })
  assert.equal(once.kalanGun, 4)
  assert.deepEqual(sonra.gunler.map(gun => gun.tarih), ['2026-12-01', '2026-12-02', '2026-12-03'])
  assert.equal(sonra.kalanGun, 3)
  assert.equal(sonra.gunler[2].notlar.length, 2)
  assert.match(sonra.gunler[2].notlar[0], /10 dk soru zamanı/)
  assert.match(sonra.gunler[2].notlar[1], /Hafif tekrar, yeni konu yok/)
})

test('Plan en fazla 14 gün sürer, hata önceliğini ve süreyi kullanır', () => {
  const plan = planla({
    sinavTarihi: '2027-01-01', gunlukDakika: 60,
    hataSayilari: { 'Dağıtma hatası': 3, 'Eksik bölme': 4, 'Kare açılımı hatası': 8, 'Sıfır kökü kaybı': 6 }
  })
  assert.equal(plan.kalanGun, 32)
  assert.equal(plan.gunler.length, 14)
  assert.deepEqual(plan.gunler.slice(0, 4).map(g => g.tur), ['kare', 'kesir', 'parantez', 'kare'])
  assert.deepEqual(plan.gunler.slice(0, 3).map(g => g.adet), [8, 8, 7])
  assert.equal(plan.gunler.filter(g => g.notlar.some(n => n.includes('10 dk'))).length, 4)
  // Sınav 32 gün sonra: 14. gün sınavdan önceki gün değil, hafif tekrar yok; Markdown yenileme notu verir.
  assert.ok(!plan.gunler.some(g => g.notlar.some(n => /Hafif tekrar/.test(n))))
  assert.equal(plan.kesildi, true)
  assert.match(planMarkdown(plan), /ilk 14 günü gösteriyor/)
  const tek = planla({ sinavTarihi: '2026-12-10', hataSayilari: { 'Dağıtma hatası': 4 } })
  assert.deepEqual(tek.gunler.slice(0, 6).map(g => g.tur), ['parantez', 'parantez', 'kesir', 'parantez', 'parantez', 'kare'])
  const tam = planla({ sinavTarihi: '2026-12-14', gunlukDakika: 60 })
  assert.equal(tam.gunler.length, 14)
  assert.equal(tam.kesildi, false)
  assert.match(tam.gunler.at(-1).notlar.at(-1), /Hafif tekrar/)
  assert.ok(tam.gunler.at(-1).adet <= 2)
  assert.doesNotMatch(planMarkdown(tam), /ilk 14 günü/)
  const dengeli = planla({ gunlukDakika: 15, hataSayilari: { 'Bilinmeyen hata': 9 } })
  assert.deepEqual(dengeli.gunler.slice(0, 3).map(g => g.tur), ['parantez', 'kesir', 'kare'])
  assert.equal(dengeli.gunler[2].adet, 1)
  assert.match(planMarkdown(plan), /^# Sınav planı[\s\S]*Sınava kalan gün: 32[\s\S]*2026-11-30 · İkinci derece denklem · 8 alıştırma/)
})

test('Geçersiz, geçmiş ve aynı gün tarihleri ayrı mesajlar verir', () => {
  for (const sinavTarihi of ['', '2026-02-29', '2026-12-4', '2026-13-01']) {
    assert.match(planla({ sinavTarihi }).hata, /Geçerli bir sınav tarihi/)
  }
  assert.match(planla({ sinavTarihi: '2026-11-29' }).hata, /geçmiş/)
  const bugun = planla({ sinavTarihi: '2026-11-30' })
  assert.equal(bugun.kalanGun, 0)
  assert.deepEqual(bugun.gunler, [])
  assert.match(planMarkdown(bugun), /Sınav bugün/)
  assert.equal(planla({ sinavTarihi: '2028-02-29', bugun: '2028-02-28' }).kalanGun, 1)
})

test('Eski ilerleme kaydına varsayılan plan ayarları uygulanır', () => {
  const eskiKayit = JSON.parse('{"cozumSayisi":3,"hatalar":[["İşaret hatası",4]]}')
  assert.deepEqual(planAyari(eskiKayit.planAyari), { sinavTarihi: '', gunlukDakika: 30 })
  const yeniKayit = JSON.parse(JSON.stringify({ ...eskiKayit, planAyari: { sinavTarihi: '2026-12-04', gunlukDakika: 45 } }))
  assert.deepEqual(planAyari(yeniKayit.planAyari), yeniKayit.planAyari)
  assert.deepEqual(planAyari({ sinavTarihi: '2026-02-30', gunlukDakika: 90 }), { sinavTarihi: '', gunlukDakika: 30 })
})
