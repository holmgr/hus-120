// The site plan fixes the wall lines. The three-quarter and garden views
// constrain the roof outline, independently of the 2.70 m interior ceiling.
// Use a 20° pitch close to the joint eave and ridge fit from the
// three-quarter and straight-on studies. Heights remain estimates in m.
export const profile = Object.freeze({
  street: 11.785,
  garden: -0.865,
  ridge: 4.552,
  top: 5.5,
  slope: Math.tan(Math.PI / 9),
  left: -9.101,
  right: 9.0,
  wallTop: 2.86,
});
export const roofHeight = (z) => profile.top - profile.slope * Math.abs(z - profile.ridge);
export const roofRuns = [profile.garden, profile.street].map((eave, i) => {
  const sign = i === 0 ? -1 : 1,
    span = Math.abs(eave - profile.ridge);
  const tilt = sign * Math.atan(profile.slope);
  return { eave, sign, span, tilt, depth: span / Math.cos(tilt), height: roofHeight(eave) };
});
export const casing = Object.freeze({ sill: 0.59, head: 2.137, outer: 0.049, frame: 0.083, inset: 0.054 });

// The two fixed panes have narrower jambs than the opening sashes.
// Heights locate the edges of the glass, in metres above the room floor.
export function windowFrame(room) {
  const fixed = room === 'kitchen' || room === 'living';
  const width = fixed ? casing.frame - 0.019 : casing.frame;
  const bottom = casing.sill + 0.047 + width * 0.65,
    upper = casing.head - width;
  return { fixed, width, bottom, upper };
}
