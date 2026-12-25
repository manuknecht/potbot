// Geometry and volume calculation. No user interface code in this file.
//
// All lengths are inside dimensions of the wet clay in cm.
// All volumes are in cm^3 unless the name says "Dl" (1 dl = 100 cm^3).
//
// Every shape is a solid of revolution. build() returns a "profile":
//   height         inside height
//   radiusAt(z)    inside radius at height z above the floor
//   volumeTo(z)    volume when filled up to height z
//   widestHeight   (bulgy cup only) height of the widest point

const CM3_PER_DL = 100;
const MAX_DIMENSION = 100; // cm, protects against typing errors
const MAX_SHRINKAGE = 30; // percent

// Volume of a slice of a solid of revolution whose wall is a circular arc.
// The arc centre is centreRadius away from the axis, the arc has radius arcRadius,
// and u is the height measured from the arc centre:
//   r(u) = centreRadius + sqrt(arcRadius^2 - u^2)
//   V    = pi * integral of r(u)^2 du, from uFrom to uTo
function arcVolume(centreRadius, arcRadius, uFrom, uTo) {
  const antiderivative = (u) => {
    const halfWidth = Math.sqrt(Math.max(0, arcRadius ** 2 - u ** 2));
    const angle = Math.asin(Math.max(-1, Math.min(1, u / arcRadius)));
    return (centreRadius ** 2 + arcRadius ** 2) * u - u ** 3 / 3
      + centreRadius * (u * halfWidth + arcRadius ** 2 * angle);
  };
  return Math.PI * (antiderivative(uTo) - antiderivative(uFrom));
}

// Finds x with f(x) = 0 for an increasing function f, where f(low) <= 0.
function solveIncreasing(f, low) {
  let high = Math.max(1, 2 * low);
  while (f(high) < 0) high *= 2;
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2;
    if (f(middle) < 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function buildCone(height, bottomRadius, topRadius) {
  const radiusAt = (z) => bottomRadius + (topRadius - bottomRadius) * z / height;
  return {
    height,
    radiusAt,
    volumeTo: (z) => {
      const r = radiusAt(z);
      return Math.PI * z / 3 * (bottomRadius ** 2 + bottomRadius * r + r ** 2);
    },
  };
}

// Straight wall, with a quarter circle between floor and wall.
function buildStraightCup({ height, diameter, rounding }) {
  const radius = diameter / 2;
  if (rounding === 0) return buildCone(height, radius, radius);
  const centreRadius = radius - rounding;
  return {
    height,
    radiusAt: (z) => (z >= rounding
      ? radius
      : centreRadius + Math.sqrt(Math.max(0, rounding ** 2 - (rounding - z) ** 2))),
    volumeTo: (z) => {
      const roundedPart = arcVolume(centreRadius, rounding, -rounding, Math.min(z, rounding) - rounding);
      const straightPart = Math.PI * radius ** 2 * Math.max(0, z - rounding);
      return roundedPart + straightPart;
    },
  };
}

// Vertical distance on a circle between its widest point and the point
// that lies "inset" further inwards.
function arcRise(arcRadius, inset) {
  return Math.sqrt(Math.max(0, 2 * arcRadius * inset - inset ** 2));
}

// How far the bottom and top edges lie inside the widest point.
function bulgyInsets({ topDiameter, bottomDiameter, maxDiameter }) {
  return {
    bottomInset: (maxDiameter - bottomDiameter) / 2,
    topInset: (maxDiameter - topDiameter) / 2,
  };
}

// The wall is one circular arc through the bottom edge and the top edge,
// with the maximum diameter as its widest point. This defines the arc fully.
function buildBulgyCup(dims) {
  const { height, topDiameter, bottomDiameter, maxDiameter } = dims;
  const { bottomInset, topInset } = bulgyInsets(dims);

  // (Almost) no bulge: the arc radius would become infinite.
  if (Math.max(bottomInset, topInset) < 1e-4) {
    return { ...buildCone(height, bottomDiameter / 2, topDiameter / 2), widestHeight: height / 2 };
  }

  const arcRadius = solveIncreasing(
    (r) => arcRise(r, bottomInset) + arcRise(r, topInset) - height,
    Math.max(bottomInset, topInset),
  );
  const widestHeight = arcRise(arcRadius, bottomInset);
  const centreRadius = maxDiameter / 2 - arcRadius;
  return {
    height,
    widestHeight,
    radiusAt: (z) => centreRadius + Math.sqrt(Math.max(0, arcRadius ** 2 - (z - widestHeight) ** 2)),
    volumeTo: (z) => arcVolume(centreRadius, arcRadius, -widestHeight, z - widestHeight),
  };
}

// The available pottery objects.
//   fields   input fields with default values in cm, in display order
//   check    returns null, or { field, code } if the dimensions do not fit together
//   build    creates the profile (see top of file)
const SHAPES = {
  straightCup: {
    fields: { height: 10, diameter: 8, rounding: 2 },
    check: ({ height, diameter, rounding }) => {
      if (rounding > diameter / 2) return { field: "rounding", code: "roundingAboveRadius" };
      if (rounding > height) return { field: "rounding", code: "roundingAboveHeight" };
      return null;
    },
    build: buildStraightCup,
  },
  bulgyCup: {
    fields: { height: 9, topDiameter: 7, bottomDiameter: 6, maxDiameter: 9 },
    check: (dims) => {
      const { bottomInset, topInset } = bulgyInsets(dims);
      if (bottomInset < 0 || topInset < 0) return { field: "maxDiameter", code: "maxDiameterTooSmall" };
      // The arc must not curve back below the floor or above the rim.
      const smallestArc = Math.max(bottomInset, topInset);
      const smallestHeight = arcRise(smallestArc, bottomInset) + arcRise(smallestArc, topInset);
      if (smallestHeight > dims.height) return { field: "maxDiameter", code: "bulgeTooStrong" };
      return null;
    },
    build: buildBulgyCup,
  },
  jug: {
    fields: { height: 20, bottomDiameter: 12, topDiameter: 9 },
    check: () => null,
    build: ({ height, bottomDiameter, topDiameter }) =>
      buildCone(height, bottomDiameter / 2, topDiameter / 2),
  },
};

// Checks all inputs. Returns null if valid, otherwise { field, code }.
// Unreadable numbers are expected as NaN.
function findError(shapeName, dims, fillDistance, shrinkage) {
  for (const [field, value] of Object.entries(dims)) {
    if (Number.isNaN(value)) return { field, code: "notANumber" };
    // A rounding of 0 is a sharp edge and allowed.
    if (value < 0 || (value === 0 && field !== "rounding")) return { field, code: "notPositive" };
    if (value > MAX_DIMENSION) return { field, code: "tooLarge" };
  }
  if (Number.isNaN(fillDistance)) return { field: "fillDistance", code: "notANumber" };
  if (fillDistance < 0 || fillDistance >= dims.height) return { field: "fillDistance", code: "fillDistanceRange" };
  if (Number.isNaN(shrinkage)) return { field: "shrinkage", code: "notANumber" };
  if (shrinkage < 0 || shrinkage > MAX_SHRINKAGE) return { field: "shrinkage", code: "shrinkageRange" };
  return SHAPES[shapeName].check(dims);
}

// Length factor from wet to fired, e.g. 0.885 for a shrinkage of 11.5 %.
function firedFactor(shrinkage) {
  return 1 - shrinkage / 100;
}

// Fired volumes in dl, to the fill line and to the brim.
function firedVolumesDl(shapeName, dims, fillDistance, shrinkage) {
  const profile = SHAPES[shapeName].build(dims);
  const factor = firedFactor(shrinkage) ** 3 / CM3_PER_DL;
  return {
    toFillLine: profile.volumeTo(profile.height - fillDistance) * factor,
    toBrim: profile.volumeTo(profile.height) * factor,
  };
}

// Returns the value closest to "outside" for which test() still gives the same
// answer as for "inside". test() must change its answer once in between.
function findSwitch(test, inside, outside) {
  const answer = test(inside);
  for (let i = 0; i < 60; i++) {
    const middle = (inside + outside) / 2;
    if (test(middle) === answer) inside = middle;
    else outside = middle;
  }
  return inside;
}

// Rounds the given fields of scaled dimensions; the other fields stay unchanged.
// Tries 0.1 cm first, and finer steps only if the rounded dimensions are invalid.
// Returns null if nothing valid is found.
function roundToValid(scaled, original, fields, isValid) {
  const nearest = (value, field) =>
    // Rounded down, so that the rounding does not get larger than the cup radius.
    (field === "rounding" ? Math.floor(value + 1e-6) : Math.round(value));
  const towardsOriginal = (value, field) =>
    (scaled[field] < original[field] ? Math.ceil(value - 1e-6) : Math.floor(value + 1e-6));

  for (const steps of [10, 100, 1000]) {
    for (const round of [nearest, towardsOriginal]) {
      const rounded = { ...scaled };
      for (const field of fields) rounded[field] = round(scaled[field] * steps, field) / steps;
      if (isValid(rounded)) return rounded;
    }
  }
  return null;
}

// Scales the dimensions listed in fieldsToScale by a common factor, so that the
// fired volume up to the fill line matches targetDl. All other dimensions and the
// fill line distance stay unchanged. The given dimensions must be valid.
// Returns { dims, range }:
//   dims    the new dimensions, or null if the volume cannot be reached
//   range   { min, max } of the volumes in dl that can be reached
function scaleToVolume(shapeName, dims, fillDistance, shrinkage, targetDl, fieldsToScale) {
  const scaleBy = (scale) => {
    const scaled = { ...dims };
    for (const field of fieldsToScale) scaled[field] = dims[field] * scale;
    return scaled;
  };
  const isValid = (candidate) => findError(shapeName, candidate, fillDistance, shrinkage) === null;
  const isValidScale = (scale) => isValid(scaleBy(scale));
  const volumeAt = (scale) =>
    firedVolumesDl(shapeName, scaleBy(scale), fillDistance, shrinkage).toFillLine;

  // Smallest and largest valid scale, starting from the current dimensions (scale 1).
  const findLimit = (step) => {
    let scale = 1;
    while (scale > 0.001 && scale < 1000) {
      if (!isValidScale(scale * step)) return findSwitch(isValidScale, scale, scale * step);
      scale *= step;
    }
    return scale;
  };
  const smallest = findLimit(1 / 1.01);
  const largest = findLimit(1.01);

  // The volume does not always grow with the scale: a larger rounding, for example,
  // reduces it. So go through the whole range and look for every place where the
  // target volume is crossed. Use the one that changes the dimensions least.
  const SCAN_STEPS = 1000;
  const isBelowTarget = (scale) => volumeAt(scale) < targetDl;
  const range = { min: Infinity, max: -Infinity };
  let bestScale = null;
  let previousScale = null;
  for (let i = 0; i <= SCAN_STEPS; i++) {
    const scale = i === SCAN_STEPS ? largest : smallest * (largest / smallest) ** (i / SCAN_STEPS);
    const volume = volumeAt(scale);
    range.min = Math.min(range.min, volume);
    range.max = Math.max(range.max, volume);
    if (previousScale !== null && isBelowTarget(previousScale) !== isBelowTarget(scale)) {
      const solution = findSwitch(isBelowTarget, previousScale, scale);
      if (bestScale === null || Math.abs(Math.log(solution)) < Math.abs(Math.log(bestScale))) {
        bestScale = solution;
      }
    }
    previousScale = scale;
  }

  const newDims = bestScale === null
    ? null
    : roundToValid(scaleBy(bestScale), dims, fieldsToScale, isValid);
  return { dims: newDims, range };
}
