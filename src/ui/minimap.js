// 미니맵: 현재 숲의 장소와 플레이어·친구들의 위치를 보여줘요.
// 오른쪽 위(수첩·음악 버튼 아래)에 떠요.

const LABELS = {
  signpost: '표지판',
  pond: '연못',
  meadow: '꽃밭',
  stumps: '그루터기',
  pot: '냄비',
  grottaHill: '그로타 언덕',
  anyongPerch: '아뇽 횃대',
  slothNook: '그럴스도 나무',
  yukaguriTree: '유카구리 나무',
  graesoField: '그래소 풀밭',
  marRun: '마르 길',
  sunhamaBank: '순하마 물가',
  owlPerch: '오엉 횃대',
  quokkaNook: '쿼카 쉼터',
  meerkatMound: '미어캣 굴',
  snakeRock: '쉬뱀 바위',
  dwarfDen: '신드리',
  dwarfDenB: '브로크',
  sogonA: '소곤 버섯',
  sogonB: '소곤 버섯',
  sogonC: '소곤 버섯',
  nemoBush: '네모 열매',
  semoBush: '세모 열매',
  donggeulBush: '동글 열매',
};

// 이름표를 그릴 주요 장소 (이 외의 존은 점만 찍어요)
const LABELED = new Set([
  'signpost', 'pond', 'meadow', 'stumps', 'pot',
  'grottaHill', 'anyongPerch', 'slothNook', 'yukaguriTree', 'graesoField',
  'marRun', 'sunhamaBank', 'owlPerch', 'quokkaNook',
  'meerkatMound', 'snakeRock', 'dwarfDen', 'dwarfDenB',
]);

export class Minimap {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'hud-minimap';
    this.el.innerHTML = `
      <canvas class="hud-minimap-canvas" width="148" height="148"></canvas>
      <div class="hud-minimap-name"></div>
    `;
    root.appendChild(this.el);
    this.canvas = this.el.querySelector('.hud-minimap-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.nameEl = this.el.querySelector('.hud-minimap-name');
    this.area = null;
    this.zones = [];
    this.half = 56;
  }

  show() {
    this.el.classList.add('on');
  }

  // 숲이 바뀌면 지도도 바꿔요
  setArea(area) {
    this.area = area;
    this.half = (area.radius || 56) + 2;
    this.zones = Object.entries(area.zones || {}).filter(([k]) => k !== 'spawn');
    this.nameEl.textContent = area.name || '';
  }

  // world 좌표 → 미니맵 좌표 (북이 위)
  toMap(x, z) {
    const s = 148;
    const px = ((x + this.half) / (this.half * 2)) * s;
    const py = ((z + this.half) / (this.half * 2)) * s;
    return [px, py];
  }

  update(playerPos, animals) {
    if (!this.area) return;
    const ctx = this.ctx;
    const S = 148;
    const R = (this.half / (this.half * 2)) * S; // 숲 경계 반지름(px)
    ctx.clearRect(0, 0, S, S);

    // 숲 배경
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(111, 154, 74, 0.35)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(90, 70, 40, 0.55)';
    ctx.stroke();

    // 장소 원
    for (const [key, z] of this.zones) {
      const [px, py] = this.toMap(z.x, z.z);
      const pr = Math.max(2, (z.r / (this.half * 2)) * S);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = key === 'pond' ? 'rgba(90, 163, 196, 0.55)' : 'rgba(255, 246, 223, 0.4)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(90, 70, 40, 0.35)';
      ctx.stroke();
    }

    // 장소 이름
    ctx.font = '9px "Gowun Batang", serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(43, 33, 24, 0.85)';
    for (const [key, z] of this.zones) {
      if (!LABELED.has(key)) continue;
      const [px, py] = this.toMap(z.x, z.z);
      const pr = Math.max(2, (z.r / (this.half * 2)) * S);
      ctx.fillText(LABELS[key] || key, px, py + pr + 9);
    }

    // 동물 친구들 (각자 색 점)
    for (const a of animals || []) {
      if (!a.pos) continue;
      const [px, py] = this.toMap(a.pos.x, a.pos.z);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = a.data?.color || '#ffd76a';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();
    }

    // 플레이어 (크림색 점 + 빨간 테두리)
    if (playerPos) {
      const [px, py] = this.toMap(playerPos.x, playerPos.z);
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe0b0';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#d9534f';
      ctx.stroke();
    }

    // 북쪽 표시
    ctx.font = 'bold 9px "Gowun Batang", serif';
    ctx.fillStyle = 'rgba(43, 33, 24, 0.7)';
    ctx.fillText('북', S / 2, 11);
  }
}
