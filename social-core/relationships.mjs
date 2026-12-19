// SPDX-FileCopyrightText: 2026 Manflux万象漫流
// SPDX-License-Identifier: Apache-2.0
export function hash(str){
 let v=2166136261
 for(const c of str)v=Math.imul(v^c.codePointAt(0),16777619)
 return v>>>0
}

// Choose one coworker and one neighbour in stable row order. A shared
// contact counts once. Relationships are directed, never assumed reciprocal.
export function linkResidents(all,neighborSeed=p=>hash(p.id+'|n')){
 for(const [i,p] of all.entries()){
  const coworkers=all.filter(x=>x!==p&&x.org===p.org)
  const neighbors=all.filter(x=>x!==p&&x.home===p.home)
  const contacts=[coworkers[i%coworkers.length],neighbors[neighborSeed(p)%neighbors.length]]
  p.relations=[...new Set(contacts.filter(Boolean).map(x=>x.id))]
 }
 return all
}

export function intermediary(people,from,to){
 if(from===to||!people.has(to))return
 return people.get(from)?.relations.map(id=>people.get(id)).find(p=>
  p&&p.id!==from&&p.id!==to&&p.relations.includes(to))
}
