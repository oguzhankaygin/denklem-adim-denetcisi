const konular = new Map([
  ['isaret', ['İşaret hatası', 'parantez', 'Bu terimin işareti hangi işlemde değişiyor?', 'Aynı işlemi denklemin iki tarafına nasıl yazarım?']],
  ['dagitma', ['Dağıtma hatası', 'parantez', 'Parantez dışındaki çarpanı içeride hangi terimlerle çarpmalıyım?', 'Negatif çarpan varsa işaretleri nasıl kontrol ederim?']],
  ['kare', ['Kare açılımı hatası', 'kare', 'Parantezin karesini iki çarpanla nasıl yazarım?', 'Açılımdaki orta terim hangi çarpımlardan geliyor?']],
  ['bolme', ['Eksik bölme', 'kesir', 'İki tarafı bölerken hangi terimleri bölmeliyim?', 'Bölme işlemini kesir çizgisiyle nasıl gösterebilirim?']],
  ['sifir', ['Sıfır kökü kaybı', 'kare', 'Değişkene bölmeden önce sıfırın kök olup olmadığını nasıl kontrol ederim?', 'Çarpanların sıfır olduğu durumları nasıl ayrı ayrı incelerim?']],
  ['kesir', ['Kesir toplama hatası', 'kesir', 'Bu kesirler için ortak paydayı nasıl bulurum?', 'Paydayı değiştirirken payı nasıl değiştirmeliyim?']]
])
const alistirmaAdlari = { parantez: 'Parantezli denklem', kesir: 'Kesirli denklem', kare: 'İkinci derece denklem' }

function konuBul(tur) {
  return konular.get(tur) ?? [...konular.values()].find(([ad]) => ad === tur)
}

export function soruKarti({ problem, adimlar, ilkHata, hataTuru, ipucu }) {
  const konu = konuBul(hataTuru?.id ?? hataTuru)
  const sira = ilkHata?.sira ?? ilkHata
  const sorular = konu?.slice(2) ?? [
    'Önceki satırdan bu satıra geçerken hangi işlemi kontrol etmeliyim?',
    'Bu adımda çözüm kümesinin değişip değişmediğini nasıl anlayabilirim?'
  ]
  return [
    'Öğretmenine sor', '', 'Problem: ' + problem, '', 'Adımlarım:',
    ...adimlar.map((adim, i) => adim.trim() ? (i + 1) + '. ' + adim.trim() : '').filter(Boolean),
    '', 'Sorunlu adım: ' + sira + '. ' + (adimlar[sira - 1]?.trim() ?? ''),
    'Tespit edilen hata türü: ' + (hataTuru?.ad ?? konu?.[0] ?? hataTuru ?? 'Belirlenemedi'),
    ...(ipucu ? ['İpucu: ' + ipucu] : []),
    '', 'Sorularım:', ...sorular.map(soru => '- ' + soru), '', 'Kendim denediğim:', '', ''
  ].join('\n')
}

function hatalariSirala(hataSayilari) {
  const kayitlar = hataSayilari instanceof Map ? [...hataSayilari] : Object.entries(hataSayilari ?? {})
  return kayitlar.filter(([, sayi]) => Number.isSafeInteger(sayi) && sayi > 0).sort((a, b) => b[1] - a[1])
}

export function tekrarUyarisi(hataSayilari, esik = 3) {
  return hatalariSirala(hataSayilari).filter(([, sayi]) => sayi >= esik)
    .map(([tur, sayi]) => (konuBul(tur)?.[0] ?? tur) +
      ' · Bu hatayı ' + sayi + ' kez yaptın; bir öğretmene veya arkadaşına sorman iyi olur.')
}

const gunMs = 86400000
const istanbul = new Intl.DateTimeFormat('en', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
})
const tarihYaz = (ms) => new Date(ms).toISOString().slice(0, 10)

// UTC damgaları burada saat belirtmez; takvim günlerini saymak için kullanılır.
function takvimGunu(tarih) {
  if (tarih instanceof Date && Number.isFinite(+tarih)) {
    const parcalar = new Map(istanbul.formatToParts(tarih).map(({ type, value }) => [type, value]))
    tarih = [parcalar.get('year').padStart(4, '0'), parcalar.get('month'), parcalar.get('day')].join('-')
  }
  if (typeof tarih !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tarih) || tarih.startsWith('0000')) return NaN
  const ms = Date.parse(tarih + 'T00:00:00Z')
  return Number.isFinite(ms) && tarihYaz(ms) === tarih ? ms : NaN
}

export function planAyari(kayit) {
  const sinavTarihi = kayit?.sinavTarihi
  const gunlukDakika = kayit?.gunlukDakika
  return {
    sinavTarihi: typeof sinavTarihi === 'string' && Number.isFinite(takvimGunu(sinavTarihi)) ? sinavTarihi : '',
    gunlukDakika: [15, 30, 45, 60].includes(gunlukDakika) ? gunlukDakika : 30
  }
}

export function calismaPlani({ sinavTarihi, bugun, hataSayilari, gunlukDakika }) {
  const baslangic = takvimGunu(bugun)
  const kalanGun = (takvimGunu(sinavTarihi) - baslangic) / gunMs
  if (!Number.isFinite(kalanGun)) return { hata: 'Geçerli bir sınav tarihi seç.', gunler: [] }
  if (kalanGun < 0) return { hata: 'Sınav tarihi geçmiş. İleri bir tarih seç.', kalanGun, gunler: [] }
  if (kalanGun === 0) return { hata: 'Sınav bugün. Kısa bir tekrar yap ve yeni konuya başlama.', kalanGun, gunler: [] }

  const oncelikler = new Set(hatalariSirala(hataSayilari).map(([tur]) => konuBul(tur)?.[1]).filter(Boolean))
  const tumTurler = Object.keys(alistirmaAdlari)
  const oncelikli = oncelikler.size ? [...oncelikler] : tumTurler
  // Zayıf alan öncelikli kalır; her üç günden biri diğer türlere ayrılır ki konular unutulmasın.
  const digerleri = tumTurler.filter(tur => !oncelikli.includes(tur))
  let oncelikSira = 0
  let digerSira = 0
  const turSec = i => digerleri.length && i % 3 === 2
    ? digerleri[digerSira++ % digerleri.length]
    : oncelikli[oncelikSira++ % oncelikli.length]
  const dakika = Number.isFinite(gunlukDakika) ? gunlukDakika : 30
  const toplam = Math.min(kalanGun, 14)
  const gunler = Array.from({ length: toplam }, (_, i) => {
    const tur = turSec(i)
    const soruZamani = (i + 1) % 3 === 0
    // Hafif tekrar yalnızca sınavdan önceki son gün; plan 14 günle kesildiyse o gün planda yoktur.
    const hafifTekrar = i === kalanGun - 1
    const sure = dakika - (soruZamani ? 10 : 0)
    const adet = Math.max(1, Math.min(8, Math.floor(sure / 7)))
    return {
      tarih: tarihYaz(baslangic + i * gunMs), tur, alistirma: alistirmaAdlari[tur],
      adet: hafifTekrar ? Math.min(2, adet) : adet,
      notlar: [
        ...(soruZamani ? ['Öğretmen veya akran ile 10 dk soru zamanı.'] : []),
        ...(hafifTekrar ? ['Hafif tekrar, yeni konu yok.'] : [])
      ]
    }
  })
  return { sinavTarihi, kalanGun, gunler, kesildi: kalanGun > toplam }
}

export function planMarkdown(plan) {
  if (plan.hata) return plan.hata
  return [
    '# Sınav planı', '', 'Sınav tarihi: ' + plan.sinavTarihi, 'Sınava kalan gün: ' + plan.kalanGun, '',
    ...plan.gunler.map(gun => '- ' + gun.tarih + ' · ' + gun.alistirma + ' · ' + gun.adet +
      ' alıştırma' + (gun.notlar.length ? ' · ' + gun.notlar.join(' ') : '')),
    ...(plan.kesildi ? ['', 'Plan ilk 14 günü gösteriyor. ' + plan.gunler.at(-1).tarih +
      ' sonrasında planı yeniden oluştur; sınavdan önceki son gün hafif tekrar yap.'] : [])
  ].join('\n')
}
