const mirror = 'https://solarhell.github.io/hot-search-crawler/latest.json';
const hourly = 'https://raw.githubusercontent.com/solarhell/hot-search-crawler/main/data/latest-hourly.json';
const archiveRoot = 'https://raw.githubusercontent.com/solarhell/hot-search-crawler/main/data/';
const archiveCache = new Map();
const bili = 'https://api.bilibili.com/x/web-interface/popular?ps=50&pn=1';
const podcasts = 'https://xyzrank.com/api/episodes';
const douyinVideos = 'https://www.iesdouyin.com/web/api/v2/hotsearch/billboard/aweme/';
const names = { weibo: '微博', douyin: '抖音', xiaohongshu: '小红书' };
const hosts = { '微博': 'weibo.com', '抖音': 'douyin.com', '小红书': 'xiaohongshu.com', 'B站': 'bilibili.com', '小宇宙': 'xiaoyuzhoufm.com' };

async function read(url) {
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(7500)
  });
  if (!response.ok) throw new Error(String(response.status));
  return { json: await response.json(), time: new Date().toISOString() };
}

function platformUrl(link, platform) {
  try {
    const url = new URL(link);
    return url.protocol === 'https:' && (url.hostname === hosts[platform] || url.hostname.endsWith('.' + hosts[platform]));
  } catch { return false; }
}

export async function readBoards() {
  const collected = new Map();
  for (const sourceUrl of [mirror, hourly]) {
    try {
      const { json } = await read(sourceUrl);
      for (const board of json.boards) {
        const platform = names[board.platform];
        if (!platform || !board.ok || !Array.isArray(board.items)) continue;
        const observed = Date.parse(board.fetched_at);
        if (!Number.isFinite(observed)) continue;
        if (Date.parse(collected.get(platform)?.[0].time) >= observed) continue;
        const rows = board.items.filter(x => x.title && platformUrl(x.url, platform)).map(x => ({
          title: x.title, url: x.url, platform, time: new Date(observed).toISOString(), rank: x.rank,
          kind: '热搜话题', heat: x.hot, source: '公开热搜快照', sourceUrl
        }));
        if (rows.length) collected.set(platform, rows);
      }
      if (collected.size === 3 && [...collected.values()].every(rows => Date.now() - Date.parse(rows[0].time) < 3600000)) break;
    } catch { /* Independent platform results may still be available from the hourly mirror. */ }
  }
  if (collected.size < 3) {
    const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0,10);
    try {
      const rows=await readArchive(day);
      for (const platform of Object.values(names)) {
        const items=rows.filter(item=>item.platform===platform);
        if (items.length&&!collected.has(platform)) collected.set(platform,items);
      }
    } catch { /* A daily summary may not exist yet. */ }
  }
  return [...collected.values()].flat();
}

async function readArchive(day) {
  const sourceUrl=archiveRoot+day+'/summary.json';
  const {json}=await read(sourceUrl);
  return json.boards.flatMap(board=>{
    const platform=names[board.platform];
    if (!platform||!Array.isArray(board.items)) return [];
    return board.items
      .filter(item=>item.title && platformUrl(item.url,platform) && Number.isFinite(Date.parse(item.last_seen)))
      .slice(0,20).map(item=>({
        title:item.title, url:item.url, time:new Date(item.last_seen).toISOString(),
        platform, rank:item.best_rank, heat:item.hot, kind:'热搜话题', source:'当日热搜归档', sourceUrl
      }));
  });
}

