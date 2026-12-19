// SPDX-FileCopyrightText: 2026 Manflux万象漫流
// SPDX-License-Identifier: Apache-2.0
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'

// Standalone initial state. No account, engine, player save or external service.
export function socialDatabase(sample=JSON.parse(readFileSync(new URL('./residents.json',import.meta.url),'utf8'))){
 const db=new DatabaseSync(':memory:')
 try{
  db.exec(`PRAGMA foreign_keys = ON;
   CREATE TABLE resident(
    id INTEGER PRIMARY KEY, age INTEGER NOT NULL, occupation TEXT NOT NULL,
    org INTEGER NOT NULL, home INTEGER NOT NULL, site INTEGER NOT NULL,
    tier INTEGER NOT NULL, personality INTEGER NOT NULL CHECK(personality BETWEEN 1 AND 32),
    traits TEXT NOT NULL CHECK(json_array_length(traits)=5), literacy TEXT NOT NULL,
    trust INTEGER NOT NULL, score INTEGER NOT NULL, neighbor_seed INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE contact(
    src INTEGER REFERENCES resident, dst INTEGER REFERENCES resident,
    priority INTEGER NOT NULL, PRIMARY KEY(src,dst), UNIQUE(src,priority), CHECK(src<>dst)
   ) STRICT;
   BEGIN;`)
  const add=db.prepare('INSERT INTO resident VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
  const link=db.prepare('INSERT INTO contact VALUES(?,?,?)')
  for(const p of sample)add.run(p.id,p.age,p.job,p.org,p.home,p.site,p.tier,p.type,JSON.stringify(p.nature),p.literacy,p.trust,p.score,p.seed)
  for(const p of sample)p.relations.forEach((dst,i)=>link.run(p.id,dst,i))
  db.exec('COMMIT')
  return db
 }catch(e){db.close();throw e}
}
