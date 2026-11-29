import test from 'node:test'
import assert from 'node:assert/strict'
import { denetle } from '../docs/lib/denetim.js'
import { hataTespit } from '../docs/lib/hatalar.js'

const ornekler = [
  ['isaret', 'x+3=5', 'x=8', 'x=2'],
  ['dagitma', '2(x+3)=10', '2x+3=10', '2x+6=10'],
  ['bolme', '6x+6=12', 'x+6=2', 'x+1=2'],
  ['kare', '(x+1)^2=4', 'x²+1=4', 'x²+2x+1=4'],
  ['kesir', 'x/2+1/3=1', '(x+1)/6=1', '(3x+2)/6=1'],
  ['sifir', 'x²=x', 'x=1', 'x=0 veya x=1']
]
for (const [id, denklem, yanlis, dogru] of ornekler) {
  test(id + ' kuralı ilgili dönüşümü bulur ve doğru adımı işaretlemez', () => {
    const sonuc = hataTespit(denetle(denklem, [yanlis]).adimlar[0])
    assert.equal(sonuc?.id, id)
    assert.equal(denetle(denklem, [sonuc.ornek]).adimlar[0].durum, 'denk')
    assert.equal(hataTespit(denetle(denklem, [dogru]).adimlar[0]), null)
    assert.equal(hataTespit(denetle(denklem, ['x=137']).adimlar[0]), null)
  })
}
