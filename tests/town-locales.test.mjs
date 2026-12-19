// node --test tests/town-locales.test.mjs
// Review the 0.8 supplements, never a player's selected settings.
import test from 'node:test'
import assert from 'node:assert/strict'
import town from '../localization/town.json' with {type:'json'}
import overview from '../localization/overview.json' with {type:'json'}
import story from '../localization/town-story.json' with {type:'json'}
import central from '../localization/town-story-central.json' with {type:'json'}
import extra from '../localization/town-story-extra.json' with {type:'json'}

const languages = 'zh-Hans zh-Hant en ja ko fr de es pt it ru ar vi th id uk pl cs nl sv tr'.split(' ').sort()
const placeholders = text => text.match(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g)?.sort() ?? []

test('剧情补充 · 20 份译文均覆盖同一批原句和案号，三组无重复语种',()=>{
  const keys=Object.keys(story.en).sort()
  assert.equal(keys.length,61)
  assert.deepEqual([story,central,extra].flatMap(Object.keys).sort(),languages.filter(x=>x!=='zh-Hans'))
  for(const [lang,pack] of Object.entries({...story,...central,...extra})){
    assert.deepEqual(Object.keys(pack).sort(),keys,lang)
    for(const key of keys){
      const value=pack[key]
      assert.ok(value.trim()&&!value.includes('�'),lang+' '+key)
      assert.deepEqual(placeholders(value),placeholders(key),lang+' '+key)
      if(key.includes('E-317'))assert.match(value,/E-317/,lang)
    }
  }
})

for (const [file, table] of Object.entries({town, overview})) {
  const source = table['zh-Hans']
  const keys = Object.keys(source).sort()
  test(file + ' · 21 语 × ' + keys.length + ' 条，键名、字段、占位符和语种回退', () => {
    assert.deepEqual(Object.keys(table).sort(), languages)
    for (const code of languages) {
      const pack = table[code]
      assert.deepEqual(Object.keys(pack).sort(), keys, code + ' keys')
      for (const key of keys) {
        const value = pack[key]
        const label = code + '/' + key
        assert.equal(typeof value, 'string', label)
        assert.ok(value.trim(), label)
        assert.doesNotMatch(value, /[\u0000-\u001f\uFFFD]/u, label)
        assert.deepEqual(placeholders(value), placeholders(source[key]), label)
        assert.doesNotMatch(value.replace(/\{\w+\}/g, ''), /[{}]/u, label)
        if (!['zh-Hans','zh-Hant','ja'].includes(code)) assert.doesNotMatch(value, /\p{Script=Han}/u, label)
      }
    }
  })
}

test('关键时间、暂停和地图快捷键不随翻译改变', () => {
  for (const code of languages) {
    assert.match(town[code].clock, /P/u, code)
    assert.match(town[code].paused, /P/u, code)
    assert.match(town[code].seal, /09:41/u, code)
    // Arabic uses the dual form of “minute” without a separate numeral.
    assert.match(town[code].ink, code === 'ar' ? /دقيقتان/u : /2/u, code)
    assert.match(overview[code].map_hint, /1[～–-]7/u, code)
    assert.deepEqual(placeholders(town[code].cost), ['{n}'])
    assert.deepEqual(placeholders(town[code].dispatch), ['{time}'])
  }
})
