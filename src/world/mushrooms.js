import * as THREE from 'three';
import { MUSHROOMS, MUSHROOM_REGROW, TALK_SPROUT_MAX } from '../data/mushrooms.js';

// 귀여운 버섯: 통통한 갓 + 줄기에 작은 얼굴(눈 두 개, 볼터치)
const STEM = new THREE.MeshStandardMaterial({ color: '#f6ecd9', roughness: 0.8 });
const GILL = new THREE.MeshStandardMaterial({ color: '#e6d3b8', roughness: 1, side: THREE.DoubleSide });
const EYE = new THREE.MeshBasicMaterial({ color: '#2a1d14' });
const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const BLUSH = new THREE.MeshBasicMaterial({ color: '#ff9aa8', transparent: true, opacity: 0.75 });
const DOT = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.6 });
const DEW = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.8, emissive: '#bfe8ff', emissiveIntensity: 0.4 });

const capMats = {};
function capMat(def) {
  if (!capMats[def.id]) {
    capMats[def.id] = new THREE.MeshStandardMaterial({
      color: def.cap,
      roughness: 0.55,
      emissive: def.glow ? def.cap : '#000000',
      emissiveIntensity: def.glow ? 0.55 : 0,
    });
  }
  return capMats[def.id];
}

const geo = {
  stem: new THREE.CylinderGeometry(0.085, 0.12, 0.3, 12),
  cap: new THREE.SphereGeometry(0.21, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  gill: new THREE.CircleGeometry(0.2, 20),
  eye: new THREE.SphereGeometry(0.022, 8, 6),
  shine: new THREE.SphereGeometry(0.008, 6, 4),
  blush: new THREE.SphereGeometry(0.022, 8, 6),
  dot: new THREE.SphereGeometry(0.026, 8, 6),
  dew: new THREE.SphereGeometry(0.045, 12, 10),
  brow: new THREE.BoxGeometry(0.04, 0.008, 0.008),
};

// 버섯 한 송이 (얼굴은 +z 쪽)
function oneShroom(def) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(geo.stem, STEM);
  stem.position.y = 0.15;
  stem.castShadow = true;
  g.add(stem);
  const face = new THREE.Group();
  face.position.set(0, 0.15, 0.1);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(geo.eye, EYE);
    e.position.set(sx * 0.035, 0.015, 0);
    e.scale.set(1, def.poison ? 0.7 : 1.15, 0.6);
    face.add(e);
    const sh = new THREE.Mesh(geo.shine, SHINE);
    sh.position.set(sx * 0.035 + 0.007, 0.024, 0.012);
    face.add(sh);
    const b = new THREE.Mesh(geo.blush, BLUSH);
    b.position.set(sx * 0.068, -0.012, -0.012);
    b.scale.set(1.2, 0.6, 0.4);
    face.add(b);
    if (def.poison) {
      // 뒷말버섯은 살짝 심술난 눈썹
      const br = new THREE.Mesh(geo.brow, EYE);
      br.position.set(sx * 0.037, 0.045, 0);
      br.rotation.z = sx * -0.45;
      face.add(br);
    }
  }
  g.add(face);
  const capG = new THREE.Group();
  capG.position.y = 0.27;
  const cap = new THREE.Mesh(geo.cap, capMat(def));
  cap.scale.y = 0.78;
  cap.castShadow = true;
  capG.add(cap);
  const gill = new THREE.Mesh(geo.gill, GILL);
  gill.rotation.x = Math.PI / 2;
  gill.position.y = 0.002;
  capG.add(gill);
  for (let i = 0; i < def.dots; i++) {
    const a = (i / def.dots) * Math.PI * 2 + 0.4;
    const el = i % 2 ? 0.55 : 0.95;
    const d = new THREE.Mesh(geo.dot, DOT);
    d.position.set(Math.cos(a) * Math.cos(el) * 0.205, Math.sin(el) * 0.205 * 0.78, Math.sin(a) * Math.cos(el) * 0.205);
    d.scale.set(1, 0.5, 1);
    d.lookAt(d.position.x * 2, d.position.y * 2, d.position.z * 2);
    capG.add(d);
  }
  if (def.dew) {
    const dew = new THREE.Mesh(geo.dew, DEW);
    dew.position.set(0.03, 0.18, 0.02);
    capG.add(dew);
  }
  g.add(capG);
  return { g, capG, stem, face };
}

function makeShroom(def) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const parts = [];
  if (def.twin) {
    // 서로 기대어 끄덕이는 한 쌍
    [[-0.12, 0.28, 1], [0.12, -0.28, 0.82]].forEach(([x, tilt, k]) => {
      const p = oneShroom(def);
      p.g.position.x = x;
      p.g.rotation.z = tilt;
      p.g.scale.setScalar(k);
      body.add(p.g);
      parts.push(p);
    });
  } else {
    const p = oneShroom(def);
    body.add(p.g);
    parts.push(p);
  }
  body.scale.setScalar(def.s * SIZE);
  if (def.glow) {
    const light = new THREE.PointLight(def.cap, 0.5, 2.5);
    light.position.y = 0.7;
    root.add(light);
  }
  return { root, body, parts };
}

// 새싹 무릎보다 조금 높게
const SIZE = 1.8;
const isMorning = (t) => t > 0.955 || t < 0.14;
const rnd = (a, b) => a + Math.random() * (b - a);

export function createMushrooms(world) {
  const area = world.area.id;
  const defs = MUSHROOMS.filter((m) => m.area === area);
  const R = world.area.radius;
  const trees = world.colliders.filter((c) => c.tree && Math.hypot(c.x, c.z) < R - 5);
  const list = [];

  function spotFor(def) {
    if (def.where === 'zone' && world.zones[def.zone]) {
      const z = world.zones[def.zone];
      const a = rnd(0, Math.PI * 2);
      return { x: z.x + Math.cos(a) * (z.r + 0.6), z: z.z + Math.sin(a) * (z.r + 0.6) };
    }
    const i = Math.floor(Math.random() * trees.length);
    return atTree(i);
  }

  function atTree(i) {
    const t = trees[i];
    if (!t) return { x: rnd(-8, 8), z: rnd(-8, 8), tree: null };
    const a = rnd(0, Math.PI * 2);
    const d = t.r + rnd(0.6, 1.2);
    return { x: t.x + Math.cos(a) * d, z: t.z + Math.sin(a) * d, tree: i };
  }

  // 나만의 버섯 포인트 (아무한테도 안 알려주는 나무)
  let secretIdx = null;

  function place(m, at) {
    const p = at || (m.secret ? atTree(secretIdx) : spotFor(m.def));
    m.tree = p.tree ?? null;
    m.root.position.set(p.x, world.heightAt(p.x, p.z) - 0.02, p.z);
    m.root.rotation.y = rnd(0, Math.PI * 2);
  }

  function add(def, at, fromTalk = false) {
    const s = makeShroom(def);
    world.root.add(s.root);
    const m = { def, ...s, pos: s.root.position, state: 'grow', k: 0, regrow: 0, fromTalk, ph: Math.random() * 10, hide: 0 };
    place(m, at);
    list.push(m);
    return m;
  }

  for (const def of defs) for (let i = 0; i < def.count; i++) add(def).k = Math.random();

  const talkDef = defs.find((d) => d.talk);

  return {
    list,
    get kinds() {
      return defs;
    },
    trees,
    get secretPos() {
      return secretIdx == null ? null : trees[secretIdx] || null;
    },
    // 내 포인트에는 버섯이 더 자주, 두 송이씩 더 돋아나요
    setSecret(i) {
      if (secretIdx != null || !trees[i]) return;
      secretIdx = i;
      const def = defs.find((d) => d.where === 'tree' && d.time !== 'morning');
      if (!def) return;
      for (let k = 0; k < 2; k++) {
        const s = makeShroom(def);
        world.root.add(s.root);
        const m = { def, ...s, pos: s.root.position, state: 'grow', k: 0, regrow: 0, fromTalk: false, secret: true, ph: Math.random() * 10, hide: 0 };
        place(m);
        list.push(m);
      }
    },
    // 친구와 이야기를 나눈 자리에 퐁
    sproutNear(x, z) {
      if (!talkDef) return null;
      if (list.filter((m) => m.fromTalk).length >= TALK_SPROUT_MAX) return null;
      const a = rnd(0, Math.PI * 2);
      const d = rnd(1.3, 2.1);
      return add(talkDef, { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }, true);
    },
    update(dt, t, playerPos, dayT) {
      const morning = isMorning(dayT);
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i];
        const timeOk = m.def.time !== 'morning' || morning;
        if (m.state === 'gone') {
          m.regrow -= dt;
          if (m.regrow <= 0 && timeOk) {
            place(m);
            m.state = 'grow';
            m.k = 0;
          }
          continue;
        }
        if (m.state === 'pop') {
          // 뽁! 폴짝 뛰며 빙글 돌고 사라져요
          m.k += dt / 0.5;
          const k = Math.min(1, m.k);
          m.body.position.y = Math.sin(k * Math.PI) * 0.7;
          m.body.rotation.y += dt * 14;
          const sc = m.def.s * SIZE * (k < 0.35 ? 1 + k * 0.6 : Math.max(0, 1.21 * (1 - (k - 0.35) / 0.65)));
          m.body.scale.setScalar(sc);
          if (k >= 1) {
            if (m.fromTalk) {
              world.root.remove(m.root);
              list.splice(i, 1);
            } else {
              m.state = 'gone';
              m.root.visible = false;
              m.regrow = m.secret ? rnd(18, 32) : rnd(...MUSHROOM_REGROW);
            }
          }
          continue;
        }
        m.root.visible = true;
        if (!timeOk && m.state !== 'shrink') m.state = 'shrink';
        if (m.state === 'grow') {
          m.k = Math.min(1, m.k + dt / 0.6);
          if (m.k >= 1) m.state = 'idle';
        } else if (m.state === 'shrink') {
          m.k = Math.max(0, m.k - dt / 0.8);
          if (m.k <= 0) {
            m.state = 'gone';
            m.root.visible = false;
            m.regrow = rnd(2, 6);
            continue;
          }
          if (timeOk) m.state = 'grow';
        }
        // 쏙 자라나는 탄성
        const e = m.k >= 1 ? 1 : 1 - Math.cos(m.k * Math.PI * 2.5) * Math.exp(-m.k * 4) * (1 - m.k);
        const dx = playerPos.x - m.pos.x;
        const dz = playerPos.z - m.pos.z;
        const dist = Math.hypot(dx, dz);
        // 가까이 오면 얼굴을 돌려 쳐다봐요
        if (dist < 7) {
          const want = Math.atan2(dx, dz);
          let diff = want - m.root.rotation.y;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          m.root.rotation.y += diff * Math.min(1, dt * 4);
        }
        const wob = Math.sin(t * 2.6 + m.ph);
        let hop = 0;
        let squash = 1;
        if (m.def.shy) {
          // 소문버섯: 가까이 가면 갓 아래로 쏙 숨어요
          m.hide += ((dist < 2.6 ? 1 : 0) - m.hide) * Math.min(1, dt * 6);
          squash = 1 - m.hide * 0.5;
          for (const p of m.parts) {
            p.face.visible = m.hide < 0.5;
            p.capG.rotation.z = Math.sin(t * 30) * 0.04 * m.hide;
          }
        } else if (dist < 3.2) {
          // 반가워서 폴짝폴짝
          hop = Math.abs(Math.sin(t * 6 + m.ph)) * 0.07;
        }
        for (const p of m.parts) {
          p.stem.scale.y = squash;
          p.stem.position.y = 0.15 * squash;
          p.face.position.y = 0.15 * squash;
          p.capG.position.y = 0.27 * squash;
          if (m.def.twin) p.g.rotation.x = Math.sin(t * 3.2) * 0.18; // 끄덕끄덕
        }
        m.body.position.y = hop;
        m.body.rotation.z = wob * 0.05;
        m.body.scale.set(m.def.s * SIZE * e, m.def.s * SIZE * e * (1 + wob * 0.03), m.def.s * SIZE * e);
      }
    },
    findNear(pos, range = 2.3) {
      let best = null;
      let bestD = range;
      for (const m of list) {
        if (m.state !== 'idle' && m.state !== 'grow') continue;
        const d = Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z);
        if (d < bestD) {
          bestD = d;
          best = m;
        }
      }
      return best;
    },
    pick(m) {
      m.state = 'pop';
      m.k = 0;
    },
  };
}
