import * as THREE from 'three';

/** Flat directions for a cutscene: from one point to another, and to the side the fight camera is on (so left stays left on screen). */
export function setAxes(toOpp: THREE.Vector3, side: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, cam: THREE.Camera) {
  toOpp.subVectors(to, from).setY(0);
  if (toOpp.lengthSq() < 1e-6) toOpp.set(1, 0, 0);
  toOpp.normalize();
  side.set(-toOpp.z, 0, toOpp.x);
  if ((cam.position.x - from.x) * side.x + (cam.position.z - from.z) * side.z < 0) side.negate();
}
