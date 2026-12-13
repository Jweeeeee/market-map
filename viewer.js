'use strict';
window.TIDE_FILE={"hash":"2185ff56a4319217f37abf5baaadf8a3166a5013ba861402f67bd04123048fb1","size":25569195,"date":"2026-12-11","name":"潮汐-2026-12-11.tide"};
;(() => {
  'use strict'
  let cached = false, temporary = false, notice = ''
  const options = () => window.TIDE_FILE

  // Keep only the original bytes. Re-verify the entire package on every read.
  async function unpack(buffer) {
    const {hash, size} = options()
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== size || size < 40)
      throw Error('文件大小不符。请选择本期完整的 .tide 文件。')
    if (!window.crypto?.subtle || !window.DecompressionStream)
      throw Error('此浏览器无法校验或解压。请使用新版浏览器打开 HTTPS 网页。')
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))
    if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== hash)
      throw Error('文件校验未通过。请核对日期，或重新传输原文件。')
    const n = new DataView(buffer).getUint32(0, true)
    if (n < 18 || n > size - 22) throw Error('行情包结构异常，请重新选择。')
    const stream = new Blob([new Uint8Array(buffer, 4, n)]).stream()
    const data = await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json()
    if (!Array.isArray(data?.items) || !data.items.length)
      throw Error('文件没有可用行情，请重新选择。')
    return {data, water: new Uint8Array(buffer, 4 + n)}
  }

  function store(action, bytes) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('tide-public-viewer', 1)
      let stopped = false
      const timer = setTimeout(fail, 4000)
      function fail() {
        stopped = true
        clearTimeout(timer)
        reject(Error('浏览器无法访问本地缓存。'))
      }
      request.onerror = request.onblocked = fail
      request.onupgradeneeded = () => request.result.createObjectStore('packs')
      request.onsuccess = () => {
        clearTimeout(timer)
        const db = request.result
        if (stopped) { db.close(); return }
        try {
          const tx = db.transaction('packs', action === 'get' ? 'readonly' : 'readwrite')
          const packs = tx.objectStore('packs')
          const op = action === 'put' ? packs.put(bytes, 'active') : packs[action]('active')
          tx.oncomplete = () => resolve(op.result)
          tx.onabort = fail
        } catch { fail() } finally { db.close() }
      }
    })
  }

  async function restore() {
    let buffer
    try { buffer = await store('get') } catch { return null }
    if (!buffer) return null
    cached = true
    try { return await unpack(buffer) }
    catch {
      notice = '已保存的文件与本期不符。可清除缓存或重新选择。'
      return null
    }
  }

  function open() {
    if (document.getElementById('tide-import')) return
    const dialog = document.createElement('dialog')
    dialog.id = 'tide-import'
    dialog.setAttribute('aria-labelledby', 'tide-heading')
    dialog.innerHTML = `
      <div class="ti-top">
        <h2 id="tide-heading">打开完整行情</h2>
        <button type="button" class="ti-close" aria-label="关闭">×</button>
      </div>
      <p>把行情包保存到这台设备，再选择文件。行情只在浏览器内读取，不会上传。</p>
      <div class="ti-file">
        <strong></strong>
        <span></span>
      </div>
      <input type="file" hidden aria-label="选择潮汐行情包">
      <button type="button" class="ti-load">选择行情包</button>
      <div class="ti-message" aria-live="polite" role="status"></div>
      <small>如浏览器允许，会在这台设备上记住行情包。清除缓存不会删除原文件。</small>
      <button type="button" class="ti-clear" hidden>清除缓存，返回研究版</button>
    `
    const pick = selector => dialog.querySelector(selector)
    const file = pick('input'), load = pick('.ti-load'), clear = pick('.ti-clear')
    const message = pick('.ti-message'), close = pick('.ti-close')
    const {name, size, date} = options()
    pick('strong').textContent = name
    pick('.ti-file span').textContent = date + ' 收盘快照 · ' + (size / 1e6).toFixed(1) + ' MB'
    message.textContent = notice || (temporary ? '仅本次使用，刷新后返回研究版。' : cached ? '当前行情包已保存在此浏览器。' : '')
    clear.hidden = !cached && !temporary
    if (temporary && !cached) clear.textContent = '返回研究版'
    let busy = false
    function progress(text, pending) {
      busy = load.disabled = clear.disabled = close.disabled = pending
      message.textContent = text
      message.classList.toggle('ti-failure', !pending)
    }
    dialog.oncancel = event => { if (busy) event.preventDefault() }
    dialog.onclose = () => dialog.remove()
    close.onclick = () => dialog.close()
    load.onclick = () => file.click()
    clear.onclick = async () => {
      progress('正在返回研究版…', true)
      try {
        if (cached) await store('delete')
        location.reload()
      } catch { progress('未能清除缓存，请检查浏览器存储权限后重试。', false) }
    }
    file.onchange = async () => {
      const selected = file.files[0]
      if (!selected || busy) return
      file.value = ''
      if (selected.size !== size) {
        progress('文件大小不符。请核对上方文件名和大小后重试。', false)
        return
      }
      progress('正在校验并打开行情包…', true)
      try {
        const bytes = await selected.arrayBuffer()
        const result = await unpack(bytes)
        try { await store('put', bytes) }
        catch {
          if (typeof window.onTideOnce !== 'function') {
            progress('浏览器未能保存行情包。请检查存储空间或更换浏览器。', false)
            return
          }
          temporary = true
          notice = ''
          await window.onTideOnce(result)
          dialog.close()
          return
        }
        location.reload()
      } catch (err) {
        progress(err.constructor === Error ? err.message : '无法打开文件，请重新选择完整的行情包。', false)
      }
    }
    document.body.appendChild(dialog)
    dialog.showModal()
  }

  window.TideImport = Object.freeze({restore, open})
})()

async function runMap(snapshot){
let orbFrame=0,orbGroup='',orbMode='free',paused=matchMedia('(prefers-reduced-motion: reduce)').matches
function stopOrbs(){cancelAnimationFrame(orbFrame);orbFrame=0}
function startOrbs(){
 stopOrbs();hideTip()
 const canvas=$('#orbs'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight-28
 const scale=Math.min(devicePixelRatio||1,2),mobile=w<660
 canvas.width=w*scale;canvas.height=(h+28)*scale;ctx.scale(scale,scale)
 const layouts=[['free','自由流动'],['split','涨跌分层']]
 if(orbGroup==='')layouts.push(['cluster','板块聚类'])
 else if(orbMode==='cluster')orbMode='free'
 $('#orbControls').innerHTML='<div class="switch">'+layouts.map(([v,t])=>'<button data-layout="'+v+'" class="'+(orbMode===v?'on':'')+'">'+t+'</button>').join('')+'</div><button id="freeze" class="tbtn">'+ic(paused?'play':'pause')+(paused?'继续':'暂停')+'</button>'
 $$('[data-layout]').forEach(b=>b.onclick=()=>{orbMode=b.dataset.layout;startOrbs()})
 $('#freeze').onclick=()=>{paused=!paused;$('#freeze').innerHTML=ic(paused?'play':'pause')+(paused?'继续':'暂停');if(!paused)wake()}
 const limit=mobile?32:Math.min(100,Math.max(45,Math.floor(w*h/9200)))
 const local=groups[+orbGroup], cluster=orbMode==='cluster'&&orbGroup===''
 let arr=(orbGroup===''?stocks:local.visible).filter(s=>ok(s.weight)).slice(0,limit)
 if(mode==='both'&&orbGroup===''){
  const hk=stocks.filter(s=>s.board==='hk'&&ok(s.weight)).slice(0,Math.floor(limit/3))
  arr=stocks.filter(s=>s.board!=='hk'&&ok(s.weight)).slice(0,limit-hk.length).concat(hk)
 }
 const groupList=groups.filter(g=>g.visible.length).slice(0,mobile?4:6)
 if(cluster){
  let seen=new Set()
  arr=groupList.flatMap(g=>g.visible.filter(s=>!seen.has(s.id)).slice(0,Math.floor(limit/groupList.length)).map(s=>{seen.add(s.id);return s}))
 }
 if(!cluster&&picked&&ok(picked.weight)&&!arr.includes(picked)&&(orbGroup===''?stocks:local.visible).includes(picked))arr.splice(-1,1,picked)
 bubbleIds=arr.map(s=>s.id)
 $('#orbHint').textContent=arr.length?'展示 '+arr.length+' 只 · 拖动气泡，点击查看详情':'该范围暂无可用指标'
 canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onpointerleave=null
 if(!arr.length)return
 const cols=mobile?2:3,rows=Math.ceil(groupList.length/cols)
 const max=Math.max(...arr.map(s=>s.weight))||1
 const points=arr.map((s,i)=>{
  let x=w/2,y=h/2,phase=i*2.399963
  if(orbMode==='split'){if(mobile)y=h*(s.change>=0?.26:.74);else x=w*(s.change>=0?.26:.74)}
  if(cluster){let n=groupList.findIndex(g=>g.visible.includes(s));x=w*((n%cols)+.5)/cols;y=h*(Math.floor(n/cols)+.55)/rows}
  return {s,x:x+Math.cos(phase)*w*.27*Math.sqrt(i/arr.length),y:y+Math.sin(phase)*h*.31*Math.sqrt(i/arr.length),vx:0,vy:0,ox:x,oy:y,phase,r:.29+.71*Math.sqrt(s.weight/max)}
 })
 const fit=Math.sqrt(w*h*(cluster?.41:.505)/(Math.PI*sum(points.map(p=>p.r**2))))
 points.forEach(p=>p.r=Math.min(w*.26,h*.25,mobile?76:122,p.r*fit))
 const stamp=[mode,orbMode,orbGroup,groupBy,w,h].join('/')
 for(const p of points){
  const old=orbPositions.get(p.s.id)
  if(old?.zone===stamp)Object.assign(p,{x:old.x,y:old.y,vx:old.vx,vy:old.vy})
  p.zone=stamp
 }
 orbPositions=new Map(points.map(p=>[p.s.id,p]))
 let drag,hover,start,last=0
 const at=e=>points.find(p=>Math.hypot(p.x-e.offsetX,p.y-e.offsetY)<p.r)
 canvas.onpointerdown=e=>{drag=at(e);if(!drag)return;canvas.setPointerCapture(e.pointerId);start=[e.offsetX,e.offsetY];hideTip();wake()}
 canvas.onpointermove=e=>{
  if(drag){drag.vx=(e.offsetX-drag.x)*.28;drag.vy=(e.offsetY-drag.y)*.28;drag.x=e.offsetX;drag.y=e.offsetY;return}
  hover=at(e);canvas.style.cursor=hover?'grab':'default';showTip(hover?.s,e);wake()
 }
 canvas.onpointerup=e=>{
  if(!drag)return
  const p=drag;drag=null;hover=null
  if(Math.hypot(e.offsetX-start[0],e.offsetY-start[1])<8)openDetail(p.s)
  wake()
 }
 canvas.onpointercancel=()=>{drag=null;hover=null;wake()}
 canvas.onpointerleave=()=>{hover=null;hideTip();wake()}
 function step(t,warm){
  for(let p of points)if(p!==drag){
   let force=cluster?.0018:orbMode==='split'?.001:.00032
   p.vx=p.vx*.93+force*(p.ox-p.x)+Math.sin(t*.0011+p.phase)*.16
   p.vy=p.vy*.93+force*(p.oy-p.y)+Math.cos(t*.0008+p.phase)*.16
   p.x+=p.vx;p.y+=p.vy
  }
  for(let rep=0;rep<(warm?2:4);rep++)for(let i=0;i<points.length;i++){
   const a=points[i]
   for(let j=i+1;j<points.length;j++){
    const b=points[j],dx=a.x-b.x,dy=a.y-b.y,r=a.r+b.r+3
    if(Math.abs(dx)>=r||Math.abs(dy)>=r)continue
    let d=Math.sqrt(dx*dx+dy*dy)||.01;if(d>=r)continue
    let push=(r-d)/d,f=a===drag?0:b===drag?1:b.r/(a.r+b.r)
    a.x+=dx*push*f;a.y+=dy*push*f;b.x-=dx*push*(1-f);b.y-=dy*push*(1-f)
    if(!rep&&a!==drag){a.vx*=.95;a.vy*=.95}if(!rep&&b!==drag){b.vx*=.95;b.vy*=.95}
   }
   a.x=Math.max(a.r+2,Math.min(w-a.r-2,a.x));a.y=Math.max(a.r+2,Math.min(h-a.r-2,a.y))
  }
 }
 function paint(p){
 const {s,x,y,r}=p,focused=hover===p||drag===p||s===picked
  const rgb=s.change>0?'255,84,98':s.change<0?'27,224,169':'151,167,196'
  const rgba=a=>'rgba('+rgb+','+a+')',power=.43+level(s.change)*.12
  let grad=ctx.createRadialGradient(x-r*.08,y-r*.1,0,x,y,r)
  grad.addColorStop(0,rgba(power*.35));grad.addColorStop(.58,rgba(power*.19));grad.addColorStop(.88,rgba(power*.42));grad.addColorStop(1,rgba(power*.95))
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fillStyle='#0b111d';ctx.fill();ctx.fillStyle=grad;ctx.fill()
  ctx.strokeStyle=focused?'#fff':rgba(.83);ctx.lineWidth=focused?2:1;ctx.stroke()
  ctx.fillStyle='#f8fcff';ctx.textAlign='center';ctx.textBaseline='middle'
  let fs=Math.min(22,r*.41,r*1.78/Math.min(6,s.name.length))
  if(fs>=9){
   ctx.font='600 '+fs+'px "Microsoft YaHei",sans-serif'
   ctx.fillText(s.name,x,y-r*.19,r*1.8)
   ctx.font='bold '+Math.min(23,r*.385)+'px Arial';ctx.fillStyle=s.change>0?'#ffb0b0':s.change<0?'#8dffda':'#ccd6e4';ctx.fillText(pct(s.change),x,y+r*.245,r*1.68)
   if(r>=56){ctx.fillStyle='#ccd3de';ctx.font='11px Arial';ctx.fillText(s.id,x,y-r*.55)}
  }else{ctx.font='bold '+Math.min(13,r*.41)+'px Arial';ctx.fillText(pct(s.change),x,y,r*1.72)}
 }
 function frame(t){
  orbFrame=0
  if(!document.hidden&&(!last||paused||t-last>=30)){
   last=t;if((!paused&&!$('#panel').open)||drag)step(t,false)
   ctx.clearRect(0,0,w,h+28)
   points.forEach(paint)
   if(cluster)groupList.forEach((g,i)=>{
    const x=w*((i%cols)+.5)/cols,y=h*Math.floor(i/cols)/rows+17
    ctx.fillStyle='#09111eec';ctx.font='12px "Microsoft YaHei"';let fw=ctx.measureText(g.key).width+15
    ctx.fillRect(x-fw/2,y-11,fw,22);ctx.fillStyle='#c3d2e6';ctx.fillText(g.key,x,y)
   })
  }
  if(!paused||drag)wake()
 }
 function wake(){if(!orbFrame)orbFrame=requestAnimationFrame(frame)}
 for(let i=0;i<105;i++)step(i*16,true)
 wake()
}

let chartMode='line',span=60,backTo=null,chartHover=-1,menuScroll=0
const dialog=()=>$('#panel')
function show(title,body,prev=null){
 hideTip();backTo=prev
 $('#inside').innerHTML='<div class="dtop">'+(prev?'<button id="back" class="square" aria-label="返回列表" style="transform:rotate(180deg)">'+ic('next')+'</button>':'')+title+'<button id="exit" class="square" aria-label="关闭">'+ic('close')+'</button></div><div class="content">'+body+'</div>'
 if(!dialog().open)dialog().showModal()
 $('#exit').onclick=()=>dialog().close()
 if(prev)$('#back').onclick=prev
 dialog().oncancel=e=>{if(backTo){e.preventDefault();backTo()}}
 dialog().onclick=e=>{if(e.target===dialog()&&e.clientX<dialog().getBoundingClientRect().left)dialog().close()}
}
function openInfo(){
 let html='<p>北京时间 '+date+(inLive?' 腾讯财经分批报价。仅显示有效样本，打开详情时固定截面。':' 历史回放。')+esc(latest?.note||'')+' 下表按当日口径，港股及 ETF 分母为选取样本，北交所缺完整名录。</p><div class="row"><small class="left">范围</small><small>分母</small><small>已载入</small><small>有成交</small><small>可比</small></div>'
 for(let k of boardKeys){
  let a=data.items.filter(s=>s.board===k)
  html+='<div class="row"><span class="left">'+markets[k]+'</span>'+[data.expected[k]??'未知',a.length,a.filter(s=>s.status==='ok').length,a.filter(s=>ok(perf(s,1))).length].map(n=>'<span style="width:44px;text-align:right">'+n+'</span>').join('')+'</div>'
 }
 html+='<h3>读图方法</h3><p>红涨绿跌，灰色为平盘。色阶随所选周期调整。每个板块用可比成分的涨跌幅算术平均，标题显示上涨家数 / 可比家数。停牌、缺前收或历史不足的标的不计入。板块内优先展示所选指标最大的 6–8 只，面积经平方根压缩和最小尺寸调整，点击标题可查看其余成分。小折线展示最近至少 20 根收盘走势，历史较短时展示实际根数。</p><p>单日使用该市场的参考价，多日用最近 N 根个股日线与此前收盘比较，未复权，除权和停牌会影响比较。年线按自然年取基准日前最近有效收盘价，表中缺失项不参与等权比较。设备快照仅含近期日线，年度区间只显示有比较基准的标的。总市值由腾讯行情与股本交叉核对，ETF 对应份额市值。相对成交量为当日与前五根日线的均量之比。成交额、换手和估算流通市值均取截面当日。合看时只用无币种单位的指标，两地分别分组。</p><h3>数据来源</h3>'
 for(let k of boardKeys)html+='<p><b>'+markets[k]+'</b>　'+esc(data.sources[k])+'</p>'
 html+='<p>'+esc(data.source)+'。'+esc(data.newsSource)+'</p><p>尾盘样本 '+Object.keys(data.minutes.items).length+' 只，业务线索 '+Object.keys(data.profiles).length+' 只。'+esc(data.minutes.source)+'</p><p>“沪深主板”按上市板块筛选，不核验账户交易资格。停复牌、风险警示及具体限制以交易所和券商为准。</p>'
 show('<strong>数据覆盖与口径</strong>',html)
}
function stockRow(s){
 return '<button class="row" data-id="'+s.id+'"><span class="left">'+esc(s.name)+'<small>'+s.id+' · '+esc(s.sector)+'</small></span>'+spark(s)+'<span>'+price(s)+'<small>'+unit(s)+'</small></span><b class="'+dir(s.change)+'">'+(reason(s)||pct(s.change))+'</b></button>'
}
let restoreList
function openList(g=null,query='',order='weight',pos=0,count=60){
 if(!g&&orbGroup!=='')g=groups[+orbGroup]
 let base=groupPool(g)
 let title=g?esc(g.key):'搜索 · '+markets[mode]

 show('<strong>'+title+'</strong>',(g?sectorOverview(g,base):'')+'<input id="query" class="filter" type="search" autocomplete="off" placeholder="输入名称或代码" aria-label="搜索当前范围"><div class="values"><div class="tabs" id="sorts"></div><small id="hits"></small></div><div id="results"></div>')
 let field=$('#query');field.value=query
 function update(){
  const key=field.value.trim().toLowerCase()
  let all=base.filter(s=>(s.id+' '+s.name).toLowerCase().includes(key))
  all.sort((a,b)=>{let x=order==='weight'?a.weight:a.change,y=order==='weight'?b.weight:b.change;return Number(!ok(x))-Number(!ok(y))||(order==='low'?x-y:y-x)||a.id.localeCompare(b.id)})
  $('#sorts').innerHTML=[['weight',sizes[metric]],['high','领涨'],['low','领跌']].map(([k,v])=>'<button data-order="'+k+'" class="'+(order===k?'on':'')+'">'+v+'</button>').join('')
  $('#hits').textContent=all.length+' 只'
  $('#results').innerHTML=all.slice(0,count).map(stockRow).join('')+(count<all.length?'<button class="tbtn" id="more">继续显示</button>':'')||'<div class="empty">当前范围没有匹配项</div>'
  if($('#more'))$('#more').onclick=()=>{count+=60;update()}
  $$('[data-order]').forEach(el=>el.onclick=()=>{order=el.dataset.order;count=60;update()})
  restoreList=()=>openList(g,field.value,order,menuScroll,count)
 }
 field.oninput=()=>{count=60;update()};field.onkeydown=e=>{if(e.key==='Enter')$('#results .row')?.click()}
 update();if(!g&&!query)field.focus();$('.content').scrollTop=pos
}
function openDetail(s,origin){
 if(origin===undefined&&dialog().open&&$('#results')){menuScroll=$('.content').scrollTop;origin=restoreList}
 picked=s
 for(let tile of $$('.tile.selected'))tile.classList.remove('selected')
 for(let tile of $$('.tile[data-id="'+s.id+'"]'))tile.classList.add('selected')
 const profile=data.profiles[s.id],stockEvents=(data.news[s.id]||[]).filter(e=>e.date.slice(0,10)<=s.date).sort((a,b)=>b.date.localeCompare(a.date))
 const bars=s.bars,last=bars.at(-1),valid=last?.[0]===s.date&&s.status==='ok'
 const isHK=s.board==='hk',isFund=s.board==='etf',main=s.board==='main'
 const day=perf(s,1),same=data.items.filter(t=>t.sector===s.sector&&(isHK?t.board==='hk':isFund?t.board==='etf':(mode==='both'||mode==='a'?['main','growth','star','bj'].includes(t.board):t.board===s.board))&&ok(perf(t,1)))
 const peers=avg(same.map(t=>t.pct))
 let html='<div class="eyebrow">'+s.id+'　'+markets[s.board]+' · '+esc(s.sector)+'　<span class="tag '+(main?'':'other')+'">'+(main?'主板范围':'仅观察')+'</span></div>'
 html+='<div class="values"><span class="big">'+(s.status==='ok'?price(s):'—')+'</span><small>'+unit(s)+'</small><b class="'+dir(day)+'">'+(ok(day)?pct(day):s.status==='pending'?'待报价':s.status==='halt'?'停牌':'缺比较基准')+'</b><small>当日</small></div><div class="eyebrow">'+(s.stamp||s.date)+' 北京时间 · '+(s.live?'腾讯财经 · 打开时报价':s.status==='pending'?'等待有效报价':'收盘快照')+(s.isST?' · 风险警示':'')+'</div>'
 if(s.other&&index.has(s.other)&&mode==='both')html+='<button class="tbtn" id="counter">查看另一上市地　'+s.other+ic('next')+'</button>'
 else if(s.other&&index.has(s.other))html+='<small>另一上市地 '+s.other+' · 切换到 A＋港股可对照</small>'
 html+='<div class="values">'+s.tags.map(t=>'<span class="tag other">'+esc(t)+'</span>').join('')+'</div>'
 const fmt=x=>ok(x)?x.toFixed(2):'—'
 const vals=[['开盘',valid?price(s,last[1]):'—'],['最高',valid?price(s,last[2]):'—'],['最低',valid?price(s,last[3]):'—'],['成交额 · '+unit(s),val(s.amount)],['成交量 · '+(isFund?'份':'股'),val(s.volume)],['换手率',ok(s.turn)?fmt(s.turn)+'%':'—'],['参考前收',price(s,s.prev)],['相对成交量',ok(s.ratio)?fmt(s.ratio)+'×':'—'],['流通市值',val(s.cap)],['总市值 · '+unit(s),val(s.totalCap)]]
 if(!isFund)vals.push(['市盈率 TTM',fmt(s.pe)],['市净率 MRQ',fmt(s.pb)],['近 60 根最高',bars.length>=60?price(s,Math.max(...bars.slice(-60).map(r=>r[2]))):'—'])
 if(bars.length||isHK&&s.status==='ok'&&localMap){
  html+='<div class="charttools"><div class="tabs" id="types"></div><div class="tabs" id="spans"></div></div><div id="quote"></div><canvas id="chart" aria-label="价格、成交量与事件"></canvas><small id="explain"></small>'
 }else html+='<p>当前仅有收盘快照，暂无该标的历史走势。</p>'
 html+='<div class="perfs">'+periods.map(n=>'<div><small>'+periodName(n)+'</small><b class="'+dir(perf(s,n))+'">'+pct(perf(s,n))+'</b></div>').join('')+'</div>'
 html+='<h3>量价与估值</h3><div class="stats">'+vals.map(([k,v])=>'<div><small>'+k+'</small><b class="'+(k==='最高'?'up':k==='最低'?'down':k==='开盘'&&valid?dir(last[1]-s.prev):'')+'">'+v+'</b></div>').join('')+'</div>'
 html+='<h3>'+(isFund||isHK?'同分类':'同行业')+'对照 · 当日</h3>'
 if(ok(day)&&same.length>1&&s.sector!=='未分类'){
  let diff=day-peers
  html+='<p>'+esc(s.sector)+' 同范围 '+same.length+' 只（含本标的）等权 '+pct(peers)+'，其中 '+same.filter(t=>t.pct>0).length+' 只上涨。该标的'+(diff<0?'落后':'领先')+Math.abs(diff).toFixed(2)+' 个百分点。'+(ok(s.ratio)?'成交量为前五根日线均量的 '+s.ratio.toFixed(2)+' 倍。':'')+'</p>'
 }else html+='<p>没有足够可比行情。</p>'
 html+='<p>异动原因待证。'+(isFund?'先核对跟踪指数、净值和折溢价。':'核对公告是否披露实际合同、交付和收入贡献。仅有题材关联或项目延期时，不能据此确认受益。')+'</p>'
 html+='<p>'+esc(data.sources[s.board])+' “—” 为未收录或不可比。消息点名和历史题材不证明业绩受益。</p>'
 show('<strong>'+esc(s.name)+'</strong>',html,origin)
 if($('#counter'))$('#counter').onclick=()=>openDetail(index.get(s.other),origin)
 chartMode='line';span=period===1||period<0?60:period;chartHover=-1
 if($('#chart')){
  chartSetup()
  if(!bars.length&&isHK||period<0&&localMap)chooseSpan(period<0?period:60)
 }
}
let historyTicket=0
async function chooseSpan(n){
 const s=picked,ticket=++historyTicket,cn=$('#chart')
 if((n<0||!s.bars.length)&&!s.fullBars){
  if(!await historyFor(s)||ticket!==historyTicket||picked!==s||cn!==$('#chart'))return
  if(s.board==='hk')$$('.perfs b').forEach((b,i)=>{const p=perf(s,periods[i]);b.textContent=pct(p);b.className=dir(p)})
 }
 span=n;chartHover=-1;chartSetup()
}
function chartSetup(){
 const minute=!picked.live&&data.minutes.date===picked.date&&data.minutes.items[picked.id]
 $('#types').innerHTML=[['line','走势'],['k','K线'],...(minute?[['minute','分时']]:[])].map(([key,text])=>'<button class="'+(chartMode===key?'on':'')+'" data-type="'+key+'">'+text+'</button>').join('')
 $('#spans').hidden=chartMode==='minute'
 $('#spans').innerHTML=(localMap?periods.slice(1):periods.slice(1,5)).map(n=>'<button data-span="'+n+'" class="'+(span===n?'on':'')+'">'+periodName(n)+'</button>').join('')
 $$('[data-type]').forEach(b=>b.onclick=()=>{chartMode=b.dataset.type;chartHover=-1;chartSetup()})
 $$('[data-span]').forEach(b=>b.onclick=()=>chooseSpan(+b.dataset.span))
 const cn=$('#chart')
 cn.onpointermove=e=>{if(e.pointerType!=='touch'||e.buttons)drawChart(e.offsetX)}
 cn.onpointerleave=()=>drawChart()
 cn.onclick=e=>{drawChart(e.offsetX);let a=$('.event.mark');if(a)a.scrollIntoView({block:'center'})}
 drawChart()
}
function drawChart(px){
 const s=picked,cn=$('#chart'),minute=chartMode==='minute',candles=chartMode==='k'
 let rows=spanRows(s),toMin=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
 if(minute)rows=data.minutes.items[s.id].map(([t,v])=>[t,v,v,v,v,null])
 let n=rows.length,W=cn.clientWidth,H=cn.clientHeight,sc=Math.min(2,devicePixelRatio||1)
 if(!n||!W){$('#explain').textContent='暂无可核实的价格序列。';return}
 cn.width=W*sc;cn.height=H*sc
 const c=cn.getContext('2d');c.scale(sc,sc)
 let left=53,right=W-9,top=14,bottom=177,vbottom=240
 let hi=Math.max(...rows.map(r=>candles?r[2]:r[4])),lo=Math.min(...rows.map(r=>candles?r[3]:r[4]))
 let pad=(hi-lo)*.08||.01;hi+=pad;lo-=pad
 let range=minute?toMin(rows.at(-1)[0])-toMin(rows[0][0])+1:n
 const step=(right-left)/range,x=i=>left+step*((minute?toMin(rows[i][0])-toMin(rows[0][0]):i)+.5),y=v=>top+(hi-v)*(bottom-top)/(hi-lo)
 const vol=Math.max(...rows.map(r=>r[5]||0),1)
 function stroke(x1,y1,x2,y2,col){c.strokeStyle=col;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
 c.font='11px Arial';c.textBaseline='middle'
 for(let j=0;j<=4;j++){let v=lo+j*(hi-lo)/4;stroke(left,y(v),W,y(v),'#223145');c.fillStyle='#97a9c0';c.fillText(price(s,v),0,y(v),49)}
 if(!minute){c.fillText(rows.some(r=>r[5]>0)?val(vol):"—",0,199,49);c.fillText('0',0,vbottom);stroke(left,vbottom,W,vbottom,'#223145')}
 const days=new Set($$('.event').map(a=>a.dataset.day))
 let cursor=px===undefined?n-1:0
 for(let i=0;i<n;i++){
  let [d,o,h,l,v,volume]=rows[i],cx=x(i),bw=Math.max(1,Math.min(18,step*.68))
  if(ok(px)&&Math.abs(cx-px)<Math.abs(x(cursor)-px))cursor=i
  let col=v===o?'#899cb0':v>o?'#ff6570':'#26c89c'
  if(candles){stroke(cx,y(h),cx,y(l),col);c.fillStyle=col;c.fillRect(cx-bw/2,y(Math.max(v,o)),bw,Math.max(1,Math.abs(y(o)-y(v))))}
  else if(i&&(!minute||toMin(d)-toMin(rows[i-1][0])===1)){c.lineWidth=1.8;stroke(x(i-1),y(rows[i-1][4]),cx,y(v),'#61cfc7');c.lineWidth=1}
  if(!minute&&volume){let vh=volume/vol*42;c.fillStyle=col+'ab';c.fillRect(cx-bw/2,vbottom-vh,bw,vh)}
  if(days.has(d)){c.fillStyle='#f4bd63';c.beginPath();c.arc(cx,187,3,0,Math.PI*2);c.fill()}
 }
 c.fillStyle='#a3b3c7';for(let i of new Set([0,Math.floor(n/2),n-1])){c.textAlign=i===0?'left':i===n-1?'right':'center';c.fillText(rows[i][0],x(i),254)}
 let [d,o,h,l,v,volume]=rows[cursor]
 stroke(x(cursor),top,x(cursor),vbottom,'#a3b3c775');c.fillStyle='#e9feff';c.beginPath();c.arc(x(cursor),y(v),3,0,Math.PI*2);c.fill()
 const all=span<0?s.fullBars:s.bars
 const previous=rows[cursor-1]?.[4]??all[all.findIndex(r=>r[0]===d)-1]?.[4]
 const ref=minute?s.prev:d===s.date&&s.prev>0?s.prev:previous
 $('#quote').innerHTML=minute?d+'　采样 <b class="'+dir(v-ref)+'">'+price(s,v)+'</b>':quotesHTML(s,d,o,h,l,v,volume,ref)
 $('#explain').textContent=minute?data.minutes.source:'未复权 · 实际 '+n+' 根日线'+(span<0?' · '+periodName(span)+'回放截至 '+archiveDate+(s.fullBars[0][0]>cutDay(archiveDate,-span)?' · 历史不足，展示可用区间':''):'')+(s.live&&span>0?' · 末根为盘中报价，历史截至 '+archiveDate+'，缺口未补':'')+(days.size?' · 金点为关联记录，点击对应日期定位':'')
 $$('.event').forEach(a=>a.classList.toggle('mark',a.dataset.day===d))
}


const localMap=false,autoFeed=false,inLive=false,latest=null
let archiveDate,archiveItems,bubbleIds=[],orbPositions=new Map
const periodName=n=>n<0?-n+'年':n===1?'当日':n+'日'
const capital=s=>ok(s.totalCap)?val(s.totalCap)+unit(s):'暂无数据'
function paintFeed(){setFeed('设备快照',archiveDate+' · 收盘回放','切换数据')}
function syncView(){refresh(true)}
function startLive(){dialog().addEventListener('close',()=>{if(!dialog().open){$('#inside').replaceChildren();historyTicket++}})}
function sectorOverview(g,base){
 if(!g.list.length)return '<p>该范围暂无可比涨跌，以下列出全部 '+base.length+' 只成分。</p>'
 const trading=base.filter(s=>s.status==='ok'&&s.date===date)
 const a=g.list,sorted=a.map(s=>s.change).sort((x,y)=>x-y),n=a.length
 const median=avg([sorted[(n-1)>>1],sorted[n>>1]])
 const flat=a.filter(s=>!s.change).length,down=n-g.up-flat
 const stat=(name,v)=>'<div><small>'+name+'</small><b>'+v+'</b></div>'
 const total=(field)=>{const arr=trading.map(s=>s[field]).filter(ok);return arr.length?val(sum(arr))+unit(a[0])+(arr.length<base.length?'*':''):'—'}
 const trend=periods.map(p=>{
  const sample=base.map(s=>perf(s,p)).filter(ok)
  const v=avg(sample)
  return '<div title="可比 '+sample.length+' 只"><small>'+periodName(p)+'</small><b class="'+dir(v)+'">'+pct(v)+'</b></div>'
 }).join('')
 return '<section class="overview"><div class="values"><strong class="'+dir(g.change)+'">'+pct(g.change)+'</strong><span>'+periodName(period)+'等权</span><button class="expand" data-expand="'+groups.indexOf(g)+'">整屏矩阵 '+ic('next')+'</button></div><div class="breadLabels"><span class="up">涨 '+g.up+'</span><small>平 '+flat+'</small><span class="down">跌 '+down+'</span></div><div class="band">'+[g.up,flat,down].map((v,i)=>v?'<i style="flex:'+v+';background:'+['var(--up)','#728499','var(--down)'][i]+'"></i>':'').join('')+'</div><div class="stats">'+stat('可比 / 全部',n+' / '+base.length)+stat('涨跌中位数',pct(median))+stat('上涨占比',(100*g.up/n).toFixed(1)+'%')+stat('当日成交额',total('amount'))+stat('总市值',total('totalCap'))+stat('流通市值',total('cap'))+'</div><small>合计取当日有行情的 '+trading.length+' 只，* 表示部分缺失。'+(inLive?'分批采样，仅显示打开时截面。':'数据截至 '+date+'。')+'</small>'+(inLive?'':'<div class="perfs">'+trend+'</div>')+'</section><h3>全部成分 <small>'+base.length+' 只</small></h3>'
}
function cutDay(day,years){
 const d=new Date(day+'T00:00:00Z'),m=d.getUTCMonth()
 d.setUTCFullYear(d.getUTCFullYear()-years)
 if(m!==d.getUTCMonth())d.setUTCDate(0)
 return d.toISOString().slice(0,10)
}
function spanRows(s){
 if(span>0)return s.bars.slice(-span)
 const bars=s.fullBars||[],cut=cutDay(archiveDate,-span)
 let i=bars.findIndex(b=>b[0]>=cut)
 return i<0?[]:bars.slice(i)
}
async function historyFor(){return false}
function quotesHTML(s,d,o,h,l,c,v,ref){
 const paint=(k,x,cl)=>'<span>'+k+' <b class="'+cl+'">'+price(s,x)+'</b></span>'
 return '<time>'+d+'</time>'+paint('开',o,ref>0?dir(o-ref):'flat')+paint('高',h,'up')+paint('低',l,'down')+paint('收',c,ref>0?dir(c-ref):'flat')+(ref>0?'<b class="'+dir(c-ref)+'">'+pct((c/ref-1)*100)+'</b>':'')+'<span>量 '+val(v)+'</span>'
}

let flowNow=null,flowBusy=false,waterSeries=null,waterLoad=null
const yi=n=>ok(n)?(n/1e8).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'
const signedYi=n=>(n>0?'+':'')+yi(n)
const dateLabel=d=>d.slice(5).replace('-','/')

function currentFlow(){return data.flow}
function pollFlow(){}
function paintIndex(){}
function flowId(){return archiveDate}
function wideFlow(){return mode==='a'&&groupBy==='sector'&&orbGroup===''}
function loadWater(){
 if(waterLoad)return waterLoad
 waterLoad=(async()=>{
  const bytes=snapshot.water
  const payload=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  if(payload.date!==archiveDate)throw Error('history date')
  waterSeries=payload.series
  snapshot.water=null
 })()
 return waterLoad
}
function capitalRanks(f){
 if(!f?.groups?.length)return '<p class="scopeNote">本次没有可核实的行业资金日报。</p>'
 const rows=f.groups.filter(x=>ok(x.net)).sort((a,b)=>b.net-a.net)
 const pos=rows.filter(x=>x.net>0),neg=rows.filter(x=>x.net<0).reverse()
 const max=Math.max(...rows.map(x=>Math.abs(x.net)),1)
 const source=/^https:\/\/(?:www\.stcn\.com|data\.eastmoney\.com)\//.test(f.url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(f.url)+'">'+esc(f.source)+' '+ic('link')+'</a>':esc(f.source)
 function ranking(a,up){
  return '<section class="flowCard rank '+(up?'gain':'loss')+'"><div class="fundTitle"><h3>'+(up?'↗　净流入':'↘　净流出')+' <small>'+a.length+' 个行业</small></h3><small>主力净额 · 亿元</small></div>'+
  (a.map((r,i)=>'<div class="flowRow" title="'+esc(r.name)+'　净额 '+signedYi(r.net)+' 亿元　当日涨跌 '+pct(r.pct)+'"><small>'+String(i+1).padStart(2,'0')+'</small><strong>'+esc(r.name)+'</strong><span class="'+dir(r.pct)+'">'+pct(r.pct)+'</span><div class="track"><i style="width:'+(Math.abs(r.net)*100/max).toFixed(3)+'%"></i></div><b>'+signedYi(r.net)+'</b></div>').join('')||'<p class="empty">该方向无有效记录</p>')+'</section>'
 }

 return '<div class="moneyHeader"><div><h2>行业资金流向</h2><small>'+esc(f.metric)+' · '+rows.length+' 个行业 · '+(f.stamp?'盘中采样 '+esc(f.stamp):'历史日报 '+esc(f.date))+(rows.length>pos.length+neg.length?' · 零净额 '+(rows.length-pos.length-neg.length):'')+'</small></div><div class="source">'+source+'</div></div>'+
 '<div class="flowRibbon" aria-label="按行业净额绝对值汇总"><span class="up">流入侧合计 <b>+'+yi(sum(pos.map(x=>x.net)))+' 亿</b></span><div><i style="flex:'+sum(pos.map(x=>x.net))+'"></i><i style="flex:'+(-sum(neg.map(x=>x.net)))+'"></i></div><span class="down">流出侧合计 <b>'+yi(sum(neg.map(x=>x.net)))+' 亿</b></span></div>'+
 '<div class="fundGrid ranks">'+ranking(pos,true)+ranking(neg,false)+'</div><footer>'+esc(f.note)+'<br>左右条形使用同一比例，百分比为行业当日涨跌。两侧合计按行业净额分别汇总，未追踪具体资金去向。主力净额按供应商交易分类统计，不能据此推断市场新增资金或跨行业转账。行业分类可能与矩阵不同。</footer>'
}
function netPlot(hist){
 const total=sum(hist.map(r=>r.net)),last=hist.at(-1)
 const hi=Math.max(...hist.map(x=>Math.abs(x.net)),1)
 const caption=period===1?'近 '+hist.length+' 日参照':periodName(period)+'合计'
 return '<section class="flowCard netPlot"><div class="fundTitle"><h3>沪深主力净额 <small>沪深两市参考</small></h3><small>数据宝 · '+caption+'</small></div>'+
 '<div class="waterValue"><strong id="netValue"></strong> 亿元 <small id="netDay"></small></div><div class="balance">'+hist.map((r,i)=>'<button data-net="'+i+'" aria-label="'+r.date+' '+signedYi(r.net)+' 亿元" class="'+dir(r.net)+'"><i style="height:'+Math.abs(45*r.net/hi)+'%;'+(r.net>=0?'bottom':'top')+':50%"></i><small>'+dateLabel(r.date)+'</small></button>').join('')+'</div><div class="legend">沪深统计不含北交所 · 红色净流入，绿色净流出</div></section>'
}
function wireNet(hist){
 const last=hist.at(-1)
 const base=period===1?last:{net:sum(hist.map(r=>r.net)),date:hist[0].date+' 至 '+last.date}
 function setNet(r){
  $('#netValue').textContent=signedYi(r.net)
  $('#netValue').className=dir(r.net)
  $('#netDay').textContent=r.date+(r===base&&period!==1?'':' 收盘')
 }
 setNet(base)
 for(const el of $$('[data-net]'))el.onpointerenter=el.onfocus=el.onclick=()=>setNet(hist[+el.dataset.net])
 $('.balance').onpointerleave=$('.balance').onfocusout=()=>setNet(base)
}
function periodStart(){
 const cal=waterSeries.a.sector['']
 return period<0?cutDay(archiveDate,-period):cal.at(-period)?.[0]||cal[0][0]
}
function selectedRows(market,key,context=false){
 const arr=waterSeries[market]?.[groupBy]?.[key]||[]
 if(period===1&&context)return arr.slice(-60)
 const from=periodStart()
 return arr.filter(r=>r[0]>=from&&r[0]<=archiveDate)
}
function waterScope(key){
 if(mode!=='both')return [[mode,key]]
 if(!key)return [['a',''],['hk','']]
 return [[key.startsWith('港股 · ')?'hk':'a',key.slice(key.indexOf(' · ')+3)]]
}
function turnoverCard(market,key,i){
 const currency=market==='hk'?'亿港元':'亿元'
 const title=esc(key||markets[market])+' <small>日成交额</small>'
 const sample=selectedRows(market,key,true)
 const id=i?'waterHK':'water'
 const label=period===1?'当日 · 近 '+sample.length+' 日参照':periodName(period)+' · '+sample.length+' 个有效日'
 const livePool=inLive?groupPool(orbGroup===''?null:groups[+orbGroup]).filter(s=>(s.board==='hk')===(market==='hk')):[]
 const trading=livePool.filter(s=>s.live&&ok(s.amount))
 const extra=trading.length?'<div class="intraNote">'+date+' 分批报价 · '+num(trading.length)+' / '+num(livePool.length)+' 只有效 · 样本成交 '+yi(sum(trading.map(s=>s.amount)))+' '+currency+'</div>':''
 if(sample.length<2){
  const d=sample[0]
  return '<section id="'+id+'" class="flowCard solo"><div class="fundTitle"><h3>'+title+'</h3><small>'+periodName(period)+'</small></div>'+
   (d?'<div class="waterValue"><strong>'+yi(d[1])+'</strong> '+currency+' <small>'+d[0]+' 收盘</small></div><div class="soloCount">'+num(d[2])+' 只有成交</div>':'')+
   '<div class="legend">'+(market==='hk'?'港股样本仅有单日可核实的成交额，暂无区间曲线。':'区间有效日期不足，无法绘制趋势。')+'</div>'+extra+'</section>'
 }
 return '<section id="'+id+'" class="flowCard"><div class="fundTitle"><h3>'+title+'</h3><small>'+label+'</small></div><div class="plotHere"></div>'+extra+'</section>'
}
function leaders(list){
 const top=list.filter(s=>ok(s.weight)).slice(0,5)
 const basis=metric==='equal'?'等面积 · 按涨跌幅绝对值':sizes[metric]
 const empty='<p class="scopeNote">没有足够的可比行情。可缩短周期或更换排行指标。</p>'
 return '<section class="flowCard leaders"><div class="fundTitle"><h3>成分排行 <small>'+basis+'</small></h3><small>'+periodName(period)+'涨跌 · '+date+'</small></div><div class="members">'+
 (top.map(s=>'<button class="leader" data-id="'+s.id+'"><span>'+esc(s.name)+' <small>'+s.id+'</small></span><b class="'+dir(s.change)+'">'+pct(s.change)+'</b><strong>'+(metric==='move'||metric==='equal'?price(s)+unit(s):metricValue(s))+'</strong></button>').join('')||empty)+'</div></section>'
}
function turnoverGroups(){
 const rows=groups.map((g,i)=>{
  const [market,key]=waterScope(g.key)[0],bars=selectedRows(market,key)
  const amount=sum(bars.map(r=>r[1]))
  return {i,market,key,amount,days:bars.length,change:g.change}
 }).filter(r=>r.days).sort((a,b)=>b.amount-a.amount)
 const label=groupBy==='concept'?'概念':mode==='etf'?'基金分类':'行业'
 const sets=mode==='both'?['a','hk']:[mode]
 return sets.map(m=>{
  const scoped=rows.filter(r=>r.market===m),peak=scoped[0]?.amount
  if(!peak||m==='hk'&&period!==1)return ''
  return '<div class="moneyHeader"><div><h2>'+label+'成交排行</h2><small>'+markets[m]+' · '+periodName(period)+'成交额合计（'+(m==='hk'?'亿港元':'亿元')+'） · 点击名称聚焦'+(groupBy==='concept'?' · 概念成分可交叉，合计不可相加':'')+'</small></div></div><div class="rotation">'+
  scoped.slice(0,12).map(r=>'<button data-focus-group="'+r.i+'" class="flowRow" title="聚焦 '+esc(r.key)+' · '+r.days+' 个有效日"><strong>'+esc(r.key)+'</strong><span class="'+dir(r.change)+'">'+pct(r.change)+'</span><div class="track"><i style="width:'+Math.max(.2,r.amount/peak*100)+'%"></i></div><b>'+yi(r.amount)+'</b></button>').join('')+'</div>'
 }).join('')
}
function renderMoney(){
 const area=$('#flow'),f=currentFlow()
 area.dataset.ver=flowId()
 if(!waterSeries){
  area.innerHTML='<p class="empty">正在载入各板块的历史成交额…</p>'
  loadWater().then(()=>{if(view==='flow')renderMoney()}).catch(()=>{area.innerHTML='<p class="empty">未能打开本地成交额数据，请重新打开新版市场地图。</p>'})
  return
 }
 const g=orbGroup===''?null:groups[+orbGroup],parts=waterScope(g?.key||'')
 const full=wideFlow(),day=full&&period===1,section=groupBy==='concept'?'概念题材':mode==='etf'?'基金分类':'行业板块'
 const hist=(f?.history||[]).filter(x=>ok(x.net)&&x.date<=archiveDate).slice(period===1?-10:-5)
 const showNet=full&&hist.length&&hist.at(-1).date===archiveDate&&(period===1||period===5&&hist.length===5&&hist.every((r,i)=>r.date===waterSeries.a.sector[''].at(i-5)[0]))
 const showRanks=day&&f?.groups?.length
 const sub=esc([markets[mode],g?.key||section,periodName(period)].join(' · '))
 const available=period===1?'':periodStart()+' 至 '+archiveDate
 const note=showRanks?'':full?'该区间缺少完整的行业主力净额。'+(showNet?'':'市场主力净额也没有完整区间。'):'该范围没有可核实的主力净额。'
 const rank=leaders(g?g.list:stocks)
 const panel=parts.map(([m,k],i)=>turnoverCard(m,k,i)).join('')+(parts.length===2?'':showNet?netPlot(hist):rank)
 area.innerHTML='<div class="moneyHeader currentScope"><div><h2>资金水位 <small>'+sub+'</small></h2></div><small>'+available+'</small><div id="indexTurn" hidden></div></div>'+
 '<div class="fundGrid topGrid">'+panel+'</div>'+
 (showRanks?'':'<div class="scopeNote"><span>'+note+' 成交额只反映交易活跃度，无法判断资金流向。</span><button data-reset-flow>查看全 A 当日资金流 '+ic('next')+'</button></div>')+
 (showNet||parts.length===2?'<div class="leaderStrip">'+rank+'</div>':'')+
 (showRanks?capitalRanks(f):!g?turnoverGroups():'<button class="expand allMembers" data-sector="'+orbGroup+'">查看板块全景和全部成分 '+ic('next')+'</button>')+
 '<footer class="sources">成交额按 '+archiveDate+' 的证券名单和行业、概念标签回溯，仅统计各日有成交的样本。概念总计按证券去重。人民币与港元分列。成分排行沿用矩阵指标，成交额、市值和相对量取截面值，涨跌看所选周期。</footer>'
 if(showNet)wireNet(hist)
 for(const [i,[m,k]] of parts.entries()){
  const node=$(i?'#waterHK .plotHere':'#water .plotHere')
  if(node)drawWater(selectedRows(m,k,true),node)
 }
 for(const button of $$('[data-focus-group]'))button.onclick=()=>{orbGroup=button.dataset.focusGroup;drawView();window.scrollTo(0,0)}
 if($('[data-reset-flow]'))$('[data-reset-flow]').onclick=()=>$('.resetFlow').click()
 paintIndex()
}
function drawWater(rows,node){
 const dataSet=rows.map(([date,amount,count,commonAmount,prevCommonAmount,commonCount])=>({date,amount,count,commonAmount,prevCommonAmount,commonCount}))
 const n=dataSet.length,vs=dataSet.map(d=>d.amount),lo=Math.min(...vs),hi=Math.max(...vs)
 const y=v=>119-107*(v-lo)/(hi-lo||1),x=i=>600*i/Math.max(1,n-1)
 const path=vs.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join('')
 const mean=avg(vs)
 node.innerHTML='<div class="waterValue"><strong id="wAmt"></strong> 亿元 <small id="wDay"></small></div><div class="waterLine" tabindex="0" role="slider" aria-label="逐日查看成交额" aria-valuemin="1" aria-valuemax="'+n+'"><svg viewBox="0 0 600 130" preserveAspectRatio="none"><defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#43e4d1" stop-opacity=".34"/><stop offset="1" stop-color="#43e4d1" stop-opacity="0"/></linearGradient></defs><path d="'+path+'L600 130H0Z" fill="url(#sea)"/><path d="M0 '+y(mean)+'H600" stroke="#6e95a5" stroke-dasharray="4 5"/><path d="'+path+'" fill="none" stroke="#50e1ca" stroke-linejoin="round" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg><i id="wPos"><em></em></i></div><div class="timeline"><small>'+(period<0?dataSet[0].date:dateLabel(dataSet[0].date))+'</small><small>区间日均 '+yi(mean)+' 亿</small><small>'+(period<0?dataSet.at(-1).date:dateLabel(dataSet.at(-1).date))+'</small></div><div id="coverage" class="legend"></div>'
 let sel=n-1
 const graph=node.querySelector('.waterLine')
 graph.dataset.high='高 '+yi(hi)
 graph.dataset.low='低 '+yi(lo)
 function focusAt(i){
  sel=Math.max(0,Math.min(n-1,i))
  const d=dataSet[sel],delta=d.prevCommonAmount>0?(d.commonAmount/d.prevCommonAmount-1)*100:null
  $('#wAmt').textContent=yi(d.amount)
  $('#wDay').textContent=d.date+' 收盘'
  $('#wPos').style.left=(100*sel/Math.max(1,n-1))+'%'
  $('#wPos em').style.top=(y(d.amount)*100/130)+'%'
  graph.setAttribute('aria-valuenow',sel+1)
  graph.setAttribute('aria-valuetext',d.date+' '+yi(d.amount)+' 亿元')
  $('#coverage').innerHTML='收盘 · 有成交 '+num(d.count)+' 只'+(ok(delta)?' · 同样本 '+num(d.commonCount)+' 只较前日 <b class="'+dir(delta)+'">'+pct(delta)+'</b>':'')
 }
 graph.onpointermove=graph.onpointerdown=e=>{const r=graph.getBoundingClientRect();focusAt(Math.round((e.clientX-r.left)/r.width*(n-1)))}
 graph.onpointerleave=()=>focusAt(n-1)
 graph.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();focusAt(sel+(e.key==='ArrowLeft'?-1:1))}}
 focusAt(sel)
}

const $=sel=>document.querySelector(sel), $$=sel=>[...document.querySelectorAll(sel)]
const ic=n=>'<svg class="ic" aria-hidden="true"><use href="#'+n+'"/></svg>'
const esc=v=>String(v??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))
const ok=Number.isFinite, pct=n=>ok(n)?(n>0?'+':'')+n.toFixed(2)+'%':'—', dir=n=>n>0?'up':n<0?'down':'flat'
const price=(s,n=s.price)=>ok(n)?n.toFixed(s.board==='etf'||s.board==='hk'?3:2):'—'
const val=n=>ok(n)?Math.abs(n)>=1e12?(n/1e12).toFixed(2)+'万亿':Math.abs(n)>=1e8?(n/1e8).toFixed(2)+'亿':Math.abs(n)>=1e4?(n/1e4).toFixed(2)+'万':n.toFixed(0):'—'
const num=n=>n.toLocaleString('en-US'),unit=s=>s.board==='hk'?'港元':'元'
const markets={a:'全部A股',main:'沪深主板',growth:'创业板',star:'科创板',bj:'北交所',hk:'港股',both:'A＋港股',etf:'场内ETF'}
const periods=[1,5,20,60,120,-1,-2,-3,-5], boardKeys=['main','growth','star','bj','hk','etf']
const sizes={amount:'成交额',cap:'流通市值',move:'涨跌幅绝对值',ratio:'相对成交量',equal:'等面积'}
const sum=arr=>arr.reduce((a,b)=>a+b,0), avg=arr=>arr.length?sum(arr)/arr.length:null
let data,index,universe=[],stocks=[],groups=[],date='',mode='a',period=1,metric='amount',view='map',groupBy='sector',picked=null
const reason=s=>s.status==='pending'?'待报价':s.status==='halt'?'停牌':s.status!=='ok'?'行情缺失':s.date!==date?'旧行情':!ok(s.change)?(period===1?'缺前收':'历史不足'):''
const tone=n=>!n?'#344255':n>0?['#69333f','#943948','#c44250','#dc414b','#f0494c'][level(n)]:['#13433f','#10594d','#0b7560','#078465','#069a70'][level(n)]
function level(n){let v=Math.abs(n)/Math.sqrt(period>0?period:-245*period);return v<0.7?0:v<1.7?1:v<3?2:v<5?3:4}
function perf(s,d){
 if(s.status!=='ok'||s.date!==date)return null
 if(d<0){
  const ref=data.long_summary?.[s.id]?.[-d]?.[1]
  return ref>0&&s.date===archiveDate?(s.price/ref-1)*100:null
 }
 if(d===1)return ok(s.pct)?s.pct:null
 if(s.live)return null
 let bars=s.bars,ref=bars.at(-1-d)?.[4]
 return ref>0&&bars.at(-1)[0]===s.date?(s.price/ref-1)*100:null
}
function rel(s){
 let bars=s.bars
 if(bars.length<6||bars.at(-1)[0]!==s.date)return null
 let vols=bars.slice(-6,-1).map(r=>r[5])
 return vols.every(v=>v>0)&&s.volume>0?s.volume/avg(vols):null
}
function score(s){return metric==='move'?Math.abs(s.change):metric==='equal'?1:s[metric]}
function metricValue(s){return metric==='move'?pct(s.change):metric==='equal'?price(s)+' '+unit(s):metric==='ratio'?(ok(s.ratio)?s.ratio.toFixed(2)+'×':'—'):val(s[metric])+unit(s)}
function spark(s,white=false){
 if(s.live||period<0)return ''
 const bars=s.bars.slice(-Math.max(20,period)),a=bars.map(b=>b[4]);if(a.length<3)return ''
 let hi=Math.max(...a),lo=Math.min(...a),h=hi-lo||1
 let d=a.map((v,i)=>(i?'L':'M')+(100*i/(a.length-1)).toFixed(1)+' '+(3+24*(hi-v)/h).toFixed(1)).join('')
 let color=white?'#fff':s.change>0?'#ff727b':s.change<0?'#38d6ab':'#b4c1cc'
 return '<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path fill="'+color+'" opacity=".09" d="'+d+'V32H0Z"/><path fill="none" stroke="'+color+'" opacity=".87" stroke-width="1.35" stroke-linejoin="round" d="'+d+'"/></svg>'
}
function setMarket(m){
 const preserve=mode===m
 mode=m
 let valid=Object.keys(sizes).filter(k=>!((m==='both'&&k==='amount'))&&!(k==='cap'&&['hk','both','bj','etf'].includes(m)))
 if(!valid.includes(metric)||metric==='equal'&&!preserve)metric=m==='both'?'equal':'amount'
 $('#size').innerHTML=valid.map(k=>'<option value="'+k+'">'+sizes[k]+'</option>').join('')
 $('#size').value=metric
 $('#size option[value=ratio]').disabled=inLive
 $('#group').disabled=['hk','etf','both'].includes(mode)
 if($('#group').disabled)$('#group').value=groupBy='sector'
 $('#group').options[0].textContent=m==='etf'?'基金分类':'行业板块'
 refresh(preserve)
}
function refresh(keep=false){
 const prevGroup=keep&&orbGroup!==''?groups[+orbGroup]?.key:null
 hideTip()
 let scope=data.items.filter(s=>mode==='a'?['main','star','growth','bj'].includes(s.board):mode==='both'?s.board!=='etf':s.board===mode)
 universe=scope.filter(s=>groupBy==='sector'||s.tags.length)
 for(let s of universe){s.change=perf(s,period);s.weight=score(s)}
 stocks=universe.filter(s=>!reason(s)).sort((a,b)=>(b.weight??-1)-(a.weight??-1)||Math.abs(b.change)-Math.abs(a.change))
 let bucket=new Map
 for(let s of stocks)for(let k of (groupBy==='sector'?[s.sector]:s.tags)){
  let key=mode==='both'?(s.board==='hk'?'港股 · ':'A股 · ')+k:k
  if(!bucket.has(key))bucket.set(key,[])
  bucket.get(key).push(s)
 }
 groups=Array.from(bucket,([key,list])=>({key,list,visible:list.filter(s=>ok(s.weight)),value:sum(list.map(s=>s.weight||0)),change:avg(list.map(s=>s.change)),up:list.filter(s=>s.change>0).length})).sort((a,b)=>b.value-a.value)
 if(mode==='both'){
  const a=groups.filter(g=>g.key.startsWith('A股')),h=groups.filter(g=>g.key.startsWith('港股'))
  groups=a.flatMap((v,i)=>[v,h[i]]).filter(Boolean).concat(h.slice(a.length))
 }
 // Keep the selected scope even if the new horizon has no price baseline.
 if(prevGroup&&!groups.some(g=>g.key===prevGroup)&&groupPool({key:prevGroup}).length)
  groups.push({key:prevGroup,list:[],visible:[],value:0,change:null,up:0})
 $('#markets').innerHTML=Object.entries(markets).map(([k,n])=>'<button class="'+(mode===k?'on':'')+'" data-mode="'+k+'">'+n+'</button>').join('')
 $('#periods').innerHTML=periods.map(d=>'<button class="'+(period===d?'on':'')+'" data-period="'+d+'">'+periodName(d)+'</button>').join('')
 const prevIdx=groups.findIndex(g=>g.key===prevGroup)
 orbGroup=prevIdx<0?'':String(prevIdx)
 if(!universe.includes(picked))picked=null
 drawView()
}
function groupPool(g){
 if(!g)return universe
 return universe.filter(s=>groupBy==='concept'?s.tags.includes(g.key):mode==='both'?(s.board==='hk'?'港股 · ':'A股 · ')+s.sector===g.key:s.sector===g.key)
}
function drawView(){
 stopOrbs();hideTip()
 $('#market').hidden=view==='flow'
 $('#flow').hidden=view!=='flow'
 for(let el of $$('[data-view]'))el.classList.toggle('on',el.dataset.view===view)
 paintFeed()
 $('#size').setAttribute('aria-label',view==='flow'?'成分排行依据':'面积依据')
 $('#size').title=view==='flow'?'选择下方成分排行依据，成交额和主力净额各自统计':'面积依据'
 const group=orbGroup===''?null:groups[+orbGroup]
 const pool=groupPool(group),shown=group?group.list:stocks
 let up=shown.filter(s=>s.change>0).length,down=shown.filter(s=>s.change<0).length,flat=shown.length-up-down
 const t=(5*Math.sqrt(period>0?period:-245*period)).toFixed(period===1?0:1)
 $('#summary').innerHTML='<div class="line"><div class="breadth"><strong>'+num(shown.length)+'</strong> 可比<span class="divider"></span><span class="up">涨 <b>'+num(up)+'</b></span><div class="band">'+[up,flat,down].map((n,i)=>n?'<i style="flex:'+n+';background:'+['#ef5664','#728499','#1bb38a'][i]+'"></i>':'').join('')+'</div><span class="down">跌 <b>'+num(down)+'</b></span><span>平 '+num(flat)+'</span></div></div><div class="line"><button class="badge" data-info>'+ic('clock')+(inLive?'分批行情 · ':'收盘回放 · ')+date+ic('next')+'</button><div class="scale" title="颜色表示所选周期涨跌幅，涨红跌绿">−'+t+'%<div class="ramp">'+[-6,-4,-2,-1,-.4,0,.4,1,2,4,6].map(n=>'<i style="background:'+tone(n*Math.sqrt(period>0?period:-245*period))+'"></i>').join('')+'</div>+'+t+'%</div></div>'
 let msg=groupBy==='concept'?esc(data.source)+'。':''
 $('#notes').innerHTML=msg+(inLive?' 腾讯财经分批报价 · ':' 设备快照 · ')+esc(markets[mode])+' '+num(pool.length)+' 条，'+num(pool.length-shown.length)+' 条无可比涨跌。板块按成分等权计算，涨跌基于各自币种。<br>'+(group&&view==='map'?'等面积排列，排序依据为':'面积按组内')+''+sizes[metric]+(group&&view==='map'?'':'压缩显示')+'，缺少该指标的 '+num(shown.filter(s=>!ok(s.weight)).length)+' 条不分配面积。点击板块名查看板块全景和全部成分。<button data-info>数据与口径 ↗</button>'
 let chooser=document.createElement('label')
 chooser.className='jump'
 chooser.innerHTML=ic('layers')+'<select id="sectorJump" aria-label="聚焦板块"><option value="">全部板块</option>'+groups.map((g,i)=>'<option value="'+i+'">'+esc(g.key)+'</option>').join('')+'</select>'
 $('#summary>.line').append(chooser)
 $('#sectorJump').value=orbGroup
 $('#sectorJump').onchange=e=>{orbGroup=e.target.value;drawView()}
 if(view==='flow'){
  $('#summary .scale').remove()
  const reset=document.createElement('button')
  reset.className='resetFlow'
  reset.textContent='重置为全部 A 股 · 当日'
  reset.disabled=mode==='a'&&groupBy==='sector'&&!group&&period===1&&metric==='amount'
  reset.onclick=()=>{
   period=1;metric='amount';orbGroup=''
   $('#group').value=groupBy='sector'
   setMarket('a');syncView();$('#markets').scrollLeft=0
  }
  $('#summary .line:last-child').append(reset)
  return renderMoney()
 }
 $('#grid').hidden=view!=='map'
 $('#orbBox').hidden=$('#orbControls').hidden=view!=='orb'
 if(view==='orb')return startOrbs()
 if(orbGroup!==''&&groups[+orbGroup]){
  const g=groups[+orbGroup]
  $('#grid').innerHTML='<section class="group zoom"><button class="head" title="打开板块全景与全部成分" data-sector="'+orbGroup+'"><span>'+esc(g.key)+'</span><small>涨 '+g.up+' / '+g.list.length+'</small><b class="'+dir(g.change)+'">'+pct(g.change)+'</b>'+ic('next')+'</button><div class="allTiles">'+(g.visible.map(s=>'<button class="tile '+(picked===s?'selected':'')+'" data-id="'+s.id+'" style="--tone:'+tone(s.change)+'"><div><strong>'+esc(s.name)+'</strong><small class="codes">'+s.id+'</small><b>'+pct(s.change)+'</b><small>'+esc(metricValue(s))+'</small></div></button>').join('')||'<p class="empty">无可用指标</p>')+'</div></section>'
  return
 }
 $('#grid').innerHTML=groups.map((g,i)=>'<section class="group"><button class="head" title="打开板块全景与全部成分" data-sector="'+i+'"><span>'+esc(g.key)+'</span><small>涨 '+g.up+' / '+g.list.length+'</small><b class="'+dir(g.change)+'">'+pct(g.change)+'</b>'+ic('next')+'</button><div class="treemap" data-group="'+i+'"></div></section>').join('')||'<div class="empty">该范围暂无可比数据，请换一个周期或分组。</div>'
 drawTiles()
}
function drawTiles(){
 if(view!=='map')return
 const box=$('.treemap');if(!box)return
 let W=box.clientWidth,H=box.clientHeight
 for(let e of $$('.treemap')){
  const g=groups[+e.dataset.group]
  let a=g.visible.slice(0,W<370?6:8)
  if(!a.length){e.innerHTML='<div class="empty">暂无'+sizes[metric]+'数据</div>';continue}
  let mean=avg(a.map(s=>s.weight))||1
  const weights=a.map(s=>Math.min(2.7,.26+Math.sqrt(s.weight/mean)))
  let out=''
  function split(start,end,x,y,w,h){
   let n=end-start
   if(n===1){
    let s=a[start],big=h>108&&w>98&&s.bars.length>=3,mid=h>86&&w>=94
    let fs=Math.max(10,Math.min(big?18:15,(w-11)/Math.min(6,Math.max(4,s.name.length)),h*.31))
    out+='<button class="tile '+(big?'hero':'')+(s===picked?' selected':'')+'" data-id="'+s.id+'" aria-label="'+esc(s.name)+' '+s.id+' '+pct(s.change)+'" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;--tone:'+tone(s.change)+';--name:'+fs+'px;--num:'+Math.max(10,Math.min(big?22:16,w/4.55,h*.32))+'px"><div><strong>'+esc(s.name)+'</strong>'+(mid&&(!big||h>132)?'<span class="codes">'+s.id+'</span>':'')+'<b>'+pct(s.change)+'</b>'+(big?spark(s,true):'')+'</div></button>'
    return
   }
   let total=sum(weights.slice(start,end)),half=start+1,cum=weights[start]
   while(half<end-1&&Math.abs(cum+weights[half]-total/2)<Math.abs(cum-total/2)){cum+=weights[half++]}
   let f=Math.max(.32,Math.min(.68,cum/total))
   if(w/h>1.39){
    let d=Math.round(w*f);split(start,half,x,y,d,h);split(half,end,x+d,y,w-d,h)
   }else{
    let d=Math.round(h*f);split(start,half,x,y,w,d);split(half,end,x,y+d,w,h-d)
   }
  }
  split(0,a.length,0,0,W,H);e.innerHTML=out
 }
}
function hideTip(){$('#tip').hidden=true}
function showTip(s,e){
 let t=$('#tip');if(!s||e.pointerType==='touch')return hideTip()
 t.innerHTML='<b>'+esc(s.name)+'</b> <small>'+s.id+'</small><div>'+price(s)+' '+unit(s)+'<b class="'+dir(s.change)+'">'+pct(s.change)+'</b></div><div><small>成交额</small>'+val(s.amount)+unit(s)+'</div><div><small>总市值</small><strong>'+capital(s)+'</strong></div><div><small>换手率</small>'+(ok(s.turn)?s.turn.toFixed(2)+'%':'—')+'</div><div><small>'+esc(s.sector)+' · '+(s.stamp||s.date)+'</small></div>'
 t.hidden=false;t.style.left=Math.min(innerWidth-t.offsetWidth-10,e.clientX+16)+'px';t.style.top=Math.max(6,(e.clientY+t.offsetHeight+22>innerHeight?e.clientY-t.offsetHeight-10:e.clientY+15))+'px'
}
async function init(){
 data=snapshot.data
 index=new Map(data.items.map(s=>[s.id,s]))
 for(let s of data.items){
  s.totalCap=data.caps?.items[s.id]??null;s.tags=[];s.bars=s.bars||[];s.ratio=rel(s)
  if(s.date>date)date=s.date
  if(s.other&&index.has(s.other))index.get(s.other).other=s.id
 }
 for(let [tag,ids] of Object.entries(data.concepts))for(let id of ids)index.get(id)?.tags.push(tag)
 $('#loading').hidden=true;$('#ui').hidden=false
 $('#size').onchange=e=>{metric=e.target.value;refresh(true)}
 $('#group').onchange=e=>{groupBy=e.target.value;refresh()}
 $('#info').onclick=openInfo;$('#find').onclick=()=>openList()
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  const d=b.dataset
  
  if(d.expand!=null){dialog().close();orbGroup=d.expand;view='map';drawView();window.scrollTo(0,0);return}
  if(d.mode){let pos=$('#markets').scrollLeft;setMarket(d.mode);syncView();$('#markets').scrollLeft=pos}
  else if(d.period){period=+d.period;syncView(true)}
  else if(d.view){view=d.view;drawView();if(view==='flow')pollFlow();window.scrollTo(0,0)}
  else if(d.id)openDetail(index.get(d.id))
  else if(d.sector!=null)openList(groups[+d.sector])
  else if(d.info!=null)openInfo()
 })
 $('#grid').onpointermove=e=>showTip(index.get(e.target.closest('[data-id]')?.dataset.id),e)
 $('#grid').onpointerleave=hideTip
 addEventListener('scroll',hideTip)
 addEventListener('keydown',e=>{if(!$('#panel').open&&!e.ctrlKey&&!e.metaKey&&e.key==='/'){e.preventDefault();openList()}})
 let tid
 addEventListener('resize',()=>{clearTimeout(tid);tid=setTimeout(()=>{if(view==='map')drawTiles();else if(view==='orb')startOrbs();if(dialog().open&&picked&&$('#chart'))drawChart()},100)})
 archiveDate=date;archiveItems=data.items
 setMarket(mode)
 startLive()
}
return init()
}

function runStudy({asOf,panels}){
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
 const ic=n=>`<svg class="ic" aria-hidden="true"><use href="#${n}"/></svg>`
 const sum=arr=>arr.reduce((a,b)=>a+b,0),ok=Number.isFinite
 const periods=[5,20,60,120],ranks=['弱势','偏弱','分歧','偏强','强势'],heat=['降温','平稳','升温'],boards={a:'沪深样本',main:'沪深主板',growth:'创业板',star:'科创板'}
 const verdict=n=>ranks[n+2],tone=n=>['#078361','#10564c','#35445b','#913947','#d84050'][n+2]
 const dir=n=>n>0?'up':n<0?'down':'flat'
 const level=n=>2*Math.abs(n)
 const groupBy='sector'
 let mode='a',view='map',k=1,metric='activity',picked=null,groups=[],stocks=[],orbPositions=new Map,bubbleIds=[],scope=''
 let handle=0
 const pool=panels.flatMap(({title,hotspots})=>hotspots.map(({title:t,reason,verify})=>{
  const [id,name]=t.split(' ')
  return {id,name,sector:title,board:id.startsWith('68')?'star':id.startsWith('30')?'growth':'main',trends:reason.split('、').map(x=>ranks.indexOf(x)-2),heat:verify.split('、').map(x=>heat.indexOf(x)-1)}
 }))
 const dict=new Map(pool.map(s=>[s.id,s]))
 const dialog=()=>$('#panel')
 const signal=new AbortController()
 const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:signal.signal})
 const title=(s)=>`${s.name} · ${s.id}`
 const hideTip=()=>$('#tip').hidden=true
 const badge=t=>`<span class="rTag ${dir(t)}">${verdict(t)}</span>`
 const trace=s=>`<span class="rTrace" aria-label="由短到长的四个周期">${s.trends.map((n,i)=>`<i class="${k===i?'chosen':''}" style="--fill:${tone(n)}" title="${periods[i]}日 ${verdict(n)}"></i>`).join('')}</span>`
 function showTip(s,e){
  if(!s||e.pointerType==='touch')return hideTip()
  const el=$('#tip')
  el.innerHTML=`<b>${s.name}</b> <small>${s.id}</small><div>${periods[k]}日研判 ${badge(s.change)}</div><div><small>成交活跃度</small>${heat[1+s.heat[k]]}</div><div><small>5 日至 120 日</small>${trace(s)}</div><small>${s.sector} · ${asOf}</small>`
  el.hidden=false;el.style.left=Math.min(innerWidth-el.offsetWidth-8,e.clientX+14)+'px'
  el.style.top=Math.max(5,Math.min(innerHeight-el.offsetHeight-6,e.clientY+14))+'px'
 }
 let orbFrame=0,orbGroup='',orbMode='free',paused=matchMedia('(prefers-reduced-motion: reduce)').matches
function stopOrbs(){cancelAnimationFrame(orbFrame);orbFrame=0}
function startOrbs(){
 stopOrbs();hideTip()
 const canvas=$('#orbs'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight-28
 const scale=Math.min(devicePixelRatio||1,2),mobile=w<660
 canvas.width=w*scale;canvas.height=(h+28)*scale;ctx.scale(scale,scale)
 const layouts=[['free','自由流动'],['split','涨跌分层']]
 if(orbGroup==='')layouts.push(['cluster','板块聚类'])
 else if(orbMode==='cluster')orbMode='free'
 $('#orbControls').innerHTML='<div class="switch">'+layouts.map(([v,t])=>'<button data-layout="'+v+'" class="'+(orbMode===v?'on':'')+'">'+t+'</button>').join('')+'</div><button id="freeze" class="tbtn">'+ic(paused?'play':'pause')+(paused?'继续':'暂停')+'</button>'
 $$('[data-layout]').forEach(b=>b.onclick=()=>{orbMode=b.dataset.layout;startOrbs()})
 $('#freeze').onclick=()=>{paused=!paused;$('#freeze').innerHTML=ic(paused?'play':'pause')+(paused?'继续':'暂停');if(!paused)wake()}
 const limit=mobile?32:Math.min(100,Math.max(45,Math.floor(w*h/9200)))
 const local=groups[+orbGroup], cluster=orbMode==='cluster'&&orbGroup===''
 let arr=(orbGroup===''?stocks:local.visible).filter(s=>ok(s.weight)).slice(0,limit)
 if(mode==='both'&&orbGroup===''){
  const hk=stocks.filter(s=>s.board==='hk'&&ok(s.weight)).slice(0,Math.floor(limit/3))
  arr=stocks.filter(s=>s.board!=='hk'&&ok(s.weight)).slice(0,limit-hk.length).concat(hk)
 }
 const groupList=groups.filter(g=>g.visible.length).slice(0,mobile?4:6)
 if(cluster){
  let seen=new Set()
  arr=groupList.flatMap(g=>g.visible.filter(s=>!seen.has(s.id)).slice(0,Math.floor(limit/groupList.length)).map(s=>{seen.add(s.id);return s}))
 }
 if(!cluster&&picked&&ok(picked.weight)&&!arr.includes(picked)&&(orbGroup===''?stocks:local.visible).includes(picked))arr.splice(-1,1,picked)
 bubbleIds=arr.map(s=>s.id)
 $('#orbHint').textContent=arr.length?'展示 '+arr.length+' 个样本 · 拖动气泡，点击查看详情':'该范围暂无可用指标'
 canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onpointerleave=null
 if(!arr.length)return
 const cols=mobile?2:3,rows=Math.ceil(groupList.length/cols)
 const max=Math.max(...arr.map(s=>s.weight))||1
 const points=arr.map((s,i)=>{
  let x=w/2,y=h/2,phase=i*2.399963
  if(orbMode==='split'){if(mobile)y=h*(s.change>=0?.26:.74);else x=w*(s.change>=0?.26:.74)}
  if(cluster){let n=groupList.findIndex(g=>g.visible.includes(s));x=w*((n%cols)+.5)/cols;y=h*(Math.floor(n/cols)+.55)/rows}
  return {s,x:x+Math.cos(phase)*w*.27*Math.sqrt(i/arr.length),y:y+Math.sin(phase)*h*.31*Math.sqrt(i/arr.length),vx:0,vy:0,ox:x,oy:y,phase,r:.29+.71*Math.sqrt(s.weight/max)}
 })
 const fit=Math.sqrt(w*h*(cluster?.41:.505)/(Math.PI*sum(points.map(p=>p.r**2))))
 points.forEach(p=>p.r=Math.min(w*.26,h*.25,mobile?76:122,p.r*fit))
 const stamp=[mode,orbMode,orbGroup,groupBy,w,h].join('/')
 for(const p of points){
  const old=orbPositions.get(p.s.id)
  if(old?.zone===stamp)Object.assign(p,{x:old.x,y:old.y,vx:old.vx,vy:old.vy})
  p.zone=stamp
 }
 orbPositions=new Map(points.map(p=>[p.s.id,p]))
 let drag,hover,start,last=0
 const at=e=>points.find(p=>Math.hypot(p.x-e.offsetX,p.y-e.offsetY)<p.r)
 canvas.onpointerdown=e=>{drag=at(e);if(!drag)return;canvas.setPointerCapture(e.pointerId);start=[e.offsetX,e.offsetY];hideTip();wake()}
 canvas.onpointermove=e=>{
  if(drag){drag.vx=(e.offsetX-drag.x)*.28;drag.vy=(e.offsetY-drag.y)*.28;drag.x=e.offsetX;drag.y=e.offsetY;return}
  hover=at(e);canvas.style.cursor=hover?'grab':'default';showTip(hover?.s,e);wake()
 }
 canvas.onpointerup=e=>{
  if(!drag)return
  const p=drag;drag=null;hover=null
  if(Math.hypot(e.offsetX-start[0],e.offsetY-start[1])<8)openDetail(p.s)
  wake()
 }
 canvas.onpointercancel=()=>{drag=null;hover=null;wake()}
 canvas.onpointerleave=()=>{hover=null;hideTip();wake()}
 function step(t,warm){
  for(let p of points)if(p!==drag){
   let force=cluster?.0018:orbMode==='split'?.001:.00032
   p.vx=p.vx*.93+force*(p.ox-p.x)+Math.sin(t*.0011+p.phase)*.16
   p.vy=p.vy*.93+force*(p.oy-p.y)+Math.cos(t*.0008+p.phase)*.16
   p.x+=p.vx;p.y+=p.vy
  }
  for(let rep=0;rep<(warm?2:4);rep++)for(let i=0;i<points.length;i++){
   const a=points[i]
   for(let j=i+1;j<points.length;j++){
    const b=points[j],dx=a.x-b.x,dy=a.y-b.y,r=a.r+b.r+3
    if(Math.abs(dx)>=r||Math.abs(dy)>=r)continue
    let d=Math.sqrt(dx*dx+dy*dy)||.01;if(d>=r)continue
    let push=(r-d)/d,f=a===drag?0:b===drag?1:b.r/(a.r+b.r)
    a.x+=dx*push*f;a.y+=dy*push*f;b.x-=dx*push*(1-f);b.y-=dy*push*(1-f)
    if(!rep&&a!==drag){a.vx*=.95;a.vy*=.95}if(!rep&&b!==drag){b.vx*=.95;b.vy*=.95}
   }
   a.x=Math.max(a.r+2,Math.min(w-a.r-2,a.x));a.y=Math.max(a.r+2,Math.min(h-a.r-2,a.y))
  }
 }
 function paint(p){
 const {s,x,y,r}=p,focused=hover===p||drag===p||s===picked
  const rgb=s.change>0?'255,84,98':s.change<0?'27,224,169':'151,167,196'
  const rgba=a=>'rgba('+rgb+','+a+')',power=.43+level(s.change)*.12
  let grad=ctx.createRadialGradient(x-r*.08,y-r*.1,0,x,y,r)
  grad.addColorStop(0,rgba(power*.35));grad.addColorStop(.58,rgba(power*.19));grad.addColorStop(.88,rgba(power*.42));grad.addColorStop(1,rgba(power*.95))
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fillStyle='#0b111d';ctx.fill();ctx.fillStyle=grad;ctx.fill()
  ctx.strokeStyle=focused?'#fff':rgba(.83);ctx.lineWidth=focused?2:1;ctx.stroke()
  ctx.fillStyle='#f8fcff';ctx.textAlign='center';ctx.textBaseline='middle'
  let fs=Math.min(22,r*.41,r*1.78/Math.min(6,s.name.length))
  if(fs>=9){
   ctx.font='600 '+fs+'px "Microsoft YaHei",sans-serif'
   ctx.fillText(s.name,x,y-r*.19,r*1.8)
   ctx.font='bold '+Math.min(23,r*.385)+'px Arial';ctx.fillStyle=s.change>0?'#ffb0b0':s.change<0?'#8dffda':'#ccd6e4';ctx.fillText(verdict(s.change),x,y+r*.245,r*1.68)
   if(r>=56){ctx.fillStyle='#ccd3de';ctx.font='11px Arial';ctx.fillText(s.id,x,y-r*.55)}
  }else{ctx.font='bold '+Math.min(13,r*.41)+'px Arial';ctx.fillText(verdict(s.change),x,y,r*1.72)}
 }
 function frame(t){
  orbFrame=0
  if(!document.hidden&&(!last||paused||t-last>=30)){
   last=t;if((!paused&&!$('#panel').open)||drag)step(t,false)
   ctx.clearRect(0,0,w,h+28)
   points.forEach(paint)
   if(cluster)groupList.forEach((g,i)=>{
    const x=w*((i%cols)+.5)/cols,y=h*Math.floor(i/cols)/rows+17
    ctx.fillStyle='#09111eec';ctx.font='12px "Microsoft YaHei"';let fw=ctx.measureText(g.key).width+15
    ctx.fillRect(x-fw/2,y-11,fw,22);ctx.fillStyle='#c3d2e6';ctx.fillText(g.key,x,y)
   })
  }
  if(!paused||drag)wake()
 }
 function wake(){if(!orbFrame)orbFrame=requestAnimationFrame(frame)}
 for(let i=0;i<105;i++)step(i*16,true)
 wake()
}

 const stats=(a,i)=>[1,0,-1].map(v=>a.filter(s=>Math.sign(s.trends[i])===v).length)
 const bar=(counts,vol=false)=>`<div class="band ${vol?'volume':''}">${counts.map((n,i)=>n?`<i style="flex:${n};background:${(vol?['#54decd','#43536b','#6087d6']:['#f05c68','#5e7087','#24bd95'])[i]}"></i>`:'').join('')}</div>`
 function display(head,html,back){
  hideTip()
  $('#inside').innerHTML=`<div class="dtop">${back?`<button class="square" id="back" aria-label="返回列表" style="transform:rotate(180deg)">${ic('next')}</button>`:''}<strong>${head}</strong><button id="exit" class="square" aria-label="关闭">${ic('close')}</button></div><div class="content">${html}</div>`
  if(!dialog().open)dialog().showModal()
  $('#exit').onclick=()=>dialog().close()
  if(back)$('#back').onclick=back
  dialog().oncancel=e=>{if(back){e.preventDefault();back()}}
  dialog().onclick=e=>{if(e.target===dialog()&&e.clientX<dialog().getBoundingClientRect().left)dialog().close()}
 }
 function row(s){
  return `<button data-id="${s.id}" class="row"><span class="left">${s.name}<small>${s.id} · ${s.sector}</small></span>${trace(s)}<span class="activity">${heat[1+s.heat[k]]}</span>${badge(s.change)}</button>`
 }
 function openDetail(s,returner){
  if(typeof returner!=='function')returner=null
  picked=s
  const a=groups.find(g=>g.key===s.sector).list
  const [p,flat,m]=stats(a,k)
  const short=Math.sign(s.trends[0]),long=Math.sign(s.trends[3])
  let note=short===long?(short>0?'短期和长期同时偏强。':short<0?'短期和长期同时偏弱。':'短期和长期的趋势都不明确。'):short>long?'近期走势强于长期趋势。':'近期走势弱于长期趋势。'
  display(s.name,`<div class="eyebrow">${s.id}　${boards[s.board]} · ${s.sector}</div>
  <div class="values"><strong class="big ${dir(s.change)}">${verdict(s.change)}</strong><small>${periods[k]} 日走势　成交${heat[s.heat[k]+1]}</small></div>
  <p>${note}在当前${s.sector}样本中，${p} 只偏强或强势，${m} 只偏弱或弱势，${flat} 只方向不明。</p>
  <h3>跨周期对照</h3>
  <section class="rTable"><div><small>周期</small><small>走势研判</small><small>成交活跃度</small></div>${periods.map((n,i)=>`<div class="${i===k?'marked':''}"><b>${n} 日</b>${badge(s.trends[i])}<span>${heat[1+s.heat[i]]}</span></div>`).join('')}</section>
  <h3>同组观察</h3>${a.filter(t=>t!==s).map(row).join('')||'<small>当前范围无其他同行样本。</small>'}
  <p>研究截至 ${asOf}。颜色表示走势分级，不代表当日涨跌。成交升温不代表净流入。${details}</p>`,returner)
 }
 const details='<button class="rLink" data-info>查看研究口径 ↗</button>'
 function openList(g,query=''){
  const list=g?g.list:shown()
  const info=g?`<div class="eyebrow">${boards[mode]} · ${list.length} 只样本</div><h3>各周期强弱分布</h3>${periods.map((n,i)=>{const counts=stats(list,i);return `<div class="rSpread"><small>${n}日</small><span class="up">强 ${counts[0]}</span>${bar(counts)}<span class="down">弱 ${counts[2]}</span></div>`}).join('')}<small>灰色为分歧，分布仅覆盖当前样本。</small>
  <button class="expand" data-jump="${groups.indexOf(g)}">聚焦此行业 ${ic('next')}</button>`:''
  display(g?g.key:'搜索 · '+(scope||boards[mode]),info+`<input class="filter" id="query" type="search" placeholder="输入名称或代码" aria-label="搜索当前样本" autocomplete="off"><div class="rCol"><small>证券</small><small>短期 → 长期</small><small>成交</small><small>${periods[k]}日</small></div><div id="results"></div>`)
  const input=$('#query')
  input.value=query
  input.oninput=()=>{
   const val=input.value.trim().toUpperCase()
   const out=list.filter(s=>(s.name+s.id).toUpperCase().includes(val))
   $('#results').innerHTML=out.map(row).join('')||'<p>当前范围未收录该证券。可切回沪深样本，或载入完整行情包。</p>'
   $('#results').onclick=e=>{const b=e.target.closest('[data-id]');if(b){e.stopPropagation();openDetail(dict.get(b.dataset.id),()=>openList(g,input.value))}}
  }
  input.oninput()
  if(!g)input.focus()
 }
 function info(){
  display('数据与口径',`<div class="eyebrow">研究版 · 截至 ${asOf} 收盘</div>
   <p>从沪深市场选取 ${panels.length} 个行业、${pool.length} 只证券，按固定样本观察多个周期。未覆盖全部上市公司，行业只代表入选样本。研究版没有实时价格。</p>
   <h3>颜色看走势</h3>
   <p>每个周期先比较期末和期初的平均收盘价，再比较最近收盘价和整个区间均价。5 日取首尾各 2 日，其余取各 5 日。差距超过 1% 记一个方向，两个方向合并为强势、偏强、分歧、偏弱、弱势。未复权价格可能受分红和拆股影响。</p>
   <h3>面积看成交</h3><p>比较期末几日与之前区间的日均成交额。增幅达到 20% 记为升温，降幅达到 20% 记为降温，其他记为平稳。矩阵和气泡可切换等面积或按强弱程度分配面积。小色条从左至右对应 5、20、60、120 日。</p>
   <h3>查看行情快照</h3><p>选择本机行情包后，可以查看价格、市值、K 线、更多市场和资金日报。数据留在当前浏览器，收盘日期以文件为准。</p><button class="expand" data-import>打开行情包</button>`)
 }
 function money(list,gs){
  const sizes=(lst,i)=>[1,0,-1].map(n=>lst.filter(s=>s.heat[i]===n).length)
  const [hot,steady,cold]=sizes(list,k)
  const order=gs.map(g=>({...g,a:sizes(g.list,k)})).sort((a,b)=>b.a[0]/b.list.length-a.a[0]/a.list.length||a.a[2]/a.list.length-b.a[2]/b.list.length)
  $('#flow').innerHTML=`<div class="moneyHeader"><h2>成交活跃度 <small>${scope||boards[mode]} · ${periods[k]} 日</small></h2></div>
   <div class="fundGrid"><section class="flowCard"><div class="fundTitle"><h3>成交升温占比</h3><small>${asOf}</small></div><div class="waterValue"><strong>${(100*hot/list.length).toFixed(1)}%</strong> <small>${hot} / ${list.length} 只</small></div>
   <div class="rMeter">${bar([hot,steady,cold],true)}</div><div class="rLabels"><span>升温 ${hot}</span><span>平稳 ${steady}</span><span>降温 ${cold}</span></div></section>
   <section class="flowCard"><h3>各周期对照</h3>${periods.map((n,i)=>{const a=sizes(list,i);return `<button class="rSpread" data-win="${i}"><small>${n}日</small><span>升 ${a[0]}</span>${bar(a,true)}<span>降 ${a[2]}</span></button>`}).join('')}</section></div>
   <div class="scopeNote"><span>成交活跃度只反映交易热度，不能据此判断主力净流入或净流出。载入行情包可查历史资金日报。</span><button data-import>打开行情包 ${ic('next')}</button></div>
   <div class="moneyHeader"><h2>行业对照 <small>按升温占比排序</small></h2></div>
   <div class="rRanks">${order.map(g=>`<button class="rSpread" data-sector="${groups.findIndex(x=>x.key===g.key)}"><strong>${g.key}</strong><span>升 ${g.a[0]}</span>${bar(g.a,true)}<span>降 ${g.a[2]}</span>${ic('next')}</button>`).join('')}</div>`
 }
 const shown=()=>scope?groups[+orbGroup].list:stocks
 function paint(){
  stopOrbs();hideTip()
  stocks=pool.filter(s=>mode==='a'||s.board===mode)
  for(const s of stocks){s.change=s.trends[k];s.weight=metric==='activity'?[1,2,4][s.heat[k]+1]:metric==='trend'?1+Math.abs(s.change)*1.7:1}
  stocks.sort((a,b)=>b.weight-a.weight||Math.abs(b.change)-Math.abs(a.change)||a.id.localeCompare(b.id))
  groups=panels.map(({title:key})=>{
   const list=stocks.filter(s=>s.sector===key)
   return {key,list,visible:list}
  }).filter(g=>g.list.length)
  const ix=groups.findIndex(g=>g.key===scope)
  if(ix<0)scope=''
  orbGroup=scope?String(ix):''
  const list=shown(),gs=scope?[groups[ix]]:groups
  const [up,even,down]=stats(list,k)
  $('#markets').innerHTML=Object.entries(boards).map(([key,v])=>`<button data-mode="${key}" class="${mode===key?'on':''}">${v}</button>`).join('')
  $('#periods').innerHTML=periods.map((n,i)=>`<button data-win="${i}" class="${k===i?'on':''}">${n}日</button>`).join('')
  $('#summary').innerHTML=`<div class="line"><div class="breadth"><strong>${list.length}</strong> 样本<span class="divider"></span><span class="up">强 <b>${up}</b></span>${bar([up,even,down])}<span class="down">弱 <b>${down}</b></span><span>分歧 ${even}</span></div><label class="jump">${ic('layers')}<select id="sectorJump" aria-label="聚焦行业"><option value="">全部行业</option>${groups.map((g,i)=>`<option value="${i}">${g.key}</option>`).join('')}</select></label></div>
  <div class="line">${details}<div class="scale">弱势<div class="ramp">${[-2,-1,0,1,2].map(i=>`<i style="background:${tone(i)}"></i>`).join('')}</div>强势</div></div>`
  $('#sectorJump').value=orbGroup
  $('#sectorJump').onchange=e=>{scope=e.target.value===''?'':groups[+e.target.value].key;paint()}
  for(const el of $$('[data-view]'))el.classList.toggle('on',el.dataset.view===view)
  $('#market').hidden=view==='flow'
  $('#flow').hidden=view!=='flow'
  $('#grid').hidden=view!=='map'
  $('#orbBox').hidden=$('#orbControls').hidden=view!=='orb'
  $('#size').parentElement.hidden=view==='flow'
  $('#notes').innerHTML='红色表示走势偏强，绿色表示偏弱。色条从左到右为 5、20、60、120 日。点行业看分布，点个股看详情。'
  if(view==='flow')return money(list,gs)
  if(view==='orb')return startOrbs()
  $('#grid').innerHTML=gs.map(g=>{
   const n=stats(g.list,k),i=groups.indexOf(g)
   return `<section class="group${scope?' focusResearch':''}"><button class="head" data-sector="${i}"><span>${g.key}</span><small>${g.list.length} 只</small><b class="up">强 ${n[0]}</b><small class="down">弱 ${n[2]}</small>${ic('next')}</button><div class="treemap" data-group="${i}"></div></section>`
  }).join('')
  tiles()
 }
 function tiles(){
  for(const el of $$('.treemap')){
   const list=groups[+el.dataset.group].list
   const w=el.clientWidth,h=el.clientHeight
   let html=''
   function split(a,x,y,W,H){
    if(a.length===1){
     const s=a[0],fs=Math.max(10,Math.min(19,(W-17)/s.name.length,H*.27))
     html+=`<button class="tile" style="top:${y}px;left:${x}px;width:${W}px;height:${H}px;--tone:${tone(s.change)};--name:${fs}px;--num:${Math.max(11,fs*.81)}px" data-id="${s.id}" aria-label="${title(s)} ${verdict(s.change)}"><div><strong>${s.name}</strong>${H>91&&W>86?`<small class="codes">${s.id}</small>`:''}<b>${verdict(s.change)}</b>${H>113&&W>86?trace(s):''}</div></button>`
     return
    }
    const total=sum(a.map(s=>s.weight))
    let n=1,v=a[0].weight
    while(n+1<a.length&&Math.abs(total/2-v-a[n].weight)<Math.abs(total/2-v))v+=a[n++].weight
    const f=Math.max(.36,Math.min(.64,v/total))
    if(W/H>1.35){const d=Math.round(W*f);split(a.slice(0,n),x,y,d,H);split(a.slice(n),x+d,y,W-d,H)}
    else{const d=Math.round(H*f);split(a.slice(0,n),x,y,W,d);split(a.slice(n),x,y+d,W,H-d)}
   }
   split(list,0,0,w,h)
   el.innerHTML=html
  }
 }
 document.body.classList.add('research')
 $('#ui').hidden=false;$('#loading').hidden=true
 setFeed('研究版',asOf+' · 走势分级，非实时行情','打开行情包')
 $('#group').parentElement.hidden=true
 $('#size').innerHTML='<option value="activity">成交活跃度</option><option value="trend">强弱程度</option><option value="equal">等面积</option>'
 $('#size').onchange=e=>{metric=e.target.value;paint()}
 $('#find').onclick=()=>openList()
 $('#info').onclick=info
 $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 on(document,'click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(d.view){view=d.view;paint();window.scrollTo(0,0)}
  else if(d.mode){mode=d.mode;scope='';paint()}
  else if(d.win!=null){k=+d.win;paint()}
  else if(d.sector!=null)openList(groups[+d.sector])
  else if(d.jump!=null){scope=groups[+d.jump].key;dialog().close();paint();window.scrollTo(0,0)}
  else if(d.id)openDetail(dict.get(d.id))
  else if(d.info!=null)info()
  else if(d.import!=null){dialog().close();TideImport.open()}
 })
 on(document,'keydown',e=>{if(e.key==='/'&&!document.querySelector('dialog[open]')){e.preventDefault();openList()}})
 on(window,'scroll',hideTip)
 on(window,'resize',()=>{clearTimeout(handle);handle=setTimeout(()=>{if(view==='map')tiles();if(view==='orb')startOrbs()},80)})
 $('#grid').onpointermove=e=>showTip(dict.get(e.target.closest('[data-id]')?.dataset.id),e)
 $('#grid').onpointerleave=hideTip
 paint()
 return ()=>{signal.abort();stopOrbs();clearTimeout(handle);hideTip();dialog().close()}
}

const research={"asOf":"2026-12-11","panels":[{"title":"电子与通信设备","hotspots":[{"title":"601138.SH 工业富联","reason":"弱势、分歧、弱势、弱势","verify":"平稳、平稳、平稳、降温"},{"title":"688041.SH 海光信息","reason":"分歧、强势、偏弱、弱势","verify":"平稳、升温、升温、平稳"},{"title":"300308.SZ 中际旭创","reason":"偏强、分歧、弱势、弱势","verify":"升温、降温、降温、降温"},{"title":"002475.SZ 立讯精密","reason":"弱势、弱势、弱势、弱势","verify":"升温、平稳、降温、降温"},{"title":"002415.SZ 海康威视","reason":"偏弱、分歧、强势、偏强","verify":"平稳、平稳、平稳、降温"},{"title":"688981.SH 中芯国际","reason":"弱势、分歧、强势、弱势","verify":"升温、降温、升温、降温"},{"title":"300502.SZ 新易盛","reason":"分歧、分歧、弱势、弱势","verify":"平稳、降温、平稳、降温"},{"title":"688008.SH 澜起科技","reason":"偏强、强势、弱势、弱势","verify":"平稳、降温、降温、降温"}]},{"title":"电气设备","hotspots":[{"title":"300750.SZ 宁德时代","reason":"偏强、弱势、弱势、弱势","verify":"升温、平稳、降温、降温"},{"title":"000333.SZ 美的集团","reason":"分歧、分歧、强势、强势","verify":"平稳、降温、平稳、平稳"},{"title":"000651.SZ 格力电器","reason":"偏弱、弱势、强势、强势","verify":"平稳、升温、升温、升温"},{"title":"600690.SH 海尔智家","reason":"强势、强势、强势、强势","verify":"升温、平稳、升温、升温"},{"title":"300124.SZ 汇川技术","reason":"偏强、强势、强势、弱势","verify":"平稳、平稳、平稳、降温"},{"title":"300274.SZ 阳光电源","reason":"分歧、弱势、弱势、弱势","verify":"平稳、降温、降温、降温"},{"title":"600487.SH 亨通光电","reason":"偏强、偏强、弱势、弱势","verify":"平稳、降温、降温、降温"},{"title":"600089.SH 特变电工","reason":"分歧、分歧、分歧、弱势","verify":"升温、平稳、平稳、降温"}]},{"title":"有色金属","hotspots":[{"title":"600111.SH 北方稀土","reason":"偏强、强势、弱势、弱势","verify":"平稳、降温、平稳、降温"},{"title":"601600.SH 中国铝业","reason":"偏强、分歧、弱势、弱势","verify":"平稳、平稳、平稳、降温"},{"title":"000807.SZ 云铝股份","reason":"弱势、弱势、弱势、弱势","verify":"升温、平稳、降温、降温"},{"title":"603799.SH 华友钴业","reason":"偏强、强势、分歧、弱势","verify":"升温、降温、平稳、降温"},{"title":"600362.SH 江西铜业","reason":"分歧、分歧、弱势、弱势","verify":"平稳、平稳、降温、降温"},{"title":"600549.SH 厦门钨业","reason":"偏强、偏强、弱势、弱势","verify":"平稳、降温、降温、降温"},{"title":"000630.SZ 铜陵有色","reason":"分歧、偏弱、弱势、弱势","verify":"平稳、降温、降温、降温"},{"title":"600219.SH 南山铝业","reason":"分歧、分歧、弱势、弱势","verify":"平稳、升温、平稳、降温"}]},{"title":"银行","hotspots":[{"title":"601398.SH 工商银行","reason":"分歧、弱势、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"601288.SH 农业银行","reason":"偏弱、弱势、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"601988.SH 中国银行","reason":"弱势、弱势、偏强、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"600036.SH 招商银行","reason":"分歧、偏弱、偏强、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"601166.SH 兴业银行","reason":"分歧、弱势、强势、强势","verify":"升温、平稳、平稳、平稳"},{"title":"601658.SH 邮储银行","reason":"弱势、偏弱、偏强、强势","verify":"升温、平稳、平稳、平稳"},{"title":"600000.SH 浦发银行","reason":"分歧、弱势、强势、强势","verify":"平稳、降温、平稳、平稳"},{"title":"000001.SZ 平安银行","reason":"分歧、分歧、强势、强势","verify":"平稳、平稳、平稳、升温"}]},{"title":"医药制造","hotspots":[{"title":"600276.SH 恒瑞医药","reason":"分歧、强势、强势、弱势","verify":"平稳、平稳、降温、降温"},{"title":"688506.SH 百利天恒","reason":"分歧、强势、强势、分歧","verify":"升温、平稳、平稳、降温"},{"title":"000538.SZ 云南白药","reason":"分歧、强势、强势、强势","verify":"平稳、平稳、升温、升温"},{"title":"600436.SH 片仔癀","reason":"强势、强势、强势、强势","verify":"升温、升温、升温、平稳"},{"title":"002001.SZ 新和成","reason":"强势、分歧、弱势、弱势","verify":"降温、平稳、平稳、降温"},{"title":"002422.SZ 科伦药业","reason":"偏强、强势、强势、强势","verify":"平稳、降温、降温、降温"},{"title":"600196.SH 复星医药","reason":"分歧、强势、弱势、弱势","verify":"平稳、降温、平稳、降温"},{"title":"000999.SZ 华润三九","reason":"分歧、强势、强势、强势","verify":"升温、升温、升温、升温"}]},{"title":"汽车","hotspots":[{"title":"002594.SZ 比亚迪","reason":"分歧、弱势、弱势、弱势","verify":"平稳、平稳、平稳、降温"},{"title":"600104.SH 上汽集团","reason":"弱势、弱势、弱势、弱势","verify":"升温、升温、升温、升温"},{"title":"000338.SZ 潍柴动力","reason":"偏弱、偏弱、弱势、弱势","verify":"升温、降温、降温、降温"},{"title":"601689.SH 拓普集团","reason":"强势、偏弱、强势、分歧","verify":"平稳、平稳、平稳、平稳"},{"title":"601633.SH 长城汽车","reason":"弱势、弱势、弱势、弱势","verify":"升温、升温、升温、升温"},{"title":"600066.SH 宇通客车","reason":"分歧、偏强、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"601127.SH 赛力斯","reason":"偏强、分歧、弱势、弱势","verify":"平稳、平稳、降温、降温"},{"title":"000625.SZ 长安汽车","reason":"强势、偏弱、弱势、弱势","verify":"升温、平稳、平稳、降温"}]},{"title":"软件服务","hotspots":[{"title":"688256.SH 寒武纪","reason":"偏弱、偏强、分歧、弱势","verify":"平稳、平稳、平稳、降温"},{"title":"600406.SH 国电南瑞","reason":"分歧、偏强、强势、强势","verify":"升温、平稳、平稳、平稳"},{"title":"688111.SH 金山办公","reason":"弱势、分歧、弱势、分歧","verify":"升温、平稳、平稳、降温"},{"title":"002230.SZ 科大讯飞","reason":"弱势、偏弱、弱势、弱势","verify":"升温、平稳、平稳、降温"},{"title":"300442.SZ 润泽科技","reason":"弱势、弱势、弱势、弱势","verify":"平稳、降温、降温、降温"},{"title":"301269.SZ 华大九天","reason":"偏强、强势、强势、分歧","verify":"升温、平稳、平稳、平稳"},{"title":"688702.SH 盛科通信","reason":"分歧、强势、偏弱、弱势","verify":"升温、平稳、升温、平稳"},{"title":"688521.SH 芯原股份","reason":"偏弱、偏强、弱势、弱势","verify":"平稳、降温、降温、降温"}]},{"title":"专用设备","hotspots":[{"title":"002371.SZ 北方华创","reason":"偏弱、弱势、弱势、弱势","verify":"升温、平稳、平稳、平稳"},{"title":"688012.SH 中微公司","reason":"偏弱、偏强、弱势、弱势","verify":"升温、平稳、升温、平稳"},{"title":"300760.SZ 迈瑞医疗","reason":"偏弱、强势、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"688072.SH 拓荆科技","reason":"强势、强势、分歧、强势","verify":"升温、升温、升温、平稳"},{"title":"600031.SH 三一重工","reason":"偏强、偏弱、分歧、偏强","verify":"平稳、平稳、平稳、降温"},{"title":"688082.SH 盛美上海","reason":"分歧、强势、分歧、弱势","verify":"升温、升温、升温、平稳"},{"title":"688361.SH 中科飞测","reason":"强势、强势、分歧、偏强","verify":"升温、升温、升温、升温"},{"title":"300604.SZ 长川科技","reason":"偏弱、强势、分歧、弱势","verify":"升温、平稳、升温、平稳"}]},{"title":"基础化工","hotspots":[{"title":"600309.SH 万华化学","reason":"偏强、偏强、偏弱、弱势","verify":"降温、平稳、平稳、降温"},{"title":"600989.SH 宝丰能源","reason":"偏强、强势、弱势、弱势","verify":"升温、平稳、降温、降温"},{"title":"000792.SZ 盐湖股份","reason":"偏强、强势、分歧、弱势","verify":"平稳、平稳、平稳、降温"},{"title":"600346.SH 恒力石化","reason":"强势、分歧、弱势、弱势","verify":"平稳、升温、升温、平稳"},{"title":"002493.SZ 荣盛石化","reason":"偏弱、弱势、弱势、弱势","verify":"平稳、降温、降温、降温"},{"title":"000408.SZ 藏格矿业","reason":"分歧、偏弱、弱势、弱势","verify":"升温、平稳、平稳、降温"},{"title":"002648.SZ 卫星化学","reason":"强势、强势、分歧、偏强","verify":"平稳、升温、平稳、降温"},{"title":"600160.SH 巨化股份","reason":"强势、偏弱、弱势、弱势","verify":"升温、降温、平稳、降温"}]},{"title":"酒饮茶","hotspots":[{"title":"600519.SH 贵州茅台","reason":"强势、强势、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"000858.SZ 五粮液","reason":"偏强、强势、强势、强势","verify":"平稳、升温、升温、升温"},{"title":"600809.SH 山西汾酒","reason":"偏弱、强势、强势、强势","verify":"平稳、升温、升温、升温"},{"title":"000568.SZ 泸州老窖","reason":"强势、强势、强势、强势","verify":"平稳、升温、升温、升温"},{"title":"605499.SH 东鹏饮料","reason":"强势、强势、强势、强势","verify":"平稳、升温、升温、升温"},{"title":"002304.SZ 洋河股份","reason":"强势、强势、偏强、偏弱","verify":"升温、升温、升温、升温"},{"title":"000596.SZ 古井贡酒","reason":"偏弱、强势、强势、强势","verify":"升温、升温、升温、升温"},{"title":"600600.SH 青岛啤酒","reason":"分歧、强势、强势、强势","verify":"平稳、升温、升温、升温"}]},{"title":"煤炭","hotspots":[{"title":"601088.SH 中国神华","reason":"偏强、偏弱、强势、强势","verify":"升温、平稳、平稳、平稳"},{"title":"601225.SH 陕西煤业","reason":"强势、强势、强势、强势","verify":"平稳、升温、平稳、平稳"},{"title":"601898.SH 中煤能源","reason":"强势、分歧、弱势、偏弱","verify":"平稳、降温、平稳、降温"},{"title":"600188.SH 兖矿能源","reason":"强势、分歧、弱势、弱势","verify":"平稳、平稳、平稳、平稳"},{"title":"002128.SZ 电投能源","reason":"弱势、弱势、弱势、分歧","verify":"升温、升温、升温、升温"},{"title":"600256.SH 广汇能源","reason":"强势、强势、强势、强势","verify":"平稳、升温、平稳、升温"},{"title":"601699.SH 潞安环能","reason":"分歧、弱势、弱势、弱势","verify":"升温、升温、升温、平稳"},{"title":"600985.SH 淮北矿业","reason":"强势、弱势、弱势、弱势","verify":"降温、升温、平稳、平稳"}]},{"title":"电力热力","hotspots":[{"title":"600900.SH 长江电力","reason":"偏弱、偏弱、强势、强势","verify":"平稳、平稳、升温、升温"},{"title":"600025.SH 华能水电","reason":"偏弱、偏强、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"003816.SZ 中国广核","reason":"分歧、强势、强势、强势","verify":"降温、升温、升温、升温"},{"title":"601985.SH 中国核电","reason":"偏弱、偏弱、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"600886.SH 国投电力","reason":"弱势、偏弱、强势、强势","verify":"升温、平稳、平稳、平稳"},{"title":"600795.SH 国电电力","reason":"弱势、弱势、偏强、强势","verify":"升温、平稳、平稳、平稳"},{"title":"600674.SH 川投能源","reason":"偏弱、弱势、强势、强势","verify":"平稳、平稳、平稳、平稳"},{"title":"600905.SH 三峡能源","reason":"分歧、弱势、弱势、弱势","verify":"升温、平稳、平稳、平稳"}]}]};
function setFeed(label,note,action){
 const el=document.querySelector('#feed')
 el.innerHTML='<div class="feedLine"><i></i><b></b><span></span></div><button class="follow" id="loadData"></button>'
 el.querySelector('b').textContent=label
 el.querySelector('span').textContent=note
 el.querySelector('button').textContent=action
 el.querySelector('button').onclick=TideImport.open
}
;(async()=>{
 const body=document.querySelector('main')
 const initial=body.innerHTML
 let endStudy
 window.onTideOnce=async snapshot=>{
  endStudy?.()
  document.body.classList.remove('research')
  body.innerHTML=initial
  await runMap(snapshot)
 }
 if(!document.documentElement.requestFullscreen)document.querySelector('#full').hidden=true
 let cache=await TideImport.restore()
 if(cache)await window.onTideOnce(cache)
 else endStudy=runStudy(research)
})().catch(err=>{
 console.error(err)
 const loading=document.querySelector('#loading')
 loading.hidden=false
 loading.textContent='页面加载失败，请刷新重试。'
})
