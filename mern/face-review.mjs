import { randomUUID } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';

export function scores(face, reference) {
  let similarity = 0;
  let distance = 0;
  for (let i = 0; i < face[0].length; i++) {
    similarity += face[0][i] * reference[0][i];
    distance += (face[1][i] - reference[1][i]) ** 2;
  }
  return { similarity, distance };
}

const faceKey = ({ photo, index }) => photo + ':' + index;
const pairKey = (first, second) => [first,second].sort().join(':');
const conflict = (first, second) => {
  const occupied = new Set(first.members.map(({photo}) => photo));
  return second.members.some(({photo}) => occupied.has(photo));
};

export async function buildGroups(state, photos) {
  const groups = state.groups;
  const known = new Set(groups.flatMap(group => group.members.map(faceKey)));
  const anchors = new Map();
  const occupied = new Map();
  const vectors = new Map();
  for (const photo of photos) {
    for (const [index,face] of photo.faces.entries()) {
      vectors.set(faceKey({photo:String(photo._id),index}), face);
    }
  }
  for (const group of groups) {
    anchors.set(group.id, group.members.map(member => vectors.get(faceKey(member))).filter(Boolean).slice(0,3));
    occupied.set(group.id,new Set(group.members.map(member=>member.photo)));
  }

  for (const photo of photos) {
    for (const [index, face] of photo.faces.entries()) {
      const member = { photo:String(photo._id), index };
      if (known.has(faceKey(member))) continue;
      let best = null;
      let first = -Infinity;
      let second = -Infinity;
      for (const group of groups) {
        if (occupied.get(group.id).has(member.photo)) continue;
        for (const reference of anchors.get(group.id)) {
          const { similarity, distance } = scores(face,reference);
          if (similarity < .60 || distance > .43**2) continue;
          const score = similarity - Math.sqrt(distance);
          if (group === best) {
            first = Math.max(first,score);
          } else if (score > first) {
            second = first;
            first = score;
            best = group;
          } else {
            second = Math.max(second,score);
          }
        }
      }
      if (best && first - second >= .045) {
        best.members.push(member);
        occupied.get(best.id).add(member.photo);
        const references = anchors.get(best.id);
        if (references.length < 3) references.push(face);
      } else {
        const group = { id:randomUUID(), name:'', members:[member] };
        groups.push(group);
        anchors.set(group.id,[face]);
        occupied.set(group.id,new Set([member.photo]));
      }
    }
    await setImmediate();
  }
}

export async function nextPair(state, photos, now = Date.now()) {
  const vectors = new Map(photos.map(photo=>[String(photo._id),photo.faces]));
  let best = null;
  let strongest = -Infinity;
  for (const [index,first] of state.groups.entries()) {
    if (index % 32 === 0) await setImmediate();
    const a = first.members[0];
    const left = vectors.get(a.photo)?.[a.index];
    if (!left) continue;
    for (let next = index+1; next < state.groups.length; next++) {
      const second = state.groups[next];
      const decision = state.decisions[pairKey(first.id,second.id)];
      if (decision === 'different' || decision > now) continue;
      const b = second.members[0];
      const right = vectors.get(b.photo)?.[b.index];
      if (!right) continue;
      const {similarity,distance} = scores(left,right);
      const strength = similarity-Math.sqrt(distance);
      if (similarity >= .48 && distance <= .55**2 && strength > strongest &&
          !conflict(first,second)) {
        strongest = strength;
        best = [first.id,second.id];
      }
    }
  }
  return best;
}

export function decide(state, first, second, answer, now = Date.now()) {
  if (!first || !second || first === second) return false;
  const key = pairKey(first.id,second.id);
  if (answer === 'same') {
    if (state.decisions[key] === 'different' || conflict(first,second)) return false;
    for (const other of state.groups) {
      const source = pairKey(second.id,other.id);
      const target = pairKey(first.id,other.id);
      const previous = state.decisions[source];
      if (other !== first && other !== second && previous) {
        const existing = state.decisions[target];
        state.decisions[target] = existing === 'different' || previous === 'different'
          ? 'different' : Math.max(existing || 0,previous);
      }
      delete state.decisions[source];
    }
    delete state.decisions[key];
    first.name ||= second.name;
    first.members.push(...second.members);
    state.groups = state.groups.filter(group=>group !== second);
  } else {
    if (state.decisions[key] === 'different') return false;
    state.decisions[key] = answer === 'different' ? 'different' : now+86_400_000;
  }
  return true;
}
