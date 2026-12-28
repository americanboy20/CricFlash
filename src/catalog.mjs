// Read data blocks only. Scripts from the provider are never executed.
const origin = 'https://www.cricbuzz.com';
const paths = ['/cricket-match/live-scores', '/cricket-match/live-scores/upcoming-matches',
  '/cricket-schedule/upcoming-series/all', '/cricket-match/live-scores/recent-matches'];
const idPattern = /^[1-9]\d{0,8}$/;
const clean = value => typeof value === 'string' ? value.trim().slice(0, 150) : '';
const validCode = code => /^[A-Za-z0-9 .&_-]{1,16}$/.test(code);

async function readSource(url, json = true) {
  const res = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(8500),
    headers:{accept: json ? 'application/json' : 'text/html'}});
  if (!res.ok) throw Error('Source unavailable');
  return json ? res.json() : res.text();
}

function flight(html) {
  const parts = [];
  for (const line of html.matchAll(/self\.__next_f\.push\(\[1,(".*?")\]\)<\/script>/gs)) {
    try { parts.push(JSON.parse(line[1])); } catch {}
  }
  return parts.join('');
}

function fixture(m) {
  const teams = [m.team1,m.team2].map(t => ({
    code:clean(t?.teamSName), name:clean(t?.teamName), id:Number(t?.teamId)
  }));
  const start = Number(m.startDate), end = Number(m.endDate);
  if (!idPattern.test(m.matchId) || !Number.isSafeInteger(start) || start < 1e11 ||
      !Number.isSafeInteger(end) || end < start || end > 1e13 ||
      teams.some(t => !validCode(t.code) || !t.name || !Number.isSafeInteger(t.id) || t.id < 1) ||
      teams[0].id === teams[1].id) return;
  const city = clean(m.venueInfo?.city);
  return {id:String(m.matchId), teams, start, end, city,
    venue:[clean(m.venueInfo?.ground),city].filter(Boolean).join(', '),
    series:clean(m.seriesName), desc:clean(m.matchDesc), format:clean(m.matchFormat),
    complete:/complete|abandon|cancel|no result/i.test(m.state)};
}

function parseList(html) {
  const found = new Map();
  function collect(obj,series) {
    if (!obj || typeof obj !== 'object') return;
    if (obj.matchInfo) {
      for (const info of [obj.matchInfo].flat()) {
        if (!info) continue;
        const f = fixture({...info,seriesName:info.seriesName || obj.seriesName || series});
        if (f && !found.has(f.id)) found.set(f.id,f);
      }
    }
    for (const value of Object.values(obj)) collect(value,obj.seriesName || series);
  }
  for (const row of flight(html).split('\n')) {
    if (!row.includes('"matchInfo"')) continue;
    // A length-prefixed text record can directly precede a JSON record.
    const record = row.match(/(?:^|[^a-zA-Z0-9])([a-f0-9]+):(?=[{\[])/);
    if (!record) continue;
    try { collect(JSON.parse(row.slice(record.index+record[0].length))); } catch {}
  }
  return [...found.values()];
}

// A pasted URL is parsed in the browser. Only a numeric ID ever reaches this host.
function parseFacts(html,id) {
  const pair = flight(html).match(/"matchId":(\d+),"team1":"([^"]+)","team2":"([^"]+)"/);
  if (!pair || pair[1] !== id || !pair.slice(2).every(validCode)) throw Error('Match ID');
  for (const block of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    let event;
    try { event = JSON.parse(block[1]); } catch { continue; }
    if (event['@type'] !== 'SportsEvent' || event.sport !== 'Cricket') continue;
    const start = Date.parse(event.startDate), end = Date.parse(event.endDate);
    const teams = pair.slice(2).map((code,i)=>({code,name:clean(event.competitor?.[i]?.name)}));
    if (!(start > 0 && end >= start) || teams.some(t=>!t.name)) break;
    const city = clean(event.location?.address?.addressLocality);
    return {id, start, end, teams, city, venue:[clean(event.location?.name),city].filter(Boolean).join(', '),
      desc:clean(event.name?.split(',')[1]), series:clean(event.superEvent?.name),format:''};
  }
  throw Error('No fixture');
}

let listing, listingTask;
const custom = new Map();
async function catalog() {
  if (listing?.until > Date.now()) return listing;
  if (!listingTask) listingTask = (async()=>{
    const pages = await Promise.all(paths.map(async path=>{
      try { return parseList(await readSource(origin+path,false)); } catch { return []; }
    }));
    const items = new Map(pinned.map(f=>[f.id,f]));
    for (const f of pages.flat()) {
      if (!items.has(f.id)) items.set(f.id,f);
      else if (f.complete) items.set(f.id,{...items.get(f.id),complete:true});
    }
    const partial = pages.some(page=>!page.length);
    listing = {matches:[...items.values()],partial,until:Date.now()+(partial?60000:180000)};
    return listing;
  })().finally(()=>{listingTask=null});
  return listingTask;
}

async function resolveFixture(id,lookup=false) {
  if (!idPattern.test(id)) return;
  const fixed = pinned.find(f=>f.id===id);
  if (fixed) return fixed;
  const cached = custom.get(id);
  if (cached?.until > Date.now()) return cached.match;
  const match = listing?.matches.find(f=>f.id===id);
  if (match) return match;
  if (!lookup) return (await catalog()).matches.find(f=>f.id===id);
  const item = parseFacts(await readSource(origin+'/cricket-match-facts/'+id,false),id);
  if (custom.size >= 128) custom.delete(custom.keys().next().value);
  custom.set(id,{match:item,until:Date.now()+3600000});
  return item;
}
