import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {openKnowledgeImageV5,verifyKnoloReceiptBundleV1} from '@knolo/core'

export const questions = {
  clock:['clock service day coverage','reloj fecha'],
  trips:['trips join service','viajes servicio'],
  times:['quay departures boarding stop times','horarios recogida'],
  calendar:['calendar weekly service','calendario habituales'],
  exceptions:['exceptions removed added','excepciones cambio'],
  walk:['transfers minimum walking time','transbordos mínimo']
}
export const sha = bytes => createHash('sha256').update(bytes).digest('hex')

// Converts verified full hits to records with byte offsets inside the Knolo chunk.
// Byte offsets include the path and locator added by Box. End is exclusive.
export function readEvidence(bytes,pin,bundles) {
  assert.equal(sha(bytes),pin.sha256,'Unexpected image digest')
  const image = openKnowledgeImageV5(bytes)
  assert.equal(image.stateRoot,pin.stateRoot,'Unexpected image state')
  const evidence = Object.create(null)
  for (const [key,bundle] of Object.entries(bundles)) {
    assert.ok(Object.hasOwn(questions,key),'Unknown evidence role')
    const check=verifyKnoloReceiptBundleV1(bundle,bytes)
    assert.ok(check.ok && check.decision==='allow' && check.integrity==='record-and-replay')
    const {returned,queryResult,receiptId}=bundle.receipt
    assert.equal(returned.length,1,'A unique record set is required for '+key)
    const [{objectId,start,end}] = returned
    assert.ok(queryResult.hits.some(hit=>hit.objectId===objectId && hit.kind==='chunk'))
    const chunk=image.getObject(objectId)
    assert.equal(chunk.meta.path,'cards/'+key+'.txt','Wrong table for '+key)
    assert.ok(questions[key].includes(bundle.receipt.query),'Unexpected query for '+key)
    assert.deepEqual([start,end],[0,chunk.bytes.length],'Truncated evidence')
    const raw=Buffer.from(chunk.bytes)
    const parts=raw.toString('utf8').split('\n---\n')
    assert.equal(parts.length,2)
    const [header,...data]=parts[1].split('\n')
    const fields=header.split(',')
    let lo=Buffer.byteLength(parts[0]+'\n---\n'+header+'\n')
    const rows=data.map((line,i)=>{
      const hi=lo+Buffer.byteLength(line)
      assert.equal(raw.subarray(lo,hi).toString(),line)
      const cells=line.split(',')
      assert.equal(fields.length,cells.length,'Malformed '+key+' row')
      const row=Object.fromEntries(fields.map((k,j)=>[k,cells[j]]))
      row.source={key,line:i+1,lo,hi,text:line,objectId,receiptId}
      lo=hi+1
      return row
    })
    evidence[key]=rows
  }
  return evidence
}
