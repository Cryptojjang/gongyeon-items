// 공연 알리미 매일 발송 (GitHub Actions 08:00 KST)
// node scripts/send.mjs [data/items.json] [--dry] [--force]   env: ALIMI_ADMIN_KEY
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { gyMatch, gyWhen, gyUrl, gyAreaShort } = require('./match.cjs');

const API = 'https://gongyeon-alimi.pages.dev/api/admin';
const SITE = 'https://gongyeon-alimi.pages.dev';
const KEY = process.env.ALIMI_ADMIN_KEY;
const args = process.argv.slice(2);
const DRY = args.includes('--dry'), FORCE = args.includes('--force');
const dataPath = args.find(a => !a.startsWith('--')) || 'data/items.json';
if (!KEY && !DRY) { console.error('ALIMI_ADMIN_KEY 없음'); process.exit(1); }

const kst = new Date(Date.now() + 9 * 3600e3);
const today = kst.toISOString().slice(0, 10);
const WD = '일월화수목금토'[kst.getUTCDay()];
const items = JSON.parse(fs.readFileSync(dataPath, 'utf8')).items || [];
const api = async (p, body) => {
  const r = await fetch(API + p, { method: body ? 'POST' : 'GET', headers: { 'x-admin-key': KEY, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + await r.text());
  return r.json();
};
const cut = (s, n) => (s = String(s || '').replace(/\s+/g, ' ').trim()).length > n ? s.slice(0, n - 1) + '…' : s;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const a = (url, t) => `<a href="${esc(url)}">${esc(t)}</a>`;
function condQuery(c) {
  const q = new URLSearchParams();
  if (c.r?.length) q.set('r', c.r.join(',')); if (c.g?.length) q.set('g', c.g.join(','));
  if (c.k) q.set('k', c.k); if (c.c) q.set('c', '1');
  const s = q.toString(); return s ? '/?' + s : '/';
}
const line = (i, n) => {
  const tk = i.tk && i.tk[0] ? ` · 예매 ${esc(i.tk[0].n)}` : '';
  return `<b>${n}. ${esc(gyWhen(i, today))}</b>\n${a(gyUrl(i), cut(i.t, 50))}\n   ${esc(cut(i.v, 28))} · ${esc(gyAreaShort(i.a))} · ${esc(i.g)}${tk}` +
    (i.c ? `\n   출연 ${esc(cut(i.c, 45))}` : '');
};

const { subs } = DRY && !KEY ? { subs: [{ chatId: 'dry', cond: { r: ['서울'], g: ['콘서트'] }, sent: [] }] } : await api('/subs');
const messages = [];
for (const s of subs) {
  if (!FORCE && s.lastSent && Date.now() - s.lastSent < 18 * 3600e3) continue;
  const matched = gyMatch(items, s.cond || {}, today);
  const sent = new Set(s.sent || []);
  const first = sent.size === 0;
  const fresh = matched.filter(i => !sent.has(String(i.id)));
  const pick = (first ? fresh : [...fresh].sort((x, y) => (y.rg || '') < (x.rg || '') ? -1 : (y.rg || '') > (x.rg || '') ? 1 : x.f < y.f ? -1 : 1)).slice(0, 10);
  if (!pick.length) continue;
  const parts = [`🎭 <b>공연 알리미 · ${today.slice(5).replace('-', '/')}(${WD})</b>`];
  parts.push(first ? `지금 예매할 수 있는 맞춤 공연 ${matched.length}건 중 가까운 날짜 순으로 ${pick.length}건이에요.` : `새로 올라온 맞춤 공연 ${fresh.length}건${fresh.length > pick.length ? ` (그중 최근 등록 ${pick.length}건)` : ''}`);
  parts.push(pick.map((i, k) => line(i, k + 1)).join('\n\n'));
  parts.push(`👉 ${a(SITE + condQuery(s.cond || {}), `내 맞춤 공연 ${matched.length}건 전체 보기 · 조건 바꾸기`)}\n그만 받기: /stop`);
  parts.push('※ 자료: 공연예술통합전산망(KOPIS). 예매 일정·가격은 예매처에서 꼭 확인하세요.');
  messages.push({ chatId: s.chatId, text: parts.join('\n\n'), html: true, ids: (first ? matched : fresh).map(i => String(i.id)) });
}
console.log(`구독 ${subs.length}명, 보낼 메시지 ${messages.length}건 (기준 ${today}, 공연 ${items.length}건)`);
if (DRY) { for (const m of messages) console.log('---- ' + m.chatId + '\n' + m.text); process.exit(0); }
let ok = 0, fail = 0;
for (let i = 0; i < messages.length; i += 40) {
  const { results } = await api('/send', { messages: messages.slice(i, i + 40) });
  for (const r of results) r.ok ? ok++ : (fail++, console.log('실패', r.chatId, r.err));
}
console.log(`발송 완료: 성공 ${ok}, 실패 ${fail}`);
