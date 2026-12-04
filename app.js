import {readBoards} from './live-boards.js'
import {createBreakdown} from './breakdown.js'
import {kol,platforms,research} from './library.js'
const $=s=>document.querySelector(s), view=$('#view'),zone='Asia/Shanghai'
const day=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(d)
const stamp=t=>new Date(t).toLocaleString('zh-CN',{timeZone:zone,hour12:false})
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const safe=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
const link=(v,t)=>safe(v)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(safe(v))+'">'+esc(t||v)+'</a>':''
const urls=v=>String(v||'').match(/https?:\/\/[^\s<>，。；）]+/g)||[]
const id=()=>crypto.randomUUID(), pages={home:'工作台',hot:'热点搜索',breakdown:'爆款拆解',pitch:'互动报题',script:'脚本制作',review:'创作复盘',plan:'每日计划'}
const paths={breakdown:'M3 5h18v14H3z M8 5v14m5-11 4 4-4 4',home:'M3 10 12 3l9 7v10h-6v-6H9v6H3z',hot:'M13 2c2 7-6 7-3 12 1-2 4-3 5-6 8 8 3 14-3 14S1 17 5 11c0 3 2 3 3 3-2-5 3-7 5-12z',pitch:'M12 3a7 7 0 0 0-4 13l1 3h6l1-3a7 7 0 0 0-4-13z M9 22h6',script:'M4 5h15v15H4z M4 10h15 M7 5l3 5m2-5 3 5',review:'M3 3v17h18 M7 16v-5m5 5V7m5 9v-6',plan:'M3 6h18v15H3z M3 11h18 M7 3v5m10-5v5'}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const btn=(t,a,primary=false)=>'<button type="button" '+(editing&&['advise','optimize','accept','reject'].includes(a)?'disabled ':'')+'class="'+(primary?'btn':'plain')+'" data-act="'+a+'">'+t+'</button>'
const field=(t,k,v='',type='text',req=false)=>'<label class="field">'+t+(type==='area'?'<textarea name="'+k+'" '+(req?'required':'')+'>'+esc(v)+'</textarea>':'<input type="'+type+'" name="'+k+'" value="'+esc(v)+'" '+(req?'required':'')+'>')+'</label>'
const empty=t=>'<p class="empty">'+t+'</p>',panel=v=>'<section class="panel">'+v+'</section>',head=(t,r='')=>'<div class="head"><h2>'+t+'</h2>'+r+'</div>',ph=(k,d)=>'<div class="pagehead"><h1>'+pages[k]+'</h1><p>'+d+'</p></div>'
const dlg=$('#dialog');$('#close').onclick=()=>dlg.close()
function modal(h){$('#modal').innerHTML=h;dlg.showModal()}
let timer;function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('#toast').style.display='none',4000)}
const key='jiujiuStudio.v1',blankScript=()=>({account:'雌啾啾有点野',title:'',segments:[{voice:'',sound:'',screen:'',url:'',time:'',caption:''}],round:0,manual:false})
const db=Object.assign({tasks:[],reviews:[],pitches:[],scripts:[],items:[],status:{},draft:{idea:'',links:'',feedback:''},script:blankScript()},JSON.parse(localStorage.getItem(key)||'{}'))
const breakdown=createBreakdown({db,save,api,esc,link,field,head,panel,ph,empty,toast,render,day,id,urls,active:()=>page==='breakdown'})
function save(){try{localStorage.setItem(key,JSON.stringify(db))}catch{toast('浏览器存储已满，本次更改尚未保存')}}
let page='home', period=30, platform='全部平台', filter='全部内容', query='', date=day()
let busy=false, editing=false, order='榜单顺序', backfilling=false
let board='热门作品'
const workDomains={
  '抖音':['douyin.com','iesdouyin.com'], '小红书':['xiaohongshu.com','xhslink.com'],
  'B站':['bilibili.com','b23.tv'], '微博':['weibo.com','weibo.cn'], '小宇宙':['xiaoyuzhoufm.com']
}
function directWork(url,platformName) {
  if (!safe(url)) return false
  const {hostname,path}=workAddress(url)
  if (!(workDomains[platformName]||[]).some(host=>hostname===host||hostname.endsWith('.'+host))) return false
  if (['v.douyin.com','b23.tv','xhslink.com','t.cn'].includes(hostname)) return path.length>1
  if (platformName==='小红书') return /\/(?:explore|discovery\/item)\/[a-f\d]{16,}/i.test(path)
  if (platformName==='抖音') return /\/(?:video|note|share\/video)\/\d+/.test(path)
  if (platformName==='B站') return /\/video\/(?:BV[\da-z]+|av\d+)/i.test(path)
  if (platformName==='小宇宙') return /\/episode\/[a-f\d]+/i.test(path)
  return /^\/(?:\d+\/[a-z\d]+|(?:detail|status)\/[a-z\d]+|tv\/show\/.+)/i.test(path)
}
function workAddress(url){const u=new URL(url);return {hostname:u.hostname.toLowerCase(),path:u.pathname.replace(/\/+$/,'')}}
function workKey(item){
  const {hostname,path}=workAddress(item.url)
  return item.platform+'|'+(path.match(/\/(?:video|explore|discovery\/item|episode)\/([^/]+)/)?.[1]||hostname+path)
}
function workEligible(item){
  if (!directWork(item.url,item.platform)) return false
  if (item.platform==='抖音') return Number(item.likes)>=100000
  if (item.platform==='小红书') return Number(item.likes)>=5000 && Boolean(item.viewpoint?.trim())
  return true
}
const attemptedArchives=new Set()
function go(k){if(location.hash==='#'+k)render();else location.hash=k}
function render(){page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home';$('#crumb').textContent='个人空间　/　'+pages[page];$('#date').textContent=new Date().toLocaleDateString('zh-CN',{timeZone:zone,month:'long',day:'numeric',weekday:'long'});$('#nav').innerHTML=Object.entries(pages).map(([k,t])=>'<button class="'+(k===page?'on':'')+'" data-page="'+k+'">'+icon(k)+t+'</button>').join('');view.innerHTML=({home,hot,breakdown,pitch,script,review,plan})[page]()}
window.onhashchange=()=>{render();window.scrollTo(0,0)}
function shortcuts(){return '<div class="cards">'+['hot','pitch','script','review'].map((k,i)=>'<button class="shortcut" data-page="'+k+'"><i class="iconbox c'+i+'">'+icon(k)+'</i><span>'+pages[k]+'<small>'+['追踪平台新动向','把灵感写成选题','打磨口播与分镜','记录发布表现'][i]+'</small></span></button>').join('')+'</div>'}
function home(){const count=db.tasks.filter(t=>t.date===day()).length;return '<div class="hero"><div class="kicker">JIUJIU EDITORIAL STUDIO</div><h1>啾啾的创作手帐</h1><p>从一个热点，到一条好作品。</p>'+btn('＋　记下选题灵感','idea',true)+'</div>'+head('创作工具')+shortcuts()+'<div class="cols">'+panel(head('热点雷达','<button class="link" data-page="hot">查看榜单</button>')+periods()+rows(ranked(false).slice(0,4))+btn(busy?'采集中…':'刷新热点','refresh'))+panel(head('今日计划','<span class="num">'+db.tasks.filter(t=>t.date===day()&&t.done).length+' / '+count+'</span>')+tasks(day(),4)+btn('＋ 添加任务','task'))+'</div>'+panel(head('最近的创作')+archives(false))} 
function periods(){return '<div class="tabs">'+['每日','每周','每月'].map((x,i)=>'<button class="'+([1,7,30][i]===period?'on':'')+'" data-period="'+[1,7,30][i]+'">'+x+'热点</button>').join('')+'</div>'}
function ranked(filters=true) {
  const floor=Date.parse(day()+'T00:00:00+08:00')-(period-1)*86400000
  const topics=new Map()
  const works=filters && board==='热门作品'
  for (const item of db.items) {
    const podcast=platform==='小宇宙'&&item.kind==='热门单集'
    const observed=Date.parse(works&&!podcast?item.publishedAt:item.time)
    const monthStart=Date.parse(day().slice(0,7)+'-01T00:00:00+08:00')
    const earliest=works?(period===30?monthStart:Math.max(monthStart,floor)):floor
    const tomorrow=Date.parse(day()+'T00:00:00+08:00')+86400000
    if (!Number.isFinite(observed)||(!podcast&&observed<earliest)||observed>=tomorrow||!safe(item.url)) continue
    const topic=item.kind==='热搜话题'
    if (works ? topic||!workEligible(item) : !topic&&!podcast) continue
    if (filters && (
      (platform!=='全部平台' && platform!==item.platform) ||
      (filter==='10万赞以上' && !(item.likes>=100000)) ||
      (filter==='原创视频' && item.original!==true) ||
      ![item.title,item.author,item.viewpoint,item.note].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase())
    )) continue
    const key=topic?item.platform+'|'+item.title.normalize('NFKC').trim():workKey(item)
    const date=day(new Date(item.time))
    const old=topics.get(key)
    if (!old) {
      topics.set(key,{...item, days:new Set([date]), best:item.rank||9999})
      continue
    }
    old.days.add(date)
    old.best=Math.min(old.best,item.rank||9999)
    if (item.time>old.time) Object.assign(old,item)
  }
  if (works) return [...topics.values()].sort((a,b)=>(b.likes??-1)-(a.likes??-1)||b.time.localeCompare(a.time))
  const metric=filters && ({'点赞最多':'likes','播放最多':'views','最近采集':'time'})[order]
  return [...topics.values()].filter(x=>!metric || x[metric]!=null).sort((a,b)=>{
    if (metric==='time') return b.time.localeCompare(a.time)
    if (metric) return b[metric]-a[metric] || b.time.localeCompare(a.time)
    return b.days.size-a.days.size || a.best-b.best || b.time.localeCompare(a.time)
  })
}
function sourceLabel(item) {
  if (item.kind==='热搜话题') {
    try {
      return /\/(?:search|weibo)\/?$/.test(new URL(item.url).pathname) ||
        new URL(item.url).pathname.includes('search_result')?'话题搜索页':'话题页'
    } catch { return '话题页' }
  }
  if (item.kind==='热门视频') return '视频页'
  if (item.kind==='热门单集') return '播客单集'
  return '素材链接'
}
const countFormat=new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1})
function readWorkButton(item,label='在工作台阅读'){
  return '<button type="button" class="link" data-read-work="'+esc(item.url)+'">'+esc(label)+'</button>'
}
function readWork(url){
  const item=db.items.filter(entry=>entry.url===url).sort((a,b)=>Number(Boolean(b.caption))-Number(Boolean(a.caption))||b.time.localeCompare(a.time))[0]
  if(!item)return
  const copy=item.caption||item.description||''
  const search='https://www.xiaohongshu.com/search_result?keyword='+encodeURIComponent(item.title)
  modal('<h2>'+esc(item.title)+'</h2><p class="muted">'+
    esc([item.author,item.publishedAt&&stamp(item.publishedAt),item.likes!=null?item.likes+' 赞':''].filter(Boolean).join(' · '))+'</p>'+
    (item.viewpoint?'<p><strong>观点</strong>　'+esc(item.viewpoint)+'</p>':'')+
    (copy?'<details open><summary>已采集的笔记正文</summary><pre>'+esc(copy)+'</pre></details>':'')+
    (item.comments?.length?'<details><summary>已采集的评论样本</summary><ul>'+item.comments.filter(x=>typeof x==='string').slice(0,10).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>':'')+
    '<div class="bar">'+link(search,'到小红书搜索标题')+' · '+link(item.url,'尝试打开原笔记')+'</div>'+
    '<small>原站链接可能要求在小红书内登录或通过站内搜索打开。</small>')
}
function workCards(list) {
  if (!list.length) return empty(busy?'正在读取作品…':'当前条件下暂无符合门槛的作品。可切换时间范围，或用原作链接收录。')
  return '<div class="workgrid">'+list.map(item=>{
    const cover=safe(item.cover||item.coverUrl||item.thumbnail)
    const caption=[newWorkKeys.has(workKey(item))?'本次新增':'',item.archive?'历史收录':'',item.viewpoint||item.note||item.description||''].filter(Boolean).join(' · ')
    const rednote=item.platform==='小红书'
    const picture=cover&&rednote?'<button type="button" class="workcover" data-read-work="'+esc(item.url)+'" aria-label="'+esc('阅读'+item.title)+'"><img loading="lazy" referrerpolicy="no-referrer" src="'+esc(cover)+'" alt=""></button>':cover?'<a class="workcover" href="'+esc(safe(item.url))+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc('打开'+item.title)+'"><img loading="lazy" referrerpolicy="no-referrer" src="'+esc(cover)+'" alt=""></a>':''
    return '<article class="workcard">'+picture+'<div class="workbody"><div class="workmeta"><span class="badge">'+esc(item.platform)+'</span><span>'+esc(item.author||item.kind||'作品')+'</span></div>'+
      '<h3>'+(rednote?readWorkButton(item,item.title):link(item.url,item.title))+'</h3>'+(caption?'<p>'+esc(caption)+'</p>':'')+
      '<div class="workstats">'+(item.likes!=null?'<strong title="'+esc(item.likes)+' 赞">♡ '+esc(countFormat.format(item.likes))+' 赞</strong>':'<span>点赞未公开</span>')+
      (item.views!=null?'<span>'+esc(countFormat.format(item.views))+' 播放</span>':'')+(item.original===true?'<span>原创</span>':'')+'</div>'+
      '<small>'+esc(item.source||'手动收录')+' · 采于 '+esc(stamp(item.time))+'</small>'+
      (item.publishedAt&&Number.isFinite(Date.parse(item.publishedAt))?'<small>发布于 '+esc(stamp(item.publishedAt))+'</small>':'')+
      '<div class="row">'+(rednote?readWorkButton(item):link(item.url,'打开原作'))+'<button class="link" data-pick="'+esc(item.url)+'" data-title="'+esc(item.title)+'" data-note="'+esc(caption)+'">用于报题</button></div></div></article>'
  }).join('')+'</div>'
}
document.addEventListener('error',event=>{if(event.target.matches?.('.workcover img'))event.target.parentElement.hidden=true},true)
function rows(list) {
  if(page==='hot' && board==='热门作品') return workCards(list)
  if (!list.length) return empty(busy?'正在读取平台榜单…':'当前筛选暂无记录。可刷新榜单、切换时间范围，或收录平台素材。')
  return list.map((item,index)=>{
    const details=[
      item.rank?'平台第 '+item.rank+' 位':'',
      item.likes!=null?countFormat.format(item.likes)+' 赞':'',
      item.views!=null?countFormat.format(item.views)+' 播放':'',
      item.original===true?'原创':'',
      period>1?'采到 '+item.days.size+' 天':''
    ].filter(Boolean).join(' · ')
    return '<article class="item"><span class="badge">'+esc(item.platform)+'</span><small>'+
      esc(item.kind||'榜单')+' · '+esc(item.source||'手动收录')+' · '+esc(stamp(item.time))+'</small>'+
      '<div><span class="rank">'+String(index+1).padStart(2,'0')+'</span><strong>'+esc(item.title)+'</strong></div>'+
      (item.note?'<div class="muted">'+esc(item.note)+'</div>':'')+
      '<div class="sub">'+esc(details)+'</div><div class="row">'+link(item.url,sourceLabel(item))+
      '<button class="link" data-pick="'+esc(item.url)+'" data-title="'+esc(item.title)+'" data-note="'+esc(item.note||'')+'">用于报题</button></div></article>'
  }).join('')
}
const wordSegmenter=new Intl.Segmenter('zh-CN',{granularity:'word'})
const cloudStop=new Set('一个 这个 那个 他们 我们 你们 怎么 什么 为什么 可以 已经 这样 那样 但是 因为 所以 还有 真的 就是 不是 没有 时候 喜欢 视频 笔记 点赞 评论 抖音 小红书'.split(' '))
function workCloud(list){
  const items=list.filter(x=>['抖音','小红书'].includes(x.platform))
  const captions=items.map(x=>x.caption||x.title).filter(Boolean)
  const comments=[...new Set(items.flatMap(x=>(Array.isArray(x.comments)?x.comments:typeof x.commentText==='string'?x.commentText.split(/\r?\n/):[]).map(t=>typeof t==='string'?t.trim():'').filter(Boolean)))]
  function cloud(title,documents,unit){
    const counts=new Map()
    for(const doc of documents){
      const words=new Set([...wordSegmenter.segment(doc.replace(/https?:\/\/\S+/g,''))].map(x=>x.segment.toLowerCase()).filter(x=>/^[\p{L}]{2,16}$/u.test(x)&&!cloudStop.has(x)))
      for(const word of words)counts.set(word,(counts.get(word)||0)+1)
    }
    const rankedWords=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN')).slice(0,25)
    return '<div><h3>'+title+'</h3><small>'+documents.length+' '+unit+' · 字号按样本覆盖量</small>'+
      (rankedWords.length?'<div class="cloudterms">'+rankedWords.map(([word,count])=>'<span style="font-size:'+Math.round(14+18*(count-1)/Math.max(1,rankedWords[0][1]-1))+'px">'+esc(word)+' <small>'+count+'</small></span>').join('')+'</div>':empty('当前时段缺少可统计的文本样本。'))+'</div>'
  }
  return '<section class="panel topiccloud">'+head('抖音 / 小红书词云')+'<div class="formgrid">'+cloud('作品文案与标题',captions,'条作品')+cloud('评论区',comments,'条评论')+'</div></section>'
}
function tabs(opts,selected,attr){return '<div class="tabs">'+opts.map(x=>'<button data-'+attr+'="'+x+'" class="'+(x===selected?'on':'')+'">'+x+'</button>').join('')+'</div>'}
function viewpointCandidates(){
  const cutoff=period===30?day().slice(0,7)+'-01':day(new Date(Date.parse(day()+'T00:00:00+08:00')-(period-1)*86400000))
  const seen=new Set(db.items.filter(x=>x.platform==='小红书'&&safe(x.url)&&workEligible(x)).map(workKey))
  const list=db.items.filter(item=>item.needsViewpoint&&item.platform==='小红书'&&safe(item.url)&&item.likes>=5000&&item.publishedAt)
    .sort((a,b)=>b.likes-a.likes)
    .filter(item=>{
      const date=day(new Date(item.publishedAt))
      const key=workKey(item)
      if(date<cutoff||date.slice(0,7)!==day().slice(0,7)||date>day()||seen.has(key))return false
      if(query&&![item.title,item.caption,item.author].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase()))return false
      seen.add(key)
      return true
    })
  return list.length?panel(head('小红书高赞候选 · 待核观点','<small>'+list.length+' 篇</small>')+
    list.map(item=>'<article class="item"><b>'+esc(item.title)+'</b><small>'+esc(countFormat.format(item.likes))+' 赞 · '+esc(day(new Date(item.publishedAt)))+'</small><p>'+esc((item.caption||'').slice(0,150))+'</p>'+readWorkButton(item)+'</article>').join('')):''
}
function hot(){
  const works=board==='热门作品'
  const controls=works?'<select id="filter" aria-label="作品类型">'+['全部作品','原创视频'].map(x=>'<option '+(x===filter?'selected':'')+'>'+x+'</option>').join('')+'</select>':'<select id="order" aria-label="排序">'+['榜单顺序','最近采集'].map(x=>'<option '+(x===order?'selected':'')+'>'+x+'</option>').join('')+'</select>'
  return ph('hot','追踪热搜与热门作品，打开原文，挑选值得二创的片段。')+panel(
    head('热点榜单','<div>'+btn(busy?'采集中…':'刷新热点','refresh')+' '+btn('收录素材','capture',true)+'</div>')+
    '<div class="boardtabs">'+tabs(['平台热搜','热门作品'],board,'board')+'</div>'+periods()+tabs(['全部平台',...Object.keys(platforms)],platform,'platform')+
    '<div class="bar"><input id="query" aria-label="搜索标题、作者或观点" placeholder="搜索标题、作者或观点" value="'+esc(query)+'">'+controls+'</div>'+
    '<p class="boardrule">'+(works?'按作品点赞量从高到低排列。按北京时间的实际发布日期筛选。每月为本自然月，每周为近 7 天且限本月。抖音需达到 10 万赞，小红书需达到 5000 赞且有明确观点。':'按采到天数、最佳平台排名汇总。')+'</p>'+
    '<small>北京时间 · '+(period===1?'当天采集':'近 '+period+' 天采集')+' · 最近刷新 '+(db.checked?esc(stamp(db.checked)):'尚无记录')+(backfilling?' · 正在补齐往期记录':'')+'</small>'+
    (works&&location.hostname==='127.0.0.1'?'<p class="boardrule">本机免费搜索 · 平台扫码登录后点刷新。 '+link('http://127.0.0.1:18060/login','小红书扫码')+'</p>':'')+
    (works&&refreshStatus?'<p class="boardrule" role="status">'+esc(refreshStatus)+' '+(needsDouyinVerification?btn('打开抖音验证','verify-show'):'')+'</p>':'')+
    '<div id="results">'+rows(ranked())+'</div>'+(works&&(platform==='全部平台'||platform==='小红书')?'<div id="viewpointCandidates">'+viewpointCandidates()+'</div>':'')+(works?'<div id="workCloud">'+workCloud(ranked())+'</div>':'')+'<details><summary>采集状态与平台入口</summary>'+Object.entries(platforms).map(([p,u])=>'<p>'+link(u,p)+'　'+esc(platformStatus(p))+'</p>').join('')+'</details>')+panel(head('选题来源库')+Object.entries(kol).map(([g,v])=>'<details><summary>'+g+' · '+v.split('|').length+' 位微博博主</summary><div class="library">'+v.split('|').map(n=>{const [t,k]=n.split(' ');return link('https://weibo.com/u/'+k,t)}).join('')+'</div></details>').join('')+'<details><summary>其他素材与讨论来源</summary><div class="library">'+Object.entries(research).map(([t,u])=>link(u,t)).join('')+'</div></details>')}
function platformStatus(p) {
  const times=db.items.filter(x=>x.platform===p && x.kind!=='手动收录').map(x=>x.time).sort()
  return (db.status[p]||'等待读取')+(times.length?' · 榜单最新样本 '+stamp(times.at(-1)):'')
}
async function publicPodcastChart() {
  const sourceUrl='https://raw.githubusercontent.com/cellinlab/xyzrank/main/hot_episodes.json'
  try {
    const response=await fetch(sourceUrl,{cache:'no-store',signal:AbortSignal.timeout(7000)})
    if(!response.ok)throw Error('播客榜单读取失败')
    const data=await response.json()
    const time=new Date().toISOString()
    const items=(data.data?.episodes||[]).filter(x=>x.title&&/^https:\/\/www\.xiaoyuzhoufm\.com\/episode\/[a-f0-9]+(?:[/?#]|$)/i.test(x.link)).slice(0,35).map((x,index)=>({
      title:x.title,url:x.link,platform:'小宇宙',time,kind:'热门单集',
      rank:index+1,views:x.playCount,author:x.podcastName,publishedAt:x.postTime,source:'中文播客榜公开镜像',sourceUrl
    }))
    if(items.length)return {items}
  } catch {}
  return fetch('./snapshot.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
}
async function api(path,body){
  if(path.startsWith('trends')){
    const [boards,podcasts,snapshot]=await Promise.all([
      readBoards(),
      publicPodcastChart(),
      fetch('./snapshot.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
    ])
    const items=[...boards,...(podcasts?.items||[]).filter(x=>x.platform==='小宇宙')]
    for(const name of ['微博','抖音','小红书']){
      if(!boards.some(x=>x.platform===name)){
        items.push(...(snapshot?.items||[]).filter(x=>x.platform===name&&x.kind==='热搜话题'))
      }
    }
    if(!items.length)throw Error('公开榜单暂未返回，保留已有记录')
    const status={...db.status}
    for(const name of ['微博','抖音','小红书']){
      const count=items.filter(item=>item.platform===name).length
      status[name]=count?'公开榜单 · '+count+' 条':'本次榜单未返回'
    }
    return {items,status}
  }
  if(path==='work-search'){
    const url='https://raw.githubusercontent.com/yjh1607/jiujiu-editorial-desk/main/works-auto.json'
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(7000)})
    if(!response.ok)throw Error('自动采集结果暂不可用')
    const data=await response.json()
    return {configured:true,items:data.items||[],issues:Object.values(data.status||{}),sampledAt:data.sampledAt}
  }
const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});if(!r.ok)throw Error((await r.text()).slice(0,240)||'服务暂时不可用');return r.json()}
async function backfill() {
  if (backfilling) return
  const today=Date.parse(day()+'T00:00:00+08:00')
  const known=new Set([
    ...(db.archiveDates||[]),
    ...db.items.filter(item=>item.source==='当日热搜归档').map(item=>day(new Date(item.time)))
  ])
  const dates=Array.from({length:period-1},(_,index)=>day(new Date(today-(index+1)*86400000)))
    .filter(date=>!known.has(date)&&!attemptedArchives.has(date))
  if (!dates.length) return
  for (const date of dates) attemptedArchives.add(date)
  backfilling=true
  render()
  try {
    const archive=await api('history?dates='+encodeURIComponent(dates.join(',')))
    const seen=new Set(db.items.map(item=>item.time+'|'+item.url))
    for (const item of archive.items) {
      const key=item.time+'|'+item.url
      if (!seen.has(key)&&safe(item.url)) {
        db.items.push(item)
        seen.add(key)
      }
    }
    db.archiveDates=[...known,...archive.dates]
    save()
  } catch {
    for (const date of dates) attemptedArchives.delete(date)
  } finally {
    backfilling=false
    if ((page==='hot'||page==='home')&&!dlg.open) render()
  }
}
let newWorkKeys=new Set(), refreshStatus='', needsDouyinVerification=false, verifyingDouyin=false
async function verifyDouyin(){
  if(verifyingDouyin)return
  verifyingDouyin=true
  try{
    await api('douyin-verify',{})
    refreshStatus='抖音验证窗口已打开，完成后将自动继续搜索…'
    if(page==='hot')render()
    for(let attempt=0;attempt<180;attempt++){
      await new Promise(resolve=>setTimeout(resolve,1500))
      const state=await api('douyin-verify-status')
      if(!state.open){await refresh(true,true);return}
    }
    refreshStatus='验证窗口仍在等待。关闭后可重新刷新。'
  }catch(error){
    refreshStatus='抖音窗口打开失败：'+error.message
    toast(refreshStatus)
  }finally{
    verifyingDouyin=false
    if(page==='hot'&&!dlg.open)render()
  }
}
async function refresh(interactive=false,afterVerification=false) {
  if (busy) return
  const bulkRequested=afterVerification||(interactive&&page==='hot'&&board==='热门作品'&&['全部平台','抖音','小红书'].includes(platform))
  busy=true
  if(interactive)refreshStatus='正在查询选定平台…'
  if ((page==='hot'||page==='home')&&!dlg.open) render()
  try {
    const priorXhs=db.items.filter(x=>x.platform==='小红书'&&safe(x.url)).map(x=>workKey(x).slice(4))
    const known=new Set(db.items.filter(x=>safe(x.url)&&workEligible(x)).map(workKey))
    const [live,edition,bulk]=await Promise.allSettled([
      bulkRequested?Promise.resolve({items:[],status:db.status}):api('trends'+(interactive?'?refresh=1':'')),
      fetch('./works.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('作品库读取失败');return r.json()}),
      bulkRequested?api('work-search',{batch:db.workSearchBatch||0,seen:[...new Set(priorXhs)].slice(0,1000),platform:afterVerification?'抖音':platform==='全部平台'?'':platform}):Promise.resolve(null)
    ])
    if(live.status==='rejected'&&(interactive||edition.status==='rejected'))throw live.reason
    const result=live.value??{items:[],status:db.status}
    const search=bulk.value
    if(bulkRequested)needsDouyinVerification=Boolean(search?.verification)
    if(search?.configured&&search.pages>0&&!afterVerification)db.workSearchBatch=(db.workSearchBatch||0)+1
    const incoming=[...result.items,...(edition.value?.items||[]),...(search?.items||[])]
    const merged=new Map()
    for (const item of [...db.items,...incoming]) {
      if (!safe(item.url)||!Number.isFinite(Date.parse(item.time))) continue
      if (!item.archive&&item.kind!=='手动收录'&&Date.now()-Date.parse(item.time)>31*86400000) continue
      const key=day(new Date(item.time))+'|'+item.platform+'|'+item.url
      if (!merged.has(key)||merged.get(key).time<=item.time) {
        const previous=merged.get(key)||{}
        merged.set(key,{...previous,...item,cover:item.cover||previous.cover,viewpoint:item.viewpoint||previous.viewpoint})
      }
    }
    db.items=[...merged.values()]
    newWorkKeys=new Set(incoming.filter(x=>safe(x.url)&&workEligible(x)&&!known.has(workKey(x))).map(workKey))
    db.status=result.status
    db.checked=new Date().toISOString()
    save()
    if(interactive&&page==='hot'&&board==='热门作品'){
      const added=ranked().filter(x=>newWorkKeys.has(workKey(x))).length
      const pendingCount=(search?.items||[]).filter(x=>x.needsViewpoint).length
      const outcome=(added?'当前筛选新增 '+added+' 条达标作品':'当前筛选暂无新增')+(pendingCount?' · '+pendingCount+' 篇待核观点':'')
      if(bulk.status==='rejected')refreshStatus='批量搜索失败 · '+outcome
      else if(!search?.configured&&bulkRequested)refreshStatus=(edition.status==='fulfilled'?'已读取公开作品库':'公开作品库读取失败')+' · '+outcome
      else if(search?.configured)refreshStatus=(search.sampledAt?'自动采集 '+stamp(search.sampledAt)+' · ':'')+outcome+(search.issues?.length?' · '+search.issues.join('；'):'')
      else refreshStatus=outcome
      toast(refreshStatus)
    }else if(interactive) toast(result.items.length?'本次读取 '+result.items.length+' 条榜单记录':'各平台暂未返回新记录')
  } catch (error) {
    if(interactive){refreshStatus='采集失败：'+error.message;toast(refreshStatus)}
  } finally {
    busy=false
    if ((page==='hot'||page==='home')&&!dlg.open) render()
    if(bulkRequested&&!afterVerification&&needsDouyinVerification&&page==='hot'&&location.hostname==='127.0.0.1')void verifyDouyin()
  }
}
function pitch() {
  const draft=db.draft
  const options=(draft.options||[]).map((option,index)=>panel(
    head(esc(option.title))+'<p>'+esc(option.highlight)+'</p><p class="muted">'+esc(option.reason)+'</p>'+
    (option.links||[]).map(url=>link(url)).join('<br>')+
    '<div class="bar">'+btn('采用这个角度','choose-'+index)+'</div>'
  )).join('')
  return ph('pitch','写下一句想法，比较切入角度，再定下主题、素材和亮点。')+
    panel(head('我的选题想法')+
      field('主题、人物或你注意到的片段','idea',draft.idea,'area')+
      field('素材链接（每行一条）','links',draft.links,'area')+
      '<div class="formgrid">'+field('发布账号','pitchAccount',draft.pitchAccount??db.script.account)+
      '<label class="field">选题方向<select name="category">'+
      ['待定','趣味热点','影视综内容','大型活动','泛娱乐'].map(value=>'<option '+(value===draft.category?'selected':'')+'>'+value+'</option>').join('')+
      '</select></label></div>'+
      field('想改变的方向或账号受众','feedback',draft.feedback)+
      btn(editing?'正在整理…':draft.options?.length?'结合反馈重新建议':'搜索并生成建议','advise',true)+
      (editing?'<p class="muted" role="status">正在调查素材与对照方向，可能需要几分钟。</p>':'')+
      '<details><summary>选题对比参考</summary>'+
      '<p><strong>先确定事件和素材</strong>　微博找热搜和综艺切片，B站找饭制与考古素材，抖音和小红书找同类选题、原生素材与 BGM。影视综优先回到剧集、节目或官方预告，豆瓣按剧名和相关讨论帖找观点。</p>'+
      '<p><strong>再决定内容框架</strong>　用同一人物前后对照、多个人物对照、热点加考古或冷门趣味切入。对照时效、艺人覆盖面、受众、信息差、剪辑结构和原素材可得性。</p></details>')+
    (draft.notice?empty(esc(draft.notice)):'')+options+sourceList(draft.sources)+
    panel(head('三段式报题')+pitchFields(draft)+btn('保存报题','savepitch',true))+
    panel(head('已存报题')+archives(true))
}
function pitchFields(d){return field('主题','ptitle',d.ptitle||'')+field('选题 / 素材链接','plinks',d.plinks??d.links,'area')+field('亮点（为什么值得做）','highlight',d.highlight,'area')}
function sourceList(s=[]){return s?.length?panel('<details open><summary>检索来源</summary>'+s.map(x=>'<div>'+link(x.url,x.title)+'</div>').join('')+'</details>'):''}
function archives(only){const all=[...db.pitches.map(x=>({...x,type:'报题'})),...(only?[]:db.scripts.map(x=>({...x,type:'脚本'})))].sort((a,b)=>b.ts.localeCompare(a.ts)).slice(0,only?100:5);return all.length?all.map(x=>'<details class="item"><summary><span class="badge">'+x.type+'</span>'+esc(x.title)+'</summary><pre>'+esc(x.text)+'</pre>'+(x.type==='报题'?btn('复制报题','copypitch-'+x.id)+' '+btn('用于脚本','frompitch-'+x.id):'')+'</details>').join(''):empty('保存后的'+(only?'报题':'报题和脚本')+'会出现在这里。')}
function script() {
  const draft=db.script
  const index=draft.active||0
  const segment=draft.segments[index]
  const feedback='<small>本段已反馈 '+(segment.round||0)+' / 5 轮</small>'
  return ph('script','每段口播对应自己的素材、原声和时间码，确认后即可排成标准脚本。')+
    panel(head('脚本草稿',btn('新建脚本','newscript'))+
      '<div class="formgrid">'+field('账号','account',draft.account)+field('标题','title',draft.title)+'</div>'+
      head('口播与素材',btn('＋ 添加段落','segment'))+
      '<div class="tabs">'+draft.segments.map((_,i)=>'<button data-segment="'+i+'" class="'+(index===i?'on':'')+'">第 '+(i+1)+' 段</button>').join('')+'</div>'+
      field('我的口播','voice',segment.voice,'area')+
      '<div class="formgrid">'+field('原声（逐字稿）','sound',segment.sound,'area')+
      field('画面描述','screen',segment.screen,'area')+
      field('画面 / 素材链接（可多条）','url',segment.url,'area')+
      field('时间码，如 00:15–00:28','time',segment.time)+field('花字','caption',segment.caption)+'</div>')+
    panel(head('口播优化',feedback)+
      (segment.notice?empty(esc(segment.notice)):'')+scriptEditor(segment))+
    panel(head('标准化脚本')+btn('用当前口播排版','format',true)+
      (draft.output?'<pre id="scriptOutput">'+esc(draft.output)+'</pre>'+btn('复制脚本','copy')+' '+btn('存入作品记录','savescript'):''))+
    panel(head('已存脚本')+(db.scripts.length?db.scripts.slice().reverse().map(saved=>
      '<details><summary>'+esc(saved.title)+'</summary><pre>'+esc(saved.text)+'</pre></details>'
    ).join(''):empty('定稿后可以在这里回看。')))
}
function scriptEditor(segment) {
  if (segment.manual) return field('手动定稿 · 输入你最终认可的口播','finalVoice',segment.finalVoice??segment.voice,'area')+
    btn('采用手动口播','manualok',true)+
    ((segment.round||0)<5?' '+btn('返回口播优化','exitmanual'):'')
  const proposal=segment.proposed?'<div class="sample"><b>优化稿</b><pre>'+esc(segment.proposed)+'</pre></div>':''
  return proposal+field('修改意见','comment',segment.comment)+
    btn(editing?'正在优化…':segment.proposed?'按反馈再改一轮':'优化本段口播','optimize',true)+' '+
    (segment.proposed?btn('认可并生成脚本','accept')+' '+btn('仍不认可','reject')+' ':'')+
    btn('手动定稿','manual')
}
function format() {
  const draft=db.script
  if (!draft.title?.trim()||!draft.segments.some(segment=>segment.voice?.trim())) {
    toast('请填写标题和至少一段口播')
    return false
  }
  const sections=draft.segments.map(segment=>[
    segment.voice?.trim(),
    segment.sound&&'+原声：'+segment.sound,
    (segment.screen||segment.url||segment.time)&&'画面：'+[segment.screen,segment.url,segment.time&&'【'+segment.time+'】'].filter(Boolean).join(' '),
    segment.caption&&'+花字：'+segment.caption
  ].filter(Boolean).join('\n')).filter(Boolean)
  draft.output=['账号：'+draft.account,'标题：'+draft.title,'',sections.join('\n\n')].join('\n')
  save()
  render()
  return true
}
function tasks(d,max=999){const list=db.tasks.filter(t=>t.date===d).sort((a,b)=>a.time.localeCompare(b.time)),done=list.filter(t=>t.done).length;return '<div class="progress"><i style="width:'+(done/(list.length||1)*100)+'%"></i></div>'+(list.length?list.slice(0,max).map(t=>'<label class="check '+(t.done?'done':'')+'"><input type="checkbox" data-task="'+t.id+'" '+(t.done?'checked':'')+'><span>'+esc(t.title)+'</span><small>'+esc(t.time)+'</small></label>').join(''):empty('这天的计划还是空的，先记下要推进的一件事。'))}
function plan(){return ph('plan','按日期安排采集、报题、写稿和发布。')+panel(head('任务清单',btn('＋ 添加任务','task',true))+'<div class="bar"><input aria-label="计划日期" type="date" id="planDate" value="'+date+'"></div>'+tasks(date))}
function review(){return ph('review','把作品数据和剪辑观察放在一起，为下一条内容留个依据。')+panel(head('记录作品表现')+'<form id="reviewform"><div class="formgrid">'+field('作品标题','title','','text',true)+field('发布日期','date',day(),'date',true)+field('作品链接','url','','url')+field('播放量','views','','number')+field('点赞量','likes','','number')+field('评论量','comments','','number')+'</div>'+field('哪一处有效？下次想调整什么？','note','','area',true)+'<button class="btn">保存复盘</button></form>')+panel(head('复盘记录')+(db.reviews.length?db.reviews.slice().reverse().map(r=>'<div class="item"><small>'+esc(r.date)+'</small><b>'+esc(r.title)+'</b>'+link(r.url,'查看作品')+'<p>'+['播放 '+(r.views||'待填'),'点赞 '+(r.likes||'待填'),'评论 '+(r.comments||'待填')].map(esc).join('　')+'</p><pre>'+esc(r.note)+'</pre>'+btn('把改进加入计划','reviewtask-'+r.id)+'</div>').join(''):empty('发布后，可记录表现和下次要验证的想法。')))}
function taskModal(title=''){modal('<h2>添加任务</h2><form id="taskform">'+field('任务','title',title,'text',true)+field('日期','date',page==='plan'?date:day(),'date',true)+field('时间','time','','time')+'<button class="btn">保存任务</button></form>')}
function capture(){
  modal('<h2>收录平台素材</h2><form id="captureform"><div class="formgrid"><label class="field">类型<select name="kind"><option value="手动收录">原作</option><option value="热搜话题">热搜话题</option></select></label>'+
    '<label class="field">平台<select name="platform">'+Object.keys(platforms).map(p=>'<option '+(p===platform?'selected':'')+'>'+p+'</option>').join('')+'</select></label></div>'+
    field('事件或原作标题','title','','text',true)+field('原文链接','url','','url',true)+
    '<div id="workFields">'+field('作者','author')+'<div class="formgrid">'+field('点赞量','likes','','number')+field('播放量','views','','number')+'</div>'+
    field('作品发布日期（北京时间）','publishedAt','','date')+
    field('作品原文案（可选）','caption','','area')+field('评论原文（可选，每行一条）','commentText','','area')+
    field('原作封面链接（可选）','cover','','url')+'<div id="opinionField">'+field('这篇笔记表达了什么观点？','viewpoint','','area')+'</div>'+
    '<label><input type="checkbox" name="original"> 已核对为原创视频</label></div>'+
    field('片段内容或可二创的角度','note','','area')+'<p class="boardrule" id="captureRule"></p><button class="btn">收录素材</button></form>')
  const form=$('#captureform')
  form.kind.value=board==='热门作品'?'手动收录':'热搜话题'
  function sync(){
    const work=form.kind.value!=='热搜话题',red=form.platform.value==='小红书',douyin=form.platform.value==='抖音'
    $('#workFields').hidden=!work
    $('#opinionField').hidden=!work||!red
    for(const el of $('#workFields').querySelectorAll('input,textarea'))el.disabled=!work
    form.publishedAt.required=work
    form.publishedAt.min=day().slice(0,7)+'-01'
    form.publishedAt.max=day()
    form.viewpoint.required=work&&red
    form.likes.required=work&&(red||douyin)
    form.likes.min=work&&douyin?'100000':work&&red?'5000':'0'
    form.views.min='0'
    $('#captureRule').textContent=!work?'填写平台话题的具体链接。':red?'小红书作品需满 5000 赞，并记录笔记的具体观点。':douyin?'抖音作品需满 10 万赞。':'请填写单条作品的链接。'
  }
  form.onchange=sync
  sync()
}
function saveCapture(values){
  const v={...values,title:values.title.trim(),url:safe(values.url)}
  if(!v.title||!v.url)return '请填写标题和有效的原文链接'
  const host=new URL(v.url).hostname
  if(!(workDomains[v.platform]||[]).some(h=>host===h||host.endsWith('.'+h)))return '原文链接与所选平台不一致'
  const work=v.kind!=='热搜话题'
  if(work&&(!/^\d{4}-\d{2}-\d{2}$/.test(v.publishedAt||'')||v.publishedAt<day().slice(0,7)+'-01'||v.publishedAt>day()))return '请填写本月内的实际发布日期'
  if(work&&!directWork(v.url,v.platform))return '请填写具体作品或平台分享短链接'
  if(!work && (new URL(v.url).pathname==='/'||new URL(v.url).href.replace(/\/$/,'')===platforms[v.platform].replace(/\/$/,'')))return '请填写具体事件的链接'
  v.likes=v.likes===''||v.likes==null?null:Number(v.likes)
  v.views=v.views===''||v.views==null?null:Number(v.views)
  if([v.likes,v.views].some(n=>n!==null&&(!Number.isSafeInteger(n)||n<0)))return '互动量需为非负整数'
  if(work&&!workEligible(v))return v.platform==='抖音'?'抖音作品需达到 10 万赞':'小红书作品需达到 5000 赞并填写观点'
  const entry={...v,original:v.original==='on',time:new Date().toISOString(),source:'手动收录'}
  const index=db.items.findIndex(i=>i.kind===entry.kind&&i.platform===entry.platform&&day(new Date(i.time))===day()&&i.url===entry.url)
  if(index===-1)db.items.push(entry)
  else db.items[index]=entry
  board=work?'热门作品':'平台热搜'
  filter='全部作品'
  platform=v.platform
  query=''
  return ''
}
document.oninput=event=>{
  const input=event.target
  const key=input.name
  if (input.id==='query') {
    query=input.value
    const list=ranked()
    $('#results').innerHTML=rows(list)
    if($('#workCloud'))$('#workCloud').innerHTML=workCloud(list)
    if($('#viewpointCandidates'))$('#viewpointCandidates').innerHTML=viewpointCandidates()
    return
  }
  if (!key||input.closest('form')) return
  if (page==='pitch') {
    db.draft[key]=input.value
    save()
  }
  if (page!=='script') return
  const draft=db.script
  const segment=draft.segments[draft.active||0]
  if (['title','account'].includes(key)) draft[key]=input.value
  else segment[key]=input.value
  if (key==='voice') Object.assign(segment,{proposed:'',round:0,rejected:false,finalVoice:undefined,notice:''})
  if (!['comment','finalVoice'].includes(key)) {
    draft.output=''
    const output=$('#scriptOutput')
    if (output) {
      output.textContent='草稿已更新，请重新排版'
      $('[data-act="savescript"]').disabled=true
      $('[data-act="copy"]').disabled=true
    }
  }
  save()
}
document.onchange=e=>{const x=e.target;if(x.dataset.task){let t=db.tasks.find(t=>t.id===x.dataset.task);t.done=x.checked;save();render()}if(x.id==='filter'){filter=x.value;render()}if(x.id==='order'){order=x.value;render()}if(x.id==='planDate'){date=x.value||day();render()}}
document.onsubmit=e=>{if(["breakdown-form","breakdown-import"].includes(e.target.id))return;e.preventDefault();let f=e.target,v=Object.fromEntries(new FormData(f));if(f.id==='taskform'){db.tasks.push({...v,id:id(),done:false});dlg.close()}if(f.id==='captureform'){const error=saveCapture(v);if(error)return toast(error);dlg.close()}if(f.id==='reviewform'){db.reviews.push({...v,id:id()})}save();render();toast('已保存')}

function finishManually(segment,notice='') {
  segment.manual=true
  segment.finalVoice=segment.voice
  segment.notice=notice
  save()
  render()
}
async function editorRun(mode) {
  if (editing) return
  const draft=db.draft
  const script=db.script
  const segment=script.segments[script.active||0]
  const isPitch=mode==='pitch'
  const original=isPitch?draft.idea:segment.voice
  if (!original?.trim()) return toast('请先填写'+(isPitch?'选题想法':'本段口播'))
  const comment=segment.comment||''
  const needsRevision=!isPitch&&Boolean(segment.proposed)
  if (needsRevision&&!comment.trim()&&!segment.rejected) return toast('请写下要调整的地方，或选择仍不认可')
  const nextRound=(segment.round||0)+(needsRevision&&!segment.rejected?1:0)
  if (!isPitch&&nextRound>=5) {
    segment.round=5
    return finishManually(segment,'已反馈 5 轮，请输入最终认可的口播。')
  }
  editing=true
  render()
  try {
    const result=await api('edit',isPitch?
      {mode,idea:original,links:urls(draft.links),account:draft.pitchAccount??script.account,
        feedback:[draft.category!=='待定'&&draft.category,draft.feedback].filter(Boolean).join('。'),
        previous:draft.options?JSON.stringify(draft.options):''}:
      {mode,idea:original,title:script.title,account:script.account,links:urls(segment.url),
        previous:segment.proposed||'',feedback:comment||(segment.rejected?'上一版仍未认可，请尝试另一种结构和表达。':''),
        material:[segment.screen,segment.sound,segment.caption].filter(Boolean).join('\n')})
    if (isPitch) {
      if (db.draft!==draft||draft.idea!==original) return toast('想法已更新，请按当前草稿重新生成建议')
      Object.assign(draft,{options:result.suggestions||[],notice:result.notice||'',sources:result.sources||[]})
    } else {
      if (db.script!==script||segment.voice!==original||segment.manual) return toast('草稿已更新，本次优化稿未覆盖当前内容')
      segment.notice=result.notice||''
      if (!result.manual&&result.text) {
        Object.assign(segment,{round:nextRound,proposed:result.text,rejected:false})
        if ((segment.comment||'')===comment) segment.comment=''
      }
    }
    save()
  } catch (error) {
    toast('编辑请求失败：'+error.message)
  } finally {
    editing=false
    render()
  }
}
document.onclick=async e=>{let b=e.target.closest('button');if(!b)return;let z=b.dataset,a=z.act,s=db.script,m=s.segments[s.active||0],d=db.draft;if(z.readWork)return readWork(z.readWork);if(z.page)return go(z.page);if(z.period){period=+z.period;render();if(period>1&&board==='平台热搜')backfill();return}if(z.board){board=z.board;filter='全部作品';order='榜单顺序';render();if(period>1&&board==='平台热搜')backfill();return}if(z.platform){platform=z.platform;return render()}if(z.segment!==undefined){s.active=+z.segment;save();return render()}if(z.pick){
  if (d.idea?.trim()&&d.idea!==z.title&&!confirm('将这条热点用于报题，并替换当前报题草稿？')) return
  Object.assign(d,{idea:[z.title,z.note].filter(Boolean).join('\n'),links:z.pick,plinks:z.pick,options:[],sources:[],ptitle:z.title,highlight:'',notice:'',feedback:''});save();return go('pitch')}if(!a)return
if(a==='idea')go('pitch');if(a==='task')taskModal();if(a==='capture')capture();if(a==='refresh')await refresh(true);if(a==='verify-show')await verifyDouyin();if(a==='advise')await editorRun('pitch');if(a==='optimize')await editorRun('script')
if(a.startsWith('choose-')){let p=d.options[+a.slice(7)];Object.assign(d,{ptitle:p.title,plinks:[...new Set([...(p.links||[]),...urls(d.links)])].join('\n'),highlight:p.highlight});save();render();$('[name=ptitle]').focus()}
if(a==='savepitch'){if(!d.ptitle?.trim()||!urls(d.plinks??d.links).some(safe)||!d.highlight?.trim())return toast('请填写主题、有效素材链接和亮点');let o={id:id(),title:d.ptitle,links:d.plinks??d.links,account:d.pitchAccount??s.account,category:d.category,ts:new Date().toISOString(),text:['主题：'+d.ptitle,'选题 / 素材链接：'+(d.plinks??d.links),'亮点：'+d.highlight].join('\n')};db.pitches.push(o);save();render();toast('报题已保存')}
if(a.startsWith('copypitch-')){
  const pitch=db.pitches.find(item=>item.id===a.slice(10))
  if (pitch) {
    try { await navigator.clipboard.writeText(pitch.text); toast('报题已复制') }
    catch { toast('可选中报题文字复制') }
  }
}
if(a.startsWith('frompitch-')){let p=db.pitches.find(x=>x.id===a.slice(10));if(!p)return; if(s.title||s.segments.some(x=>x.voice||x.url)){if(!confirm('用这条报题开启新草稿？当前脚本草稿会被替换。'))return}s=db.script=blankScript();s.title=p.title;s.account=p.account||s.account;s.segments[0].url=p.links;save();go('script')}
if(a==='newscript'&&confirm('新建脚本并清空当前草稿？已保存的脚本可在下方回看。')){db.script=blankScript();save();render()}
if(a==='segment'){s.segments.push(blankScript().segments[0]);s.active=s.segments.length-1;s.output='';save();render()}
if(a==='reject'&&!editing){
  if (!m.rejected) m.round=(m.round||0)+1
  m.rejected=true
  if (m.round>=5) return finishManually(m,'已反馈 5 轮，请输入最终认可的口播。')
  m.notice='已保留上一版。可补充修改意见，再改一轮。'
  save()
  render()
}
if(a==='manual')return finishManually(m)
if(a==='exitmanual'){m.manual=false;save();render()}
if(a==='manualok'||(a==='accept'&&!editing)){const next=a==='manualok'?(m.finalVoice??m.voice):m.proposed;if(!next?.trim())return toast('请输入最终口播');Object.assign(m,{voice:next,manual:false,proposed:'',notice:'已采用本段定稿',comment:'',round:0,rejected:false,finalVoice:undefined});save();render();format()}
if(a==='format')format();if(a==='copy'){if(!s.output)return toast('请先重新排版');try{await navigator.clipboard.writeText(s.output);toast('脚本已复制')}catch{toast('可选中排版后的文字复制')}}
if(a==='savescript'&&s.output){db.scripts.push({id:id(),title:s.title,text:s.output,ts:new Date().toISOString()});save();render();toast('脚本已保存')}
if(a.startsWith('reviewtask-')){let r=db.reviews.find(x=>x.id===a.slice(11));if(r)taskModal(r.title+'：'+r.note)}}
render()
async function init(){
  const files=db.seeded?['./works.json','./snapshot.json']:['./history.json','./snapshot.json','./works.json']
  const seeds=await Promise.allSettled(files.map(async url=>{
    const response=await fetch(url,{cache:'no-cache'})
    if(!response.ok)throw Error('未读取素材')
    return response.json()
  }))
  const seen=new Map(db.items.map(x=>[x.time+'|'+x.url,x]))
  for(const result of seeds){
    for(const item of result.value?.items||[]){
      const key=item.time+'|'+item.url
      if(!safe(item.url)||!Number.isFinite(Date.parse(item.time)))continue
      const previous=seen.get(key)
      if(previous){
        for(const field of ['cover','coverUrl','viewpoint','author','publishedAt','likes','views','mcnEvidence','duration']){
          if(previous[field]==null&&item[field]!=null)previous[field]=item[field]
        }
        continue
      }
      db.items.push(item)
      seen.set(key,item)
    }
  }
  if(!db.seeded){
    db.seeded=seeds.slice(0,2).every(x=>x.status==='fulfilled')
    db.status={...seeds[1].value?.status,...db.status}
  }
  save()
  if((page==='home'||page==='hot'||(page==='breakdown'&&!document.activeElement?.closest('form')))&&!dlg.open)render()
  if(!(page==='hot'&&board==='热门作品')&&(!db.checked||Date.now()-Date.parse(db.checked)>15*60000))await refresh()
}
init()

setInterval(()=>{
  if (document.visibilityState==='visible' && (page==='home'||page==='hot') && !dlg.open && !(page==='hot'&&board==='热门作品') &&
    (!db.checked||Date.now()-Date.parse(db.checked)>=15*60000)) refresh()
},60000)
