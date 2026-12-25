// @vitest-environment node
import { expect, it } from 'vitest'
import { createFactorySamplePreset } from '../data/samplePreset'
import { buildReadingWord, readingParagraphs } from '../utils/readingWord'

it('読み上げ順と担当を復元し、元の週報を変更しない', async () => {
  const doc = createFactorySamplePreset()
  const before = JSON.stringify(doc)
  const paragraphs = readingParagraphs(doc)
  expect(paragraphs.filter(p => p.level === 1)).toHaveLength(7)
  expect(paragraphs.find(p => p.text.includes('主の祈り'))?.text).toContain('担当、一同')
  const text = paragraphs.map(p => p.text).join('\n')
  expect(text).toContain('起立')
  expect(text).toContain('定例役員会。礼拝後')
  expect(text).toContain('3章14節から18節')
  expect(text).not.toContain('〃')
  expect(text).toContain('1474ページ')
  const blob = await buildReadingWord(doc)
  expect(new Uint8Array(await blob.arrayBuffer()).slice(0,2)).toEqual(new Uint8Array([80,75]))
  expect(JSON.stringify(doc)).toBe(before)
})

it('非表示の内容を除き、面をまたぐお知らせを順番に一度ずつ出力する', () => {
  const doc = createFactorySamplePreset()
  doc.page2.personalNews = {enabled:false,items:[{id:'x',text:'SECRET'}]}
  doc.page2.seasonalNotice = {enabled:false,keepNextWeek:false,title:'SECRET',items:[]}
  doc.page4.showSermonMemo = false
  doc.page4.sermonMemoBody = 'SECRET'
  doc.notices = [{...doc.notices[0], page:3, body:'LAST'}, {...doc.notices[1],page:2,body:'FIRST'}]
  const text = readingParagraphs(doc).map(p => p.text).join('\n')
  expect(text).not.toContain('SECRET')
  expect(text.match(/FIRST|LAST/g)).toEqual(['FIRST','LAST'])
})

it('金額のみの追加項目がプレビューと同じ表示位置・順序で読み上げ段落に出力され、削除済み特別献金IDは末尾へフォールバックする', () => {
  const doc = createFactorySamplePreset()
  doc.page3.offerings.specialOfferings = [
    { id: 'sp-easter', label: 'イースター', names: '架空 春子', cumulative: '10,000円' },
    { id: 'sp-xmas', label: 'クリスマス', names: '架空 冬男', cumulative: '20,000円' },
  ]
  doc.page3.offerings.extraAmounts = [
    { id: 'e-1', label: '礼拝後項目', amount: '1,000円' },
    { id: 'e-2', label: '名簿後項目', amount: '2,000円', position: 'afterStandard' },
    { id: 'e-3', label: 'イースター後項目', amount: '3,000円', position: 'afterSpecial:sp-easter' },
    { id: 'e-4', label: 'キャンドルサービス席上献金', amount: '4,000円', position: 'afterSpecial:sp-xmas' },
    { id: 'e-5', label: '末尾項目', amount: '5,000円', position: 'bottom' },
    { id: 'e-6', label: '削除済み参照項目', amount: '6,000円', position: 'afterSpecial:sp-deleted' },
  ]
  const lines = readingParagraphs(doc).map(p => p.text)
  const start = lines.indexOf('先週の献金報告')
  const end = lines.indexOf('先週の集会報告')
  const offeringLines = lines.slice(start + 1, end)
  expect(offeringLines.map(line => line.split('、')[0])).toEqual([
    '礼拝献金',
    '月定献金',
    '礼拝後項目',
    '誕生',
    '受洗',
    '就眠',
    '感謝',
    '指定',
    '名簿後項目',
    'イースター',
    'イースター後項目',
    'クリスマス',
    'キャンドルサービス席上献金',
    '末尾項目',
    '削除済み参照項目',
  ])
})
