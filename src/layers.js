/**
 * layers.js — pulls the three layers of the Ø48 robot apart while the wires stay soldered.
 * The gaps between layers stretch; everything inside a layer keeps its shape.
 */
import { BOARDS, COMPACT_DIMS } from './compactSpecs.js';

export const LAYERS = { base: 'Lớp đáy', deck: 'Lớp mạch', top: 'Lớp nóc' };
export const LIFT = { base: 0, deck: 75, top: 145 }; // mm when fully apart
export const MAX_LIFT = LIFT.top;

const TOP = new Set(['lcd', 'mic', 'spk', 'speaker', 'ant', 'antenna']);
/** Layer of a netlist part or of a model module. */
export function layerOf(part) {
  if (BOARDS[part] || part === 'deck') return 'deck';
  return TOP.has(part) ? 'top' : 'base';
}
export const liftOf = (part, k) => LIFT[layerOf(part)] * k;

// Free space between layers: [from, to] in y. Battery top 31 | deck 32-34, boards to 41.4 | speaker 49.5
const DECK_BOTTOM = COMPACT_DIMS.deckY - COMPACT_DIMS.deckT;
const GAPS = [[DECK_BOTTOM - 1, DECK_BOTTOM], [42, 49]];
// The display hangs in front of the deck, lower than the roof: its wires stretch where they leave the deck
const LCD_GAP = [32, 38]; // z
const ramp = (y, [a, b]) => Math.min(1, Math.max(0, (y - a) / (b - a)));

/** How far the point (y, z) of a wire between two parts moves up. */
export function wireLift(y, z, partA, partB, k) {
  const a = liftOf(partA, k);
  const b = liftOf(partB, k);
  const roof = Math.max(ramp(y, GAPS[1]), [partA, partB].includes('lcd') ? ramp(z, LCD_GAP) : 0);
  const field = k * (LIFT.deck * ramp(y, GAPS[0]) + (LIFT.top - LIFT.deck) * roof);
  // A wire never leaves the span between its own two layers, whatever detour it takes
  return Math.min(Math.max(a, b), Math.max(Math.min(a, b), field));
}
