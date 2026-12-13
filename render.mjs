import {readFileSync,writeFileSync} from 'node:fs'
import {verified,pin,json} from './read.mjs'
const data={pin,tables:{es:verified('es'),en:verified()},log:{es:json('es/output.json'),en:json('en/output.json')}}
const load=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const engine=load('transfer.mjs').replaceAll('export ','')
const html=load('screen.html').replace('/*ENGINE*/',()=>engine)
  .replace('/*EVIDENCE*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
writeFileSync(new URL('index.html',import.meta.url),html)
