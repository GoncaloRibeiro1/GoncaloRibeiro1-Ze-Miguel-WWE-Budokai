import type { Look } from '../../data/characters';
import { dressFace } from '../faces';

/** Angry versions of front heads, drawn over the picture in its own units (its viewBox): brows down, mouth shouting. If a face changes, update it here. */
const CROSS: Record<string, { box: [x: number, y: number, size: number]; draw(c: CanvasRenderingContext2D): void }> = {
  'zemiguel-kid-front.svg': {
    box: [-14, -8, 228],
    draw(c) {
      const skin = '#e6b08c';
      c.strokeStyle = skin; c.lineWidth = 9; c.stroke(new Path2D('M56 91C64 87 76 88 86 92M114 92C124 88 136 87 144 91'));
      c.fillStyle = skin; c.fill(new Path2D('M65 134C80 141 120 141 135 134C138 152 128 168 100 171C72 168 62 152 65 134Z'));
      c.strokeStyle = '#231b1b'; c.lineWidth = 7; c.stroke(new Path2D('M55 84L88 99M145 84L112 99'));
      c.strokeStyle = '#b06650'; c.lineWidth = 2.6; c.stroke(new Path2D('M97 84L98 93M104 84L103 93'));
      const mouth = new Path2D('M77 166C80 142 120 142 123 166C112 159 88 159 77 166Z');
      c.fillStyle = '#6e1d22'; c.fill(mouth);
      c.fillStyle = '#fff'; c.fill(new Path2D('M85 153C92 147 108 147 115 153C108 151 92 151 85 153Z'));
      c.strokeStyle = '#4a1a1a'; c.lineWidth = 3; c.stroke(mouth);
    },
  },
};

/** The same look in a bad mood, if there is a drawing of it. */
export function crossLook(look: Look): Look {
  const front = look.face?.front, name = front?.split('#')[0], cross = name && CROSS[name];
  if (!front || !cross) return look;
  const as = `${name}#cross`, [x, y, size] = cross.box;
  dressFace(name, as, (c) => {
    const s = c.canvas.width / size;
    c.setTransform(s, 0, 0, s, -x * s, -y * s);
    c.lineJoin = c.lineCap = 'round';
    cross.draw(c);
  });
  return { ...look, face: { ...look.face!, front: as } };
}
