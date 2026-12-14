/* A paired archive contains industry statistics only. Device rows never leave this browser. */
;(()=>{
'use strict'
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const num=n=>n.toLocaleString('zh-CN'), ok=Number.isFinite
const pct=x=>ok(x)?(x>0?'+':'')+x.toFixed(1)+'%':'—'
const share=x=>ok(x)?(x/100).toFixed(2)+'%':'—'
const tone=x=>x>0?'rw-red':x<0?'rw-green':''
const shade=x=>x>0?'#ff7a85':x<0?'#50e4bd':'#b2c3df'
const gap=t=>(+t.slice(0,2))*60+(+t.slice(3))
const blend=['#579bee','#e9b354','#a389ff','#5dcdb7','#f580a0','#374c68']
const btn=(group,value,text)=>'<button data-rw-'+group+'="'+value+'">'+text+'</button>'
const schema='<div class="rw-head"><div class="rw-rail" id="rwMode">'+
 btn('mode','minute','分时回放')+btn('mode','five','5 分钟')+btn('mode','daily','逐日收盘')+btn('mode','device','本机分时')+
 '</div><select id="rwDay" aria-label="回放日期"></select><button id="rwSteady" aria-pressed="false">连续样本</button>'+
 '<select id="rwScope" aria-label="选择行业"></select><button id="rwRefresh" hidden>重读</button></div>'+
 '<div id="rwNote"></div><section id="rwMetrics"></section>'+
 '<div class="rw-pair"><section class="rw-card"><div class="rw-bar"><div class="rw-rail" id="rwViews">'+
 btn('view','orb','气泡回放')+btn('view','heat','热力矩阵')+btn('view','river','成交河流')+
 '</div><select id="rwInterval" aria-label="成交口径"><option value="all">日内累计</option><option value="rolling">近 5 分钟</option></select></div>'+
 '<div id="rwStage"></div><div id="rwLegend"></div></section>'+
 '<section class="rw-card rw-list"><div class="rw-bar"><strong id="rwRankTitle">板块轮动</strong><select id="rwSort" aria-label="排序"><option value="share">成交占比</option><option value="return">等权涨幅</option><option value="delta">占比上升</option><option value="less">占比下降</option><option value="breadth">上涨广度</option></select></div>'+
 '<div id="rwColumns"></div><div id="rwRank"></div></section></div>'+
 '<div class="rw-caption"><details><summary>样本与回放口径</summary><div id="rwExplain"></div></details></div>'+
 '<section id="rwPlayer"><div id="rwTime"></div><div class="rw-keys"><button aria-label="上一帧" id="rwPrev">◀</button>'+
 '<button id="rwPlay" aria-label="播放">▶</button><button aria-label="下一帧" id="rwNext">▶</button>'+
 '<select aria-label="回放速度" id="rwSpeed"><option value="1">1×</option><option value="2">2×</option><option value="5" selected>5×</option><option value="10">10×</option></select></div>'+
 '<div class="rw-track"><canvas id="rwDensity"></canvas><input id="rwSeek" type="range" min="0" step="1" aria-label="回放进度"><div id="rwTicks"></div></div><small id="rwNo"></small></section>'+
 '<dialog id="rwDetails" aria-label="回放详情"><div class="rw-bar"><strong id="rwName"></strong><button id="rwClose" aria-label="关闭详情">×</button></div><div id="rwDetailBody"></div></dialog>'
function packDevice(ticks,device,names){
 const stocks=new Map(device.data.items.filter(s=>['main','growth','star','bj'].includes(s.board)).map(s=>[s.id,s]))
 const byTime=new Map(),today=new Date(Date.now()+28800000).toISOString().slice(0,10)
 let day=''
 for(const q of ticks)if(q?.date>day&&q.date<=today&&/^20\d\d-\d\d-\d\d$/.test(q.date))day=q.date
 for(const q of ticks){
  if(!stocks.has(q?.id)||q.date!==day||!/^(\d\d):[0-5]\d$/.test(q.time)||!ok(q.pct)||!ok(q.price)||q.price<=0||!ok(q.amount)||q.amount<=0)continue
  const t=gap(q.time)
  if(!((570<=t&&t<=690)||(780<=t&&t<=900))||!(Date.parse(day+'T'+q.time+':00+08:00')<=Date.now()))continue
  if(!byTime.has(q.time))byTime.set(q.time,new Map())
  byTime.get(q.time).set(q.id,q)
 }
 const frames=[],cache=new Map()
 for(const time of [...byTime.keys()].sort()){
  const bucket=byTime.get(time),t=gap(time),prev=cache.get(t-5)
  const total=[...bucket.values()].reduce((v,r)=>v+r.amount,0)
  let sum=0,u=0,f=0,base=0,matched=0
  const byGroup=new Map(),members=[]
  for(const q of bucket.values()){
   const s=stocks.get(q.id),i=names.indexOf(s.sector),old=prev?.get(q.id)
   const delta=old&&q.amount>=old.amount?q.amount-old.amount:null
   if(delta!=null){base+=delta;matched++}
   if(!byGroup.has(i))byGroup.set(i,{n:0,u:0,p:0,a:0,d:0,k:0})
   const g=byGroup.get(i)
   g.n++;g.u+=+(q.pct>0);g.p+=q.pct;g.a+=q.amount
   if(delta!=null){g.k++;g.d+=delta}
   sum+=q.pct;u+=+(q.pct>0);f+=+(q.pct<0)
   members.push({q,i,delta,name:s.name})
  }
  const valid=base>0&&matched>=10&&matched>=.7*Math.max(bucket.size,prev?.size||0)
  const groups=[]
  for(const [i,g] of byGroup)if(i>=0)groups.push([i,g.n,g.u,g.p/g.n*10,g.a/total*10000,valid&&g.k>=3&&g.k>=.7*g.n?g.d/base*10000:null,null])
  frames.push([time,bucket.size,[bucket.size,u,f,sum/bucket.size*10,groups],null,members])
  cache.set(t,bucket)
 }
 return {frames,day,stride:ticks.stride||1}
}
function graph(values,line,w=300,h=72){
 const valid=values.filter(ok)
 if(!valid.length)return ''
 let lo=Math.min(...valid,0),hi=Math.max(...valid,0)
 if(hi===lo)hi=lo+1
 const y=v=>h-4-((v-lo)/(hi-lo))*(h-8),x=i=>3+(w-6)*i/Math.max(1,values.length-1)
 let path='',dot=''
 values.forEach((v,i)=>{
  if(!ok(v))return
  path+=(i&&ok(values[i-1])?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)
  if(i===values.length-1||!ok(values[i-1])&&!ok(values[i+1]))dot+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="2" fill="'+line+'"/>'
 })
 return '<svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><path d="M0 '+y(0)+'H'+w+'" stroke="#38536d" stroke-dasharray="4 4"/><path d="'+path+'" stroke="'+line+'" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+dot+'</svg>'
}
function partition(rows,x,y,w,h,out){
 if(!rows.length)return
 if(rows.length===1){out.set(rows[0].i,{x,y,w,h});return}
 const sum=rows.reduce((n,r)=>n+r.weight,0)
 let v=0,j=0
 while(j<rows.length-1&&(!j||Math.abs(v+rows[j].weight-sum/2)<Math.abs(v-sum/2)))v+=rows[j++].weight
 const k=v/sum
 if(w>=h){
  partition(rows.slice(0,j),x,y,w*k,h,out)
  partition(rows.slice(j),x+w*k,y,w*(1-k),h,out)
 }else{
  partition(rows.slice(0,j),x,y,w,h*k,out)
  partition(rows.slice(j),x,y+h*k,w,h*(1-k),out)
 }
}
function breathe(rows,width,height,rects,prev){
 const balls=rows.map(r=>{
  const b=rects.get(r.i),old=prev.get(r.i)
  const rad=Math.min(width*.22,height*.29,Math.sqrt(b.w*b.h/Math.PI)*.76)
  const cx=(b.x+b.w/2)*.65+width*.175,cy=(b.y+b.h/2)*.65+height*.175
  return {i:r.i,r:rad,x:old?.x??cx,y:old?.y??cy,cx,cy}
 })
 for(let iter=0;iter<52;iter++){
  for(let i=0;i<balls.length;i++){
   const b=balls[i]
   if(iter<24){b.x+=(b.cx-b.x)*.09;b.y+=(b.cy-b.y)*.09}
   for(let j=0;j<i;j++){
    const a=balls[j],dx=b.x-a.x||.1,dy=b.y-a.y||.1,d=Math.hypot(dx,dy)
    const force=(a.r+b.r+4-d)/d
    if(force<=0)continue
    const f=a.r/(a.r+b.r)
    b.x+=dx*force*f;b.y+=dy*force*f;a.x-=dx*force*(1-f);a.y-=dy*force*(1-f)
   }
   b.x=Math.min(width-b.r-2,Math.max(b.r+2,b.x))
   b.y=Math.min(height-b.r-2,Math.max(b.r+2,b.y))
  }
 }
 for(const b of balls){
  prev.set(b.i,{x:b.x,y:b.y})
  rects.set(b.i,{x:b.x-b.r,y:b.y-b.r,w:2*b.r,h:2*b.r})
 }
}
window.openTideReplay=function(root,data,device){
 if(data?.version!==1)throw Error('时间机器版本不匹配')
 root._detachReplay?.()
 root.innerHTML=schema
 const $=q=>root.querySelector(q), el=id=>$('#rw'+id)
 let mode='minute',view='orb',steady=false,focus=-1,chosen='',frames=[],pos=0,timer=0,loading=0
 let last='',positions=new Map(),deviceData,board=[],cache=new Map()
 const names=data.names,stage=el('Stage'),slider=el('Seek'),details=el('Details')
 const daily=()=>mode==='daily',deviceMode=()=>mode==='device',rolling=()=>!daily()&&el('Interval').value==='rolling'
 const mark=(key,v)=>root.querySelectorAll('[data-rw-'+key+']').forEach(e=>e.setAttribute('aria-pressed',e.getAttribute('data-rw-'+key)===v))
 const frameValue=f=>f?.[steady?3:2]||[0,null,null,null,[]]
 const when=j=>frames[j]?.[0]||'—'
 const title=t=>daily()?t:chosen+' '+t
 const drawDelay=()=>Math.round(3000/Number(el('Speed').value))
 function stop(){
  clearTimeout(timer);timer=0;el('Play').textContent='▶';el('Play').setAttribute('aria-label','播放')
 }
 function play(){
  if(timer)return stop()
  if(!frames.length)return
  if(pos===frames.length-1){pos=0;draw()}
  el('Play').textContent='Ⅱ';el('Play').setAttribute('aria-label','暂停')
  function tick(){
   if(document.hidden||!stage.clientWidth||pos>=frames.length-1)return stop()
   pos++;draw()
   if(pos===frames.length-1)return stop()
   timer=setTimeout(tick,drawDelay())
  }
  timer=setTimeout(tick,drawDelay())
 }
 function rowsAt(j){
  const frame=frames[j]
  if(!frame)return []
  if(focus>=0&&deviceMode()){
   if(cache.has(j))return cache.get(j)
   const members=frame[4].filter(r=>r.i===focus)
   const mass=members.reduce((v,r)=>v+(rolling()?r.delta||0:r.q.amount),0)
   if(!mass)return []
   const result=members.map(({q,delta,name})=>({i:q.id,title:name,p:q.pct,n:1,stock:true,price:q.price,
    share:rolling()?(ok(delta)?delta*10000/mass:null):q.amount*10000/mass,raw:rolling()?delta:q.amount}))
   cache.set(j,result)
   return result
  }
  return frameValue(frame)[4].map(r=>({i:r[0],title:names[r[0]],n:r[1],breadth:r[2]*100/r[1],p:r[3]/10,share:r[rolling()?5:4],delta:r[6]}))
 }
 function series(i,count=42){
  const values=[]
  for(let j=Math.max(0,pos-count+1);j<=pos;j++){
   if(!daily()&&values.length&&gap(when(j))-gap(when(j-1))>(mode==='five'?5:1))values.push(null)
   values.push(rowsAt(j).find(v=>v.i===i)?.p??null)
  }
  return values
 }
 function explain(){
  const dev=deviceMode(),sub=dev?'仅此浏览器已看盘时段，长时段按分钟抽帧，不补缺口':daily()?'行业收盘 · '+frames.length+' 个交易日':mode==='five'?'行业回放 · 沪深 5 分钟线':'行业回放 · 盘中 1 分钟抽样'
  el('Note').innerHTML='<b>'+sub+'</b><span>'+(dev?(deviceData?.stride>1?'已抽帧 · ':'')+'选行业看个股，点「重读」更新。':'行情截至 '+title(when(frames.length-1))+' · 北京时间')+'</span>'
  el('Explain').innerHTML='<p>行业档仅含自算汇总。1 分钟使用本地分批采样，5 分钟取已核验的沪深归档，不含北交所。逐日收盘按未复权数据计算。日期与行情时点对应，缺席证券不向前填价，行业分类采用固定名录。</p>'+
   '<p>归档样本需价格、涨跌幅和累计成交额有效。每帧至少 10 只、每行业至少 3 只才展示行业值，未分类及小样本计入总分母。等权涨跌是样本个股涨跌幅均值。广度是上涨占比。单个行业涨幅四舍五入到 0.1%，成交占比保留两位小数。</p>'+
   '<p>连续样本只看连续 6 个同源分钟且成交未回退的股票，午休后重新累计。占比差与近 5 分钟成交使用相隔 5 分钟的共同样本，逐日占比差对比上一个交易日。共同样本须覆盖两端至少 70%，整体不少于 10 只，行业不少于 3 只。仅统计相对成交活跃度，不能判断资金净流向。</p>'+
   '<p>本机分时只用本浏览器最近记录的一个交易日，可查看单只，不设行业最低数量。个股占比以所选行业为分母。底栏柱高显示各帧相对样本数。占比差单位为百分点，始终比较累计占比。设备上的数据不会上传。</p>'
 }
 function axis(){
  const c=el('Density'),w=c.clientWidth,h=c.clientHeight,scale=Math.min(devicePixelRatio||1,2)
  c.width=w*scale;c.height=h*scale
  const ctx=c.getContext('2d')
  ctx.scale(scale,scale)
  const n=frames.length,top=Math.max(1,...frames.map(f=>frameValue(f)[0]))
  frames.forEach((f,i)=>{
   const v=frameValue(f)[0]/top
   ctx.fillStyle=v<.6?'#b6874b':'#306f78'
   ctx.fillRect(w*i/n,h*(1-v),Math.max(1,w/n-1),h*v)
  })
  el('Ticks').innerHTML=[0,Math.floor((n-1)/2),n-1].map(i=>'<span>'+(daily()?when(i).slice(5):when(i))+'</span>').join('')
 }
 function resetStage(){
  last='';positions.clear();cache.clear();stage.replaceChildren()
 }
 function apply(){
  if(mode==='minute'||mode==='five')frames=data[mode][chosen]||[]
  if(daily())frames=data.daily
  if(deviceMode())frames=deviceData?.frames||[]
  pos=Math.max(0,frames.length-1)
  slider.max=pos
  slider.disabled=frames.length<2
  el('Play').disabled=frames.length<2
  const keys=new Set()
  for(const f of frames)for(const g of frameValue(f)[4])keys.add(g[0])
  const options=[...keys].sort((a,b)=>a-b)
  if(!keys.has(focus))focus=-1
  el('Scope').innerHTML='<option value="-1">全部行业</option>'+options.map(i=>'<option value="'+i+'">'+esc(names[i])+'</option>').join('')
  el('Scope').value=focus
  explain()
  resetStage()
  axis()
  draw()
 }
 async function load(m,day){
  const seq=++loading
  stop()
  mode=m;focus=-1;steady=false
  for(const option of el('Sort').options)option.disabled=false
  mark('mode',mode)
  el('Steady').hidden=mode!=='minute'
  el('Steady').setAttribute('aria-pressed','false')
  el('Refresh').hidden=!deviceMode()
  el('Interval').hidden=daily()
  el('Interval').value='all'
  el('Day').hidden=daily()||deviceMode()
  if(deviceMode()){
   try{
    el('Note').textContent='正在读取此浏览器当日行情…'
    const ticks=await window.readTideReplayTicks?.()||[]
    if(seq!==loading)return
    deviceData=packDevice(ticks,device,names)
    chosen=deviceData.day
   }catch{deviceData=null}
   if(seq!==loading)return
  }else if(!daily()){
   const days=Object.keys(data[m]).sort().reverse()
   chosen=days.includes(day)?day:days[0]
   el('Day').innerHTML=days.map(d=>'<option value="'+d+'">'+d+'</option>').join('')
   el('Day').value=chosen
  }
  apply()
 }
 function selectFrame(j){
  stop();pos=Math.max(0,Math.min(j,frames.length-1));draw()
 }
 function bubbles(rows){
  const heat=view==='heat',width=stage.clientWidth,height=stage.clientHeight
  const max=heat?(width<560?24:55):(width<560?18:34)
  const list=rows.filter(r=>ok(r.share)&&r.share>0).sort((a,b)=>b.share-a.share).slice(0,max)
  const picked=rows.find(r=>r.i===focus&&r.share>0)
  if(picked&&!list.includes(picked))list.splice(max-1,1,picked)
  if(!list.length)return empty()
  const boxes=new Map()
  const keep=new Set()
  const base=list[0].share
  for(const row of list)row.weight=Math.max(.035,Math.sqrt(row.share/base))
  list.sort((a,b)=>String(a.i).localeCompare(String(b.i)))
  partition(list,3,3,width-6,height-6,boxes)
  if(!heat)breathe(list,width,height,boxes,positions)
  const nodes=new Map(Array.from(stage.querySelectorAll('.rw-item')).map(x=>[x.dataset.rwDetail,x]))
  const blank=stage.querySelector('.rw-empty');if(blank)blank.remove()
  for(const row of list){
   const key=String(row.i),{x,y,w,h}=boxes.get(row.i)
   keep.add(key)
   let b=nodes.get(key)
   if(!b){
    b=document.createElement('button');b.dataset.rwDetail=key
    stage.append(b)
   }
   b.className='rw-item '+(heat?'rw-tile':'rw-ball')+(focus>=0&&!row.stock&&focus!==row.i?' rw-dim':'')
   const delta=heat?3:0
   b.style.width=Math.max(4,w-delta)+'px'
   b.style.height=Math.max(4,h-delta)+'px'
   b.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)'
   b.style.setProperty('--rw-tone',shade(row.p))
   const rgb=row.p>0?'199,60,77':row.p<0?'9,142,108':'61,80,102'
   b.style.setProperty('--rw-fill','rgba('+rgb+','+Math.min(.98,.44+Math.abs(row.p)/9)+')')
   b.setAttribute('aria-label',row.title+' '+pct(row.p))
   const fs=Math.floor(Math.min(width<560?14:18,h/3,w/(row.title.length+(heat?.75:1.15))))
   const label=fs>=11?row.title:(w>=47&&h>=39?row.title.slice(0,2)+'…':'')
   const number=w>=46&&h>=20?pct(row.p):''
   b.style.fontSize=Math.max(10,fs)+'px'
   b.innerHTML=(label?'<b>'+esc(label)+'</b>':'')+(number?'<span>'+number+'</span>':'')+
      (heat&&w>100&&h>82?graph(series(row.i,24),'#e0fff9',220,40):'')
  }
  for(const [id,elmt] of nodes)if(!keep.has(id))elmt.remove()
  el('Legend').textContent='显示 '+list.length+' 个 · 面积按成交占比开方缩放 · 红涨绿跌 · 点选查看轨迹'
 }
 function empty(){
  const text=frames.length?(steady&&!frameValue(frames[pos])[0]?'此时未形成连续 6 分钟样本':rolling()?'此时缺少可比的近 5 分钟成交，试试日内累计':deviceMode()?'此帧没有所选行业的可用样本':'此时没有达到展示门槛的行业'):'此浏览器还没有可用分时。交易时段在行情页保持前台浏览，再回来点「重读」。'
  const canCompare=rolling()&&mode==='minute'&&!steady&&frames[pos]?.[3]?.[4]?.some(g=>g[5]>0)
  stage.innerHTML='<div class="rw-empty">'+text+(canCompare?'<button class="rw-jump" id="rwCompare">改用连续样本查看</button>':'')+'</div>'
  el('Legend').textContent='样本不足的区间留空'
 }
 function river(rows){
  const current=rows.filter(r=>r.share>0).sort((a,b)=>b.share-a.share).slice(0,5)
  if(!current.length)return empty()
  const picked=rows.find(r=>r.i===focus&&r.share>0)
  if(picked&&!current.includes(picked))current.splice(4,1,picked)
  const n=Math.min(pos+1,daily()?65:90),first=pos-n+1
  const width=stage.clientWidth,height=stage.clientHeight
  let canvas=stage.querySelector('canvas')
  if(!canvas){canvas=document.createElement('canvas');stage.replaceChildren(canvas)}
  const dpr=Math.min(devicePixelRatio||1,2)
  canvas.width=width*dpr;canvas.height=height*dpr
  canvas.style.width=width+'px';canvas.style.height=height+'px'
  const c=canvas.getContext('2d');c.scale(dpr,dpr)
  const w=width-46,h=height-59,x=j=>w*(j-first)/Math.max(1,n-1)+38
  c.font='11px sans-serif';c.fillStyle='#99aec6';c.strokeStyle='#26394c'
  for(let k=0;k<=4;k++){
   const y=16+k*h/4
   c.fillText(100-k*25+'%',2,y+4);c.beginPath();c.moveTo(36,y);c.lineTo(w+38,y);c.stroke()
  }
  const lines=[]
  for(let j=first;j<=pos;j++){
   const group=rowsAt(j)
   const weights=current.map(r=>group.find(z=>z.i===r.i)?.share)
   if(weights.some(n=>!ok(n))){lines.push(null);continue}
   let v=0
   lines.push([0,...weights.map(weight=>v=Math.min(10000,v+weight)),10000].map(z=>16+(1-z/10000)*h))
  }
  const keys=current.map((r,i)=>({title:r.title,i:r.i,color:blend[i]}))
  keys.push({title:'其余样本',i:null,color:blend[5]})
  for(let a=0;a<n;a++){
   if(!lines[a])continue
   let b=a
   while(lines[b+1]&&(daily()||gap(when(first+b+1))-gap(when(first+b))<=(mode==='five'?5:1)))b++
   keys.forEach((r,k)=>{
    c.fillStyle=r.color
    if(a===b){c.fillRect(x(first+a)-1,lines[a][k+1],2,lines[a][k]-lines[a][k+1]);return}
    c.beginPath();c.moveTo(x(first+a),lines[a][k])
    for(let j=a+1;j<=b;j++)c.lineTo(x(first+j),lines[j][k])
    for(let j=b;j>=a;j--)c.lineTo(x(first+j),lines[j][k+1])
    c.closePath();c.fill()
   })
   a=b
  }
  c.fillStyle='#b8cada';c.fillText(when(first),36,height-18)
  if(n>1){c.textAlign='right';c.fillText(when(pos),width-8,height-18)}
  el('Legend').innerHTML=keys.map(r=>'<button '+(r.i!==null?'data-rw-detail="'+esc(r.i)+'"':'disabled')+'><i style="background:'+r.color+'"></i>'+esc(r.title)+'</button>').join('')+
   '<span>按当前帧前五项回看成交占比，缺项处断开</span>'
 }
 function rank(rows){
  const stocks=deviceMode()&&focus>=0
  el('RankTitle').textContent=stocks?names[focus]:'板块轮动'
  el('Columns').innerHTML=(stocks?['个股 · 涨跌','占比','价格','代码']:['行业 · 等权涨跌',rolling()?'近5分占比':'成交占比','占比差','上涨广度']).map(t=>'<span>'+t+'</span>').join('')
  const order=el('Sort').value
  const val=r=>order==='return'?r.p:order==='breadth'?r.breadth:order==='less'?(ok(r.delta)?-r.delta:null):r[order]
  const sorted=rows.slice().sort((a,b)=>(val(b)??-1e7)-(val(a)??-1e7))
  el('Rank').innerHTML=sorted.map(r=>'<button data-rw-detail="'+esc(r.i)+'" '+(r.i===focus?'class="rw-focus"':'')+'><span>'+esc(r.title)+' <em class="'+tone(r.p)+'">'+pct(r.p)+'</em></span><span>'+share(r.share)+'</span>'+
   (stocks?'<span>'+r.price.toFixed(2)+'</span><span>'+esc(r.i.slice(0,6))+'</span>':'<span class="'+tone(r.delta)+'">'+(ok(r.delta)?(r.delta>0?'+':'')+(r.delta/100).toFixed(2):'—')+'</span><span>'+Math.round(r.breadth)+'%</span>')+
   '</button>').join('')||'<p>本帧暂无可用排行</p>'
 }
 function draw(){
  const f=frames[pos],a=frameValue(f),rows=rowsAt(pos)
  board=rows
  slider.value=pos
  el('Time').innerHTML=frames.length?'<b>'+when(pos)+'</b><small>'+(daily()?'交易日收盘':chosen)+'</small>':'—'
  el('No').textContent=frames.length?(pos+1)+' / '+frames.length:'—'
  el('Prev').disabled=!pos;el('Next').disabled=pos===frames.length-1||!frames.length
  const line=(name,val,style='')=>'<div><small>'+name+'</small><b class="'+style+'">'+val+'</b></div>'
  el('Metrics').innerHTML=line('有效 / 全 A 名录',num(a[0])+' <small>/ '+num(data.total)+'</small>')+
   line('上涨 · 下跌',ok(a[1])?'<span class="rw-red">'+num(a[1])+'</span> · <span class="rw-green">'+num(a[2])+'</span>':'—')+
   line('样本等权涨跌',ok(a[3])?pct(a[3]/10):'—',tone(a[3]))+line('可见行业',a[4].length)
  if(view!==last){resetStage();last=view}
  mark('view',view)
  if(!rows.length)empty()
  else if(view==='river')river(rows)
  else bubbles(rows)
  rank(rows)
 }
 function detail(key){
  const row=board.find(r=>String(r.i)===key)
  if(!row)return
  stop()
  el('Name').textContent=row.title+(row.stock?' · '+key:'')
  const vals=series(row.i,90)
  const src=row.stock?'当前样本价 '+row.price.toFixed(2)+' 元':'有效 '+num(row.n)+' 只 · 上涨广度 '+Math.round(row.breadth)+'%'
  const go=deviceMode()&&!row.stock?'<button class="rw-jump" id="rwDrill">展开本行业个股</button>':''
  const link=!row.stock&&!deviceMode()?'<button class="rw-jump" id="rwPin">在图中聚焦此行业</button>':''
  el('DetailBody').innerHTML='<small>'+title(when(pos))+' · '+src+'</small><div class="rw-readout"><strong class="'+tone(row.p)+'">'+pct(row.p)+'</strong><span>成交占比 '+share(row.share)+'</span></div>'+
   graph(vals,shade(row.p))+'<div class="rw-bar"><small>'+when(Math.max(0,pos-89))+'</small><small>'+when(pos)+'</small></div>'+
   '<p>'+(daily()?'近 90 个交易日':'截至此帧，最多 90 个时点')+' · '+(row.stock?'个股涨跌':'行业样本等权涨跌')+' · 缺样本处留空</p>'+
   (row.stock?'<p>'+(rolling()?'近 5 分钟':'日内累计')+'成交额 '+(row.raw==null?'样本不足':num(Math.round(row.raw))+' 元')+'</p>':('<p>累计成交占比较'+(daily()?'上一收盘':'5 分钟前')+'变化 '+(ok(row.delta)?(row.delta>0?'+':'')+(row.delta/100).toFixed(2)+' 个百分点':'暂不可比')+'。</p>'))+go+link
  if(!details.open)details.showModal()
 }
 function setScope(n){
  stop();focus=n;el('Scope').value=n
  for(const option of el('Sort').options)option.disabled=deviceMode()&&n>=0&&['delta','less','breadth'].includes(option.value)
  if(el('Sort').selectedOptions[0]?.disabled)el('Sort').value='share'
  resetStage();draw()
 }
 function click(e){
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(d.rwMode)return load(d.rwMode,chosen)
  if(d.rwView){view=d.rwView;draw();return}
  if(d.rwDetail!=null)return detail(d.rwDetail)
  if(b.id==='rwPlay')return play()
  if(b.id==='rwPrev')return selectFrame(pos-1)
  if(b.id==='rwNext')return selectFrame(pos+1)
  if(b.id==='rwCompare')return el('Steady').click()
  if(b.id==='rwSteady'){stop();steady=!steady;b.setAttribute('aria-pressed',steady);axis();resetStage();draw();return}
  if(b.id==='rwRefresh')return load('device')
  if(b.id==='rwClose'){details.close();return}
  if(b.id==='rwPin'||b.id==='rwDrill'){
   const row=board.find(r=>el('Name').textContent===r.title)
   details.close()
   if(row)setScope(row.i)
  }
 }
 root.addEventListener('click',click)
 el('Day').onchange=e=>load(mode,e.target.value)
 el('Interval').onchange=()=>{stop();resetStage();draw()}
 el('Scope').onchange=e=>setScope(+e.target.value)
 el('Sort').onchange=()=>rank(board)
 slider.oninput=e=>selectFrame(+e.target.value)
 const onHide=()=>{if(document.hidden)stop()}
 document.addEventListener('visibilitychange',onHide)
 window.addEventListener('pagehide',stop)
 const observer=new ResizeObserver(()=>{if(stage.clientWidth){axis();draw()}else stop()})
 observer.observe(stage)
 root._detachReplay=()=>{
  stop();++loading;observer.disconnect()
  root.removeEventListener('click',click)
  document.removeEventListener('visibilitychange',onHide)
  window.removeEventListener('pagehide',stop)
 }
 return load('minute')
}
})()
