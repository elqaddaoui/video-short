import { SHOTS_A } from './shots_bed.js';
import { SHOTS_B } from './shots_body.js';
import { SHOTS_C } from './shots_end.js';
import { SHOTS_D } from './shots_tech.js';
export { overlayFor } from './overlays.js';

const S = { ...SHOTS_A, ...SHOTS_B, ...SHOTS_C, ...SHOTS_D };
// [shot, start, end]
const plan = [
  ['hook', 0, 1.80], ['lift', 1.80, 3.65], ['vessel', 3.65, 5.05], ['orbit', 5.05, 7.00], ['cable', 7.00, 8.45],
  ['pathway', 8.45, 11.20], ['roll', 11.20, 12.85], ['pinch', 12.85, 16.00], ['release', 16.00, 18.55],
  ['tingle', 18.55, 19.36], ['scramble', 19.36, 20.90], ['drop', 20.90, 22.45], ['face', 22.45, 25.80], ['call', 25.80, 28.40],
  ['limp', 28.40, 30.80], ['nose', 30.80, 32.80], ['send', 32.80, 35.34],
];
export const SHOTS = plan.map(([n, t0, t1]) => ({ name: n, t0, t1, make: () => S[n](t0, t1) }));
// transition after shot k.  modes: 1 dissolve, 2 push in, 3 x-ray circle, 4 ripple, 5 whip, 6 light flood, 7 black glass, 9 match cut
export const TRANS = [
  { d: .36, overlay: 'sheet' },
  { d: .50, mode: 2, center: [.5, .47] },
  { d: .44, mode: 1 },
  { d: .10, mode: 9 },
  { d: .46, mode: 2, center: [.42, .5] },
  { d: .36, mode: 1 },
  { d: .56, mode: 3, center: [.52, .47] },
  { d: .66, overlay: 'drawer' },
  { d: .44, mode: 6 },
  { d: .40, mode: 2, center: [.5, .5] },
  { d: .56, mode: 10 },
  { d: .56, mode: 4, center: [.5, .42] },
  { d: .44, mode: 5 },
  { d: .46, mode: 7, center: [.5, .45] },
  { d: .34, mode: 5 },
  { d: .50, mode: 4, center: [.5, .55] },
];
