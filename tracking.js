let generation=0,timer,current,backTo
window.stopTracking=()=>{generation++;clearTimeout(timer)}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const dayIST=(offset=0)=>new Date(Date.now()+19800000+offset*86400000).toISOString().slice(0,10)
const stamp=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const hm=t=>!t||!/^\d\d:\d\d$/.test(t)?'---':String(+t.slice(0,2)%12||12).padStart(2,'0')+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM')
const minutes=t=>+t.slice(0,2)*60 + +t.slice(3)
const nowMin=()=>Math.floor((Date.now()/60000+330)%1440)
const dateValue=v=>v?Date.UTC(2000+(v&127),((v>>7)&15)-1,v>>11):0
function runs(n,date){let [mask,start,end]=D[n],t=Date.parse(date);return t>=dateValue(start)&&(!end||t<=dateValue(end))&&!!(mask&(1<<((new Date(t).getUTCDay()+6)%7)))}
async function stationBoard(station){
 const res=await fetch('https://lokox.devh.in/api/v1/station/live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({station,hrs:2}),credentials:'omit',signal:AbortSignal.timeout(18000)})
 if(!res.ok)throw Error()
 const data=await res.json()
 if(!Array.isArray(data.trains))throw Error()
 return {live_station_info:data.trains.filter(t=>t.live_data).map(t=>({...t.live_data,train_no:String(t.number),train_name:t.name,destination_station:t.to_code}))}
}
async function updates(){
 stopTracking();const id=generation
 m.innerHTML=head('Update Timetable')+'<div class="note">Saved timetable · '+stamp(V)+' IST<br>'+Object.keys(R).length.toLocaleString('en-IN')+' trains</div><div id="update" class="row">Checking for new schedule…</div>'
 try{
 const res=await fetch('./data.js?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(30000)})
 if(!res.ok)throw Error()
 const latest=Number((await res.clone().text()).match(/const V=(\d+);/)?.[1])
 if(!latest)throw Error()
 if(id!==generation)return
 if(latest>V){
  if('caches' in window)await (await caches.open('train-tracker-pages-v1')).put('./data.js',res)
  $('#update').textContent='Timetable updated. Loading…'
  location.reload();return
 }
 $('#update').textContent='You have the latest published timetable.'
 }catch{if(id===generation)$('#update').innerHTML='Could not check for updates. Saved timetable retained.<button class="row" onclick="updates()">Retry</button>'}
}
function route(n,date=dayIST(),origin=null){
 if(!R[n])return
 stopTracking();backTo=origin;current={n,date,report:null}
 recent=[n,...recent.filter(x=>x!==n)].slice(0,10);localStorage.recent=JSON.stringify(recent)
 m.innerHTML=head(n+' '+esc(T[n]))+'<div class="tools"><label class="date">'+(date===dayIST()?'Today':date===dayIST(-1)?'Yesterday':date===dayIST(1)?'Tomorrow':date)+' ▾<input aria-label="Train start date" type="date" value="'+date+'" onchange="if(this.value)route(\''+n+'\',this.value,backTo)"></label><button id="coach">▣ Coach</button><button id="share">Share</button><button onclick="updates()" aria-label="Update timetable">↻</button></div><div id="stops"></div><div id="report" aria-live="polite"></div>'
 $('header button').onclick=()=>origin?origin():home()
 $('#coach').onclick=()=>{stopTracking();coach(n)}
 $('#share').onclick=e=>share(n,e.currentTarget)
 scrollTo(0,0);refresh(true)
}
async function lookup(n,date){
 const response=await fetch('https://lokox.devh.in/api/v1/train/live/status',{
  method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'no-referrer',
  body:JSON.stringify({train_number:n,date}),signal:AbortSignal.timeout(15000)
 })
 if(response.status===429)throw Error('Please wait before refreshing')
 if(!response.ok)throw Error('Live service unavailable')
 const l=await response.json().catch(()=>null)
 if(!l||typeof l!=='object')throw Error('Live service unavailable in this browser')
 if(l.start_date&&![date,date.split('-').reverse().join('-')].includes(l.start_date))throw Error('No matching report for this date')
 if(!['running','end','not_started','cancelled'].includes(l.running_status))throw Error('No live report for this date')
 if(['running','end'].includes(l.running_status)&&(!l.curStn||!Number.isFinite(Date.parse(l.lastUpdateIsoDate))))throw Error('No timestamped location available')
 if(!Array.isArray(l.days_schedule))l.days_schedule=[]
 return l
}
async function refresh(first=false){
 stopTracking();let id=generation,c=current
 c.loading=true;c.failed='';draw()
 try{
  const l=await lookup(c.n,c.date)
  if(id!==generation)return
  if(c.report&&Date.parse(l.lastUpdateIsoDate)<Date.parse(c.report.lastUpdateIsoDate))throw Error('Older update ignored')
  c.report=l;c.ended=['end','cancelled'].includes(l.running_status)
 }catch(e){if(id!==generation)return;c.failed=e.name==='Error'?e.message:'Live refresh failed'}
 c.loading=false;draw()
 if(first&&$('.here')&&scrollY<60)scrollTo(0,Math.max(0,$('.here').offsetTop-innerHeight*.42))
 if(c.date<=dayIST()&&!c.ended&&!c.failed)timer=setTimeout(()=>{if(id===generation&&!document.hidden)refresh()},90000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('#report')&&!current.loading&&!current.ended)refresh()})
function draw(){
 let c=current,{n,date,report:l}=c,stops=R[n],live=l?.days_schedule||[]
 const state=l?.running_status,cancelled=state==='cancelled'
 const future=l?state==='not_started':Date.parse(date+'T'+stops[0][2]+':00+05:30')>Date.now()
 const where=(!future&&!cancelled)?l?.curStn:null
 let status=cancelled?'Cancelled':future?'Scheduled · '+hm(stops[0][2]):'Timetable only'
 const point=where&&live.find(r=>r.station_code===where&&r.curStn)
 const departed=!!l?.departedCurStn
 const eventMs=(departed?point?.actual_departure_tm:point?.actual_arrival_tm)*1000
 const updateMs=Date.parse(l?.lastUpdateIsoDate)
 const hasEvent=Number.isFinite(eventMs)&&eventMs>0&&eventMs<=updateMs+60000&&point?.source!=='eta'
 const seen=hasEvent?eventMs:updateMs
 const age=Math.max(0,Math.floor((Date.now()-seen)/60000))
 if(where){
  let action=state==='end'?'Arrived at ':point?.stops===false?(departed?'Passed ':'Reported near '):departed?'Departed ':'Reported at '
  status=action+(S[where]||where)+' ('+where+')'
  const delay=l.delay
  if(Number.isFinite(delay))status+=' · '+(delay===0?'On time':Math.abs(delay)+(delay>0?' min late':' min early'))
 }
 const stale=state==='running'&&age>=10
 const info=[c.loading?'Checking live position…':c.failed,where&&hasEvent?'Station time '+stamp(seen)+' IST':'',Number.isFinite(updateMs)?'Loko update '+stamp(updateMs)+' IST':'',stale?'Last position '+age+' min ago':''].filter(Boolean).join(' · ')
 $('#report').classList.toggle('stale',stale)
 $('#report').innerHTML='<button aria-label="Refresh live status" onclick="refresh()" '+(c.loading?'disabled':'')+'>↻</button><strong>'+esc(status)+'</strong><small>'+esc(info)+'</small>'
 const reports=new Map()
 for(const stop of live){
  if(!reports.has(stop.station_code))reports.set(stop.station_code,[])
  reports.get(stop.station_code).push(stop)
 }
 let day=0,rows=stops.map(s=>[...s,reports.get(s[0])?.shift()])
 if(where&&!stops.some(s=>s[0]===where)){
  // A passing point can share the rounded distance of the following stop.
  const pos=live.findIndex(x=>x.station_code===where)
  const indices=new Map(rows.map((s,i)=>[s[0],i]))
  const next=pos<0?null:live.slice(pos+1).find(x=>indices.has(x.station_code))
  const prev=pos<0?null:live.slice(0,pos).reverse().find(x=>indices.has(x.station_code))
  let ix=next?indices.get(next.station_code):prev?indices.get(prev.station_code)+1:rows.findIndex(s=>s[4]>=l.distance)
  if(ix>0&&ix<rows.length)rows.splice(ix,0,[where,'','',rows[ix-1][3],Number.isFinite(l.distance)?Math.floor(l.distance):'—',reports.get(where)?.[0]])
 }
 $('#stops').innerHTML=rows.map(([code,a,b,d,km,r],i)=>{
 let time=(t,v,alt)=>'<span>'+ (alt||hm(t))+'<small class="'+(v&&t&&t!==v?'late':'actual')+'">'+(!alt&&!cancelled&&v&&!future?hm(v):'---')+'</small></span>'
 let dt=new Date(Date.parse(date)+(d-1)*86400000).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',weekday:'short'}).replace(/^([^,]+), (.*)$/, '$2, $1')
 let divider=d!==day?'<div class="divider"><span>Arrival</span>Day '+(day=d)+' - '+dt+'<span>Departure</span></div>':''
 if(r?.stops===false){b='';if(code===where&&!a&&departed&&hasEvent)r={...r,actual_arrival_time:r.actual_departure_time}}
 if(r&&l)r={...r,source:r.source==='eta'||Math.max(r.actual_arrival_tm||0,r.actual_departure_tm||0)*1000>Date.parse(l.lastUpdateIsoDate)?'eta':''}
 let pf=r?.platform&&r.platform!=='0'?'Platform '+esc(r.platform):''
 return divider+'<div class="stop '+(code===where?'here':'')+'">'+time(a,r?.actual_arrival_time,i===0?'Start':'')+'<div>'+esc(S[code]||code)+'<small>'+esc(km)+' km '+pf+'</small>'+(r?.source==='eta'&&!future&&r.actual_arrival_time?'<small>Expected</small>':'')+'</div>'+time(b,b?r?.actual_departure_time:null,i===rows.length-1?'End':'')+'</div>'
 }).join('')
}
async function results(a,b,day='',sort='time'){
 stopTracking();let id=generation
 if(!b){
  m.innerHTML=head(esc(S[a]))+'<div class="note">Station departure board · Next 2 hours <button id="retry">↻ Refresh</button></div><div id="board">Checking departures…</div>'
  $('#retry').onclick=()=>results(a)
  try{
   let data=await stationBoard(a)
   if(id!==generation)return
   let list=data.live_station_info.filter(x=>/^\d{5}$/.test(x.train_no)).sort((x,y)=>Date.parse(x.scheduled_departure)-Date.parse(y.scheduled_departure))
   $('#board').innerHTML=list.map(x=>{
    let t=Date.parse(x.startDate+' 12:00 UTC'),date=t?new Date(t).toISOString().slice(0,10):dayIST()
    return '<button class="row" '+(R[x.train_no]?'onclick="route(\''+x.train_no+'\',\''+date+'\',()=>results(\''+a+'\'))"':'disabled')+'>'+badge(x.train_no)+esc(T[x.train_no]||x.train_name)+'<small>'+esc([x.cancelled?'Cancelled':x.actDep||x.actArr,x.platform&&x.platform!=='0'?'Platform '+x.platform:'',S[x.destination_station]||x.destination_station].filter(Boolean).join(' · '))+'</small></button>'
   }).join('')||'<div class="note">No departures reported.</div>'
  }catch{if(id===generation)$('#board').innerHTML='<div class="note">Live board unavailable. Check your connection and retry.</div>'}
  return
 }
 const list=[]
 for(let n in R){
  let r=R[n],i=r.findIndex(s=>s[0]===a),j=r.findIndex(s=>s[0]===b)
  if(i<0||j<=i)continue
  let dep=r[i][2],arr=r[j][1],duration=minutes(arr)-minutes(dep)+(r[j][3]-r[i][3])*1440
  let date=dayIST((day==='tomorrow'?1:0)+1-r[i][3]),ok=runs(n,date)
  if(day&&!ok)continue
  list.push({n,dep,arr,duration,date,ok})
 }
 list.sort((x,y)=>sort==='duration'?x.duration-y.duration:x.dep.localeCompare(y.dep)||y.n.localeCompare(x.n))
 m.innerHTML=head('Search results')+'<div class="tools"><select id="when" aria-label="Journey date"><option value="">All Dates</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option></select><select id="sort" aria-label="Sort by"><option value="time">Departure time</option><option value="duration">Duration</option></select></div><div class="pair">'+esc(a+' - '+S[a])+' → '+esc(b+' - '+S[b])+'</div><div id="journeys"></div>'
 $('#when').value=day;$('#sort').value=sort;$('#when').onchange=$('#sort').onchange=()=>results(a,b,$('#when').value,$('#sort').value)
 $('#journeys').innerHTML=list.map(({n,dep,arr,duration,date,ok},i)=>{
 let days=D[n][0]===127?'Runs Daily':[...'SMTWTFS'].map((x,j)=>D[n][0]&(1<<((j+6)%7))?'<u>'+x+'</u>':x).join(' ')
 return '<button class="row journey '+(ok?'':'inactive')+'" data-index="'+i+'">'+badge(n)+hm(dep)+' <em>— '+(duration>=60?Math.floor(duration/60)+'h ':'')+duration%60+'min —</em> '+hm(arr)+'<small><span>'+days+'</span>'+esc(T[n])+'</small>'+(!ok?'<small>Not running today</small>':'')+'</button>'
 }).join('')||'<div class="note">No direct trains found.</div>'
 $('#journeys').onclick=e=>{let el=e.target.closest('button');if(el){let x=list[el.dataset.index];route(x.n,x.date,()=>results(a,b,day,sort))}}
 scrollTo(0,0)
 if(!day&&sort==='time'){let i=list.findIndex(x=>minutes(x.dep)>=nowMin());if(i>0)$('#journeys').scrollTop=$('.journey[data-index="'+i+'"]').offsetTop-26}
}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
