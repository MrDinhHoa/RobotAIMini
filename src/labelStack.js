const STEP = 24; // px between stacked labels

/** Moves a label up until it covers none of the placed ones. placed: [{ x, y, half }] */
export function stackLabel(placed, x, y, half) {
  let sy = y;
  for (let n = 0; n < placed.length; n++) {
    const q = placed[n];
    // Half a pixel of slack: q.y - (q.y - 24) can round to 23.999..., which would loop forever
    if (Math.abs(q.x - x) < q.half + half && Math.abs(q.y - sy) < STEP - 0.5) {
      sy = q.y - STEP;
      n = -1;
    }
  }
  return sy;
}
