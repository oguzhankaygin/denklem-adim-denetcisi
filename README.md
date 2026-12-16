# Adım Adım Denklem Denetçisi

Lise ve üniversite birinci sınıf öğrencileri için bir denklem çözümü denetçisi. Her satırın çözüm kümesini bir önceki satırla karşılaştırır ve ilk hatayı kademeli ipuçlarıyla gösterir. Sonuç satırındaki kökleri başlangıç denklemine yerleştirerek doğrular.

[Tarayıcıda kullan](https://oguzhankaygin.github.io/denklem-adim-denetcisi/)

## Üç kullanım yolu

1. **Çevrimdışı denetim.** Başlangıç denklemini ve çözüm adımlarını ayrı satırlara yaz. **Adımları denetle** düğmesiyle ilk sorunu bul. İşlem ipucunu ve doğru dönüşüm örneğini sırayla aç. Hazır örnekleri yükleyebilir veya yeni bir alıştırma üretebilirsin.
2. **Claude’da aç.** Sayfa soruyu, adımlarını ve yerel denetimi içeren Sokratik bir istemi panoya kopyalar. Açılan Claude sayfasında kendi hesabınla istemi yapıştır. Pano erişimi yoksa seçili metni kendin kopyala.
3. **Claude’un yanıtını yapıştır.** Yanıtı sayfaya geri yapıştırıp doğrula. Araç JSON şemasını, uzunlukları, öğrenci metni alıntılarını ve işaretlenen hata satırını kontrol eder.

## Gizlilik

Yerel denetim için ağ bağlantısı veya hesap gerekmez. Denklemler ve adımlar tarayıcı oturumunda kalır. Paylaşım bağlantısı başlangıç denklemini URL parçasına yazar. Claude’a metin aktarımı, istemi kendin yapıştırdığında gerçekleşir. Alıştırma ve hata sayaçları, sınav tarihi ve günlük süre onay verirsen yerel depolamaya yazılır. **Verilerimi sil** sayaçları ve plan ayarlarını temizler, saklama onayını kaldırır.

## Öğretmen kartı ve sınav planı

Denetim hata bulduğunda **Öğretmenine sor** düğmesi, sorunlu adımı ve öğretmeninle veya bir arkadaşınla konuşabileceğin soruları gösterir. Kartı kopyalayabilir veya yazdırabilirsin. **İlerleme** kartı aynı hata türünü en az üç kez yaptığında seni soru sormaya teşvik eder.

**Sınav planı** için tarihini ve günlük süreni seç. Plan İstanbul takvimine göre bugün başlar, sınav gününü hariç tutar ve ilk 14 çalışma günüyle sınırlıdır. Sık yaptığın hatalara öncelik verir, her üçüncü güne 10 dakika soru zamanı ve son plan gününe hafif tekrar ekler. Planı Markdown olarak kopyalayabilirsin.

## Yerel çalıştırma

```sh
python3 -m http.server -d docs
```

Tarayıcıda `http://localhost:8000` adresini aç. Site ilk başarılı yüklemede çevrimdışı kullanım için önbelleğe alınır.

## Test

Node.js 22 ile:

```sh
npm test
for dosya in docs/*.js docs/lib/*.js; do node --check "$dosya" || exit; done
```

## Sınırlamalar

- Reel sayılarda tek değişken kullanılır. İlk denklemde değişken yoksa varsayılan değişken `x` olur. Belirsiz yazımlarda parantez kullan. Örneğin `1/(2x)` ve `(1/2)x` farklıdır.
- Defterdeki yazımlar da anlaşılır: `x=±3`, `x₁=3, x₂=-3` veya `x1=3, x2=-3`, `Ç.K.={3,-3}`, `x=3 ya da x=-3`, `x=3 veya -3`, satır sonundaki nokta.
- Tek satıra yazılan zincirler (`2x=4 ⇒ x=2`, `=>`, `→`) ve defterden yapıştırılan çok satırlı çözümler ayrı adımlara bölünür. Tuş satırında `±` tuşu da var.
- Çözüm kümesinde ondalık virgülü korumak için kökleri virgül ve boşlukla veya noktalı virgülle ayır. Örnek: `x ∈ {2,5; -3}`.
- Kesin yöntem rasyonel katsayılı doğrusal ve ikinci derece denklemleri kapsar. Rasyonel ifadelerde sadeleştirme özgün payda yasaklarını korur. Daha karmaşık ifadelerde tohumlu sayısal tarama yaklaşık sonuç verir ve bazı kökleri veya tanım kümesindeki boşlukları kaçırabilir.
- Özel hata ipuçları, yaygın dönüşümlerle aynı çözüm kümesini üreten adımları gösterir. Aynı değişiklik birden fazla işlemden kaynaklanabilir.
- Giriş en fazla 40 çözüm satırı ve satır başına 1.000 karakterle sınırlıdır. Sayaçlar aynı oturumdaki tekrarları ve hazır örnekleri saymaz.
- Ana ekran için PNG simgeleri eklendiğinde manifest ve çevrimdışı önbellek bunları kullanır.

## Gerekli bilgiler

Yok.
