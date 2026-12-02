// 버섯 채집: 핀란드 사람들의 취미, 숲에서 버섯 따기
// 버섯은 포자로 퍼지니까 '소문'과 닮았어요. 말이 오간 자리에 퐁 돋아나요.
//  - area: 나는 숲
//  - where: 'tree'(나무 밑) · 'zone'(그 장소 주변)
//  - time: 'morning'이면 아침(해 뜰 무렵)에만 보여요
//  - talk: true면 친구와 이야기를 나눈 자리에 돋아나는 그 숲의 버섯
//  - s: 크기, cap: 갓 색, dots: 흰 점 개수

export const MUSHROOMS = [
  {
    id: 'sudak',
    name: '수다버섯',
    area: 'catchup',
    where: 'tree',
    count: 7,
    talk: true,
    s: 1,
    cap: '#f2874a',
    dots: 5,
    desc: '통통한 주황 갓에 흰 점. 친구와 수다를 떤 자리에 퐁 하고 돋아나요.',
    hint: '근황의 숲 나무 밑. 친구와 이야기를 나누면 그 자리에도 돋아나요.',
  },
  {
    id: 'achim',
    name: '아침이슬버섯',
    area: 'catchup',
    where: 'tree',
    count: 5,
    time: 'morning',
    s: 0.8,
    cap: '#ffd86b',
    dots: 0,
    dew: true,
    desc: '갓 위에 이슬 한 방울을 이고 있는 노란 버섯. 해가 뜰 무렵에만 고개를 내밀어요.',
    hint: '해 뜰 무렵, 근황의 숲 나무 밑을 살펴보세요.',
  },
  {
    id: 'matjang',
    name: '맞장구버섯',
    area: 'catchup',
    where: 'zone',
    zone: 'grottaHill',
    count: 1,
    twin: true,
    s: 0.85,
    cap: '#7fd6c2',
    dots: 3,
    desc: '두 송이가 서로 기대어 끄덕끄덕. 그로타의 맞장구를 듣고 자랐대요.',
    hint: '누군가 맞장구를 잔뜩 치는 언덕 근처에 딱 한 쌍.',
  },
  {
    id: 'somun',
    name: '소문버섯',
    area: 'whisper',
    where: 'tree',
    count: 8,
    talk: true,
    shy: true,
    s: 0.72,
    cap: '#a98bff',
    dots: 4,
    glow: true,
    desc: '작고 수줍은 보라 버섯. 가까이 가면 갓 아래로 쏙 숨어요. 소곤거린 자리에 돋아나요.',
    hint: '귓속말의 숲 나무 밑. 다가가면 숨어버리니 살금살금.',
  },
  {
    id: 'dwitmal',
    name: '뒷말버섯',
    area: 'fight',
    where: 'tree',
    count: 6,
    talk: true,
    poison: true,
    s: 1.1,
    cap: '#e5483b',
    dots: 6,
    desc: '빨간 갓에 흰 점, 독버섯이에요. 뒤에서 한 말은 꼭 이렇게 빨갛게 돋아나요.',
    hint: '싸움의 숲, 말이 날카롭게 오간 자리.',
  },
];

export const MUSHROOM_BY_ID = Object.fromEntries(MUSHROOMS.map((m) => [m.id, m]));

// 따고 나서 다시 돋아나기까지 (초)
export const MUSHROOM_REGROW = [45, 90];
// 이야기를 나눈 자리에 새로 돋는 버섯은 한 숲에 이만큼까지
export const TALK_SPROUT_MAX = 6;
