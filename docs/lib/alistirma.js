export function prng(tohum) {
  let s = tohum >>> 0
  return () => {
    s = (s + 0x6D2B79F5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const terim = (n) => n < 0 ? ' - ' + -n : ' + ' + n
export function alistirma(tohum, tur = 'parantez') {
  const rng = prng(tohum)
  const tam = (min, max) => min + Math.floor(rng() * (max - min + 1))
  const a = tam(2, 8), b = tam(1, 9), kok = tam(-9, 9)
  if (tur === 'kesir') return '(x' + terim(b) + ')/' + a + ' = ' + (kok + b) + '/' + a
  if (tur === 'kare') {
    const ikinci = kok + tam(1, 7)
    return 'x²' + terim(-(kok + ikinci)) + 'x' + terim(kok * ikinci) + ' = 0'
  }
  return a + '(x' + terim(-b) + ') = x' + terim((a - 1) * kok - a * b)
}
export const ornekler = [
  { ad: 'Parantez açma', denklem: '3(x - 2) + 4 = 2x + 7', adimlar: ['3x - 6 + 4 = 2x + 7', '3x - 2 = 2x + 7', 'x = 9'] },
  { ad: 'Ondalık katsayı', denklem: '2,5x + 1 = 6', adimlar: ['2.5x = 5', 'x = 2'] },
  { ad: 'Kesirli denklem', denklem: '(x + 1)/3 = 2', adimlar: ['x + 1 = 6', 'x = 5'] },
  { ad: 'İki kök', denklem: 'x² + x - 6 = 0', adimlar: ['(x - 2)(x + 3) = 0', 'x = 2 veya x = -3'] },
  { ad: 'Paydada değişken', denklem: '(x² - 4)/(x - 2) = 0', adimlar: ['x + 2 = 0', 'x = -2'] },
  { ad: 'Hatalı dönüşüm', denklem: '2(x + 3) = 10', adimlar: ['2x + 3 = 10', '2x = 7', 'x = 3,5'] }
]
