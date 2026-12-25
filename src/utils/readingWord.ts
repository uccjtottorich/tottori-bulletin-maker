import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import type { BulletinDocument, MeetingItem, MeetingReportItem } from '../types/bulletin'
import { buildOrderOfWorshipRows, hasCommunionOrderItem } from './worshipOrder'
import { formatJapaneseDate, formatMeetingReportCount, formatOfferingAmount } from './textSanitize'
import { formatPsalmPageLabel, formatScripturePageLabel } from './scripturePage'
import { groupExtraAmountsByPosition } from './offeringPositions'

const join = (...parts: (string | undefined)[]) => parts.map(s => s?.trim()).filter(Boolean).join('。')
const field = (name: string, value: string) => value.trim() ? name + '、' + value.trim() : ''
const role = (s: string) => s.trim().replace(/^(一|牧|当)　+(同|師|番)$/u, '$1$2')
const page = (s: string) => s.replace(/ *p\.(\d+)/i, '、$1ページ')
const clock = (s: string) => s.replace(/(\d{1,2})[:：](\d\d)/g, '$1時$2分').replace(/時00分/g,'時')
const date = (s: string) => s.replace(/[（(]([日月火水木金土])[）)]/g, '、$1曜日')

function scripture(s: string) {
  return s.replace(/^(.*?)([0-9０-９]+)[：:]([0-9０-９]+)(?:[〜～]([0-9０-９]+))?$/,
    (_, book, chapter, start, end) => book + chapter + '章' + start + '節' + (end ? 'から' + end + '節' : ''))
}

function meetings(rows: (MeetingItem | MeetingReportItem)[]) {
  let last = ''
  let lastDetail = ''
  return rows.map(row => {
    const raw = row.dateText.trim()
    const repeat = row.sameAsAbove || raw === '〃'
    const day = repeat ? last || (raw === '〃' ? '' : raw) : raw
    const value = ('count' in row ? row.count : row.time).trim()
    const detail = value === '〃' ? lastDetail :
      'count' in row ? formatMeetingReportCount(value) : clock(value)
    if (detail) lastDetail = detail
    if (day) last = day
    if (!join(row.title, detail) && repeat) return ''
    return join(date(day), row.title, detail)
  })
}

export function readingParagraphs(doc: BulletinDocument) {
  const { page1: a, page2: b, page3: c, page4: d, churchHeader: h } = doc
  const out: {text: string, level: number}[] = []
  function add(text: string, level = 0) {
    for (const line of text.split(/\r\n?|\n/)) {
      const clean = line.replace(/\p{Cc}/gu, ' ').trim()
      if (clean) out.push({text: clean, level})
    }
  }
  let number = 0
  function section(title: string, groups: [string, string[]][]) {
    const visible = groups.filter(([, lines]) => lines.some(s => s.trim()))
    if (!visible.length) return
    add(++number + '．' + title, 1)
    for (const [label, lines] of visible) {
      add(label, 2)
      lines.forEach(line => add(line))
    }
  }
  add(join(h.denomination, h.churchName, '主日週報 第' + doc.issueNumber + '号'), 3)
  add(join(formatJapaneseDate(doc.date), a.serviceTitle, clock(a.startTime)))
  add(join(field('説教', a.preacher), field('司式', a.presider), field('奏楽', a.organist)))
  add(field('当番', a.duties))
  if (hasCommunionOrderItem(a)) add(field('配餐', a.communionServers))

  let previous = ''
  const orders: string[] = []
  for (const r of buildOrderOfWorshipRows(a)) {
    const label = r.label.trim().replace(/　/g,'')
    const leader = role(r.leader) === '〃' ? previous : role(r.leader)
    if (leader) previous = leader
    const text = join(label, label === '聖書' ? scripture(r.content) : r.content, page(r.pageLabel), field('担当', leader), r.subLine)
    if (text) orders.push((orders.length + 1) + '．' + (r.stand ? '起立。' : '') + text)
  }
  section('主日礼拝順序', [['', [...orders, a.bottomNote.replaceAll('「◎」マーク', '「起立」の表示')]]])
  section('集会案内', [['今週の集会', meetings(b.thisWeekMeetings)], ['次週の集会', meetings(b.nextWeekMeetings)]])
  const seasonal = b.seasonalNotice
  const notices = [2,3].flatMap(n => doc.notices.filter(x => x.page === n)
    .map(x => join(x.tag, x.title, x.body)))
  section('教会からのお知らせ', [
    ['', seasonal?.enabled ? [seasonal.title, ...seasonal.items.map(i => i.text)] : []],
    ['', notices],
    ['個人消息', b.personalNews?.enabled ? b.personalNews.items.map(i => i.text) : []],
    ['報告', [b.reports]],
  ])
  const o = c.offerings
  const specialOfferings = o.specialOfferings ?? []
  const groupedExtras = groupExtraAmountsByPosition(
    o.extraAmounts,
    specialOfferings,
  )
  const formatExtraAmountLine = (x: { label: string; amount: string }) =>
    field(x.label.trim() || '特別献金', formatOfferingAmount(x.amount))
  const anniversaries = (['birth','baptism','memorial'] as const).flatMap((key,i) =>
    c.anniversaries[key].map(x => field(['誕生','受洗','就眠'][i], join(x.day,x.names))))
  section('記念日・献金・集会報告', [
    ['教会員記念日', anniversaries],
    ['先週の献金報告', [
      field('礼拝献金', formatOfferingAmount(o.worshipAmount)), field('月定献金', formatOfferingAmount(o.monthlyAmount)),
      ...groupedExtras.afterHeader.map(formatExtraAmountLine),
      field('誕生', o.birth), field('受洗', o.baptism), field('結婚', o.marriage),
      field('就眠', o.memorial), field('感謝', o.thanksgiving), field('指定', o.designated),
      ...groupedExtras.afterStandard.map(formatExtraAmountLine),
      ...specialOfferings.flatMap(x => [
        field(x.label.trim() || '特別献金', join(x.names,field('累計',formatOfferingAmount(x.cumulative)))),
        ...(groupedExtras.afterSpecialById.get(x.id) ?? []).map(formatExtraAmountLine),
      ]),
      ...groupedExtras.bottom.map(formatExtraAmountLine),
    ]],
    ['先週の集会報告', meetings(c.meetingReports)],
  ])
  if (d.showSermonMemo !== false) section(d.sermonMemoHeading.trim() || '説教メモ', [['',[d.sermonMemoBody]]])
  const n = d.nextWeek
  section('次週礼拝予告', [['', [
    join(date(n.dateLabel), n.serviceTitle, clock(n.startTime)), field('説教題', n.sermonTitle),
    field('聖書', join(scripture(n.scripture),page(formatScripturePageLabel(n.scriptureTestament,n.scripturePage)))),
    field('招詞', n.callToWorship), field('讃美歌', n.hymns),
    field('交読詩編',join(n.responsivePsalm,page(formatPsalmPageLabel(n.responsivePsalmPage)))),
    join(field('説教',n.preacher),field('司式',n.presider),field('奏楽',n.organist)), field('当番',n.duties),
  ]]])
  section('礼拝のために・教会案内', [
    ['礼拝のために',d.forWorship], ['信仰生活のために',[d.forFaithLife]],
    ['定例集会',d.regularMeetings.map(x => join(x.name,x.day,clock(x.time)))],
    ['教会情報',[h.denomination,h.churchName,h.founded,h.pastors,h.address,h.contact,h.homepage]],
  ])
  return out
}

export function buildReadingWord(doc: BulletinDocument) {
  const language = {value:'ja-JP', eastAsia:'ja-JP'}
  const headings = [undefined, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.TITLE]
  const children = readingParagraphs(doc).map(({text,level}) => new Paragraph({
    heading: headings[level], keepNext: !!level, widowControl: true,
    spacing: {before: level ? 140 : 0, after: level ? 80 : 40, line: 264},
    children: [new TextRun({text, language, font:'Meiryo', size:[28,36,32,40][level],
      bold: !!level, color: level ? '263759' : '151515'})],
  }))
  return Packer.toBlob(new Document({
    creator:'鳥取教会 週報エディター',
    styles:{default:{document:{run:{language}}}},
    sections: [{
      properties: {
        page: {
          // A4, 15 mm vertical and 16 mm horizontal margins (twips).
          size: {width: 11906, height: 16838},
          margin: {top: 850, bottom: 850, left: 907, right: 907},
        },
      },
      children,
    }],
  }))
}

export async function downloadReadingWord(doc: BulletinDocument) {
  const url = URL.createObjectURL(await buildReadingWord(doc))
  const link = document.createElement('a')
  link.href = url
  link.download = '主日週報_' + doc.date + '_読み上げ用.docx'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

