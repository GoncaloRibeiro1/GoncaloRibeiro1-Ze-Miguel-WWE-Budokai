import type { Pose } from '../rig';

/** Playing with the feet. Angles as in view/rig.ts. */
export const FOOT_POSES = {
  runA: { lean: 13, head: -8, armF: [-38, 74], armB: [44, 84], legF: [46, -46], legB: [-30, -58], rot: 0 },
  runB: { lean: 13, head: -8, armF: [40, 84], armB: [-34, 74], legF: [-28, -58], legB: [44, -44], rot: 0 },
  back: { lean: 8, head: -8, armF: [44, 60], armB: [-46, 40], legF: [-48, -66], legB: [16, -22], rot: 0 },
  kick: { lean: -14, head: 6, armF: [-52, 34], armB: [62, 48], legF: [66, -6], legB: [-8, -14], rot: 0 },
  slide: { lean: -54, head: 34, armF: [-6, 24], armB: [118, 20], legF: [86, 2], legB: [62, -84], rot: 0 },
  fall: { lean: 26, head: 14, armF: [96, 30], armB: [128, 20], legF: [-52, -40], legB: [-30, -62], rot: 34 }, // the legs swept from under them
} satisfies Record<string, Pose>;
