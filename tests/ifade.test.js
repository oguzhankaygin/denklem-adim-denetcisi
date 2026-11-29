import test from 'node:test'
import assert from 'node:assert/strict'
import { ayristir, hesapla, Kesir } from '../docs/lib/ifade.js'

const hesap = (metin, x = 3n) => hesapla(ayristir(metin, 'x', false), new Kesir(x))

test('Örtük çarpım ve işlem önceliği', () => {
  assert.equal(String(hesap('3x + 2(x + 1)(x - 2)')), '17')
  assert.equal(String(hesap('2^3^2')), '512')
  assert.equal(String(hesap('-x^2 + (-x)^2')), '0')
  assert.equal(String(hesap('2^-3')), '1/8')
  assert.equal(String(hesap('6/2x')), '9')
  assert.equal(String(hesap('√(16/9) + sqrt(4) + x²')), '37/3')
})

test('Kesir ve ondalık aritmetiği tamdır', () => {
  assert.equal(String(hesap('2,5 + .5 + 1/3 - 0.1')), '97/30')
  assert.equal(String(new Kesir(-12n, -18n)), '2/3')
  assert.equal(String(new Kesir(0n, -18n)), '0')
  assert.equal(String(hesap('0,1 + 0.2 - 0.3')), '0')
  assert.equal(String(hesap('9007199254740993 - 9007199254740992')), '1')
  assert.throws(() => hesap('1/0'), RangeError)
  assert.equal(hesap('sqrt(2)'), Math.sqrt(2))
})

test('Hataların konumu ve Türkçe değişken normalizasyonu', () => {
  assert.throws(() => ayristir('2(x+1=3'), e => e.konum === 5 && /parantezi/.test(e.message))
  assert.throws(() => ayristir('x + @ = 2'), e => e.konum === 4 && /Geçersiz/.test(e.message))
  assert.throws(() => ayristir('x+y=3'), e => e.konum === 2 && /değişken/.test(e.message))
  assert.throws(() => ayristir('x=2 3'), SyntaxError)
  assert.throws(() => ayristir('x='), e => e.konum === 2)
  assert.equal(ayristir('2İ=i+1').degisken, 'i')
  assert.equal(ayristir('2=2').degisken, 'x')
})
