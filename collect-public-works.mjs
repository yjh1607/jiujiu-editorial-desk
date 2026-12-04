import {readFile,writeFile} from 'node:fs/promises'

const source='https://www.iesdouyin.com/web/api/v2/hotsearch/billboard/aweme/'
const sampledAt=new Date().toISOString()
const month=new Date(Date.now()+8*3600000).toISOString().slice(0,7)
const cutoff=Date.parse(month+'-01T00:00:00+08:00')
const file='works-auto.json'
let previous=[]
try { previous=JSON.parse(await readFile(file,'utf8')).items } catch(error) {
  if(error.code!=='ENOENT')throw error
}
const current=x=>Date.parse(x.publishedAt)>=cutoff&&Date.parse(x.publishedAt)<=Date.parse(sampledAt)
const items=new Map(previous.filter(current).map(x=>[x.url,x]))
const status={xiaohongshu:'暂无可验证的公开作品接口'}
try{
  const response=await fetch(source,{signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('HTTP '+response.status)
  const payload=await response.json()
  if(!Array.isArray(payload.aweme_list)||!payload.aweme_list.length)throw Error('未返回视频榜单')
  let matched=0
  for(const {aweme_info:x} of payload.aweme_list){
    if(!x||!/^\d{15,25}$/.test(x.aweme_id)||typeof x.desc!=='string'||!x.desc.trim()||
      !Number.isInteger(x.statistics?.digg_count)||x.statistics.digg_count<100000||
      !Number.isInteger(x.create_time)||x.create_time*1000<cutoff||x.create_time*1000>Date.parse(sampledAt))continue
    const url='https://www.douyin.com/video/'+x.aweme_id
    items.set(url,{platform:'抖音',kind:'热门视频',title:x.desc,url,author:x.author?.nickname,
      likes:x.statistics.digg_count,publishedAt:new Date(x.create_time*1000).toISOString(),time:sampledAt,source:'抖音公开视频榜'})
    matched++
  }
  status.douyin='公开视频榜返回 '+payload.aweme_list.length+' 条，本月达标 '+matched+' 条'
}catch(error){status.douyin='抖音公开视频榜暂不可用（'+error.message+'）'}
await writeFile(file,JSON.stringify({sampledAt,status,items:[...items.values()]},null,2)+'\n')
console.log(status)
