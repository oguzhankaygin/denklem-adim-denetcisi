import { ayristir } from './lib/ifade.js'
import { adimZinciri, denetle, dogrula, kumeYaz } from './lib/denetim.js'
import { hataTespit, dogruOrnek } from './lib/hatalar.js'
import { alistirma, ornekler } from './lib/alistirma.js'
import { istemOlustur, yanitDogrula } from './lib/claude.js'
import { soruKarti, tekrarUyarisi, calismaPlani, planMarkdown, planAyari } from './lib/plan.js'

const el = (id) => document.getElementById(id)
function oge(tur, metin) {
  const nesne = document.createElement(tur)
  if (metin !== undefined) nesne.textContent = metin
  return nesne
}
const denklem = el('denklem')
const liste = el('adimlar')
const izin = el('izin')
const sinavTarihi = el('sinav-tarihi')
const gunlukDakika = el('gunluk-dakika')
const planAlanlari = () => planAyari({ sinavTarihi: sinavTarihi.value, gunlukDakika: +gunlukDakika.value })
function planAlanlariniYukle(kayit) {
  const ayar = planAyari(kayit)
  sinavTarihi.value = ayar.sinavTarihi
  gunlukDakika.value = ayar.gunlukDakika
}
const depo = 'denklem-adim-denetcisi-ilerleme-v1'
const etiket = {
  denk: '✓ Denk', 'denk-degil': '✕ Denk değil', 'cozum-kaybi': '− Çözüm kaybı',
  'fazla-kok': '+ Fazla kök', belirlenemedi: '? Belirlenemedi', sozdizimi: '! Sözdizimi hatası'
}
const hataMi = (a) => ['denk-degil', 'cozum-kaybi', 'fazla-kok', 'sozdizimi'].includes(a.durum)
const sonEtiket = {
  denk: 'Çözüm doğru', 'cozum-kaybi': 'Çözüm eksik: bir veya daha fazla kök kayıp', 'fazla-kok': 'Çözüm fazla kök içeriyor',
  'denk-degil': 'Çözüm yanlış: çözüm kümesi ilk denklemin çözüm kümesiyle aynı değil', belirlenemedi: 'Çözüm doğrulanamadı'
}
const satirlar = () => [...liste.querySelectorAll('input')]
const metinler = () => satirlar().map(s => s.value)
const limit = 40
let aktif = denklem
let denetim
let ipucu
let ipucuSeviyesi
let ornekAcik = false
let cozumSayisi = 0
let plan
const tohum = new Uint32Array(1)
const hataSayilari = new Map()
const sayilan = new Set()
crypto.getRandomValues(tohum)

function ilerlemeGoster() {
  el('ilerleme').textContent = 'Çözülen alıştırma: ' + cozumSayisi
  el('tekrar-uyarilari').replaceChildren(...tekrarUyarisi(hataSayilari).map(metin => oge('li', metin)))
  el('hata-sayilari').replaceChildren(...Array.from(hataSayilari, ([ad, sayi]) => oge('li', ad + ': ' + sayi)))
}
function kaydet() {
  try {
    if (izin.checked) localStorage.setItem(depo, JSON.stringify({ cozumSayisi, hatalar: Array.from(hataSayilari), planAyari: planAlanlari() }))
    else localStorage.removeItem(depo)
  } catch {
    izin.checked = false
    el('ilerleme').append(' · Tarayıcı depolamasına erişilemedi.')
  }
}
try {
  const kayit = JSON.parse(localStorage.getItem(depo))
  if (kayit && Number.isSafeInteger(kayit.cozumSayisi) && kayit.cozumSayisi >= 0 && Array.isArray(kayit.hatalar)) {
    izin.checked = true
    cozumSayisi = kayit.cozumSayisi
    planAlanlariniYukle(kayit.planAyari)
    for (const [ad, sayi] of kayit.hatalar) {
      if (typeof ad === 'string' && Number.isSafeInteger(sayi) && sayi > 0) hataSayilari.set(ad, sayi)
    }
  }
} catch { /* Depolama olmadan oturum sayaçları çalışır. */ }
ilerlemeGoster()
izin.addEventListener('change', kaydet)
el('sil').addEventListener('click', () => {
  cozumSayisi = 0
  hataSayilari.clear()
  sayilan.clear()
  planAlanlariniYukle()
  planTemizle()
  izin.checked = false
  ilerlemeGoster()
  kaydet()
})
function ilerlemeIsle(son, ilkHata, hataTuru) {
  if (ornekAcik) return
  let degisti = false
  const problem = denklem.value.trim()
  if (son?.final?.durum === 'denk' && son.final.kesin && !ilkHata && !denetim.adimlar.some(a => a.durum === 'belirlenemedi') && !sayilan.has(problem)) {
    sayilan.add(problem)
    cozumSayisi++
    degisti = true
  }
  if (ilkHata) {
    const ad = hataTuru?.ad ?? etiket[ilkHata.durum].slice(2)
    const anahtar = JSON.stringify([problem, ilkHata.sira, metinler()[ilkHata.sira - 1].trim(), ad])
    if (!sayilan.has(anahtar)) {
      sayilan.add(anahtar)
      hataSayilari.set(ad, (hataSayilari.get(ad) ?? 0) + 1)
      degisti = true
    }
  }
  if (degisti) {
    ilerlemeGoster()
    if (izin.checked) kaydet()
  }
}
function numarala() {
  const satirlar = Array.from(liste.children)
  satirlar.forEach((li, i) => {
    const ad = 'Adım ' + (i + 1)
    const input = li.querySelector('input')
    const label = li.querySelector('label')
    input.id = 'adim-' + (i + 1)
    input.setAttribute('aria-label', ad)
    input.setAttribute('aria-describedby', input.id + '-durum')
    label.htmlFor = input.id
    label.textContent = ad
    li.querySelector('button').setAttribute('aria-label', ad + ' satırını sil')
    li.querySelector('.durum').id = input.id + '-durum'
  })
  el('ekle').disabled = liste.children.length >= limit
}
function sifirla() {
  denetim = null
  el('ozet').textContent = ''
  el('final').hidden = true
  el('ipucu').hidden = true
  ogretmenKartiniKapat()
  el('ogretmen').hidden = true
  el('yanit-sonuc').replaceChildren()
  el('istem').hidden = true
  el('istem-durum').textContent = ''
  denklem.removeAttribute('aria-invalid')
  for (const li of liste.children) {
    li.querySelector('.durum').textContent = ''
    li.querySelector('input').removeAttribute('aria-invalid')
  }
}
function satirEkle(deger = '', sonra = null, odak = true) {
  if (liste.children.length >= limit) return
  const li = oge('li')
  li.className = 'adim'
  const alan = oge('div')
  const input = oge('input')
  input.type = 'text'
  input.value = deger
  input.className = 'matematik'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.maxLength = 1000
  alan.append(oge('label'), input)
  const sil = oge('button', 'Sil')
  sil.type = 'button'
  const durum = oge('div')
  durum.className = 'durum'
  li.append(alan, sil, durum)
  if (sonra) sonra.after(li)
  else liste.append(li)
  numarala()
  sil.addEventListener('click', () => {
    const komsu = (li.nextElementSibling ?? li.previousElementSibling)?.querySelector('input')
    li.remove()
    sifirla()
    if (!liste.children.length) satirEkle()
    else { numarala(); komsu.focus() }
  })
  if (odak) input.focus()
}
function yukle(problem, adimlar = [], ornek = false) {
  ornekAcik = ornek
  denklem.value = problem
  liste.replaceChildren()
  for (const satir of adimlar.length ? adimlar : ['']) satirEkle(satir, null, false)
  sifirla()
  el('paylas-metin').hidden = true
  el('paylas-sonuc').textContent = ''
  degiskenGuncelle()
}
function degiskenGuncelle() {
  let degisken = 'x'
  try { degisken = ayristir(denklem.value).degisken } catch { /* Denklem henüz tamamlanmamış olabilir. */ }
  const tus = el('degisken-tus')
  tus.textContent = degisken
  tus.dataset.deger = degisken
}
el('cozum').addEventListener('focusin', (e) => {
  if (e.target.matches('input')) aktif = e.target
})
el('cozum').addEventListener('input', (e) => {
  if (e.target === denklem) { ornekAcik = false; degiskenGuncelle() }
  sifirla()
})
el('cozum').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input')) return
  e.preventDefault()
  if (e.target === denklem) satirlar()[0]?.focus()
  else { sifirla(); satirEkle('', e.target.closest('li')) }
})
el('ekle').addEventListener('click', () => { sifirla(); satirEkle() })
// Alan zincir ya da çok satır içeriyorsa ilk parçayı alanda bırakır, kalanları sonraki adımlara dağıtır.
function zinciriDagit(alan, metin = alan.value) {
  const parcalar = adimZinciri(metin)
  if (parcalar.length < 2 && metin === alan.value) return false
  alan.value = parcalar.shift() ?? ''
  let li = alan === denklem ? null : alan.closest('li')
  if (!li && parcalar.length) {
    const ilkSatir = satirlar()[0]
    if (ilkSatir && !ilkSatir.value.trim()) { ilkSatir.value = parcalar.shift(); li = ilkSatir.closest('li') }
  }
  for (const parca of parcalar) {
    if (liste.children.length >= limit) break
    if (li) { satirEkle(parca, li, false); li = li.nextElementSibling }
    else { satirEkle(parca, null, false); liste.prepend(liste.lastElementChild); numarala(); li = liste.firstElementChild }
  }
  if (alan === denklem) { ornekAcik = false; degiskenGuncelle() }
  sifirla()
  return true
}
el('cozum').addEventListener('paste', (e) => {
  if (!e.target.matches('input')) return
  const metin = e.clipboardData?.getData('text') ?? ''
  if (adimZinciri(metin).length < 2) return
  e.preventDefault()
  const alan = e.target
  zinciriDagit(alan, alan.value.slice(0, alan.selectionStart) + metin + alan.value.slice(alan.selectionEnd))
})
el('tuslar').addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') && document.activeElement === aktif) e.preventDefault()
})
el('tuslar').addEventListener('click', (e) => {
  const tus = e.target.closest('button')
  if (!tus) return
  const alan = aktif.isConnected ? aktif : denklem
  const bas = alan.selectionStart, son = alan.selectionEnd, secili = alan.value.slice(bas, son)
  const tusMetni = tus.dataset.deger
  const parantez = tusMetni === '()' || tusMetni === '√'
  const ek = parantez ? (tusMetni === '√' ? '√(' : '(') + secili + ')' : tusMetni
  if (alan.value.length - secili.length + ek.length > alan.maxLength) return
  alan.setRangeText(ek, bas, son, 'end')
  if (parantez && !secili) alan.setSelectionRange(bas + ek.length - 1, bas + ek.length - 1)
  alan.focus()
  alan.dispatchEvent(new Event('input', { bubbles: true }))
})
const degerYaz = (x) => Number.isNaN(+x) || !Number.isFinite(+x) && typeof x === 'number'
  ? 'tanımsız' : typeof x === 'number' ? String(+x.toPrecision(10)) : String(x)
function finalGoster(son, ilk) {
  const kutu = el('final')
  kutu.hidden = !son?.final
  if (!son?.final) return
  const { durum, kesin, guven, sonra } = son.final
  kutu.replaceChildren(oge('strong', sonEtiket[durum] + (kesin ? '' : ' · Sayısal tahmin, güven ' + guven)))
  const kontroller = dogrula(ilk, sonra)
  if (kontroller.length) {
    const ul = oge('ul')
    for (const k of kontroller) {
      ul.append(oge('li', ilk.degisken + ' = ' + k.kok + ' için ilk denklemde sol taraf ' + degerYaz(k.sol) +
        ', sağ taraf ' + degerYaz(k.sag) + ' · ' + (k.esit ? 'eşit' : 'eşit değil')))
    }
    kutu.append(ul)
  }
}
function denetimiGoster(say = false) {
  denetim = denetle(denklem.value, metinler())
  const ozet = el('ozet')
  if (denetim.problemHatasi) {
    denklem.setAttribute('aria-invalid', 'true')
    ozet.textContent = 'Başlangıç denklemi · ' + denetim.problemHatasi
    return denetim
  }
  denklem.removeAttribute('aria-invalid')
  const dolu = denetim.adimlar.filter(a => a.durum !== 'bos')
  const ilkHata = dolu.find(hataMi)
  for (const a of denetim.adimlar) {
    const li = liste.children[a.sira - 1]
    const durum = li.querySelector('.durum')
    durum.dataset.durum = a.durum
    const yaklasikEtiket = {
      denk: '≈ Muhtemelen denk', 'denk-degil': '≈ Muhtemelen denk değil',
      'cozum-kaybi': '≈ Olası çözüm kaybı', 'fazla-kok': '≈ Olası fazla kök'
    }
    const etiketMetni = a.guven ? yaklasikEtiket[a.durum] ?? etiket[a.durum] : etiket[a.durum]
    const tahmin = a.guven ? ' · Sayısal örnekleme, güven ' + a.guven : ''
    durum.textContent = (etiketMetni ?? '') + tahmin + (a.mesaj ? ' · ' + a.mesaj : '')
    if (a.durum === 'sozdizimi') li.querySelector('input').setAttribute('aria-invalid', 'true')
  }
  ozet.textContent = ilkHata ? 'İlk sorun ' + ilkHata.sira + '. adımda.'
    : !dolu.length ? 'Denetlemek için bir çözüm adımı yaz.'
      : dolu.some(a => a.durum === 'belirlenemedi') ? 'Bazı adımların denkliği belirlenemedi.'
        : dolu.some(a => a.guven) ? 'Adımlar muhtemelen denk · Sayısal tahmin.'
          : 'Yazdığın ' + dolu.length + ' adım denk.'
  const son = dolu.at(-1)
  finalGoster(son, denetim.ilk)
  ipucu = ilkHata && { adim: ilkHata, tur: hataTespit(ilkHata) }
  ipucuSeviyesi = 0
  ogretmenKartiniKapat()
  el('ogretmen').hidden = !ipucu
  el('ipucu').hidden = !ipucu
  el('ipucu-metin').replaceChildren()
  el('ipucu-tus').hidden = false
  el('ipucu-tus').textContent = 'İşlem ipucunu göster'
  if (say) ilerlemeIsle(son, ilkHata, ipucu?.tur)
  return denetim
}
el('cozum').addEventListener('submit', (e) => {
  e.preventDefault()
  for (const alan of [denklem, ...satirlar()]) zinciriDagit(alan)
  denetimiGoster(true)
})
el('ipucu-tus').addEventListener('click', () => {
  const { adim, tur } = ipucu
  const kutu = el('ipucu-metin')
  if (!ipucuSeviyesi) {
    ipucuSeviyesi++
    kutu.append(oge('p', tur ? tur.ad + ' olabilir. ' + tur.ipucu
      : adim.durum === 'sozdizimi' ? 'İşaretleri ve açık parantezleri yeniden oku. ' + adim.mesaj
        : 'Bu adımda çözüm kümesi ' + kumeYaz(adim.sonra) + ' iken önceki adımda ' + kumeYaz(adim.once) +
          '. İki tarafa aynı işlemi uyguladığını kontrol et.'))
    el('ipucu-tus').textContent = 'Doğru adım örneğini göster'
  } else {
    const ornek = tur?.ornek ?? dogruOrnek(adim.oncekiDenklem) ?? '2(x + 1) = 6'
    kutu.append(oge('p', 'Doğru adım örneği · ' + ornek))
    el('ipucu-tus').hidden = true
  }
})

function ogretmenKartiniKapat() {
  el('soru-ac').setAttribute('aria-expanded', 'false')
  el('soru-karti').hidden = true
  el('soru-metin').textContent = ''
  el('soru-durum').textContent = ''
}
el('soru-ac').addEventListener('click', () => {
  if (!el('soru-karti').hidden) {
    ogretmenKartiniKapat()
    return
  }
  const { adim, tur } = ipucu
  const metin = el('soru-metin')
  metin.textContent = soruKarti({
    problem: denklem.value.trim(), adimlar: metinler(), ilkHata: adim,
    hataTuru: tur ?? etiket[adim.durum].slice(2), ipucu: tur?.ipucu
  })
  el('soru-karti').hidden = false
  el('soru-ac').setAttribute('aria-expanded', 'true')
  metin.focus()
  el('soru-durum').textContent = 'Soru kartı hazır.'
})
el('soru-kopyala').addEventListener('click', async () => {
  const metin = el('soru-metin')
  const icerik = metin.textContent
  const durum = el('soru-durum')
  try {
    await navigator.clipboard.writeText(icerik)
    if (metin.textContent === icerik) durum.textContent = 'Soru kartı kopyalandı.'
  } catch {
    if (metin.textContent !== icerik) return
    metin.focus()
    window.getSelection().selectAllChildren(metin)
    durum.textContent = 'Seçili soru kartını kopyalayabilirsin.'
  }
})
el('soru-yazdir').addEventListener('click', () => {
  document.body.classList.add('soru-yazdir')
  try { window.print() } finally { document.body.classList.remove('soru-yazdir') }
})

function planTemizle() {
  plan = null
  sinavTarihi.removeAttribute('aria-invalid')
  el('plan-durum').textContent = ''
  el('plan-kopya-durum').textContent = ''
  el('plan-gunleri').replaceChildren()
  for (const id of ['plan-gunleri', 'plan-kopyala', 'plan-metin']) el(id).hidden = true
  el('plan-metin').value = ''
}
el('plan-form').addEventListener('change', () => {
  planTemizle()
  if (izin.checked) kaydet()
})
el('plan-form').addEventListener('submit', (e) => {
  e.preventDefault()
  planTemizle()
  const yeniPlan = calismaPlani({ ...planAlanlari(), bugun: new Date(), hataSayilari })
  if (yeniPlan.hata) {
    if (yeniPlan.kalanGun !== 0) sinavTarihi.setAttribute('aria-invalid', 'true')
    el('plan-durum').textContent = yeniPlan.hata
    sinavTarihi.focus()
    return
  }
  plan = yeniPlan
  const gunler = el('plan-gunleri')
  for (const gun of plan.gunler) {
    const tarih = oge('time', gun.tarih)
    tarih.dateTime = gun.tarih
    const satir = oge('li')
    satir.append(tarih, ' · ' + gun.alistirma + ' · ' + gun.adet + ' alıştırma')
    if (gun.notlar.length) satir.append(oge('p', gun.notlar.join(' ')))
    gunler.append(satir)
  }
  gunler.hidden = false
  el('plan-kopyala').hidden = false
  el('plan-durum').textContent = 'Sınava ' + plan.kalanGun + ' gün kaldı. ' + plan.gunler.length + ' günlük plan hazır.'
    + (plan.kesildi ? ' Plan ilk 14 günü kapsıyor; sonra yeniden oluştur.' : '')
  if (izin.checked) kaydet()
})
el('plan-kopyala').addEventListener('click', async () => {
  const guncel = plan
  const metin = planMarkdown(guncel)
  const durum = el('plan-kopya-durum')
  try {
    await navigator.clipboard.writeText(metin)
    if (plan === guncel) durum.textContent = 'Plan kopyalandı.'
  } catch {
    if (plan !== guncel) return
    const alan = el('plan-metin')
    alan.value = metin
    alan.hidden = false
    alan.focus()
    alan.select()
    durum.textContent = 'Seçili planı kopyalayabilirsin.'
  }
})

for (const [i, ornek] of ornekler.entries()) {
  const secenek = oge('option', ornek.ad)
  secenek.value = i
  el('ornek').append(secenek)
}
el('yukle').addEventListener('click', () => {
  const ornek = ornekler[+el('ornek').value]
  yukle(ornek.denklem, ornek.adimlar, true)
  denetimiGoster()
  denklem.focus()
})
el('uret').addEventListener('click', () => {
  yukle(alistirma(tohum[0]++, el('tur').value))
  satirlar()[0].focus()
})
function paylasilanDenklem() {
  if (!location.hash.startsWith('#denklem=')) return ''
  try { return decodeURIComponent(location.hash.slice('#denklem='.length)).slice(0, 1000) } catch { return '' }
}
el('paylas').addEventListener('click', async () => {
  const kutu = el('paylas-metin')
  if (!denklem.value.trim()) { el('paylas-sonuc').textContent = 'Paylaşmak için bir denklem yaz.'; return }
  const url = new URL(location.href)
  url.hash = 'denklem=' + encodeURIComponent(denklem.value)
  try {
    await navigator.clipboard.writeText(url.href)
    kutu.hidden = true
    el('paylas-sonuc').textContent = 'Bağlantı kopyalandı.'
  } catch {
    kutu.value = url.href
    kutu.hidden = false
    kutu.select()
    el('paylas-sonuc').textContent = 'Seçili bağlantıyı kopyalayabilirsin.'
  }
})
el('claude-ac').addEventListener('click', async () => {
  const d = denetim ?? denetimiGoster()
  const kutu = el('istem')
  const ozet = d.problemHatasi ?? d.adimlar.map(({ sira, durum, guven, mesaj }) => ({ sira, durum, guven, mesaj }))
  const istem = istemOlustur(denklem.value, metinler(), ozet)
  try {
    await navigator.clipboard.writeText(istem)
    kutu.hidden = true
    el('istem-durum').textContent = 'İstem kopyalandı. Claude’a yapıştırabilirsin.'
  } catch {
    kutu.value = istem
    kutu.hidden = false
    kutu.select()
    el('istem-durum').textContent = 'Kopyalama yapılamadı. Seçili istemi kopyalayabilirsin.'
  }
  window.open('https://claude.ai/new', '_blank', 'noopener')
})
el('yanit-oku').addEventListener('click', () => {
  const hedef = el('yanit-sonuc')
  const d = denetim ?? denetimiGoster()
  const ilk = d.adimlar.find(hataMi)?.sira ?? null
  try {
    const v = yanitDogrula(el('yanit').value, denklem.value, metinler(), ilk)
    hedef.replaceChildren()
    if (v.uyari) hedef.append(oge('p', v.uyari))
    if (v.hatali_adim !== null) hedef.append(oge('p', 'Claude’un işaretlediği adım: ' + v.hatali_adim))
    if (v.kavram) hedef.append(oge('p', 'Kavram: ' + v.kavram))
    if (v.geri_bildirim) hedef.append(oge('p', v.geri_bildirim))
    if (v.sorular.length) {
      const ul = oge('ul')
      ul.append(...v.sorular.map(s => oge('li', s)))
      hedef.append(ul)
    }
    if (v.atilan) hedef.append(oge('p', v.atilan + ' öğe, alıntısı öğrenci metninde birebir bulunmadığı için atıldı.'))
  } catch (e) { hedef.textContent = e.message }
})
yukle(paylasilanDenklem())
window.addEventListener('hashchange', () => {
  const problem = paylasilanDenklem()
  if (problem) yukle(problem)
})
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
