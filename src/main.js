import * as THREE from 'three';
import './style.css';
import { createForest, disposeObject } from './world/forest.js';
import { createSignpost } from './world/signpost.js';
import { AREA_BY_ID } from './data/areas.js';
import { Travel } from './ui/travel.js';
import { Music } from './audio/music.js';
import { TimeOfDay } from './world/timeOfDay.js';
import { Player } from './player/player.js';
import { Controls } from './player/controls.js';
import { InsectManager } from './insects/insectManager.js';
import { TitleScreen } from './ui/title.js';
import { Hud } from './ui/hud.js';
import { Minimap } from './ui/minimap.js';
import { Dex } from './ui/dex.js';
import { Dialogue } from './ui/dialogue.js';
import { AnimalManager } from './animals/animalManager.js';
import { INSECTS } from './data/insects.js';
import { HEARTS_TO_FRIEND, ANIMAL_BY_ID } from './data/animals.js';
import { recipeFor } from './data/recipes.js';
import { createPot } from './world/pot.js';
import { Kitchen } from './ui/kitchen.js';
import { josa } from './util/josa.js';
import { createFruitBushes } from './world/fruits.js';
import { createMushrooms } from './world/mushrooms.js';
import { MUSHROOMS, MUSHROOM_BY_ID } from './data/mushrooms.js';
import { FRUIT_SECONDS, MY_LINES, TIME_TONE_CHANCE, NEMO_REACT, DONGGEUL_REACT, SEMO_TWISTS, SUNSET_TAG, DAWN_TAG } from './data/tones.js';
import { levelFor, traitsFor, growthKey } from './data/growth.js';
import { loadSave, writeSave } from './storage.js';

// ── 광물의 숲 포털 주소 ──
// 광물의 숲(미네랄 우즈) 게임 배포 주소가 설정되어 있어요.
// 주소가 비어 있으면 대화창에 "광물의 숲으로 가기" 버튼이 나오지 않아요.
const MINERAL_WOODS_URL = 'https://chewrispy.github.io/mineralwoods/';

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 400);
const fitFov = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 70 : 58; // 세로 화면(휴대폰)은 조금 더 넓게
  camera.updateProjectionMatrix();
};
fitFov();

const save = loadSave();
// 예전 저장: 이미 만난 친구의 단어 카드 채워주기
for (const id in save.met) {
  const w = ANIMAL_BY_ID[id]?.word;
  if (w && !save.words.includes(w)) save.words.push(w);
}
const isFriend = (id) => (save.hearts[id] || 0) >= HEARTS_TO_FRIEND;

const time = new TimeOfDay(scene, { dayLengthSeconds: 240, startAt: 0.07 });
const controls = new Controls(canvas);
const music = new Music();

// ── 숲 불러오기 ──
let world = null;
let minimap = null;
let insects = null;
let animals = null;
let pot = null;
let fruits = null;
let shrooms = null;
let signpost = null;
let trees = [];
let player = null;

function buildArea(id) {
  const area = AREA_BY_ID[id]?.ready ? AREA_BY_ID[id] : AREA_BY_ID.catchup;
  const companionId = save.companion && isFriend(save.companion) ? save.companion : null;
  if (world) {
    animals.dispose();
    disposeObject(world.root);
  }
  world = createForest(scene, area);
  time.setArea(area);
  music.setArea(area.id);
  signpost = createSignpost(world);
  pot = area.features.includes('pot') ? createPot(scene, world) : null;
  fruits = area.features.includes('fruits') ? createFruitBushes(scene, world) : null;
  shrooms = createMushrooms(world);
  const mySpot = save.secretSpots?.[area.id];
  if (mySpot) shrooms.setSecret(mySpot.tree);
  insects = new InsectManager(scene, world);
  insects.onMorph = (bug, from, to) => {
    if (Math.hypot(bug.pos.x - player.position.x, bug.pos.z - player.position.z) < 14) hud.toast(`🦋 ${josa(from.name, '가', '이')} ${josa(to.name, '가', '이')} 됐어요!`);
  };
  // 표지판 옆에서 시작해요
  const sp = world.zones.signpost;
  const arrival = { x: sp.x - 2.2, z: sp.z + 2.2 };
  if (player) {
    player.world = world;
    player.position.set(arrival.x, world.heightAt(arrival.x, arrival.z), arrival.z);
    player.sync();
  }
  animals = new AnimalManager(scene, world, { companionId, arrival });
  animals.onSulk = (a) => hud.toast(`💢 <b>${josa(a.data.name, '가', '이')}</b> 삐졌어요! 가서 우쭈쭈 해주세요`);
  trees = world.colliders.filter((c) => c.tree);
  save.area = area.id;
  minimap?.setArea(area);
  writeSave(save);
  return area;
}

buildArea(save.area || 'catchup');
player = new Player(scene, world);

// 새싹 성장 상태
let lastGrowth = growthKey(save);
player.sprout.build(levelFor(save), traitsFor(save));

let state = 'title';

const hud = new Hud(uiRoot, {
  isTouch: controls.isTouch,
  onCatch: () => interact(),
  onOpenDex: () => dex.open(),
  onMusic: () => music.toggle(),
  musicOn: !music.muted,
});
minimap = new Minimap(uiRoot);
minimap.setArea(world.area);
const dex = new Dex(uiRoot, save, {
  onOpen: () => {
    controls.enabled = false;
    controls.reset();
  },
  onClose: () => {
    if (state === 'play') controls.enabled = true;
  },
});
hud.setDexCount(dex.found, INSECTS.length);

const kitchen = new Kitchen(uiRoot, {
  save,
  onCook: (text) => cooked(text),
  onClose: () => {
    if (state === 'play') controls.enabled = true;
  },
});

const travel = new Travel(uiRoot, {
  save,
  onGo: (id) => goToArea(id),
  onClose: () => {
    if (state === 'play') controls.enabled = true;
  },
});

const dialogue = new Dialogue(uiRoot, {
  save,
  onTalk: (a) => talkTo(a),
  onGift: (a, insectId) => giftTo(a, insectId),
  onGiftSentence: (a, text) => giftSentence(a, text),
  onFollow: (a) => {
    animals.startFollow(a);
    save.companion = a.data.id;
    writeSave(save);
    const line = a.data.id === 'mar' ? '히힝! 달리자! (같이 다니면 빨라져요)' : a.data.cheer[0];
    animals.say(a, line.length > 16 ? line.slice(0, 15) + '…' : line, 2.5);
    dialogue.render(line);
  },
  onStay: (a) => {
    animals.stopFollow(a);
    save.companion = null;
    writeSave(save);
    dialogue.close();
    hud.toast(`<b>${josa(a.data.name, '가', '이')}</b> 원래 자리로 돌아갔어요`);
  },
  onPat: (a) => {
    a.sulking = false;
    a.sulkTimer = 45 + Math.random() * 35;
    const line = '히힝! (기분이 풀렸다) …또 우쭈쭈 해줘야 해.';
    animals.say(a, '히힝!', 2);
    dialogue.render(line);
  },
  onPortal: (a) => {
    if (!MINERAL_WOODS_URL) {
      hud.toast('광물의 숲 주소가 아직 정해지지 않았어요');
      return;
    }
    save.unlockedMineral = true;
    writeSave(save);
    window.open(MINERAL_WOODS_URL, '_blank', 'noopener');
  },
  portalUrl: MINERAL_WOODS_URL,
  onClose: (a) => {
    if (a) {
      a.talking = false;
      a.talkLevel = 0;
      talkSprout(a);
    }
    if (state === 'play') controls.enabled = true;
  },
});

new TitleScreen(uiRoot, () => {
  state = 'play';
  controls.enabled = true;
  controls.yaw = Math.PI * 0.15;
  music.start();
  hud.show();
  minimap.show();
  const area = AREA_BY_ID[save.area] || AREA_BY_ID.catchup;
  setTimeout(() => hud.banner(area.name, area.en), 1200);
});

// 다른 숲으로 이동
function goToArea(id) {
  hud.fade(() => {
    if (activeFruit) activeFruit = null;
    const area = buildArea(id);
    controls.yaw = Math.atan2(player.position.x, player.position.z);
    blend = 1;
    if (state === 'play') controls.enabled = true;
    hud.banner(area.name, area.en);
  });
}

function openTravel() {
  controls.enabled = false;
  controls.reset();
  hud.hideTarget();
  travel.open(world.area.id);
}

controls.onAction(() => interact());

function currentTarget() {
  const a = animals.findTalkable(player.position, 3.6, true);
  const f = animals.follower;
  const talkTarget = (x) => ({ kind: 'animal', ref: x, id: 'a:' + x.data.id + (x.sulking ? 's' : ''), html: x.sulking ? `우쭈쭈 · ${x.data.name} 💢` : `말 걸기 · ${x.data.name}` });
  // 같이 다니는 친구는 삐졌을 때만 먼저 챙겨요
  if (a) return talkTarget(a);
  const signD = Math.hypot(signpost.position.x - player.position.x, signpost.position.z - player.position.z) - signpost.radius;
  if (signD < 2.8) return { kind: 'sign', id: 'sign', html: '보기 · 숲길 표지판' };
  const bush = fruits?.findNear(player.position);
  if (bush) return { kind: 'fruit', ref: bush, id: 'f:' + bush.fruit.id, html: `먹기 · ${bush.fruit.name} <b style="color:${bush.fruit.color}">${bush.fruit.icon}</b>` };
  const sh = shrooms?.findNear(player.position);
  if (sh) return { kind: 'shroom', ref: sh, id: 'm:' + sh.root.id, html: `따기 · ${sh.def.name} <b style="color:${sh.def.cap}">🍄</b>` };
  const potD = pot ? Math.hypot(pot.position.x - player.position.x, pot.position.z - player.position.z) - pot.radius : Infinity;
  if (potD < 3.0) return { kind: 'pot', id: 'pot', html: '요리하기 · 문장 냄비' };
  const bug = insects.findCatchable(player.position);
  if (bug) return { kind: 'bug', ref: bug, id: 'b:' + bug.type.id + bug.group.id, html: `잡기 · ${bug.type.name} <b>${bug.type.mark}</b>` };
  if (f && Math.hypot(f.pos.x - player.position.x, f.pos.z - player.position.z) < 4 + f.model.radius) return talkTarget(f);
  return null;
}

function openKitchen() {
  controls.enabled = false;
  controls.reset();
  hud.hideTarget();
  kitchen.open();
}

function cooked(text) {
  const r = recipeFor(text);
  const isNew = !save.recipes[text];
  save.sentences[text] = (save.sentences[text] || 0) + 1;
  save.recipes[text] = true;
  writeSave(save);
  hud.toast(isNew ? `✨ 새 요리! <b>${r.name}</b> “${text}”` : `🍲 “${text}” 완성!`);
}


function interact() {
  if (state !== 'play' || dialogue.isOpen || kitchen.isOpen || travel.isOpen) return;
  const t = currentTarget();
  if (!t) return;
  if (t.kind === 'animal') openDialogue(t.ref);
  else if (t.kind === 'pot') openKitchen();
  else if (t.kind === 'fruit') eatFruit(t.ref);
  else if (t.kind === 'sign') openTravel();
  else if (t.kind === 'shroom') pickShroom(t.ref);
  else tryCatch(t.ref);
}


// ── 말투 ──
let activeFruit = null; // { fruit, left }
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const short = (t) => (t.length > 16 ? t.slice(0, 15) + '…' : t);

// 이번에 내가 할 말과 그 말투
function myTurn() {
  const f = activeFruit?.fruit.id;
  if (f === 'nemo') return { kind: 'nemo', me: pick(MY_LINES.nemo), tag: '◼ 네모 말투' };
  if (f === 'donggeul') return { kind: 'donggeul', me: pick(MY_LINES.donggeul), tag: '● 동글 말투' };
  if (f === 'sogon') return { kind: 'sogon', me: pick(MY_LINES.sogon), tag: '🍄 소곤소곤' };
  const mood = time.mood;
  if (mood && Math.random() < TIME_TONE_CHANCE) {
    return mood === 'sunset'
      ? { kind: 'sunset', me: pick(MY_LINES.sunset), tag: '🌇 노을 말투' }
      : { kind: 'dawn', me: pick(MY_LINES.dawn), tag: '🌌 새벽 말투' };
  }
  return { kind: 'normal', me: pick(MY_LINES.normal), tag: '' };
}

// 소곤 버섯: 친구가 비밀 단어 카드를 알려줘요
function grantSecret(d) {
  const w = d.secret.word;
  if (save.words.includes(w)) return;
  save.words.push(w);
  save.secrets = save.secrets || {};
  save.secrets[d.id] = true;
  writeSave(save);
  hud.toast(`🤫 비밀 단어 카드 <b>「${w}」</b>${josa(w, '를', '을').slice(w.length)} 받았어요`);
}

// 미어캣의 아니시에이팅: 내 말을 메아리처럼 따라 해요
function mirrorLine(me) {
  return `아니~~ ${me.replace(/[.!?…~]+$/, '')}…라고요~~?`;
}

// 내 말투에 따라 친구의 대답이 달라져요
function replyTo(a, base, kind) {
  const d = a.data;
  if (kind === 'nemo') {
    if (d.id === 'mar' && a.following && !a.sulking) {
      a.sulking = true;
      hud.toast(`💢 <b>${josa(d.name, '가', '이')}</b> 네모 말투에 삐졌어요!`);
    }
    return NEMO_REACT[d.type] || `${base} (전혀 안 통한다)`;
  }
  if (kind === 'donggeul') return DONGGEUL_REACT[d.type] || `${base.replace(/[.!?]*$/, '')}~ 🙂`;
  if (kind === 'sogon' && d.secret) {
    grantSecret(d);
    return d.secret.line;
  }
  if (kind === 'sunset') return `${base} ${SUNSET_TAG}`;
  if (kind === 'dawn') return `${base} ${DAWN_TAG}`;
  return base;
}

// 세모 열매를 먹었으면 삐딱하게 들려요
function show(a, reply, turn, bubble) {
  const semo = activeFruit?.fruit.id === 'semo';
  const heard = semo ? pick(SEMO_TWISTS) : reply;
  animals.say(a, short(semo ? heard : bubble || reply), 2.6);
  const extra = { me: turn?.me, tag: semo ? '▲ 세모로 들림' : turn?.tag, real: semo ? reply : null };
  return { heard, extra };
}

function openDialogue(a) {
  controls.enabled = false;
  controls.reset();
  // 동물과 새싹이 같이 보이도록 카메라 돌리기
  const dir = Math.atan2(a.pos.x - player.position.x, a.pos.z - player.position.z);
  player.facing = dir;
  player.sync();
  controls.yaw = dir + Math.PI + 0.55;
  controls.pitch = Math.max(controls.pitch, 0.35);
  hud.hideTarget();
  a.talking = true;
  a.talkLevel = 0;
  const first = !save.met[a.data.id];
  if (first) {
    save.met[a.data.id] = true;
    if (!save.words.includes(a.data.word)) {
      save.words.push(a.data.word);
      hud.toast(`📜 단어 카드 <b>「${a.data.word}」</b>${josa(a.data.word, '를', '을').slice(a.data.word.length)} 받았어요`);
    }
    writeSave(save);
  }
  const turn = myTurn();
  const base = a.sulking ? '힝…' : a.data.mirror ? mirrorLine(turn.me) : a.data.lines[0];
  const reply = a.sulking ? base : replyTo(a, base, turn.kind);
  const { heard, extra } = show(a, reply, turn, ['nemo', 'donggeul'].includes(turn.kind) ? null : base);
  dialogue.open(a, first ? `${heard}  (${a.data.desc})` : heard, extra);
}

function talkTo(a) {
  const d = a.data;
  if (d.escalate) {
    a.talkLevel = Math.min(a.talkLevel + 1, d.lines.length - 1);
  } else {
    a.talkLevel = (a.talkLevel + 1 + Math.floor(Math.random() * (d.lines.length - 1))) % d.lines.length;
  }
  const turn = myTurn();
  const base = d.mirror ? mirrorLine(turn.me) : d.lines[a.talkLevel];
  const reply = replyTo(a, base, turn.kind);
  let { heard, extra } = show(a, reply, turn, ['nemo', 'donggeul'].includes(turn.kind) ? null : base);
  // 신드리·브로크 말싸움: 3번째 라운드(마지막 대사)에 도달하면 승리 → 광물의 숲 포털 해제
  if ((d.id === 'dwarf' || d.id === 'brokkr') && d.argument && a.talkLevel >= d.argument.rounds - 1 && !save.unlockedMineral) {
    save.unlockedMineral = true;
    writeSave(save);
    heard = d.argument.winLine;
    animals.say(a, short(heard), 3);
    hud.toast('⛏ 말싸움 승리! 광물의 숲으로 갈 수 있게 되었어요!');
  }
  dialogue.render(heard, extra);
}

// 하트 더하기. 친구가 되면 친구 대사를 돌려줘요
function addHearts(d, n) {
  const before = save.hearts[d.id] || 0;
  if (before >= HEARTS_TO_FRIEND || n <= 0) return null;
  save.hearts[d.id] = Math.min(HEARTS_TO_FRIEND, before + n);
  if (save.hearts[d.id] >= HEARTS_TO_FRIEND) {
    hud.toast(`💛 <b>${josa(d.name, '와', '과')}</b> 친구가 되었어요!`);
    return d.friendLine;
  }
  return null;
}

// 열매 말투에 따라 선물 효과가 달라져요
function giftHearts(d, normalHearts) {
  const f = activeFruit?.fruit.id;
  if (f === 'nemo') return d.type === '공격' ? Math.max(1, normalHearts) : 0;
  if (f === 'donggeul') return Math.max(1, normalHearts);
  return normalHearts;
}

function giftTo(a, insectId) {
  if (!(save.inventory[insectId] > 0)) return;
  const d = a.data;
  save.inventory[insectId] -= 1;
  const liked = insectId === d.likes;
  const n = giftHearts(d, liked ? 1 : 0);
  const f = activeFruit?.fruit.id;
  let reply = liked ? d.reactions.like : d.reactions.other;
  if (f === 'nemo') reply = replyTo(a, reply, 'nemo');
  if (f === 'donggeul') reply = n && !liked ? `${replyTo(a, reply, 'donggeul')} (둥근 말투 덕분에 마음이 열렸다)` : reply;
  reply = addHearts(d, n) || reply;
  writeSave(save);
  const t = INSECTS.find((x) => x.id === insectId);
  const { heard, extra } = show(a, reply, { me: `${t.name} ${t.mark} 선물이야.`, tag: '' });
  dialogue.render(heard, extra);
  checkGrowth();
}

function giftSentence(a, text) {
  if (!(save.sentences[text] > 0)) return;
  const d = a.data;
  save.sentences[text] -= 1;
  const fav = text === d.favorite;
  const n = giftHearts(d, fav ? 2 : 0);
  let reply = fav ? d.reactions.fav : `“${text}”… ${d.reactions.other}`;
  if (activeFruit?.fruit.id === 'nemo') reply = replyTo(a, reply, 'nemo');
  reply = addHearts(d, n) || reply;
  writeSave(save);
  const { heard, extra } = show(a, reply, { me: `“${text}”`, tag: '' }, fav ? d.favorite + ' ♥' : text);
  dialogue.render(heard, extra);
  checkGrowth();
}

function eatFruit(b) {
  fruits.pick(b);
  activeFruit = { fruit: b.fruit, left: FRUIT_SECONDS };
  hud.toast(`<span style="color:${b.fruit.color}">${b.fruit.icon}</span> <b>${josa(b.fruit.name, '를', '을')}</b> 먹었어요! ${josa(b.fruit.affects, '가', '이')} 바뀌어요`);
}

// ── 버섯 따기 ──
function pickShroom(m) {
  const d = m.def;
  shrooms.pick(m);
  save.mushrooms = save.mushrooms || {};
  const first = !(save.mushrooms[d.id] > 0);
  save.mushrooms[d.id] = (save.mushrooms[d.id] || 0) + (d.twin ? 2 : 1);
  if (!m.fromTalk && m.tree != null) countSpot(m.tree);
  writeSave(save);
  const total = Object.values(save.mushrooms).reduce((a, b) => a + b, 0);
  if (first) hud.toast(`✨ 새로운 버섯! <b>${d.name}</b> <span style="color:${d.cap}">🍄</span>`);
  else if (d.poison) hud.toast(`뽁! <b>${d.name}</b> ☠ 독버섯이라 바구니에 조심조심 · 🧺 ${total}`);
  else hud.toast(`뽁! <b>${d.name}</b>${d.twin ? ' 두 송이' : ''} · 🧺 ${total}`);
  hud.pulseDex();
  hud.hideTarget();
  const f = animals.follower;
  if (f && !f.sulking) animals.say(f, f.data.cheer[Math.floor(Math.random() * f.data.cheer.length)], 2);
}

// ── 나만의 버섯 포인트 ──
// 북유럽 사람들은 자기만의 버섯 포인트를 가족한테도 안 알려준대요
const SPOT_PICKS = 3;
const LANDMARKS = { signpost: '숲길 표지판', pond: '연못', meadow: '꽃밭', stumps: '그루터기', pot: '문장 냄비', grottaHill: '그로타 언덕', slothNook: '그럴스도 나무', yukaguriTree: '유카구리 나무', graesoField: '그래소 풀밭', marRun: '마르 달리기길', owlPerch: '오엉 횃대', quokkaNook: '쿼카 쉼터', meerkatMound: '미어캣 굴', snakeRock: '쉬뱀 바위' };
function spotMemo(t) {
  let best = null;
  let bestD = Infinity;
  for (const k in LANDMARKS) {
    const z = world.zones[k];
    if (!z) continue;
    const d = Math.hypot(t.x - z.x, t.z - z.z);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  const z = world.zones[best];
  const ang = Math.atan2(t.x - z.x, -(t.z - z.z));
  const dir = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
  const size = t.canopy > 1.9 ? '큰 나무' : '작은 나무';
  return `${LANDMARKS[best]}에서 ${dir}쪽으로 ${Math.max(2, Math.round(bestD))}걸음, ${size} 밑`;
}
function countSpot(i) {
  const a = world.area.id;
  save.shroomTrees[a] = save.shroomTrees[a] || {};
  const n = (save.shroomTrees[a][i] = (save.shroomTrees[a][i] || 0) + 1);
  if (save.secretSpots[a] || n < SPOT_PICKS) return;
  const t = shrooms.trees[i];
  save.secretSpots[a] = { tree: i, memo: spotMemo(t) };
  shrooms.setSecret(i);
  setTimeout(() => hud.toast(`🤫 여기는 이제 <b>나만의 버섯 포인트</b>예요. 아무한테도 말하지 마세요`), 900);
}

// 같이 다니는 친구가 포인트 근처에서 눈치채면 시치미 떼기
const SPOT_REACT = {
  grotta: '그ㄹㄹ로타! (뭔지 모르지만 일단 맞장구)',
  anyong: '아니에요! 분명 뭐 있잖아요!',
  grellsdo: '그럴 수도 있지~ (안 궁금함)',
  graeso: '… 그래서?',
  yukaguri: '누가? 언제? 어디서? 뭘? 어떻게? 왜?!',
  mar: '힝… 나한테도 비밀이야?',
  sunhama: '순순히 알려준다면… 유혈사태는 없을 것이다.',
  oeong: '오오?! 뭔데 뭔데?!',
  quokka: '(방긋) 비밀은 지켜줄게. 사진 한 장만…',
  meerkat: '아니~~ 아무것도 아니라고요~~?',
  shibaem: 'ㅇㅆ… 치사하네',
  jinjjanya: '진짜냐? 진짜 아무것도 없냐?',
};
let spotHushAt = -99;
function hushCheck() {
  const t = shrooms?.secretPos;
  const f = animals.follower;
  if (!t || !f || f.sulking || dialogue.isOpen) return;
  const now = performance.now() / 1000;
  if (now - spotHushAt < 90) return;
  if (Math.hypot(player.position.x - t.x, player.position.z - t.z) > 3.6) return;
  spotHushAt = now;
  animals.say(f, '어디 가? 거기 뭐 있어?', 2.2);
  setTimeout(() => hud.toast('🌱 “아, 아무것도 아냐~” 🤫'), 1400);
  setTimeout(() => {
    if (animals.follower !== f) return;
    const line = SPOT_REACT[f.data.id] || '…수상한데?';
    animals.say(f, line.length > 16 ? line.slice(0, 15) + '…' : line, 3);
    if (f.data.id === 'mar') {
      f.sulking = true;
      animals.onSulk?.(f);
    }
  }, 2800);
}

// 이야기를 나눈 자리에 버섯이 퐁 (버섯은 소문처럼 퍼지니까)
let lastSproutToast = -99;
function talkSprout(a) {
  if (Math.random() > 0.7) return;
  const m = shrooms?.sproutNear(a.pos.x, a.pos.z);
  const now = performance.now() / 1000;
  if (m && now - lastSproutToast > 60) {
    lastSproutToast = now;
    setTimeout(() => hud.toast(`🍄 이야기를 나눈 자리에 <b>${josa(m.def.name, '가', '이')}</b> 퐁 돋아났어요`), 700);
  }
}

function checkGrowth() {
  const key = growthKey(save);
  if (key === lastGrowth) return;
  const [oldLv, oldTraits] = lastGrowth.split('|');
  lastGrowth = key;
  const lv = levelFor(save);
  const traits = traitsFor(save);
  player.sprout.build(lv, traits);
  if (lv > Number(oldLv)) hud.toast(`🌱 새싹이 자랐어요! <b>Lv.${lv}</b>`);
  const had = oldTraits ? oldTraits.split(',') : [];
  for (const t of traits) if (!had.includes(t.trait)) hud.toast(`🍃 새싹에 <b>${josa(t.name, '가', '이')}</b> 생겼어요`);
}

function tryCatch(bug) {
  if (state !== 'play' || !bug) return;
  const first = !(save.caught[bug.type.id] > 0);
  insects.catch(bug);
  save.caught[bug.type.id] = (save.caught[bug.type.id] || 0) + 1;
  save.inventory[bug.type.id] = (save.inventory[bug.type.id] || 0) + 1;
  if (first) save.firstCaughtAt[bug.type.id] = new Date().toISOString();
  writeSave(save);
  hud.setDexCount(dex.found, INSECTS.length);
  hud.toast(
    first
      ? `✨ 새로운 발견! <b>${bug.type.name}</b> <span class="mk">${bug.type.mark}</span>`
      : `<b>${bug.type.name}</b> <span class="mk">${bug.type.mark}</span> 를 잡았어요`
  );
  hud.pulseDex();
  hud.hideTarget();
  const f = animals.follower;
  if (f && !f.sulking) animals.say(f, f.data.cheer[Math.floor(Math.random() * f.data.cheer.length)], 2);
  checkGrowth();
}

// 카메라
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
let titleAngle = 0.6;
let blend = 0; // 타이틀 → 플레이 전환

function cameraClearDistance(from, to) {
  const total = from.distanceTo(to);
  let best = total;
  const steps = 14;
  for (const c of trees) {
    if (Math.hypot(c.x - from.x, c.z - from.z) > total + 4) continue;
    for (let i = 2; i <= steps; i++) {
      const k = i / steps;
      const x = from.x + (to.x - from.x) * k;
      const y = from.y + (to.y - from.y) * k;
      const z = from.z + (to.z - from.z) * k;
      if (y > c.top) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.canopy) {
        best = Math.min(best, Math.max(2.2, total * (k - 1 / steps)));
        break;
      }
    }
  }
  return best;
}

function updateCamera(dt) {
  // 플레이 카메라 목표
  const p = player.position;
  camTarget.set(p.x, p.y + 1.1, p.z);
  const d = controls.distance;
  const playPos = new THREE.Vector3(
    p.x + Math.sin(controls.yaw) * Math.cos(controls.pitch) * d,
    p.y + 1.1 + Math.sin(controls.pitch) * d,
    p.z + Math.cos(controls.yaw) * Math.cos(controls.pitch) * d
  );
  // 나무에 카메라가 파묻히지 않게 당겨오기
  const dist = cameraClearDistance(camTarget, playPos);
  if (dist < d) playPos.sub(camTarget).multiplyScalar(dist / d).add(camTarget);
  const minY = world.heightAt(playPos.x, playPos.z) + 0.6;
  if (playPos.y < minY) playPos.y = minY;

  // 타이틀 카메라: 숲 위를 천천히 맴돌기
  titleAngle += dt * 0.05;
  const titlePos = new THREE.Vector3(Math.sin(titleAngle) * 24, 10, Math.cos(titleAngle) * 24);
  const titleLook = new THREE.Vector3(0, 2, 0);

  if (state === 'play') blend = Math.min(1, blend + dt * 0.7);
  const k = blend * blend * (3 - 2 * blend);
  camPos.copy(titlePos).lerp(playPos, k);
  camera.position.copy(camPos);
  camera.lookAt(titleLook.lerp(camTarget, k));
}

const timer = new THREE.Timer();
timer.connect(document);
function loop(ts) {
  timer.update(ts);
  const dt = Math.min(timer.getDelta(), 0.05);
  time.update(dt, player.position);
  if (state === 'play') {
    player.update(dt, controls.getMove(), controls.yaw);
    hud.setTime(time.label);
    minimap?.update(player.position, animals?.list);
    if (!dialogue.isOpen && !kitchen.isOpen && !travel.isOpen) hud.setTarget(currentTarget());
  }
  const f = animals.follower;
  player.speedMul = f && f.data.id === 'mar' && !f.sulking ? 1.7 : 1;
  insects.update(dt, time.isDay, player.position);
  animals.update(dt, player);
  const now = performance.now() / 1000;
  pot?.update(now, time.isDay);
  fruits?.update(dt, now);
  shrooms?.update(dt, now, player.position, time.t);
  if (state === 'play') hushCheck();
  world.update(now);
  music.setNight(time.elevation < -0.12);
  if (activeFruit && !dialogue.isOpen) {
    activeFruit.left -= dt;
    if (activeFruit.left <= 0) {
      hud.toast(`말투가 원래대로 돌아왔어요`);
      activeFruit = null;
    }
  }
  hud.setTone(activeFruit?.fruit, activeFruit?.left);
  player.sprout.update(performance.now() / 1000);
  updateCamera(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

addEventListener('resize', () => {
  fitFov();
  renderer.setSize(innerWidth, innerHeight);
});

// 개발용: 콘솔에서 talkwoods.skipTime(0.5) 처럼 시간을 넘길 수 있어요
window.talkwoods = {
  skipTime: (amount = 0.25) => {
    time.t = (time.t + amount) % 1;
  },
  setTime: (t) => {
    time.t = t;
  },
  give: (id, n = 1) => {
    save.caught[id] = (save.caught[id] || 0) + n;
    save.inventory[id] = (save.inventory[id] || 0) + n;
    writeSave(save);
    hud.setDexCount(dex.found, INSECTS.length);
    checkGrowth();
  },
  befriend: (id) => {
    save.met[id] = true;
    const w = ANIMAL_BY_ID[id].word;
    if (!save.words.includes(w)) save.words.push(w);
    save.hearts[id] = HEARTS_TO_FRIEND;
    writeSave(save);
    checkGrowth();
  },
  eat: (id) => {
    const b = fruits?.bushes.find((x) => x.fruit.id === id);
    if (b) eatFruit(b);
  },
  mySpot: () => {
    const ts = shrooms.trees;
    let i = 0;
    ts.forEach((t, k) => {
      if (Math.hypot(t.x - player.position.x, t.z - player.position.z) < Math.hypot(ts[i].x - player.position.x, ts[i].z - player.position.z)) i = k;
    });
    for (let k = 0; k < SPOT_PICKS; k++) countSpot(i);
    writeSave(save);
  },
  goSpot: () => {
    const t = shrooms?.secretPos;
    if (t) player.position.set(t.x + 2.2, 0, t.z + 0.4);
    return { follower: animals.follower?.data.id, sulking: animals.follower?.sulking, spot: !!t };
  },
  follow: (id) => {
    const a = animals.list?.find((x) => x.data.id === id);
    if (!a) return;
    animals.startFollow(a);
    save.companion = id;
    writeSave(save);
  },
  toShroom: (id) => {
    const m = shrooms?.list.find((x) => (!id || x.def.id === id) && x.root.visible);
    if (!m) return;
    // 나무 반대쪽에 서서 버섯을 바라보기
    const t = trees.reduce((best, c) => (Math.hypot(c.x - m.pos.x, c.z - m.pos.z) < Math.hypot(best.x - m.pos.x, best.z - m.pos.z) ? c : best), trees[0]);
    let dx = m.pos.x - t.x, dz = m.pos.z - t.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    player.position.set(m.pos.x + dx * 1.6 - dz * 1.1, 0, m.pos.z + dz * 1.6 + dx * 1.1);
    controls.yaw = Math.atan2(dx, dz) + 0.5;
    controls.pitch = 0.55;
  },
  shroom: (id, n = 1) => {
    save.mushrooms = save.mushrooms || {};
    save.mushrooms[id] = (save.mushrooms[id] || 0) + n;
    writeSave(save);
  },
  zoom: (d) => {
    controls.distance = d;
  },
  area: (id) => goToArea(id),
  goTo: (zone) => {
    const z = world.zones[zone];
    if (!z) return;
    player.position.set(z.x + z.r + 1.5, 0, z.z);
  },
};
