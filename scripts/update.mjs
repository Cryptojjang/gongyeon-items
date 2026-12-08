// 공연 알리미: KOPIS 공연목록 + 상세(출연진·가격·예매처) 수집 → data/items.json
// env: KOPIS_KEY
import fs from 'node:fs';
const KEY = process.env.KOPIS_KEY;
if (!KEY) { console.error('KOPIS_KEY 없음'); process.exit(1); }
const BASE = 'http://kopis.or.kr/openApi/restful/pblprfr';
const DAYS = 120, MAX_DETAIL = 3500, CONC = 2;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const kst = (o = 0) => new Date(Date.now() + 9 * 3600e3 + o * 86400e3);
const d8 = o => kst(o).toISOString().slice(0, 10).replace(/-/g, '');
const today = kst().toISOString().slice(0, 10);

const tag = (x, t) => { const m = x.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim() : ''; };
const dots = s => (s || '').replace(/\./g, '-');
async function get(url) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url); const t = await r.text(); if (!r.ok || !t.includes('<dbs')) throw new Error(r.status + ' ' + t.slice(0, 120)); return t; }
    catch (e) { console.log('retry', url.replace(KEY, '***').slice(0, 90), e.message.slice(0, 30)); await sleep(2000 * (i + 1)); }
  }
  throw new Error('KOPIS 호출 실패');
}
function venue(v) { v = (v || '').trim(); const m = v.match(/^(.*?)\s*\((.*)\)$/); return m && m[1].trim() === m[2].trim() ? m[1].trim() : v; }
const https = u => (u || '').replace(/^http:\/\/www\.kopis\.or\.kr/, 'https://www.kopis.or.kr');

(async () => {
  fs.mkdirSync('data', { recursive: true });
  const prev = fs.existsSync('data/items.json') ? JSON.parse(fs.readFileSync('data/items.json', 'utf8')) : { items: [] };
  const old = new Map((prev.items || []).map(i => [i.id, i]));
  const list = new Map(); let calls = 0;
  for (let p = 1; p <= 200; p++) {
    const x = await get(`${BASE}?service=${KEY}&stdate=${d8(0)}&eddate=${d8(DAYS)}&cpage=${p}&rows=100`); calls++;
    const dbs = x.split('<db>').slice(1);
    for (const d of dbs) {
      const st = tag(d, 'prfstate'); if (st === '공연완료') continue;
      const id = tag(d, 'mt20id');
      list.set(id, { id, t: tag(d, 'prfnm'), f: dots(tag(d, 'prfpdfrom')), to: dots(tag(d, 'prfpdto')), v: venue(tag(d, 'fcltynm')), a: tag(d, 'area'), g: tag(d, 'genrenm'), p: https(tag(d, 'poster')), op: tag(d, 'openrun') === 'Y' ? 1 : 0 });
    }
    if (dbs.length < 100) break;
    await sleep(150);
  }
  const need = [...list.values()].filter(i => !old.get(i.id)?.dt);
  console.log(`목록 ${list.size}건 (호출 ${calls}회), 상세 새로 받을 것 ${need.length}건`);
  let done = 0, q = need.slice(0, MAX_DETAIL);
  async function worker() {
    while (q.length) {
      const it = q.shift();
      try {
        const d = await get(`${BASE}/${it.id}?service=${KEY}`);
        const cast = tag(d, 'prfcast').replace(/\s*등$/, '').trim();
        it.c = cast.length > 120 ? cast.slice(0, 119) + '…' : cast;
        const pr = tag(d, 'pcseguidance'); it.pr = pr.length > 90 ? pr.slice(0, 89) + '…' : pr;
        it.rg = tag(d, 'frstregdt').slice(0, 10);
        it.kid = tag(d, 'child') === 'Y' ? 1 : 0;
        it.tm = tag(d, 'dtguidance').slice(0, 80);
        it.tk = [...d.matchAll(/<relate><relatenm>([\s\S]*?)<\/relatenm><relateurl>([\s\S]*?)<\/relateurl><\/relate>/g)].slice(0, 3).map(m => ({ n: m[1].trim(), u: m[2].trim().replace(/&amp;/g, '&') })).filter(x => /^https?:\/\//.test(x.u));
        it.dt = 1; done++;
      } catch (e) { console.log('상세 실패', it.id, e.message.slice(0, 60)); }
      await sleep(200);
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));
  const items = [...list.values()].map(i => {
    const o = old.get(i.id);
    if (!i.dt && o?.dt) for (const k of ['c', 'pr', 'rg', 'kid', 'tm', 'tk', 'dt']) i[k] = o[k];
    i.seen = o?.seen || today;
    return i;
  }).sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : a.id < b.id ? -1 : 1);
  fs.writeFileSync('data/items.json', JSON.stringify({ updatedAtKST: kst().toISOString().slice(0, 16).replace('T', ' '), source: '공연예술통합전산망(KOPIS) 공연목록·공연상세 OPEN API', total: items.length, items }));
  console.log(`상세 ${done}건 받음, ${DAYS}일 안의 공연 ${items.length}건 저장`);
})();
