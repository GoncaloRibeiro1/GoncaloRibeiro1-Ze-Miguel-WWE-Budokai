import * as THREE from 'three';

/** Shared by everything built in 3D: the cel-shaded material and textures drawn on a canvas. */

function toonGradient(): THREE.Texture {
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
const GRAD = toonGradient();
export const toon = (color: THREE.ColorRepresentation, extra: Partial<THREE.MeshToonMaterialParameters> = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: GRAD, ...extra });

export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** To draw a body on: all those small curved shapes are drawn much sooner by the processor than by a laptop's graphics
 *  (a fight between two of the family: 37 → 58 fps), and `willReadFrequently` is how a canvas is asked to do that. */
export const bodyContext = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!;

/** For a material whose map is a canvas redrawn while playing. An sRGB canvas is very slow to send to the GPU (about 18 ms each
 *  on a laptop saving power), so it goes as it is and the shader decodes the colours: the same picture, much sooner. */
export function repainted<M extends THREE.MeshBasicMaterial | THREE.SpriteMaterial>(material: M): M {
  material.map!.colorSpace = THREE.NoColorSpace;
  material.defines = { ...material.defines, DECODE_VIDEO_TEXTURE: '' }; // three's own switch, made for videos
  return material;
}

/** Release what a finished scene put on the GPU. */
export function disposeScene(scene: THREE.Scene) {
  scene.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh;
    geometry?.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
    for (const m of [material ?? []].flat()) {
      (m as THREE.MeshBasicMaterial).map?.dispose();
      m.dispose();
    }
  });
  scene.clear();
}
