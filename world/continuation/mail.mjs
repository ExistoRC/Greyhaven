// Papers enter a sender's hands locally, before the noon seal. No itinerary
// is made from knowledge alone. Crossing time includes one day to hand over.
export const guests = {
  guilan: ['圭兰', 1, ['rounds', 'pillow'], '舍监圭兰送还画匣。两家愿分开作画，她要先核探视本，免得把同一个睡前故事算成两场梦。'],
  pratt:  ['普拉特', 1, ['fund', 'wage'], '普拉特带了垫款来。温妮坚持当众念完背面，他只好先拿自己的一周伙食钱顶上。救济桌分来一张饭票。'],
  fenn:   ['费恩太太', 1, ['rescue'], '救生所的费恩太太抱来两捆干衣裳，另借了间小屋，答应让来认领的人自己挑陪客。'],
  quinn:  ['奎因', 2, ['stitch', 'proof'], '装订师奎因把两种缝法各画了一张，请林和邓恩分存。她叮嘱，眼下谁也没答应让她剪线。'],
  sly:    ['斯莱', 2, ['hearing', 'consent'], '宣誓员斯莱送来空白撤回书。亚瑟借到一间小屋。证人或保管人一方不肯，封蜡就用不上。'],
  ashton: ['艾什顿', 2, ['works'], '艾什顿带着剧院的豆子和木箱来听管道。奥托请他先谈停机的工钱。'],
  sorin:  ['索林', 4, ['lights', 'log'], '索林船长在站台问哪儿能借到旧海图。她得把它和原底片一道看，才肯谈两列灯。'],
  buck:   ['巴克', 1, ['ticket', 'parcel'], '铁路拍卖员巴克的袖口别着旅店地址。他请露丝先缓退一周，等失主亲自来信，没人替失主应允。']
}
const windows = [
  [4, 6, '奥珀尔', ['guilan', 'pratt'], 'fenn'],
  [8, 11, '林', ['quinn', 'sly'], 'ashton'],
  [12, 16, '黛尔', ['sorin', 'buck'], '']
]
const date = day => '11月'+(day-3)+'日'
export const arrived = (s, name) => s.arrivals.includes(name)
export function post(s, note) {
  for (const [from, to, sender, queue, regular] of windows) {
    if (s.day < from || s.day > to || s.post[sender]) continue
    const id = queue.find(key => guests[key][2].every(p => s.papers[p] <= s.day))
      || (s.day === to && regular)
    if (!id) {
      if (s.day === to) note('黛尔捎信说，证据凑不成对，阁楼另租，不再担保第三趟路费。')
      continue
    }
    const [name, crossing, papers] = guests[id]
    if (id === regular) s.papers[papers[0]] = s.day
    const arrival = s.day + 2 * crossing + 1
    s.post[sender] = {id, sent:s.day, received:s.day+crossing, arrival}
    note(sender+'送来封袋存根。已请'+name+'，照常走预计'+date(arrival)+'抵港。这份路费不能改给旁人了。')
  }
}
export function arrivals(s, note) {
  for (const {id, arrival} of Object.values(s.post)) {
    if (s.day !== arrival) continue
    s.arrivals.push(id)
    if (id === 'pratt') s.tickets++
    note('旅店送来抵港签条。'+guests[id][3])
  }
}
