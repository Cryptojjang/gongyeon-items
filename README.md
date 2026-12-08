# 공연 알리미 데이터

https://gongyeon-alimi.pages.dev 와 텔레그램 봇 @gongyeon_alimi_bot 이 쓰는 공연 자료.

- `data/items.json`: 공연예술통합전산망(KOPIS) 공연목록·공연상세 OPEN API에서 앞으로 120일 안의 공연을 모은 것 (매일 05:30·18:00 KST 갱신)
- `scripts/send.mjs`: 매일 08:00 KST 구독자 조건에 맞는 새 공연 발송

자료 출처: 공연예술통합전산망(KOPIS). 공연 정보는 연계기관이 보낸 자료 기준이라 실제와 다를 수 있음.