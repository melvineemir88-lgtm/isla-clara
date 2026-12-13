import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {withServer} from './transport.mjs'
import {questions,readEvidence} from './proof.mjs'

const root=dirname(fileURLToPath(import.meta.url))
process.chdir(root)
mkdirSync('.runs',{recursive:true})
const scratch=mkdtempSync(resolve('.runs','local-'))
const img=join(scratch,'box')
const options=join(scratch,'box.json')
const mcp=join(img,'knolo-mcp-shared.json')
const pack=join(scratch,'export','files.v5')
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const save=(f,value)=>writeFileSync(f,JSON.stringify(value,null,2)+'\n')
const artifact=process.argv.includes('--record') ? resolve('evidence') : join(scratch,'fresh')
const run=(file,...args)=>JSON.parse(execFileSync(process.execPath,[file,...args],{
    encoding:'utf8',timeout:20000,windowsHide:true
}))
const box=(...args)=>run('node_modules/@knolo/box/bin/knolo-box.mjs',...args,'--config',options)
const cli=(...args)=>run('node_modules/@knolo/cli/bin/knolo.mjs',...args)

const src=join(scratch,'cards')
mkdirSync(src)
for(const name of Object.keys(questions)) copyFileSync('cards/'+name+'.txt',join(src,name+'.txt'))
save(options,{output:img,grokHome:join(scratch,'empty'),scopes:{
    files:{roots:[src]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}
}})
box('build')
const report=box('export','--out',join(scratch,'export'),'--license','Apache-2.0')
assert.equal(report.ok,true)
assert.deepEqual(report.findings,[])
assert.deepEqual(report.images.map(i=>i.scope),['files'])
const {sha256,stateRoot,chunks}=report.images[0]
assert.equal(chunks,6)
assert.equal(cli('verify',pack).stateRoot,stateRoot)
const pin={sha256,stateRoot}
const bytes=readFileSync(pack)
if (!process.argv.includes('--record')) {
  assert.deepEqual(pin,read('evidence/pin.json'))
  assert.ok(bytes.equals(readFileSync('evidence/files.v5')),'Recorded image differs from rebuild')
}
mkdirSync(artifact)
copyFileSync(pack,join(artifact,'files.v5'))
save(join(artifact,'pin.json'),pin)
console.log('V5',sha256,stateRoot)
const records=[]
await withServer(mcp, async tool=>{
  for(const [role,queries] of Object.entries(questions)){
    for(const [idx,query] of queries.entries()) {
      const {hits,receipts}=await tool('knolo_search',{query,imageIds:['files']})
      assert.equal(hits.length,1,'Expected exactly one hit for '+query)
      const [hit]=hits
      assert.ok(hit.excerpt.startsWith('source: cards/'+role+'.txt\n'),query)
      assert.equal(hit.receiptId,receipts[0].receiptId)
      assert.equal(hit.stateRoot,stateRoot)
      records.push({role,lang:idx?'es':'en',receiptId:hit.receiptId,query})
    }
  }
})
const tables={}
for(const lang of ['en','es']){
  const dir=join(artifact,lang)
  mkdirSync(dir)
  const bundles={}
  const log={}
  for(const {role,receiptId,query} of records.filter(r=>r.lang===lang)){
    const out=join(dir,role+'.json')
    assert.equal(cli('receipt','export',receiptId,'--config',mcp,'--redact','--out',out).ok,true)
    const verify=cli('receipt','verify',out,'--pack',pack)
    const cite=cli('receipt','cite',out,'--pack',pack)
    assert.equal(verify.ok,true)
    assert.equal(verify.receiptId,receiptId)
    assert.equal(verify.redactedCaller,true)
    assert.equal(cite.pack.byteSha256,sha256)
    log[role]={query,verify,cite}
    bundles[role]=read(out)
    console.log(lang,role,receiptId,verify.integrity)
  }
  save(join(dir,'output.json'),log)
  tables[lang]=readEvidence(bytes,pin,bundles)
}
const comparable=table=>Object.values(table).flat().map(({source:s})=>[s.objectId,s.lo,s.hi,s.text])
assert.deepEqual(comparable(tables.en),comparable(tables.es))
console.log('Matched English and Spanish evidence across all '+comparable(tables.en).length+' rows.')
