// Paired web viewer. The study is already decrypted by the device shell.
window.openTideRotation=function(archive,device){
 const $=sel=>document.querySelector(sel), $$=sel=>[...document.querySelectorAll(sel)]
 const ic=n=>'<svg class="ic" aria-hidden="true"><use href="#'+n+'"/></svg>'
 const esc=v=>String(v??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))
 const ok=Number.isFinite, pct=n=>ok(n)?(n>0?'+':'')+n.toFixed(2)+'%':'—', dir=n=>n>0?'up':n<0?'down':'flat'
 const num=n=>n.toLocaleString('en-US'),sum=a=>a.reduce((s,n)=>s+n,0)
 const root=$('#rotPage'),dlg=$('#rotDialog')
 if(archive?.version!==1||archive.dates?.length!==520||archive.dates.at(-1)!==archive.asof)
  throw Error('行业历史日期校验失败')
 if(root.dataset.ready)return
 document.body.classList.add('rotationOpen')
 root.hidden=false
  const visible=()=>!root.hidden
 let t,last,span=60,w=120,pace=5,tab='tiles',zone=0,order='fixed',timer=null
 let detail,hover,detailSpan=120,coverage,ordering=[],amounts,showing=[]
 const first=20,tiles=$('#rotTiles'),lines=$('#rotLines'),strips=$('#rotStrips'),tip=$('#rotTip')
 const dates=()=>archive.dates,frames=()=>archive.results[w],metricAt=()=>pace===5?1:2
 const sectorData=(i,d)=>frames()[d]?.[3][i]
 const pretty=x=>ok(x)?x.toFixed(1)+'%':'—',pp=x=>ok(x)?(x>0?'+':'')+x.toFixed(Math.abs(x)<.005&&x!==0?4:2):'—'
 const shortDay=d=>dates()[d].slice(2).replaceAll('-','/')
 const name=i=>esc(archive.names[i])
 const posLevel=v=>!ok(v)?'缺样本':v<=30?'低位':v>=70?'高位':'中位'
 const position=(i,j)=>sectorData(i,j)?.[1]
 const bench=j=>frames()[j][metricAt()]
 const absolute=(i,j)=>sectorData(i,j)?.[metricAt()*2]
 const relative=(i,j)=>ok(absolute(i,j))?absolute(i,j)-bench(j):null
 const cap=(n,l,h)=>Math.max(l,Math.min(h,n))
 const floorDay=val=>{let j=last;while(j>first&&dates()[j]>val)j--;return j}
 function paint(v){
  if(!ok(v))return {bg:'#172433',accent:'#94a8bc',heat:'#111c2a'}
  const low=v<50,r=Math.abs(v-50)/50
  const mix=(x,y,r)=>'rgb('+x.map((c,i)=>Math.round(c*(1-r)+y[i]*r)).join(',')+')'
  return {bg:mix([34,47,67],low?[19,77,142]:[136,76,20],r),accent:low?'#b1dbff':'#ffe0a1',
   heat:mix([67,79,100],low?[50,143,247]:[255,185,70],r)}
 }
 function dailyShares(){return archive.shares?(i,j,n)=>archive.shares[n][i][j]:null}
 const share=(i,j)=>amounts?.(i,j,pace)??null
 function item(i,j){
  const [n,p,r5,u5,r20,u20]=sectorData(i,j)
  const diff=relative(i,j),ret=pace===5?r5:r20,up=pace===5?u5:u20
  const cat=!ok(p)?-1:p<=30?diff>0?1:diff<0?2:6:p>=70?diff>0?4:diff<0?5:6:3
  return {i,n,p,ret,up,diff,cat,share:share(i,j)}
 }
 // Keep this snapshot isolated from data.items, which may contain a live patch.
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const minor=$('#rotMinor'),sizeButtons=$('#rotSize')
 let area='cap',caps,splitKey='',tree,prevT=-1,prevSpan=0,prevWindow=0,prevView='',prevSize=''
 function capitalization(){return archive.caps}
 const capText=v=>v>=1e12?(v/1e12).toFixed(2)+' 万亿':(v/1e8).toLocaleString('zh-CN',{maximumFractionDigits:1})+' 亿'
 function capLine(i){
  if(!caps)return '缺少同日总市值截面'
  const r=caps.rows[i]
  return archive.asof+' 总市值 '+capText(r.value)+'元 · '+r.count+'/'+archive.counts[i]+' 只'
 }
 function areaValue(r){return area==='cap'?caps?.rows[r.i].value:area==='amount'?r.share:1}
 function areaSettings(){
  $('#rotSizing').hidden=tab!=='tiles'
  const allow={cap:!!caps,amount:!!amounts&&showing.every(r=>ok(r.share)&&r.share>0),equal:true}
  const active=allow[area]?area:'equal'
  for(const b of sizeButtons.children){
   const v=b.dataset.area
   b.disabled=!allow[v];b.setAttribute('aria-pressed',String(v===active));b.classList.toggle('on',v===active)
  }
  const text=active==='cap'?archive.asof+' 总市值固定 · '+num(caps.n)+' / '+num(sum(archive.counts))+' 只有值 · 回放更新分位与涨跌':
   active==='amount'?'截至 '+dates()[t]+' 的近 '+pace+' 日成交额 · 面积随交易活跃度变化':'行业等大 · 方便逐项比较'
  $('#rotBasis').textContent=(active!==area?'面积数据不足，暂用等面积。':'')+text
  return active
 }
 // Split by aggregate weight. Only the widths of the cuts change during a turnover replay.
 function partition(ids,weights,w,h){
  if(ids.length===1)return {i:ids[0]}
  const full=sum(ids.map(i=>weights[i]))
  let cost=Infinity,k=1,a=0
  for(let j=1,m=0;j<ids.length;j++){
   m+=weights[ids[j-1]]
   const delta=Math.abs(m/full-.5)
   if(delta<cost){cost=delta;k=j;a=m/full}
  }
  const vert=w>=h
  return {vert,
   one:partition(ids.slice(0,k),weights,vert?w*a:w,vert?h:h*a),
   two:partition(ids.slice(k),weights,vert?w*(1-a):w,vert?h:h*(1-a))}
 }
 function weigh(node,weights){
  node.weight=node.i===undefined?weigh(node.one,weights)+weigh(node.two,weights):weights[node.i]
  return node.weight
 }
 function locate(node,x,y,w,h,out){
  if(node.i!==undefined){out[node.i]={x,y,w,h};return}
  const a=node.one.weight/node.weight
  if(node.vert){locate(node.one,x,y,w*a,h,out);locate(node.two,x+w*a,y,w*(1-a),h,out)}
  else {locate(node.one,x,y,w,h*a,out);locate(node.two,x,y+h*a,w,h*(1-a),out)}
 }
 function sizing(active){
  const weighted=active!=='equal'&&showing.length>0
  tiles.classList.toggle('weighted',weighted)
  if(!weighted){tiles.style.height='';splitKey='';tree=null;return null}
  const W=tiles.clientWidth
  const n=showing.length
  const H=Math.round(Math.min(Math.max(615,Math.min(1000,W*.56),W<640?970:0),Math.max(246,Math.ceil(n/Math.max(1,Math.floor(W/205)))*155)))
  tiles.style.height=H+'px'
  const seq=showing.map(r=>r.i),weights=[],out=[]
  for(const r of showing)weights[r.i]=areaValue(r)
  const key=[active,order,W,H,...seq].join('|')
  if(key!==splitKey||active==='amount'&&(Math.abs(t-prevT)>1||prevView!==tab)){
   splitKey=key
   if(order==='fixed')seq.sort((a,b)=>weights[b]-weights[a]||a-b)
   tree=partition(seq,weights,W,H)
  }
  weigh(tree,weights);locate(tree,0,0,W,H,out)
  return out
 }
 // Compact cells keep the same area ratio; offer a second, readable touch target for small cells.
 function place(btn,box,r){
  if(!box){btn.className='rot-tile';btn.style.cssText='';return false}
  const {x,y,w,h}=box
  Object.assign(btn.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
  const tier=w>=290&&h>=185?'major':w>=189&&h>=143?'full':w>=116&&h>=98?'medium':w>=74&&h>=54?'small':w>=39&&h>=30?'tiny':'pin'
  btn.className='rot-tile '+tier
  const length=archive.names[r.i].length
  const fits=w>=length*(tier==='major'?22:tier==='full'?17:tier==='medium'?14:12)+(tier==='major'?40:tier==='full'?30:tier==='medium'?18:10)
  btn.classList.toggle('tight',!fits||w<length*17+66)
  btn.classList.toggle('wrap-label',!fits&&h>=72)
  btn.classList.toggle('roomy',tier==='medium'&&h>=128)
  return tier==='tiny'||tier==='pin'||!fits||w<50||h<50
 }
 function smallList(rows){
  minor.hidden=rows.length===0
  if(minor.hidden)return
  minor.querySelector('summary').textContent='查看 '+rows.length+' 个小格行业'
  if(!minor.open)return
  const panel=minor.querySelector('div')
  if(panel.dataset.seq!==rows.map(r=>r.i).join(',')){
   panel.dataset.seq=rows.map(r=>r.i).join(',')
   panel.innerHTML=rows.map(r=>'<button data-rot="'+r.i+'"><span>'+name(r.i)+'</span><b></b></button>').join('')
  }
  rows.forEach((r,j)=>{
   const b=panel.children[j]
   b.querySelector('b').textContent=pretty(r.p);b.style.backgroundColor=paint(r.p).bg
  })
 }
 const ease='cubic-bezier(.22,.72,.26,1)'
 function animateLayout(previous,duration){
  if(!previous)return
  const moves=Array.from(tiles.children,btn=>[btn,previous.get(btn.dataset.rot),btn.getBoundingClientRect()])
  for(const [btn,from,to] of moves){
   if(!to.width||!to.height)continue
   if(!from){btn.animate([{opacity:.45,transform:'scale(.97)'},{opacity:1,transform:'none'}],{duration,easing:ease});continue}
   const dx=from.left-to.left,dy=from.top-to.top
   if(Math.abs(dx)+Math.abs(dy)+Math.abs(from.width-to.width)+Math.abs(from.height-to.height)<.1)continue
   btn.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+','+from.height/to.height+')'}, {transform:'none'}],{duration,easing:ease})
  }
 }
 function animateTick(btn,duration,step){
  const line=btn.querySelector('svg,canvas')
  if(!line||!step||!line.getClientRects().length)return
  const dist=100/Math.max(1,span-1)*step
  line.animate([{transform:'translateX('+dist+'%)'},{transform:'none'}],{duration,easing:ease})
  const dot=line.querySelector('path:last-child')
  if(dot)dot.animate([{opacity:.3},{opacity:1}],{duration})
 }
 function distribution(){
  coverage=frames().map(f=>{
   let l=0,m=0,h=0
   for(const [,p] of f[3])if(ok(p)){if(p<=30)l++;else if(p>=70)h++;else m++}
   return [l,m,h]
  })
 }
 // Fixed anchors keep a cross-section of industries in view without sorting by later prices.
 const anchors=['电子与通信设备','银行','汽车','酒饮茶','软件服务','航空运输','有色金属','电气设备','医药制造','房地产','证券服务','食品加工','煤炭','钢铁','基础化工','电力热力','出版传媒','农林牧渔']
 function reorder(){
  const all=archive.names.map((_,i)=>item(i,t))
  function value(r){
   const rank=anchors.indexOf(archive.names[r.i])
   const fixed=rank<0?archive.counts[r.i]:archive.universe+anchors.length-rank
   const v=order==='top'?r.p:order==='bottom'?(ok(r.p)?-r.p:null):order==='lead'?r.diff:order==='turn'?r.share:fixed
   return ok(v)?v:-Infinity
  }
  ordering=all.sort((a,b)=>value(b)-value(a)||a.i-b.i).map(r=>r.i)
 }
 function canvasAt(canvas){
  const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2)
  if(!width||!height)return null
  const pw=Math.round(width*dpr),ph=Math.round(height*dpr)
  if(canvas.width!==pw)canvas.width=pw
  if(canvas.height!==ph)canvas.height=ph
  const ctx=canvas.getContext('2d')
  ctx.setTransform(pw/width,0,0,ph/height,0,0)
  ctx.clearRect(0,0,width,height)
  return {ctx,width,height}
 }
 function stripTrack(){
  const sheet=canvasAt($('#rotTrack'));if(!sheet)return
  const {ctx,width,height}=sheet,step=width/(last-first+1)
  for(let j=first;j<=t;j++){
   const counts=coverage[j],total=sum(counts)
   let top=height
   for(let k=0;k<3;k++){
    const h=height*counts[k]/total
    ctx.fillStyle=['#376fac','#576983','#db9d4d'][k]
    top-=h;ctx.fillRect((j-first)*step,top,step+.4,h+.4)
   }
  }
 }
 function sparkline(i,start){
  const count=t-start+1,segments=[]
  let part=[],endpoint=null
  for(let j=start;j<=t;j++){
   const v=position(i,j)
   if(!ok(v)){if(part.length)segments.push(part);part=[];continue}
   const xy=((j-start)/Math.max(count-1,1)*174+3).toFixed(1)+' '+(38-v*.35).toFixed(1)
   part.push(xy);if(j===t)endpoint=xy.split(' ')
  }
  if(part.length)segments.push(part)
  return '<svg viewBox="0 0 180 41" preserveAspectRatio="none" aria-hidden="true"><path stroke="#eef6ff" opacity=".22" d="M3 13.5H177M3 27.5H177" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>'+
   segments.map(a=>'<path fill="#fff" opacity=".08" d="M'+a.join('L')+'L'+a.at(-1).split(' ')[0]+' 41H'+a[0].split(' ')[0]+'Z"/><path fill="none" stroke="#eaf6ff" stroke-width="1.4" stroke-linejoin="round" vector-effect="non-scaling-stroke" d="M'+a.join('L')+'"/>').join('')+
   (endpoint?'<path d="M'+endpoint.join(' ')+'h.01" stroke="#fff" stroke-width="4.8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>':'')+'</svg>'
 }
 function tile(btn,r,start,box){
  const c=paint(r.p),past=position(r.i,t-pace)
  btn.style.backgroundColor=c.bg;btn.style.setProperty('--accent',c.accent)
  const move=ok(past)&&ok(r.p)
  const rel=!ok(r.diff)?'样本不足':(r.diff>0?'领先 ':r.diff<0?'落后 ':'持平 ')+Math.abs(r.diff).toFixed(2)
  const cap=box&&area==='cap',v=cap?caps.rows[r.i].value:r.share
  const compact=box&&btn.classList.contains('medium')
  const measure=cap?(compact?'':'总市值 ')+capText(v)+'元':(compact?'成交占比 ':pace+'日成交占全 A ')+(ok(v)?v.toFixed(2)+'%':'—')
  btn.setAttribute('aria-label',archive.names[r.i]+'，'+posLevel(r.p)+'，价格分位 '+pretty(r.p)+'，'+pace+' 日涨跌中位数 '+pct(r.ret)+'，'+rel+' 个百分点，'+capLine(r.i))
  const tiny=box&&btn.classList.contains('pin')
  const short=box&&btn.classList.contains('tiny')
  if(tiny||short){
   const fit=Math.max(0,Math.floor((box.w-4)/12))*Math.max(0,Math.floor((box.h-5)/15))
   btn.innerHTML=fit>=archive.names[r.i].length?'<strong>'+name(r.i)+'</strong>':'<i aria-hidden="true"></i>'
   return
  }
  btn.innerHTML='<div class="rot-name"><strong>'+name(r.i)+'</strong><em>'+posLevel(r.p)+'</em></div>'+
   (box?'<div class="rot-cap">'+measure+'</div>':'')+
   '<div class="rot-reading"><b>'+(ok(r.p)?r.p.toFixed(1)+'<small>%</small>':'—')+'</b><span>'+(move?pace+'日前 '+pretty(past):'')+'</span></div>'+
   (box&&btn.classList.contains('small')?'':sparkline(r.i,start))+'<div class="rot-last"><span>'+pace+'日 <b class="'+dir(r.ret)+'">'+pct(r.ret)+'</b></span><span>'+rel+'</span></div>'
 }
 function heatRow(el,r,start){
  const sheet=canvasAt(el.querySelector('canvas'));if(!sheet)return
  const {ctx,width,height}=sheet,count=t-start+1
  for(let j=start;j<=t;j++){
   const x=Math.round((j-start)*width/count),right=Math.round((j+1-start)*width/count)
   ctx.fillStyle=paint(position(r.i,j)).heat
   ctx.fillRect(x,0,Math.max(.7,right-x-(width/count>=7?1:0)),height)
  }
  const label=el.querySelector('b')
  label.textContent=pretty(r.p);label.style.color=paint(r.p).accent
  el.setAttribute('aria-label',archive.names[r.i]+'历史，当前价格分位 '+pretty(r.p))
 }
 function displayRows(){
  const start=Math.max(first,t-span+1),isHeat=tab==='strips',target=isHeat?lines:tiles
  const active=areaSettings(),key=showing.map(r=>r.i).join(',')
  const seconds=+$('#rotSpeed').value
  const duration=reduced.matches?0:timer?Math.min(600,seconds*.91):365
  const step=duration&&prevView===tab&&prevWindow===w&&span===prevSpan&&t-start+1===span&&Math.abs(t-prevT)===1?t-prevT:0
  const retile=active!==prevSize||target.dataset.key!==key
  const previous=!isHeat&&prevView===tab&&duration&&(retile||active==='amount')?
   new Map([...tiles.children].map(b=>[b.dataset.rot,b.getBoundingClientRect()])):null
  tiles.hidden=isHeat;strips.hidden=!isHeat
  tiles.style.setProperty('--tick',duration+'ms')
  $('#rotEmpty').hidden=!!showing.length
  $('#rotRange').textContent=dates()[start]+' 至 '+dates()[t]+' · '+(t-start+1)+' 个交易日'
  if(isHeat){
   const n=Math.min(t-start+1,innerWidth<600?2:innerWidth<900?4:7)
   const labels=Array.from({length:n},(_,k)=>'<span>'+shortDay(start+Math.round(k*(t-start)/Math.max(n-1,1)))+'</span>').join('')
   $('#rotStripHeader').innerHTML='<span>行业</span><div>'+labels+'</div><span>分位</span>'
  }
  if(target.dataset.key!==key){
   target.innerHTML=showing.map(r=>'<button type="button" class="'+(isHeat?'rot-row':'rot-tile')+'" data-rot="'+r.i+'">'+(isHeat?'<span>'+name(r.i)+'</span><canvas aria-hidden="true"></canvas><b></b>':'')+'</button>').join('')
   target.dataset.key=key
  }
  const boxes=isHeat?null:sizing(active),small=[]
  const ticks=[]
  showing.forEach((r,k)=>{
   const el=target.children[k]
   if(isHeat)heatRow(el,r,start)
   else{
    const box=boxes?.[r.i]
    if(place(el,box,r))small.push(r)
    tile(el,r,start,box)
   }
   if(step)ticks.push(el)
  })
  smallList(small)
  animateLayout(previous,duration)
  ticks.forEach(el=>animateTick(el,duration,step))
  prevT=t;prevSpan=span;prevWindow=w;prevView=tab;prevSize=active
 }
 const names=['全部行业','低位跑赢','低位跑输','中位','高位跑赢','高位跑输','两端持平']
 function draw(){
  if(!archive||!visible())return
  hide()
  const list=ordering.map(i=>item(i,t)),frame=frames()[t],available=list.filter(r=>r.n>=10)
  const cnt=coverage[t]
  $('#rotSummary').textContent='全 A · '+available.length+' 个可比行业 · '+num(frame[0])+' / '+num(archive.universe)+' 只有效 · 截至 '+archive.asof
  const options=$('#rotOptionsButton')
  options.innerHTML='<span>'+w+' 日位置 · '+pace+' 日强弱 · '+span+' 日图</span><b>'+(options.getAttribute('aria-expanded')==='true'?'收起':'筛选、面积与搜索')+'</b>'
  $('#rotTopCounts').innerHTML=cnt.map((n,i)=>'<span><i style="--lg:'+['#70b3ff','#849aba','#f9b961'][i]+'"></i>'+['低位','中位','高位'][i]+' <b>'+n+'</b></span>').join('')
  $('#rotTradeNo').textContent='第 '+(t-first+1)+' / '+(last-first+1)+' 日'
  $('#rotDate').value=dates()[t]
  $('#rotScrub').value=t;$('#rotScrub').setAttribute('aria-valuetext',dates()[t])
  $('#rotPrev').disabled=t===first;$('#rotEnd').disabled=$('#rotNext').disabled=t===last
  stripTrack()
  const q=$('#rotFind').value.trim().toLowerCase()
  showing=list.filter(r=>(zone===0||zone===r.cat)&&archive.names[r.i].toLowerCase().includes(q))
  for(const b of $$('#rotSegments button')){
   const k=+b.dataset.rzone,v=k===0?list.length:list.filter(r=>r.cat===k).length
   b.querySelector('b').textContent=v;b.hidden=k===6&&!v&&zone!==6;b.setAttribute('aria-pressed',String(k===zone))
  }
  for(const b of $$('#rotViews button')){
   const on=tab===b.dataset.rview;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
  }
  $('#rotBaseline').innerHTML='全 A '+pace+' 日中位 <b class="'+dir(bench(t))+'">'+pct(bench(t))+'</b> · 领先或落后单位为百分点'
  $('#rotCoverage').textContent='通达信未复权日线，按 '+archive.asof+' 的市场地图行业归属回看。股本变动、分红除权和样本变化可能影响分位。'+
   '未分类及期末不足 10 只的行业不展示。所选日进入有效行业的股票 '+num(sum(available.map(r=>r.n)))+' 只，灰色表示该期有效样本不足。这里展示价格位置，不代表估值、预测或交易信号。'
  displayRows()
 }
 function pause(){
  clearInterval(timer);timer=null
  $('#rotPlay').setAttribute('aria-label','播放历史');$('#rotPlay').innerHTML=ic('play');$('#rotPlay').classList.remove('playing')
 }
 function play(){
  if(timer){pause();return}
  if(t===last){t=Math.max(first,t-span+1);reorder()}
  draw()
  $('#rotPlay').innerHTML=ic('pause');$('#rotPlay').setAttribute('aria-label','暂停回放');$('#rotPlay').classList.add('playing')
  timer=setInterval(()=>{
   if(!visible()||document.hidden||t===last){pause();return}
   t++;if(order!=='fixed')reorder();draw();if(t===last)pause()
  },+$('#rotSpeed').value)
 }
 function seek(j){pause();t=cap(j,first,last);reorder();draw()}
 function hide(){tip.hidden=true;lines.classList.remove('tracking')}
 function cellDate(el,e){
  const plot=el.querySelector('canvas')
  if(!plot||e?.target!==plot||!ok(e.clientX)||e.type==='click'&&!e.detail)return t
  const a=plot.getBoundingClientRect(),j0=Math.max(first,t-span+1)
  return cap(j0+Math.floor((e.clientX-a.left)/a.width*(t-j0+1)),j0,t)
 }
 function show(e){
  const b=e.target.closest('[data-rot]')
  if(!b||e.pointerType==='touch'||timer){hide();return}
  const j=cellDate(b,e),i=+b.dataset.rot,r=item(i,j)
  const track=e.target.tagName==='CANVAS'
  lines.classList.toggle('tracking',track)
  if(track){
   const box=e.target.getBoundingClientRect(),start=Math.max(first,t-span+1)
   const x=box.left-lines.getBoundingClientRect().left+box.width*(j-start+.5)/(t-start+1)
   lines.style.setProperty('--cursor',x+'px')
  }
  tip.innerHTML='<b>'+name(i)+'</b>　'+dates()[j]+'<br>价格分位 '+pretty(r.p)+' · '+posLevel(r.p)+'<br>'+pace+' 日涨跌 '+pct(r.ret)+' · 相对 '+pp(r.diff)+' 个百分点<br>上涨 '+(r.up??'—')+' / '+r.n+' 只 · 成交占比 '+(ok(r.share)?r.share.toFixed(3)+'%':'—')
  tip.insertAdjacentHTML('beforeend','<br>'+capLine(i))
  tip.hidden=false
  tip.style.left=cap(e.clientX+14,8,innerWidth-tip.offsetWidth-9)+'px'
  tip.style.top=cap(e.clientY+20>innerHeight-tip.offsetHeight-10?e.clientY-tip.offsetHeight-12:e.clientY+14,8,innerHeight-tip.offsetHeight-8)+'px'
 }
 function startChart(){return Math.max(first,t-detailSpan+1)}
 function chart(canvas,k){
  const surface=canvasAt(canvas);if(!surface)return
  const {ctx,width:W,height:H}=surface,begin=startChart(),values=[]
  for(let j=begin;j<=t;j++)values.push(k===0?position(detail,j):k===1?relative(detail,j):share(detail,j))
  const sample=values.filter(ok),left=W<440?45:54,right=W-7,top=10,bottom=H-22
  const peak=Math.max(.01,...sample.map(Math.abs)),lo=k===1?-peak:0,hi=k===0?100:peak
  const x=j=>t===begin?(left+right)/2:left+(right-left)*(j-begin)/(t-begin),y=n=>top+(bottom-top)*(hi-n)/(hi-lo)
  if(k===0){
   ctx.fillStyle='#19324d';ctx.fillRect(left,y(30),right-left,bottom-y(30))
   ctx.fillStyle='#332c22';ctx.fillRect(left,top,right-left,y(70)-top)
  }
  ctx.fillStyle='#9bafc7';ctx.font='12px Arial';ctx.textBaseline='middle';ctx.textAlign='right'
  const ticks=k===0?[100,70,30,0]:k===1?[hi,0,lo]:[hi,hi/2,0]
  for(const v of ticks){
   const tick=k===0?v+'%':v===0?'0':v.toFixed(peak<.2?3:2)+(k===2?'%':'')
   ctx.fillText(tick,left-6,y(v));ctx.fillStyle='#314256';ctx.fillRect(left,y(v),right-left,1);ctx.fillStyle='#9bafc7'
  }
  const count=Math.min(values.length,W>500?6:3)
  for(let n=0;n<count;n++){
   const j=begin+Math.round(n*(t-begin)/Math.max(1,count-1))
   ctx.textAlign=n===0?'left':n===count-1?'right':'center';ctx.fillText(shortDay(j),x(j),H-8)
  }
  const color=['#80bcff','#bb9afa','#58e0cb'][k]
  ctx.beginPath();let start=true
  for(let j=begin;j<=t;j++){
   const v=values[j-begin]
   if(!ok(v)){start=true;continue}
   if(start)ctx.moveTo(x(j),y(v));else ctx.lineTo(x(j),y(v))
   start=false
  }
  ctx.strokeStyle=color;ctx.lineWidth=1.85;ctx.lineJoin='round';ctx.stroke()
  ctx.fillStyle='#c9e1fd88';ctx.fillRect(x(hover),top,1,bottom-top)
  const h=values[hover-begin]
  if(ok(h)){ctx.beginPath();ctx.arc(x(hover),y(h),4,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
  else if(!sample.length){ctx.textAlign='center';ctx.fillText('当前区间没有可比数据',(left+right)/2,(bottom+top)/2)}
 }
 function readDetail(){
  const r=item(detail,hover),prior=position(detail,hover-pace),delta=r.share,before=share(detail,hover-pace)
  const itemBox=(l,v,h,c='')=>'<div><small>'+l+'</small><b class="'+c+'">'+v+'</b><small>'+h+'</small></div>'
  $('#rotName').textContent=archive.names[detail]+'　'+dates()[hover]
  $('#rotDetailCap').textContent=capLine(detail)+(caps?' · 占图中全部行业 '+(caps.rows[detail].value/caps.total*100).toFixed(2)+'%':'')
  $('#rotInspector').innerHTML=itemBox('价格分位 · '+w+' 日',pretty(r.p),pace+' 日前 '+pretty(prior))+
   itemBox(pace+' 日涨跌中位',pct(r.ret),'全 A 同期 '+pct(bench(hover)),dir(r.ret))+
   itemBox('上涨家数',(r.up??'—')+' / '+r.n,'有效 '+r.n+' / '+archive.counts[detail]+' 只')+
   itemBox(pace+' 日成交占比',ok(delta)?delta.toFixed(3)+'%':'—','前期 '+(ok(before)?before.toFixed(3)+'%':'—'))
  const heads=$$('#rotCharts .rot-chartHead b')
  heads[0].textContent=posLevel(r.p)+' · '+pretty(r.p)
  heads[1].textContent=pp(r.diff)+' 个百分点'
  heads[2].textContent=ok(delta)?delta.toFixed(3)+'%':'—'
  $$('#rotCharts canvas').forEach(chart)
  $('#rotDetailFoot').textContent=dates()[startChart()]+' — '+dates()[t]+' · 实际 '+(t-startChart()+1)+' 个交易日。拖动图表或按左右键逐日查看。断线处为样本不足。成交占比按全部有成交的股票汇总，不能推断净流入。'
  for(const b of $$('#rotDetailSpan button'))b.classList.toggle('on',+b.dataset.rspan===detailSpan)
 }
 function inspect(i,j){
  pause();hide();detail=i;hover=j;detailSpan=Math.max(span,60)
  $('#rotDetailSpan').innerHTML=[20,60,120,250,500].map(n=>'<button data-rspan="'+n+'">'+n+' 日</button>').join('')
  $('#rotCharts').innerHTML=['价格分位 · '+w+' 日','相对全 A · '+pace+' 日','行业成交占比 · '+pace+' 日'].map(text=>'<div class="rot-chartHead"><span>'+text+'</span><b></b></div><canvas role="img" aria-label="'+text+'"></canvas>').join('')
  dlg.showModal();dlg.scrollTop=0;readDetail()
 }
 function inspectPointer(e){
  if(!dlg.open||!e.target.matches('canvas'))return
  const r=e.target.getBoundingClientRect(),left=r.width<440?45:54
  const j=cap(startChart()+Math.round((t-startChart())*(e.clientX-r.left-left)/(r.width-left-7)),startChart(),t)
  if(j!==hover){hover=j;readDetail()}
 }
 function setup(){
  t=last=dates().length-1
  caps=capitalization()
  $('#rotCapCoverage').textContent=caps?'总市值按 '+archive.asof+' 收盘截面固定。按元汇总腾讯行情中有报价且通过股本核对的 '+num(caps.n)+' 只 A 股，合计 '+capText(caps.total)+'元。图内 '+num(sum(archive.counts)-caps.n)+' 只缺值不计入面积。回放使用同一套规模作对照，无法还原过去逐日总市值。颜色按各日可比样本计算。':'没有可核实的同日总市值截面。'
  amounts=dailyShares()
  sizeButtons.onclick=e=>{
   const b=e.target.closest('[data-area]');if(!b||b.disabled)return
   area=b.dataset.area;draw()
  }
  minor.ontoggle=()=>{if(!minor.hidden&&minor.open)draw()}
  minor.onclick=e=>{const b=e.target.closest('[data-rot]');if(b)inspect(+b.dataset.rot,t)}
  $('#rotSegments').innerHTML=names.map((n,k)=>'<button data-rzone="'+k+'">'+n+'<b></b></button>').join('')
  $('#rotSegments').onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   zone=+b.dataset.rzone;draw()
  }
  $('#rotScrub').min=first;$('#rotScrub').max=last
  $('#rotScrub').oninput=e=>seek(+e.target.value)
  $('#rotDate').min=dates()[first];$('#rotDate').max=dates()[last]
  $('#rotDate').onchange=e=>seek(e.target.value?floorDay(e.target.value):t)
  $('.rot-marks').innerHTML=[0,.25,.5,.75,1].map(n=>'<span>'+dates()[first+Math.round(n*(last-first))].slice(0,7)+'</span>').join('')
  $('#rotPlay').onclick=play
  $('#rotSpeed').onchange=()=>{if(timer){pause();play()}}
  $('#rotPrev').onclick=()=>seek(t-1);$('#rotNext').onclick=()=>seek(t+1);$('#rotEnd').onclick=()=>seek(last)
  $('#rotOptionsButton').onclick=e=>{
   const b=e.currentTarget
   b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));draw()
  }
  $('#rotWindow').onchange=e=>{w=+e.target.value;distribution();seek(t)}
  $('#rotPace').onchange=e=>{pace=+e.target.value;seek(t)}
  $('#rotSpan').onchange=e=>{span=+e.target.value;draw()}
  $('#rotOrder').onchange=e=>{order=e.target.value;seek(t)}
  $('#rotFind').oninput=draw
  $('#rotEmpty button').onclick=()=>{zone=0;$('#rotFind').value='';draw()}
  $('#rotViews').onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   tab=b.dataset.rview;draw()
  }
  for(const area of [tiles,lines]){
   area.onpointerleave=hide;area.onpointermove=show
   area.onclick=e=>{
    const b=e.target.closest('[data-rot]')
    if(b)inspect(+b.dataset.rot,cellDate(b,e))
   }
  }
  $('#rotClose').onclick=()=>dlg.close()
  $('#rotDetailSpan').onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   detailSpan=+b.dataset.rspan;hover=cap(hover,startChart(),t);readDetail()
  }
  dlg.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault();hover=cap(hover+(e.key==='ArrowLeft'?-1:1),startChart(),t);readDetail()
  })
  $('#rotCharts').onpointermove=inspectPointer;$('#rotCharts').onpointerdown=inspectPointer
  dlg.addEventListener('click',e=>{
   const box=dlg.getBoundingClientRect()
   if(e.target===dlg&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))dlg.close()
  })
  distribution();reorder();pause()
 }

 $('#rotBody').hidden=false
 setup()
 draw()
 root.dataset.ready='1'
 const link=new URLSearchParams(location.search),sector=archive.names.indexOf(link.get('sector'))
 if(sector>=0)inspect(sector,t)
 addEventListener('scroll',hide,{passive:true})
 let resizeTimer
 addEventListener('resize',()=>{
  clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{
   if(!visible())return
   draw();if(dlg.open)readDetail()
  },110)
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
}
