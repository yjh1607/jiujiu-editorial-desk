function waitFor(element,event,timeout=6500){
  return new Promise((resolve,reject)=>{
    const done=()=>{clear();resolve()}
    const failed=()=>{clear();reject(Error('浏览器无法读取这段视频，请试试 MP4。'))}
    const clear=()=>{clearTimeout(timer);element.removeEventListener(event,done);element.removeEventListener('error',failed)}
    const timer=setTimeout(failed,timeout)
    element.addEventListener(event,done,{once:true})
    element.addEventListener('error',failed,{once:true})
  })
}
const stamp=t=>[Math.floor(t/60),Math.floor(t)%60].map(n=>String(n).padStart(2,'0')).join(':')
export async function videoSheet(file){
  if(!file||(!file.type.startsWith('video/')&&!/\.(mp4|webm|mov|m4v)$/i.test(file.name)))throw Error('请选择一段原视频文件。')
  const video=document.createElement('video')
  const url=URL.createObjectURL(file)
  video.preload='auto'
  video.muted=true
  video.playsInline=true
  try {
    const metadata=waitFor(video,'loadedmetadata')
    video.src=url
    await metadata
    if(!Number.isFinite(video.duration)||video.duration<2||!video.videoWidth)throw Error('视频太短或无法读取画面。')
    const grid=document.createElement('canvas')
    grid.width=1440
    grid.height=video.videoHeight>=video.videoWidth?1280:960
    const ctx=grid.getContext('2d'),width=grid.width/4,height=grid.height/3
    ctx.fillStyle='#1d1d20'
    ctx.fillRect(0,0,grid.width,grid.height)
    ctx.font='22px sans-serif'
    ctx.textBaseline='top'
    const count=Math.min(12,Math.floor(video.duration))
    const timestamps=[]
    for(let index=0;index<count;index++){
      const second=Math.min(video.duration-.1,(index+.23)*video.duration/count)
      const seek=waitFor(video,'seeked')
      video.currentTime=second
      await seek
      const x=(index%4)*width,y=Math.floor(index/4)*height
      const scale=Math.min((width-10)/video.videoWidth,(height-34)/video.videoHeight)
      const w=video.videoWidth*scale,h=video.videoHeight*scale
      ctx.drawImage(video,x+(width-w)/2,y+4,w,h)
      const label=stamp(second)
      timestamps.push(label)
      ctx.fillStyle='white'
      ctx.fillText(label,x+10,y+height-26)
    }
    const blob=await new Promise(resolve=>grid.toBlob(resolve,'image/jpeg',.88))
    if(!blob)throw Error('画面证据图生成失败。')
    return {blob,timestamps,duration:stamp(video.duration)}
  }finally{
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
