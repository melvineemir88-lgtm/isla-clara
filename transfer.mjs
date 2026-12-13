// All dates are local civil dates in a fixed-offset toy network. UTC methods
// handle Gregorian arithmetic without inheriting the machine's time zone.
export const KEYS=['clock','trips','times','calendar','exceptions','walk']
export const stamp=date=>date.toISOString().slice(0,10).replaceAll('-','')
const DOW=['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
const seconds=time=>time.split(':').map(Number).reduce((v,t)=>60*v+t,0)
export function clock(t){
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function service(table,id,date){
  const key=stamp(date)
  const special=table.exceptions.find(r=>r.service_id===id && r.date===key)
  if (special) return {runs:special.exception_type==='1',basis:'exception',rows:[special.source]}
  const rule=table.calendar.find(r=>r.service_id===id)
  return {
    runs:!!(rule && key>=rule.start_date && key<=rule.end_date && rule[DOW[date.getUTCDay()]]==='1'),
    basis:rule?'weekly':'no addition',
    rows:rule?[rule.source]:[]
  }
}
export function plan(table,day,delay=0){
  const missing=KEYS.filter(key=>!table[key]?.length)
  if(missing.length) return {state:'incomplete',missing}
  const bounds=table.clock[0]
  const date=new Date(day+'T00:00:00Z')
  if(!Number.isFinite(+date) || date.toISOString().slice(0,10)!==day || date.getUTCDay()!==0 ||
    stamp(date)<bounds.first_sunday || stamp(date)>bounds.last_sunday) return {state:'outside'}
  if(!Number.isInteger(delay) || delay<0 || delay>600) throw RangeError('Delay must be 0–600 whole seconds')
  const saturday=new Date(+date-86400000)
  const walk=table.walk.find(w=>w.from_stop_id==='A' && w.to_stop_id==='B' && w.transfer_type==='2')
  const inbound=table.trips.find(t=>t.trip_id==='L1')
  const into=table.times.find(t=>t.trip_id===inbound.trip_id && t.stop_id===walk.from_stop_id)
  const before=service(table,inbound.service_id,saturday)
  if(!before.runs) return {state:'no-arrival'}
  const arrival=seconds(into.arrival_time)-86400+delay
  const ready=arrival+Number(walk.min_transfer_time)
  const common=[bounds.source,inbound.source,into.source,...before.rows,walk.source]
  const rows=[]
  for(const trip of table.trips){
    const stops=table.times.filter(t=>t.trip_id===trip.trip_id)
    const stop=stops.find(t=>t.stop_id===walk.to_stop_id)
    if(!stop) continue
    const dest=stops.find(t=>t.stop_id==='MERCADO' && +t.stop_sequence>+stop.stop_sequence)
    if(!dest) continue
    const raw=seconds(stop.departure_time)
    const offset=Math.floor(raw/86400)
    const serviceDate=new Date(+date-offset*86400000)
    const active=service(table,trip.service_id,serviceDate)
    const depart=raw-offset*86400
    const slack=depart-ready
    const why=!active.runs?'inactive':stop.pickup_type!=='0'?'no-pickup':slack<0?'miss':'fits'
    const refs=[trip.source,stop.source,dest.source,...active.rows]
    rows.push({id:trip.trip_id,service:stamp(serviceDate),scheduled:stop.departure_time,depart,
      reach:seconds(dest.arrival_time)-offset*86400,basis:active.basis,why,slack,refs})
  }
  rows.sort((a,b)=>a.depart-b.depart || a.reach-b.reach || a.id.localeCompare(b.id))
  const winner=rows.find(r=>r.why==='fits')
  return {state:winner?'ride':'no-connection',day,delay,arrival,ready,common,rows,best:winner?.id??null}
}
