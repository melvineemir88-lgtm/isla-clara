import test from 'node:test'
import assert from 'node:assert/strict'
import {readEvidence,questions,sha} from './proof.mjs'
import {verifyKnoloReceiptBundleV1,openKnowledgeImageV5} from '@knolo/core'
import {pin,bytes,verified,bundles,json,raw} from './read.mjs'
import {plan,KEYS} from './transfer.mjs'
const en=verified(), es=verified('es'), sunday='2026-12-13'
test('bundled CLI outputs match all twelve receipts and exact chunk rows',()=>{
  const image=openKnowledgeImageV5(bytes)
  for(const lang of ['en','es']){
    const expected=json(lang+'/output.json')
    const list=bundles(lang)
    const data=lang==='en'?en:es
    for(const key of KEYS){
      const b=list[key]
      const out=expected[key]
      assert.deepEqual(out.verify,verifyKnoloReceiptBundleV1(b,bytes))
      assert.equal(out.query,questions[key][lang==='en'?0:1])
      assert.equal(out.query,b.receipt.query)
      assert.equal(out.cite.bundleSha256,'sha256-'+sha(raw(lang+'/'+key+'.json')))
      assert.equal(out.cite.pack.stateRoot,pin.stateRoot)
      assert.equal(out.cite.pack.byteSha256,pin.sha256)
      for(const {source:r} of data[key]){
        const chunk=image.getObject(r.objectId)
        assert.equal(Buffer.from(chunk.bytes).subarray(r.lo,r.hi).toString(),r.text)
        assert.equal(b.receipt.receiptId,r.receiptId)
      }
    }
  }
})
test('date exceptions select between two identical wall clocks',()=>{
  const a=plan(en,sunday)
  assert.equal(a.best,'E8')
  assert.deepEqual(a.rows.map(r=>[r.id,r.why]),[['X6','miss'],['W3','inactive'],['E8','fits'],['N2','no-pickup'],['R9','fits']])
  assert.equal(a.rows[1].service,'20261212')
  assert.equal(a.rows[2].service,'20261213')
  assert.equal(a.rows[2].slack,0)
  assert.equal(a.rows[1].depart,a.rows[2].depart)
  assert.equal(plan(en,'2026-12-20').best,'W3')
})
test('one second matters at both connections',()=>{
  assert.equal(plan(en,sunday,1).best,'R9')
  assert.equal(plan(en,sunday,420).best,'R9')
  assert.equal(plan(en,sunday,421).state,'no-connection')
})
test('independent four-day oracle, both languages, every second for ten minutes',()=>{
  for(const [day,early] of [['06','W3'],['13','E8'],['20','W3'],['27',null]]){
    for(let d=0;d<=600;d++) for(const table of [en,es]){
      const answer=plan(table,'2026-12-'+day,d)
      assert.equal(answer.best,d===0 && early?early:d<=420?'R9':null)
    }
  }
})
test('abstain if any one of six verified reads is absent',()=>{
  for(const missing of KEYS){
    const set=bundles('en')
    delete set[missing]
    assert.deepEqual(plan(readEvidence(bytes,pin,set),sunday),{state:'incomplete',missing:[missing]})
  }
})
test('an internally valid weekly calendar cannot substitute for exceptions',()=>{
  const set=bundles('en')
  set.exceptions=set.calendar
  assert.equal(verifyKnoloReceiptBundleV1(set.exceptions,bytes).ok,true)
  assert.throws(()=>readEvidence(bytes,pin,set),/Wrong table/)
})
test('reject edited receipts, changed image and unexpected pin',()=>{
  const set=bundles('es')
  set.times.receipt.query+='x'
  assert.throws(()=>readEvidence(bytes,pin,set))
  const edited=Buffer.from(bytes)
  edited[edited.length-1]^=1
  assert.throws(()=>readEvidence(edited,pin,bundles('en')),/digest/)
  assert.throws(()=>readEvidence(bytes,{...pin,stateRoot:'wrong'},bundles('en')),/state/)
})
test('outside the model and impossible dates never get a service promise',()=>{
  for(const day of ['2026-12-12','2027-01-03','2026-11-29','2026-12-32','2026-02-31','??']) assert.equal(plan(en,day).state,'outside')
  for(const delta of [0.1,-1,601,NaN]) assert.throws(()=>plan(en,sunday,delta),RangeError)
})
