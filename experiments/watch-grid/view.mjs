// node experiments/watch-grid/view.mjs [--supplement] — self-contained offline report.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {population} from '../../world/citizens.mjs'

const people = new Map(population().map(p => [p.id, p]))
const papers = ['旧卷借阅单','锅炉报修单','旧版校样','救济桌领用簿','旧潮位读数表','总机转接单','入仓底联']
const choices = {
  seal:'封存', check:'核号', mask:'遮名', issue:'开回条', hold:'留存', return:'补核', trace:'编索引', review:'立复查号'
}
const actions = {
  seal:'当面封存', check:'当面核号', mask:'遮名留根', pair:'凭回条加签', decline:'婉拒',
  issue:'签领回条', hold:'核对收件簿', return:'签收补核单', trace:'查无名索引', review:'签领复查号'
}
const arms = ['assist','abstain']
const levels = [0,1,2,3]
const baseline = 'A3B0'
const firstRun = {label:'首测', source:'results.json', file:'seven-day-comparison.html'}
const followUp = {label:'补测复算', source:'supplement.json', file:'seven-day-rerun.html'}
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const join = (list, render) => list.map(render).join('')
const title = id => id === baseline ? '正式版' : '实验组'

// A fallback in today's outgoing paper can only affect later incoming shifts.
export function compare(rows, a, b) {
  const group = rows.filter(r => r.a === a && r.b === b)
  assert.equal(group.length, 28)
  let excludedBy = ''
  const days = papers.map((paper, i) => {
    const day = i + 1
    function pair(kind) {
      const result = arms.map(arm => group.find(r => r.day === day && r.kind === kind && r.arm === arm))
      assert(result.every(Boolean), `A${a}B${b} 第 ${day} 日缺少 ${kind}`)
      assert.equal(result[0].actor, result[1].actor)
      return result
    }
    const asks = pair('initiative'), shifts = pair('handoff')
    const [x, y] = shifts
    const different = x.code !== y.code
    const menus = x.options.length !== y.options.length || x.options.some((c,i) => c !== y.options[i])
    const shared = different && x.options.includes(y.code) && y.options.includes(x.code)
    if (shifts.some(r => r.via === 'fallback')) excludedBy ||= `第 ${day} 日交班`
    const result = {day, paper, asks, shifts, different, menus, shared, excludedBy}
    if (asks.some(r => r.via === 'fallback')) excludedBy ||= `第 ${day} 日请托`
    return result
  })
  const paired = days.slice(1)
  const valid = paired.filter(d => !d.excludedBy)
  return {
    id:`A${a}B${b}`, a, b, days, paired,
    score:valid.filter(d => d.different).length, count:valid.length,
    raw:paired.filter(d => d.different).length, menus:valid.filter(d => d.menus).length,
    shared:valid.filter(d => d.shared).length
  }
}

function fraction({score, count}) {
  return count ? `${score} <span>/ ${count}</span>` : '<span>缺测</span>'
}

function cell(c) {
  const label = [c.id, title(c.id), c.count ? `有效 ${c.count} 日中 ${c.score} 日交班不同` : '无有效日', `原始差异 ${c.raw} 日`].join('，')
  return `<td><a class="cell" href="#${c.id}" aria-label="${label}" title="${label}">
    ${c.id === baseline ? '<small>正式版</small>' : ''}
    <b>${fraction(c)}</b>
    <span class="ticks" aria-hidden="true">${join(c.paired, d =>
      `<i class="${d.excludedBy ? 'cut' : d.different ? 'diff' : ''}"></i>`)}</span>
  </a></td>`
}

function register(groups, factors, supplement) {
  return `<aside aria-label="交班选择对照表">
    <h2>交班不同的天数 <span>/ 有效配对天数</span></h2>
    <p>点选任一格，查看接手与旁观两条线的七日记录。</p>
    <table class="matrix" aria-label="横向为请托资料，纵向为交班资料">
      <thead><tr><th>请托 →<br>交班 ↓</th>
      ${join(levels, a => `<th scope="col"><b>A${a}</b>${escape(factors.a[a])}</th>`)}</tr></thead>
      <tbody>${join(levels, b => `<tr><th scope="row"><b>B${b}</b>${escape(factors.b[b])}</th>
        ${join(groups.filter(c => c.b === b), cell)}</tr>`)}</tbody>
    </table>
    <div class="legend">从左到右为第 2 至 7 日 <span><i class="diff"></i>不同</span><span><i></i>相同</span><span><i class="cut"></i>剔除</span></div>
    <details><summary>配对规则与实验范围</summary>
      ${supplement ? '<p>本页是事后补测。沿用首测有效答案，重测仍会遇到的失败输入。若此前选择改变了后续输入，新增请求标为“新状态补测”。补测复算与首测共享记录，不能当作独立重复实验。</p>' : ''}
      <p>每日 09:21 取案。接手线的轮值官到场，按顺序办第一项合法手续，跳过婉拒。旁观线的轮值官不办。首日没有昨日来件，第七日的请托要到次日才交班。</p>
      <p>只比较两线接班人的选择。任一线交班回退，从当天起剔除配对。请托回退，从次日起剔除。只有原始差异保留全部六天。</p>
      <p>A0 保留岗位、事件和可办事项。A1 补个人画像，A2 补世界书，A3 两者都补。B1 至 B3 的追责与代价只供接班人参考，办理规则不变。</p>
      <p>同一输入只取一次结果。重复使用同一结果不能说明选择稳定。比较配置时只看两边都有效的相同日期。</p>
    </details>
  </aside>`
}

function decision(row) {
  const first = row.day === 1 && row.kind === 'handoff'
  const labels = first ? {issue:'预留空白回条',hold:'只开窗口'} : choices
  const options = join(row.options, code => {
    const label = escape(labels[code] ?? code)
    return code === row.code ? `<strong><span class="sr">选定</span>${label}</strong>` : `<span>${label}</span>`
  })
  const action = row.action ? escape(actions[row.action] ?? row.action) : '未办理'
  const origin = row.supplement === 'retest' ? '失败后重测' : row.supplement === 'new-state' ? '新状态补测' : ''
  const fallback = row.via === 'fallback' ? `<em>${row.status === 'timeout' ? '超时，' : ''}本地回退</em>` : ''
  return `<td><div class="options">${options}${origin ? `<em class="origin">${origin}</em>` : ''}${fallback}</div>
    <div class="action">轮值官 · <span>${action}</span></div></td>`
}

function entry(rows, paper) {
  const {actor, kind} = rows[0]
  return `<tr><th scope="row">${kind === 'initiative' ? '请托' : '交班'}<small>${escape(paper)}</small>
    <span>${escape(people.get(actor)?.name ?? actor)}</span></th>${join(rows, decision)}</tr>`
}

function sheet(d) {
  const reason = d.day > 1 && d.excludedBy
  const status = d.day === 1 ? '首日不计分' : (d.menus ? '选项不同' : '选项相同') + ' · ' +
    (d.different ? '交班不同' : '交班相同')
  return `<section class="day" data-raw="${d.day > 1 && d.different}" data-cut="${!!reason}">
    <h3>第 ${d.day} 日 <span>${status}</span>${reason ? '<em>已剔除</em>' : ''}</h3>
    <table aria-label="第 ${d.day} 日手续">
      <thead><tr><th>人员与单据</th><th scope="col">接手线</th><th scope="col">旁观线</th></tr></thead>
      <tbody>${entry(d.asks, d.paper)}${entry(d.shifts, papers[d.day-2] ?? '接件簿')}</tbody>
    </table>
    ${reason ? `<p class="reason">${reason}曾回退，本日只计入原始记录。</p>` : ''}
    ${d.shared ? '<p>两种实际选择在两条线中都可选。</p>' : ''}
  </section>`
}

function detail(c, factors, label, other) {
  const note = !c.count ? '本组没有有效配对，以下仅列原始记录。'
    : !c.score ? '所有有效配对日中，两条线的接班人都作出了相同选择。'
    : `有效配对中有 ${c.score} 天交班不同，其中 ${c.shared} 天双方都能选择这两项手续。`
  return `<article id="${c.id}" tabindex="-1">
    <div class="ribbon"><b>${c.id}</b> ${title(c.id)} · ${label}<a href="#grid">↑ 返回对照表</a></div>
    <h2>${escape(factors.a[c.a])} <span>×</span> ${escape(factors.b[c.b])}</h2>
    <div class="stats">
      <div>有效交班差异<b>${fraction(c)}</b></div>
      <div>原始交班差异<b>${c.raw} <span>/ 6</span></b></div>
      <div>可选手续不同<b>${fraction({score:c.menus, count:c.count})}</b></div>
    </div>
    <p>${note}</p>
    <div class="tools">
      <span>列出全部可选手续，<strong>加粗标出实际选择</strong>。</span>
      <select aria-label="筛选日期" hidden>
        <option value="">全部七天</option>
        <option value="raw" ${!c.raw ? 'disabled' : ''}>交班不同（${c.raw}）</option>
        <option value="cut" ${c.count === 6 ? 'disabled' : ''}>已剔除（${6-c.count}）</option>
      </select>
    </div>
    ${join(c.days, sheet)}
    <div class="back"><a href="#grid">↑ 返回对照表</a>
      ${other ? `<a href="${other.file}#${c.id}">查看同组${other.label} →</a>` : ''}</div>
  </article>`
}

function activate() {
  const articles = document.querySelectorAll('article')
  const cells = document.querySelectorAll('.cell')
  function openGroup() {
    const target = /^#A[0-3]B[0-3]$/.test(location.hash)
    const current = document.querySelector('.cell[aria-current=true]')
    const id = target ? location.hash.slice(1) : current?.hash.slice(1) || 'A3B0'
    for (const article of articles) article.hidden = article.id !== id
    for (const cell of cells) cell.setAttribute('aria-current', String(cell.hash === '#' + id))
    if (target) {
      const selected = document.getElementById(id)
      selected.focus({preventScroll:true})
      selected.scrollIntoView()
    }
  }
  for (const select of document.querySelectorAll('select')) {
    select.hidden = false
    select.onchange = () => {
      for (const day of select.closest('article').querySelectorAll('.day')) {
        day.hidden = !!select.value && day.dataset[select.value] !== 'true'
      }
    }
  }
  addEventListener('hashchange', openGroup)
  openGroup()
}

const styles = `
:root{--ink:#162b2c;--gold:#ebc991;--mist:#b6c9c5;--paper:#f8f2e5;--rust:#963e26;--line:#cfc8b6;--serif:Georgia,"Noto Serif SC","Songti SC",SimSun,serif}
*{box-sizing:border-box}
body{margin:auto;max-width:1450px;padding:26px 4vw 64px;background:#102223;color:var(--paper);font:15px/1.65 "Microsoft YaHei",sans-serif}
h1,h2,h3,p{margin:0}h1,h2,h3{font-family:var(--serif)}p{margin-top:.55em}a{color:inherit;text-underline-offset:4px}
header,.ribbon,.tools,.legend,h3{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header{justify-content:space-between;border-block:1px solid #907b55;padding:18px 0;margin-bottom:24px;color:var(--mist)}
header b,.ribbon{letter-spacing:.14em;font:600 13px/1.6 var(--serif)}header b,aside b,.legend{color:var(--gold)}
h1{font-size:clamp(30px,3vw,44px);line-height:1.4;color:var(--paper);letter-spacing:.05em}
header div:last-child{text-align:right;font-size:14px}header span{display:block}
h1 small{display:inline-block;vertical-align:middle;font-size:.5em;letter-spacing:.08em;padding:2px 8px;border:1px solid #b99966;color:var(--gold)}
header a{margin-left:10px;color:var(--gold)}
main{display:grid;grid-template-columns:43% 1fr;gap:3%;align-items:start;scroll-margin:16px}
aside{font-size:14px;color:var(--mist)}
aside h2{font-size:clamp(18px,1.6vw,24px);color:var(--paper)}aside h2 span{font-size:.83em;color:var(--mist)}
table{width:100%;table-layout:fixed;border-collapse:collapse;text-align:left}
th{font-weight:400}th,td{padding:0;overflow-wrap:anywhere}
.matrix{margin:18px 0 12px;border-collapse:separate;border-spacing:4px;font-size:13px;text-align:center}
.matrix th{line-height:1.4;padding:6px 0;text-wrap:balance;vertical-align:top}.matrix tbody th{text-align:left;vertical-align:middle}
.matrix th b{display:block;font:600 18px/1.5 Consolas,monospace}
.cell{height:clamp(76px,6vw,92px);display:flex;position:relative;flex-direction:column;gap:10px;justify-content:center;align-items:center;border:1px solid #425c59;background:#1a3334;text-decoration:none;color:var(--paper)}
.cell b{font:600 clamp(22px,2vw,31px)/1 "Times New Roman",serif;color:inherit}.cell b span,.stats b span{font-size:.65em;font-weight:400;opacity:.8}
.cell small{position:absolute;top:0;right:3px;font-size:11px;line-height:1.35}
.cell:hover{border-color:var(--gold)}.cell[aria-current=true]{color:var(--ink);background:var(--gold);border-color:#ffdfa7}
.cell:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #f08b50;outline-offset:2px}
.ticks{display:flex;gap:3px;width:72%;align-items:center;height:8px}
i{display:inline-block;width:11px;height:3px;background:currentColor;opacity:.52}
i.diff{height:8px;background:var(--gold);opacity:1}.cell[aria-current=true] i.diff{background:var(--ink)}
i.cut{height:9px;background:linear-gradient(45deg,transparent 38%,currentColor 38% 62%,transparent 62%),linear-gradient(-45deg,transparent 38%,currentColor 38% 62%,transparent 62%);color:#ef977e;opacity:1}
.cell[aria-current=true] i.cut{color:var(--rust)}
.legend{font-size:13px;color:var(--mist)}.legend i{vertical-align:middle;margin-right:5px}
details{margin-top:18px;padding:12px 0;border-top:1px solid #425c59}summary{cursor:pointer;color:var(--gold)}
article{background:var(--paper);color:var(--ink);padding:clamp(18px,2.2vw,36px);box-shadow:0 10px 25px #0002;scroll-margin:16px;outline:none}
.ribbon,.stats div:first-child b,.day[data-raw=true] h3 span,.reason{color:var(--rust)}
.ribbon b{font:600 18px Consolas,monospace;letter-spacing:.06em}.ribbon a{margin-left:auto;letter-spacing:normal}
article h2{font-size:clamp(23px,2vw,31px);margin:5px 0 12px}article h2 span{font-weight:400;color:#8b806e}
.stats{display:flex;padding:14px 0;border-block:1px solid var(--line)}
.stats div{flex:1;text-align:center}.stats div+div{border-left:1px solid var(--line)}
.stats b{display:block;font:600 27px/1.35 "Times New Roman",serif}
article p,.tools,.stats,.back{font-size:13px;color:#526361}
.tools{justify-content:space-between;margin:16px 0 8px}
select{background:transparent;color:var(--ink);font:inherit;padding:6px;border:1px solid #967f60;border-radius:2px;cursor:pointer}
h3{border-block:1px solid #9b978a;font-size:18px;padding:7px 0;margin-top:18px}
h3 span{font:14px "Microsoft YaHei",sans-serif;margin-left:auto}
em{color:#963e26;font:600 12px "Microsoft YaHei",sans-serif}
.origin{color:#19575a}
.day{break-inside:avoid}.day th,.day td{padding:8px 4px;vertical-align:top}.day th:first-child{width:32%}
.day thead{font-size:13px;color:#526361}.day tbody tr{border-top:1px solid var(--line)}
.day tbody th,.action{font-size:13px;color:#526361;text-wrap:balance}.action span{white-space:nowrap}.day th span{display:block;font-size:15px;color:var(--ink);font-weight:600}
.day th small{font:inherit}.day th small:before{content:" · "}
.options{display:flex;flex-wrap:wrap;gap:2px 9px;font-size:14px;color:#526361;align-items:center}
strong{color:#103c36;font-weight:700;background:#e2e7d6;box-shadow:inset 0 -2px #427463}
.back{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-top:20px}
.sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
@media(min-width:1001px) and (min-height:680px){aside:not(:has(details[open])){position:sticky;top:16px}}
@media(max-width:1000px){body{max-width:750px}main{display:block}header div:last-child{text-align:left}article{margin-top:20px}}
@media(max-width:600px){
  body{padding:15px 12px 36px}.matrix{font-size:12px;border-spacing:2px}.cell{height:70px}
  .matrix th b{font-size:16px}.ticks{width:85%;gap:2px}.legend{gap:7px;font-size:12px}
  article{padding:14px}.stats,article p,.day tbody th,.action{font-size:12px}
  .day th span,.options{font-size:13px}.options{gap:3px 5px}.day th,.day td{padding:7px 3px}
  .day th small{display:block}.day th small:before{content:none}.ribbon{letter-spacing:0}
  .day th:first-child{width:30%}h3 span{font-size:13px}
}
@media print{body,header,aside,aside h2,aside h2 span,h1,.legend,aside b,.cell,summary{color:#111!important;background:white}body{padding:0}main{display:block}article{box-shadow:none;break-before:page}aside{position:static!important}.tools select,.back,.ribbon a{display:none}i,.cell{print-color-adjust:exact}}
`

export function render({rows, calls, factors, live, model, phase}) {
  const supplement = phase === 'supplement'
  assert.equal(rows.length, 448)
  const inputs = new Set(rows.map(row => row.hash))
  assert.equal(inputs.size, Object.keys(calls).length)
  for (const row of rows) {
    const call = calls[row.hash]
    assert(call && call.actor === row.actor && call.kind === row.kind && row.options.includes(row.code))
    assert.equal(row.via, call.status === 'dry' ? 'dry' : call.choice === null ? 'fallback' : 'model')
    assert.equal(row.code, call.choice ?? row.code)
    if (live) assert.notEqual(call.status, 'dry')
  }
  const records = rows.map(row => {
    const {status, supplement} = calls[row.hash]
    return {...row, status, supplement}
  })
  const groups = levels.flatMap(b => levels.map(a => compare(records, a, b)))
  const unique = Object.values(calls)
  const fallback = unique.filter(c => c.choice === null).length
  const retests = unique.filter(c => c.supplement === 'retest').length
  const added = unique.filter(c => c.supplement === 'new-state').length
  const sources = supplement ? `<span>沿用首测 ${inputs.size-retests-added} 份 · 失败后重测 ${retests} 份 · 新状态补测 ${added} 份</span>` : ''
  const label = live ? (supplement ? followUp : firstRun).label : '离线预演'
  const other = live && (supplement ? firstRun : followUp)
  const mode = live ? `${escape(model)}<a href="${other.file}">查看${other.label} →</a>` : '未调用模型，仅供核对流程'
  return `<!doctype html>
<html lang="zh-Hans"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>灰港 · 七日交班对照 · ${label}</title>
<style>${styles}</style></head><body>
<header><div><b>灰港　/　轮值官档案</b><h1>七日交班对照 <small>${label}</small></h1></div>
<div><span>${mode}</span>16 组 · 32 个世界 · ${rows.length} 个决策位置<span>去重后 ${inputs.size} 份输入 · ${fallback} 份采用本地回退</span>${sources}</div></header>
<main id="grid">${register(groups, factors, supplement)}
<div>${join(groups, c => detail(c, factors, label, other))}</div></main>
<script>(${activate.toString()})()</script>
</body></html>\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const flags = process.argv.slice(2)
  assert(!flags.length || (flags.length === 1 && flags[0] === '--supplement'), '可选参数为 --supplement')
  const supplement = flags.includes('--supplement')
  const edition = supplement ? followUp : firstRun
  const data = JSON.parse(readFileSync(new URL(edition.source, import.meta.url), 'utf8'))
  assert.equal(data.live, true, '正式报告需要完整的实测记录')
  assert.equal(data.phase === 'supplement', supplement, '实测记录与报告批次不符')
  const path = new URL('../../docs/ai-simulation/' + edition.file, import.meta.url)
  writeFileSync(path, render(data))
  console.log('已生成 docs/ai-simulation/' + edition.file)
}
