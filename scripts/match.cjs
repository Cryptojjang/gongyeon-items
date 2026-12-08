// 공연 알리미 공통 매칭 (웹·발송 공용)
// 정렬: 아직 시작 안 한 공연(가까운 날짜 순) → 공연 중(곧 끝나는 순) → 오픈런
// cond = { r:[지역], g:[장르], k:'공연명·출연진·공연장 단어', c:1(어린이 공연만) }
const GY_AREA = { 서울: ['서울'], 경기: ['경기'], 인천: ['인천'], 부산: ['부산'], 대구: ['대구'], 광주: ['광주'], 대전: ['대전'], 울산: ['울산'], 세종: ['세종'], 강원: ['강원'], 충북: ['충청북', '충북'], 충남: ['충청남', '충남'], 전북: ['전라북', '전북'], 전남: ['전라남', '전남'], 경북: ['경상북', '경북'], 경남: ['경상남', '경남'], 제주: ['제주'] };
const GY_GENRE = { 뮤지컬: ['뮤지컬'], 연극: ['연극'], 콘서트: ['대중음악'], 클래식: ['클래식'], 국악: ['국악'], 무용: ['무용'], '서커스·마술': ['서커스', '마술'], 복합: ['복합'] };
const gyNorm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
function gyMatch(items, cond, today) {
  const r = (cond.r || []).flatMap(s => GY_AREA[s] || [s]);
  const g = (cond.g || []).flatMap(s => GY_GENRE[s] || [s]);
  const ks = String(cond.k || '').split(/[,\s]+/).map(gyNorm).filter(Boolean);
  return items.filter(it => {
    if (it.to && it.to < today) return false;
    if (r.length && !r.some(s => (it.a || '').includes(s))) return false;
    if (g.length && !g.some(s => (it.g || '').includes(s))) return false;
    if (cond.c && !it.kid) return false;
    if (ks.length) { const h = gyNorm(`${it.t} ${it.c} ${it.v}`); if (!ks.some(k => h.includes(k))) return false; }
    return true;
  }).map(it => [it, it.f > today ? '0' + it.f : '1' + (it.op ? '9999' : it.to)]).sort((x, y) => (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[0].id < y[0].id ? -1 : 1)).map(x => x[0]);
}
function gyWhen(it, today) {
  const md = s => s ? s.slice(5).replace('-', '/') : '';
  if (it.f <= today) return it.op ? '공연 중(오픈런)' : `공연 중 ~${md(it.to)}`;
  const d = Math.round((Date.parse(it.f) - Date.parse(today)) / 86400000);
  return `${md(it.f)}${it.to && it.to !== it.f ? '~' + md(it.to) : ''} (D-${d})`;
}
function gyUrl(it) { return (it.tk && it.tk[0] && it.tk[0].u) || `https://www.kopis.or.kr/por/db/pblprfr/pblprfrView.do?menuId=MNU_00020&mt20Id=${it.id}`; }
function gyAreaShort(a) { for (const [k, v] of Object.entries(GY_AREA)) if (v.some(s => (a || '').includes(s))) return k; return a || ''; }
if (typeof module !== 'undefined') module.exports = { gyMatch, gyWhen, gyUrl, gyAreaShort, gyNorm, GY_AREA, GY_GENRE };
