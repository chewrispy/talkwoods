const KEY = 'talkwoods.save.v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      const caught = data.caught || {};
      return {
        caught,
        firstCaughtAt: data.firstCaughtAt || {},
        // 예전 저장에는 가방이 없어서, 잡은 만큼 채워줘요
        inventory: data.inventory || { ...caught },
        hearts: data.hearts || {},
        met: data.met || {},
        words: data.words || [],
        sentences: data.sentences || {},
        recipes: data.recipes || {},
        companion: data.companion || null,
        area: data.area || 'catchup',
        secrets: data.secrets || {},
        mushrooms: data.mushrooms || {},
        shroomTrees: data.shroomTrees || {},
        secretSpots: data.secretSpots || {},
        // 광물의 숲 포털 해제 여부 (떠돌이 드워프와 친해지거나 말싸움에서 이기면 true)
        unlockedMineral: data.unlockedMineral || false,
      };
    }
  } catch (e) {
    /* 저장소를 쓸 수 없는 환경이면 새로 시작 */
  }
  return { caught: {}, firstCaughtAt: {}, inventory: {}, hearts: {}, met: {}, words: [], sentences: {}, recipes: {}, companion: null, area: 'catchup', secrets: {}, mushrooms: {}, shroomTrees: {}, secretSpots: {}, unlockedMineral: false };
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    /* 저장 실패해도 게임은 계속 */
  }
}
