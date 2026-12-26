// ============================================================
//  Special attacks: one per character (characters.ts → `special`).
//  Hold charge + press ki blast, with enough ki. None can be blocked.
//  Almost everyone fires the default ki beam with their own name
//  and size. Change names and numbers freely.
//
//  A special that BEHAVES differently is a new `kind`: a class in
//  model/specials/ and one in view/specials/, each registered in
//  the index.ts next to it.
// ============================================================

export interface BeamDef {
  kind: 'beam';
  name: string;         // shouted on screen
  kiCost: number;       // out of KI.max (100): each notch on the ki bar is 20
  chargeTime: number;   // seconds winding up, aiming all the while (hit before it fires = COUNTER)
  fireTime: number;     // seconds the beam stays on; its direction is locked, so it can be side-stepped
  recovery: number;     // seconds stuck afterwards: the moment to punish a miss
  hits: number;         // spread over fireTime; the last one knocks away
  damage: number;       // all hits together
  width: number;        // metres
  speed: number;        // m/s, how fast the beam reaches out
  color?: number;       // hex; the character's aura if left out
}

/** Nandão's: a phone, a leather cover, and too many good-morning pictures. */
export interface PiuPiuDef {
  kind: 'piupiu';
  name: string;
  kiCost: number;
  // cutscene, on Nandão (all times in seconds; nobody can touch him until the window)
  openTime: number;     // getting the phone out and swinging the cover open
  sendCount: number;    // pictures seen leaving the phone (up to 2 fit beside his head)
  sendInterval: number;
  sendHold: number;     // from the last of those to the cut
  // cutscene, on the opponent, who can't do anything
  count: number;        // pictures that arrive (up to 5 fit around the opponent)
  landDelay: number;    // from the cut to the first
  landInterval: number;
  landHold: number;     // from the last one to the cut back
  // back in the fight
  window: number;       // the opponent's chance to hit him (COUNTER) and stop the explosion
  recovery: number;
  pictureDamage: number; // each picture; they pin, but never knock out
  damage: number;       // pictures and explosion together
}

/** Zé Augusto's: an armchair from the sky, and a nap in it. */
export interface ArmchairDef {
  kind: 'armchair';
  name: string;
  kiCost: number;
  // the drop (all times in seconds): only a dash gets away
  callTime: number;     // pointing at the sky: hitting him now (COUNTER) calls it off; later nothing does
  dropTime: number;     // from the button to the crash
  followSpeed: number;  // m/s its shadow chases the opponent: more than walking (≈5), less than a dash (12)
  lockTime: number;     // …until this long before the crash
  radius: number;       // metres from the middle of the chair that get crushed
  recovery: number;     // stuck afterwards: the moment to punish a miss
  // cutscene, if it lands on them
  impactHold: number;   // looking at the wreck
  strollSpeed: number;  // m/s, in no hurry
  lieTime: number;
  sleepTime: number;
  wakeTime: number;
  snoreEvery: number;
  crushDamage: number;  // the crash; never knocks out
  damage: number;       // the crash and being thrown out at the end
}

/** Pedro's: hops, finger snaps, hand rubbing, and the beam that comes out of all that. */
export interface WarmupDef {
  kind: 'warmup';
  name: string;
  kiCost: number;
  // cutscene, on Pedro (nobody can touch him until the window); he hops through all of it
  hopTime: number;      // seconds per hop
  looseHops: number;    // arms loose
  snapHops: number;     // one snap of the fingers per hop
  rubHops: number;      // rubbing his hands, the ball starting to glow between them
  openTime: number;     // seconds with his arms open round the ball
  // back in the fight
  window: number;       // the opponent's chance to hit him (COUNTER) before it fires, or to get ready to dash
  damage: number;
  beam: Omit<BeamDef, 'kind' | 'name' | 'kiCost' | 'chargeTime' | 'damage'>;
}

/** Maurício's: on with the beret, and the middle of the ring burns. Hurts whoever is in it, himself included. */
export interface FieldDef {
  kind: 'field';
  name: string;
  kiCost: number;
  // cutscene, on Maurício (nothing can stop it)
  hatTime: number;      // seconds until the beret is on his head
  cutsceneTime: number; // …and until the cut back to the fight
  // back in the fight, both free to move
  warnTime: number;     // seconds it only shows where it will burn: time to get out
  burnTime: number;
  reach: number;        // how much of the way from the centre of the arena to its edge burns (1 = all of it)
  damage: number;       // per SECOND in there
  tickEvery: number;    // seconds between one bite and the next
}

/** Leo's: a round at his bar, and whoever empties the cup last gets hurt. Himself included. All of it is a cutscene. */
export interface ToastDef {
  kind: 'toast';
  name: string;
  kiCost: number;
  // on Leo (all times in seconds)
  fetchTime: number;    // ducking under the bar twice: shot glasses, then cups
  shotsTime: number;    // filling both shots
  beersTime: number;    // filling both cups
  // both at the bar
  toastTime: number;    // clinking and downing the shots
  readyTime: number;    // "preparar...": presses don't count yet
  presses: number;      // punch presses to empty the cup
  raceTime: number;     // nobody done by then: whoever drank more wins (the same = a draw, no damage)
  resultTime: number;
  damage: number;       // to the loser, back in the fight
  drunkFrom: number;    // from this round of the fight on, both come out of it drunk (never on juice)
  drunk: DrunkDef;
}

/** Drunk: slow, and the directions the wrong way round. Another round starts the time again. */
export interface DrunkDef {
  time: number;         // seconds (it waits during cutscenes)
  walk: number;         // × walking and flying speed
  attack: number;       // × speed of punches and kicks
}

/** João's: missiles thrown from the side door of a plane, and home by glider. All of it is a cutscene. */
export interface AirRaidDef {
  kind: 'airRaid';
  name: string;
  kiCost: number;
  // all times in seconds from the start
  doorAt: number;       // cut from the plane flying in to João at its door
  arenaAt: number;      // cut to the arena, where the missiles come down
  wideAt: number;       // cut to the plane over the arena, and the jump
  /** In order, all in one go: thrown before `arenaAt`, landing between it and `wideAt`. */
  missiles: readonly { throwAt: number; hitAt: number }[];
  jumpAt: number;
  landAt: number;       // feet on the floor: the fight goes on
  recovery: number;     // stuck afterwards
  spread: number;       // metres from the opponent the missiles land (the last one: right on them)
  landDist: number;     // metres from the opponent he comes down
  damage: number;       // all the missiles together, the same for each, wherever it lands
  motto: string;        // written on the glider (a long one takes two lines)
}

/** Zé Miguel's: a hand through his hair, and the opponent faints. All of it is a cutscene. */
export interface HairDef {
  kind: 'hair';
  name: string;
  kiCost: number;
  // on him (all times in seconds)
  messyTime: number;    // his hair falls over his eyes, and his hand goes up
  sweepTime: number;    // taking it back
  poseTime: number;     // enjoying the result
  // on the opponent
  swoonTime: number;
  fallTime: number;     // over backwards; the damage comes with the thud
  lieTime: number;      // out cold; after it the fight goes on, with them still on the floor
  damage: number;
}

export type SeasonId = 'summer' | 'autumn' | 'winter';

/** Zé Miguel's when he isn't at a wedding: he is so late for the family dinner that the opponent dies of old age. All of it is a cutscene. */
export interface LateDef {
  kind: 'late';
  name: string;
  kiCost: number;
  apart: readonly number[]; // metres between the two of them, a table in the middle: the first one there's room for
  // all times in seconds
  arriveTime: number;   // the opponent walking up to the table
  seasonTime: number;   // each season they wait
  seasons: readonly SeasonId[];
  strollTime: number;   // him coming in, in no hurry
  raiseTime: number;    // glasses up, until they clink
  cheersTime: number;   // …until the table vanishes
  fallTime: number;     // the opponent going over; the damage comes with the thud
  lieTime: number;      // after it the fight goes on, with them still on the floor
  damage: number;
}

/** Tiago's: a hoop comes down behind the opponent, and he dunks on them. All of it is a cutscene. */
export interface DunkDef {
  kind: 'dunk';
  name: string;
  kiCost: number;
  runUp: readonly number[]; // metres he runs to reach the opponent: the first one there's room for
  hoopBehind: number;   // metres from the opponent to the foot of the hoop
  landDist: number;     // metres from the opponent he comes down
  // all times in seconds
  bounceAt: number;     // the ball falls out of the sky and bounces, then up to his hand
  ballTime: number;     // …and until the cut to the opponent
  hoopFallTime: number;
  lookTime: number;     // the opponent wondering what it's for
  runTime: number;
  dribbles: number;     // bounces during the run
  flyTime: number;      // from take-off until the ball goes in
  ballDropTime: number; // from the rim to the opponent's head: the damage
  hangTime: number;     // swinging on the rim
  dropTime: number;     // letting go of it
  poseTime: number;     // after it the fight goes on, with the opponent still on the floor
  damage: number;
}

/** Tomás's: he lets in the last ball at table football and throws a tantrum. All of it is a cutscene. */
export interface SoreLoserDef {
  kind: 'soreLoser';
  name: string;
  kiCost: number;
  apart: readonly number[]; // metres between the two of them, the table in the middle: the first one there's room for
  // all times in seconds
  playTime: number;     // the four of them playing
  knocks: number;       // how often the ball is hit meanwhile (up to 7)
  aimTime: number;      // close up: the last ball, held under a player's foot
  ballTime: number;     // …and on its way into his goal
  goalHold: number;     // looking at the empty goal
  sadTime: number;      // his lip starts to wobble, while the others celebrate
  screamTime: number;   // the tantrum; the other three jump
  goneTime: number;     // from everyone vanishing until the cut to the opponent
  echoTime: number;     // …until the scream gets to them: the damage
  lieTime: number;      // after it the fight goes on, with them still on the floor
  damage: number;
}

/** Guga's: he drives into the arena, a friend gets in, and they run the opponent over. All of it is a cutscene. */
export interface RoadTripDef {
  kind: 'roadTrip';
  name: string;
  kiCost: number;
  mates: readonly string[]; // who gets in (a character's id): the first one who isn't in this fight
  runUp: readonly number[]; // metres from the opponent the car stops: the first one there's room for
  carLength: number;    // metres (the drawing: view/specials/car.ts)
  landDist: number;     // metres from the opponent he comes down
  // all times in seconds
  flyInTime: number;    // the car in the air, on its way into the arena
  brakeTime: number;
  boardTime: number;    // standing there while the friend gets in…
  doorOpenAt: number;   // …counted from when it stops (he walks up to it until then)
  sitAt: number;        // in his seat, with the door still open
  doorShutAt: number;
  revTime: number;      // the two of them, ready to go
  runTime: number;      // from there to the opponent
  hopTime: number;      // out through the roof and onto his feet
  poseTime: number;     // after it the fight goes on
  toss: number;         // m/s upwards the opponent is thrown (higher = longer in the air: the car has to get through underneath)
  damage: number;
}

/** Dinis's: a penalty so hard that the opponent, in goal, catches it and goes out through the net with it. All of it is a cutscene. */
export interface PenaltyDef {
  kind: 'penalty';
  name: string;
  kiCost: number;
  // metres, all in one straight line; `scales` shrinks them where there's no room (the first one that fits). The goal is always the same size
  scales: readonly number[];
  runUp: number;
  shotDist: number;     // from the ball to the opponent
  slideDist: number;    // from there to the goal line: how far they slide, plus the depth of the goal
  fallDist: number;     // from the net to where they fall
  goalWidth: number;
  goalDepth: number;
  endDist: number;      // from the goal line to where he ends up, celebrating
  // all times in seconds
  placeTime: number;    // putting the ball on the spot
  goalFallTime: number;
  lookTime: number;     // the opponent seeing the goal, and getting ready in it
  readyTime: number;    // the whistle, a deep breath
  runTime: number;
  flyTime: number;
  slideTime: number;    // holding the ball, pushed backwards
  netTime: number;      // the net stretching until it rips
  fallTime: number;     // …and until they hit the floor: the damage
  poseTime: number;     // after it the fight goes on, with the opponent still on the floor
  damage: number;
}

/** Márcia's: a picture of the opponent with her phone, but it comes out cut in half, and when she tries again the flash blows up. All of it is a cutscene. */
export interface PhotoDef {
  kind: 'photo';
  name: string;
  kiCost: number;
  apart: readonly number[]; // metres between the two of them: the first one there's room for
  // all times in seconds
  kneelTime: number;    // down on one knee (both times)
  aimTime: number;      // taking her time over the first picture
  snapHold: number;     // the flash, and a moment after it
  riseTime: number;     // back on her feet
  viewTime: number;     // how it came out, on the phone in her hands: half of them is missing
  callTime: number;     // calling the opponent back to pose
  aimAgainTime: number; // taking her time over the second one
  flashTime: number;    // …whose flash grows until it blows up: the damage
  dazeTime: number;     // the opponent on their feet, covered in soot and seeing stars
  fallTime: number;     // …and over they go
  lieTime: number;      // after it the fight goes on, with them still on the floor
  damage: number;
}

/** Rita's: she films a dance with the opponent, and its last step is knocking them over with her behind. All of it is a cutscene. */
export interface DanceDef {
  kind: 'dance';
  name: string;
  kiCost: number;
  apart: readonly number[]; // metres between the two of them, dancing: the first one there's room for
  knock: readonly number[]; // metres the opponent is thrown: the first one there's room for
  // all times in seconds
  placeTime: number;    // leaning the phone on the floor
  countTime: number;    // 3, 2, 1
  danceTime: number;    // the dance, which ends with one lap round each other (4.2 = as fast as in the video)
  bumpTime: number;     // its last step, until her hip hits: the damage
  fallTime: number;
  lieTime: number;      // after it the fight goes on, with them still on the floor
  damage: number;
}

/** Every kind of special there is: new ones join here. */
export type SpecialDef = BeamDef | PiuPiuDef | ArmchairDef | WarmupDef | FieldDef | ToastDef | AirRaidDef | HairDef | LateDef | DunkDef | SoreLoserDef | RoadTripDef | PenaltyDef | PhotoDef | DanceDef;

// three sizes of beam: quick ones are hard to avoid, heavy ones hurt but give you time to react
const STANDARD: Omit<BeamDef, 'name'> = {
  kind: 'beam', kiCost: 60, chargeTime: 0.6, fireTime: 0.7, recovery: 0.3, hits: 6, damage: 30, width: 0.6, speed: 30,
};
const QUICK: Omit<BeamDef, 'name'> = { ...STANDARD, chargeTime: 0.42, fireTime: 0.55, hits: 5, damage: 25, width: 0.42, speed: 36 };
const HEAVY: Omit<BeamDef, 'name'> = { ...STANDARD, chargeTime: 0.85, fireTime: 0.9, recovery: 0.4, hits: 8, damage: 37, width: 0.95, speed: 26 };

// João's, whatever his age: only what the glider says changes
const AIR_RAID: Omit<AirRaidDef, 'motto'> = {
  kind: 'airRaid', name: 'MISSEIS OU IMPOSTOS', kiCost: 100, doorAt: 1.7, arenaAt: 3.6, wideAt: 5.4,
  missiles: [{ throwAt: 2.1, hitAt: 4 }, { throwAt: 2.38, hitAt: 4.2 }, { throwAt: 2.66, hitAt: 4.4 }, { throwAt: 2.94, hitAt: 4.6 }, { throwAt: 3.22, hitAt: 4.8 }],
  jumpAt: 6.5, landAt: 9.7, recovery: 0.2, spread: 1.9, landDist: 3.2, damage: 35,
};

export const SPECIALS = {
  marcus:        { ...HEAVY,    name: 'POUNCE BEAM' },
  nandao:        { kind: 'piupiu', name: 'PIU-PIUS', kiCost: 100, openTime: 1.3, sendCount: 2, sendInterval: 0.4, sendHold: 0.65,
    count: 5, landDelay: 0.45, landInterval: 0.42, landHold: 0.4, window: 0.25, recovery: 0.6, pictureDamage: 2.5, damage: 37 },
  joao:          { ...AIR_RAID, motto: 'São 6 mesinhos e compensa' },
  joaoNovo:      { ...AIR_RAID, motto: 'Quem diria que daqui a uns aninhos estava pra estes lados' }, // Kid and Teen
  rita:          { kind: 'dance', name: 'BORA UM TIKTOK?', kiCost: 60, apart: [0.92], knock: [0.45, 0.3, 0.15],
    placeTime: 1.7, countTime: 0.9, danceTime: 4.2, bumpTime: 0.55, fallTime: 0.5, lieTime: 1, damage: 35 },
  dinis:         { kind: 'penalty', name: 'REMATE DE LEIXÕES', kiCost: 60, scales: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42],
    runUp: 1.7, shotDist: 3.3, slideDist: 2.3, fallDist: 1.6, goalWidth: 3.6, goalDepth: 0.9, endDist: 0.9,
    placeTime: 1.5, goalFallTime: 0.45, lookTime: 1.15, readyTime: 0.7, runTime: 0.75, flyTime: 0.32, slideTime: 1.3, netTime: 0.6, fallTime: 0.45, poseTime: 1.4, damage: 35 },
  zemiguel:      { kind: 'hair', name: 'CHARME FATAL', kiCost: 60, messyTime: 1.1, sweepTime: 1, poseTime: 1.1,
    swoonTime: 1.4, fallTime: 0.45, lieTime: 0.9, damage: 35 },
  zeAtrasado:    { kind: 'late', name: 'JÁ COMEÇOU?', kiCost: 60, apart: [4, 3.4, 2.8, 2.3], // every Zé Miguel but the wedding one
    arriveTime: 1.5, seasonTime: 1.4, seasons: ['summer', 'autumn', 'winter'], strollTime: 2.8, raiseTime: 0.55, cheersTime: 0.65, fallTime: 0.55, lieTime: 0.8, damage: 35 },
  pedro:         { kind: 'warmup', name: 'ONDA ALGARVIA', kiCost: 60, hopTime: 0.26, looseHops: 2, snapHops: 5, rubHops: 5, openTime: 0.6, window: 0.3, damage: 37,
    beam: { fireTime: 0.9, recovery: 0.4, hits: 8, width: 0.95, speed: 30 } },
  zeaugusto:     { kind: 'armchair', name: 'HORA DA SESTA', kiCost: 60, callTime: 0.5, dropTime: 0.8, followSpeed: 7.0, lockTime: 0.15, radius: 1, recovery: 0.8,
    impactHold: 0.7, strollSpeed: 2, lieTime: 0.8, sleepTime: 6, wakeTime: 0.8, snoreEvery: 1.5, crushDamage: 22, damage: 37 },
  natalia:       { ...STANDARD, name: 'DIAMANTE AZUL' },
  avomargarida:  { ...HEAVY,    name: 'RAIO DA AVÓ' },
  sara:          { ...STANDARD, name: 'LUZ DA SARA' },
  ricardo:       { ...STANDARD, name: 'FRIO NÓRDICO' },
  daniel:        { ...STANDARD, name: 'TEMPESTADE DE NEVE' },
  marcia:        { kind: 'photo', name: 'SÓ MAIS UMA!', kiCost: 60, apart: [3.6, 3.2, 2.8, 2.4, 2], kneelTime: 0.55, aimTime: 2.6, snapHold: 0.4, riseTime: 0.5,
    viewTime: 2, callTime: 2.3, aimAgainTime: 1.9, flashTime: 1.6, dazeTime: 1.5, fallTime: 0.4, lieTime: 0.8, damage: 35 },
  nala:          { ...QUICK,    name: 'SUPER LATIDO' },
  guga:          { kind: 'roadTrip', name: 'BOLEIA DO GUGA', kiCost: 60, mates: ['leo', 'joao'], runUp: [8, 7.2, 6.4, 5.7, 5, 4.4], carLength: 5.1, landDist: 1.7,
    flyInTime: 0.75, brakeTime: 0.5, boardTime: 3.1, doorOpenAt: 1.15, sitAt: 2.15, doorShutAt: 2.7, revTime: 1.3, runTime: 0.75, hopTime: 0.95, poseTime: 0.9, toss: 10.5, damage: 35 },
  leo:           { kind: 'toast', name: 'PENÁLTI ARGENTINO', kiCost: 20, fetchTime: 2.2, shotsTime: 1.4, beersTime: 1.8, toastTime: 2.2, readyTime: 1.2,
    presses: 28, raceTime: 8, resultTime: 1.6, damage: 20, drunkFrom: 3, drunk: { time: 15, walk: 0.45, attack: 0.55 } },
  filipa:        { ...QUICK,    name: 'VENTO DO PINHAL' },
  anaribeiro:    { ...QUICK,    name: 'VOLTA RÁPIDA 44' },
  daniela:       { ...STANDARD, name: 'BRILHO ROSA' },
  tiago:         { kind: 'dunk', name: 'AFUNDANÇO DE FOGO', kiCost: 60, runUp: [5.5, 4.7, 4, 3.3, 2.7], hoopBehind: 1.5, landDist: 1.5,
    bounceAt: 0.4, ballTime: 1.7, hoopFallTime: 0.45, lookTime: 0.85, runTime: 1.05, dribbles: 3, flyTime: 1.35, ballDropTime: 0.1,
    hangTime: 0.95, dropTime: 0.4, poseTime: 0.7, damage: 35 },
  vitoria:       { ...QUICK,    name: 'REMATE DE AMARANTE' },
  joaopedro:     { ...QUICK,    name: 'CINTURÃO VERMELHO' },
  julia:         { ...QUICK,    name: 'CORAÇÃO GIGANTE' },
  lauracerqueira:{ ...QUICK,    name: 'GOLO DE OURO' },
  pedrojorge:    { ...QUICK,    name: 'SPRINT FINAL' },
  carla:         { ...STANDARD, name: 'ESPÍRITO NATALÍCIO' },
  tomas:         { kind: 'soreLoser', name: 'MAU PERDER', kiCost: 60, apart: [4, 3.4, 2.8, 2.3], playTime: 2.5, knocks: 7, aimTime: 0.45, ballTime: 0.22, goalHold: 0.55,
    sadTime: 1.7, screamTime: 2.3, goneTime: 0.45, echoTime: 0.4, lieTime: 0.9, damage: 35 },
  zecerqueira:   { ...HEAVY,    name: 'COLETE REFLETOR' },
  alice:         { ...STANDARD, name: 'CHAMA ESCARLATE' },
  lola:          { ...STANDARD, name: 'PÔR DO SOL' },
  mauricio:      { kind: 'field', name: 'CENTRO INFLAMÁVEL', kiCost: 100, hatTime: 1.45, cutsceneTime: 2.7,
    warnTime: 1, burnTime: 10, reach: 0.9, damage: 12, tickEvery: 0.25 },
  antonio:       { ...STANDARD, name: 'ONDA ESMERALDA' },
  ruimacaes:     { ...HEAVY,    name: 'MAÇÃ ATÓMICA' },
  ruiamor:       { ...STANDARD, name: 'RAIO DO AMOR' },
  marco:         { ...HEAVY,    name: 'MARCO ZERO' },
  anacerqueira:  { ...STANDARD, name: 'RAIO DOURADO' },
  laura:         { ...HEAVY,    name: 'ONDA TURQUESA' },
  josealexandre: { ...HEAVY,    name: 'ALEXANDRE, O GRANDE' },
} satisfies Record<string, SpecialDef>;

export type SpecialId = keyof typeof SPECIALS;
