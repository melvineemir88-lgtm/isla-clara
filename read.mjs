import {readFileSync} from 'node:fs'
import {readEvidence,questions} from './proof.mjs'
import {plan,clock} from './transfer.mjs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
export const raw=path=>readFileSync(new URL('./evidence/'+path,import.meta.url))
export const json=path=>JSON.parse(raw(path))
export const pin=json('pin.json')
export const bytes=raw('files.v5')
export const bundles=lang=>Object.fromEntries(Object.keys(questions).map(k=>[k,json(lang+'/'+k+'.json')]))
export const verified=(lang='en')=>readEvidence(bytes,pin,bundles(lang))

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [date='2026-12-13',late='0',lang='en',omit]=process.argv.slice(2)
  if(!['en','es'].includes(lang)) throw Error('Language must be en or es')
  const subset=bundles(lang)
  if(omit) delete subset[omit]
  const data=readEvidence(bytes,pin,subset)
  const p=plan(data,date,Number(late))
  if(p.rows){
    console.log(date,'Arrival',clock(p.arrival),'Ready',clock(p.ready),'First boardable trip',p.best??'none')
    console.table(p.rows.map(r=>({trip:r.id,service:r.service,raw:r.scheduled,local:clock(r.depart),
      status:r.why,marginSeconds:r.slack,evidence:r.refs.map(s=>s.key+'['+s.lo+','+s.hi+')').join(' ')})))
    console.log('Common evidence',p.common.map(s=>s.key+'['+s.lo+','+s.hi+')').join(' '))
  } else console.log(JSON.stringify(p))
}
