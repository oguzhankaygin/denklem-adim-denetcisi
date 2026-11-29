export class Kesir {
  constructor(n, d = 1n) {
    if (!d) throw new RangeError('Sıfıra bölme')
    let a = n, b = d
    while (b) [a, b] = [b, a % b]
    const g = (a < 0n) === (d < 0n) ? a : -a
    this.n = n / g
    this.d = d / g
  }
  static oku(s) {
    const [a, b = ''] = s.replace(',', '.').split('.')
    return new Kesir(BigInt(a + b), 10n ** BigInt(b.length))
  }
  add(b) { return new Kesir(this.n * b.d + b.n * this.d, this.d * b.d) }
  sub(b) { return this.add(b.neg()) }
  neg() { return new Kesir(-this.n, this.d) }
  mul(b) { return new Kesir(this.n * b.n, this.d * b.d) }
  div(b) { return new Kesir(this.n * b.d, this.d * b.n) }
  pow(n) { return n < 0n ? new Kesir(this.d ** -n, this.n ** -n) : new Kesir(this.n ** n, this.d ** n) }
  valueOf() {
    const digits = this.n.toString()
    const denominator = this.d.toString()
    const sign = this.n < 0n ? -1 : 1
    const numerator = digits.replace('-', '')
    return sign * (Number(numerator.slice(0, 16)) / Number(denominator.slice(0, 16))) *
      10 ** (Math.max(0, numerator.length - 16) - Math.max(0, denominator.length - 16))
  }
  toString() { return this.d === 1n ? String(this.n) : this.n + '/' + this.d }
}
export const sayi = (n) => ({ op: 'sayi', deger: new Kesir(BigInt(n)) })
export const ikili = (op, a, b) => ({ op, a, b })
export function hata(mesaj, konum) {
  return Object.assign(new SyntaxError(mesaj + ' (konum ' + (konum + 1) + ')'), { konum })
}
export function tokenize(metin) {
  if (metin.length > 1000) throw hata('Satır en fazla 1.000 karakter olabilir', 1000)
  const tokens = []
  const desen = /\s+|\d+(?:[.,]\d+)?|[.,]\d+|sqrt(?!\p{L})|[\p{L}]|[+\-−*/·×÷^²√()=]|./guy
  const lower = metin.toLocaleLowerCase('tr')
  for (const es of lower.matchAll(desen)) {
    const [s] = es
    if (/^\s/.test(s)) continue
    const tur = /^[\d.,]/.test(s) && /\d/.test(s) ? 'sayi'
      : s === 'sqrt' || s === '√' ? 'kok'
        : /^\p{L}$/u.test(s) ? 'harf'
          : ({ '−': '-', '·': '*', '×': '*', '÷': '/' }[s] ?? s)
    if (!['sayi', 'kok', 'harf', '+', '-', '*', '/', '^', '²', '(', ')', '='].includes(tur)) {
      throw hata('Geçersiz karakter: ' + s, es.index)
    }
    tokens.push({ tur, s, i: es.index })
  }
  tokens.push({ tur: 'son', i: metin.length })
  return tokens
}
export function ayristir(metin, degisken, denklem = true) {
  const tokens = tokenize(metin)
  let i = 0
  const bak = () => tokens[i]
  function al(tur, mesaj) {
    if (bak().tur !== tur) throw hata(mesaj, bak().i)
    return tokens[i++]
  }
  function ifade(min = 0, derinlik = 0) {
    const t = tokens[i++]
    if (derinlik > 80) throw hata('İfade çok iç içe', t.i)
    const oku = (p) => ifade(p, derinlik + 1)
    let a
    if (t.tur === 'sayi') a = { op: 'sayi', deger: Kesir.oku(t.s) }
    else if (t.tur === 'harf') {
      degisken ??= t.s
      if (t.s !== degisken) throw hata('Beklenen değişken ' + degisken, t.i)
      a = { op: 'x' }
    } else if (t.tur === '(') {
      a = oku(0)
      al(')', 'Kapanış parantezi bekleniyor')
    } else if (t.tur === 'kok' && t.s === 'sqrt') {
      al('(', 'sqrt için açılış parantezi bekleniyor')
      a = { op: 'kok', a: oku(0) }
      al(')', 'Kapanış parantezi bekleniyor')
    } else if (t.tur === 'kok' || t.tur === '-') {
      a = { op: t.tur === '-' ? 'neg' : 'kok', a: oku(25) }
    } else if (t.tur === '+') a = oku(25)
    else throw hata('Sayı, değişken veya parantez bekleniyor', t.i)
    while (true) {
      const { tur } = bak()
      if (tur === '²' && min <= 40) {
        i++
        a = ikili('^', a, sayi(2))
        continue
      }
      const ortuk = ['harf', '(', 'kok'].includes(tur) ||
        (tur === 'sayi' && tokens[i - 1]?.tur === ')')
      const op = ortuk ? '*' : tur
      const p = { '+': 10, '-': 10, '*': 20, '/': 20, '^': 30 }[op]
      if (p === undefined || p < min) break
      if (!ortuk) i++
      a = ikili(op, a, oku(op === '^' ? p : p + 1))
    }
    return a
  }
  const sol = ifade()
  if (!denklem) {
    al('son', 'İfade sonunda beklenmeyen öğe')
    return sol
  }
  al('=', 'Eşittir işareti bekleniyor')
  const sag = ifade()
  al('son', 'Denklem sonunda beklenmeyen öğe')
  return { sol, sag, degisken: degisken ?? 'x' }
}
export function karekok(n) {
  if (n < 0n) return null
  if (n < 2n) return n
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2))
  while (true) {
    const y = (x + n / x) / 2n
    if (y >= x) return x * x === n ? x : null
    x = y
  }
}
export function hesapla({ op, a, b, deger }, x = NaN) {
  if (op === 'sayi') return deger
  if (op === 'x') return x
  const l = hesapla(a, x)
  if (op === 'neg') return l instanceof Kesir ? l.neg() : -l
  if (op === 'kok') {
    if (l instanceof Kesir) {
      const n = karekok(l.n), d = karekok(l.d)
      if (n !== null && d !== null) return new Kesir(n, d)
    }
    return Math.sqrt(+l)
  }
  const r = hesapla(b, x)
  if (l instanceof Kesir && r instanceof Kesir) {
    if (op === '^' && r.d === 1n && r.n >= -64n && r.n <= 64n &&
        (l.n.toString().length + l.d.toString().length) * Number(r.n < 0n ? -r.n : r.n) <= 4096) return l.pow(r.n)
    const metot = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div' }[op]
    if (metot) return l[metot](r)
  }
  if (!Number.isFinite(+l) || !Number.isFinite(+r) || (op === '/' && +r === 0)) return NaN
  return { '+': () => +l + +r, '-': () => l - r, '*': () => l * r, '/': () => l / r, '^': () => l ** r }[op]()
}
export function yaz(ast, x = 'x', min = 0) {
  const { op, a, b, deger } = ast
  if (op === 'sayi') {
    const metin = String(deger)
    return (deger.n < 0n && min >= 25) || (deger.d !== 1n && min > 20) ? '(' + metin + ')' : metin
  }
  if (op === 'x') return x
  if (op === 'kok') return '√(' + yaz(a, x) + ')'
  const p = { '+': 10, '-': 10, '*': 20, '/': 20, '^': 30, neg: 25 }[op]
  const metin = op === 'neg' ? '-' + yaz(a, x, p)
    : yaz(a, x, p + (op === '^' ? 1 : 0)) + ' ' + (op === '*' ? '·' : op) + ' ' + yaz(b, x, p + (op === '^' ? 0 : 1))
  return p < min ? '(' + metin + ')' : metin
}
