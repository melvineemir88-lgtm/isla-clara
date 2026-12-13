import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {resolve} from 'node:path'
import {once} from 'node:events'

// A real, local MCP session. Only one request is outstanding at any time.
export async function withServer(config, fn) {
  const server = spawn(process.execPath, [
    'node_modules/@knolo/mcp/bin/knolo-mcp.mjs', '--config', resolve(config)
  ], {stdio:['pipe','pipe','inherit'], windowsHide:true})
  const closed = once(server,'close')
  const lines = createInterface({input:server.stdout, crlfDelay:Infinity})[Symbol.asyncIterator]()
  const send = payload => server.stdin.write(JSON.stringify({jsonrpc:'2.0', ...payload})+'\n')
  let serial = 0
  async function request(method, params) {
    const id = ++serial
    const watchdog = setTimeout(()=>server.kill(), 20000)
    try {
      send({id,method,params})
      for (;;) {
        const {done,value} = await lines.next()
        if (done) throw Error('MCP closed during '+method)
        const msg = JSON.parse(value)
        if (msg.id !== id) continue
        if (msg.error || msg.result?.isError) throw Error(JSON.stringify(msg.error ?? msg.result.content))
        return msg.result
      }
    } finally { clearTimeout(watchdog) }
  }
  try {
    await request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'isla-clara',version:'1.0.0'}})
    send({method:'notifications/initialized'})
    return await fn(async (name,args={}) => (await request('tools/call',{name,arguments:args})).structuredContent)
  } finally {
    server.stdin.end()
    const stop = setTimeout(()=>server.kill(),2500)
    try { await closed } finally { clearTimeout(stop) }
  }
}
