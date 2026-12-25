// Draws the side view of a pot as SVG. The colours are defined in style.css.

const VIEW = { width: 640, height: 560, left: 110, right: 100, top: 60, bottom: 60 };
const PROFILE_STEPS = 200;

function addSvg(parent, tag, attributes, text) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  parent.appendChild(element);
  return element;
}

// Points [radius, height] along the wall, from the floor up to maxHeight.
// The points are closer together at both ends, where the wall can be strongly curved.
function wallPoints(profile, maxHeight) {
  return Array.from({ length: PROFILE_STEPS + 1 }, (_, i) => {
    const z = maxHeight * (1 - Math.cos(Math.PI * i / PROFILE_STEPS)) / 2;
    return [profile.radiusAt(z), z];
  });
}

function drawPot(svg, profile, dims, fillDistance, shrinkage) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${VIEW.width} ${VIEW.height}`);

  // Scale the pot to fit into the view.
  const wall = wallPoints(profile, profile.height);
  const maxRadius = Math.max(...wall.map(([radius]) => radius));
  const freeWidth = VIEW.width - VIEW.left - VIEW.right;
  const freeHeight = VIEW.height - VIEW.top - VIEW.bottom;
  const scale = Math.min(freeWidth / (2 * maxRadius), freeHeight / profile.height);
  const centreX = VIEW.left + freeWidth / 2;
  const floorY = VIEW.top + (freeHeight + profile.height * scale) / 2;
  const x = (radius) => centreX + radius * scale;
  const y = (z) => floorY - z * scale;

  // Outline from the top left, down along the floor, to the top right.
  const outline = (points, factor) => {
    const left = points.map(([r, z]) => [x(-r * factor), y(z * factor)]).reverse();
    const right = points.map(([r, z]) => [x(r * factor), y(z * factor)]);
    return "M" + [...left, ...right].map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L");
  };

  const fillHeight = profile.height - fillDistance;
  addSvg(svg, "path", { class: "inside", d: outline(wall, 1) + "Z" });
  addSvg(svg, "path", { class: "liquid", d: outline(wallPoints(profile, fillHeight), 1) + "Z" });
  addSvg(svg, "path", { class: "wet", d: outline(wall, 1) });
  addSvg(svg, "path", { class: "fired", d: outline(wall, firedFactor(shrinkage)) });
  const fillRadius = profile.radiusAt(fillHeight);
  addSvg(svg, "line", {
    class: "fill-line", x1: x(-fillRadius), x2: x(fillRadius), y1: y(fillHeight), y2: y(fillHeight),
  });

  // Dimension lines
  const line = (x1, y1, x2, y2, className) => addSvg(svg, "line", { class: className, x1, y1, x2, y2 });
  const label = (value) => `${formatLength(value, 3)} cm`;

  const horizontalDimension = (diameter, z, lineY) => {
    const [x1, x2] = [x(-diameter / 2), x(diameter / 2)];
    if (lineY !== y(z)) {
      line(x1, y(z), x1, lineY, "extension");
      line(x2, y(z), x2, lineY, "extension");
    }
    line(x1, lineY, x2, lineY, "dimension");
    line(x1, lineY - 5, x1, lineY + 5, "dimension");
    line(x2, lineY - 5, x2, lineY + 5, "dimension");
    const textY = lineY > floorY ? lineY + 18 : lineY - 7;
    addSvg(svg, "text", { class: "label", x: centreX, y: textY, "text-anchor": "middle" }, `Ø ${label(diameter)}`);
  };

  // side: -1 = left of the pot, 1 = right of the pot
  const verticalDimension = (value, zFrom, zTo, side) => {
    const lineX = x(side * maxRadius) + side * 28;
    for (const z of [zFrom, zTo]) {
      line(x(side * profile.radiusAt(z)), y(z), lineX, y(z), "extension");
      line(lineX - 5, y(z), lineX + 5, y(z), "dimension");
    }
    line(lineX, y(zFrom), lineX, y(zTo), "dimension");
    addSvg(svg, "text", {
      class: "label",
      x: lineX + side * 9,
      y: y((zFrom + zTo) / 2) + 5,
      "text-anchor": side < 0 ? "end" : "start",
    }, label(value));
  };

  verticalDimension(dims.height, 0, dims.height, 1);
  if (fillDistance > 0) verticalDimension(fillDistance, fillHeight, dims.height, -1);
  if (dims.rounding > 0) verticalDimension(dims.rounding, 0, dims.rounding, -1);
  horizontalDimension(dims.topDiameter ?? dims.diameter, dims.height, y(dims.height) - 22);
  if (dims.bottomDiameter) horizontalDimension(dims.bottomDiameter, 0, floorY + 22);
  if (dims.maxDiameter) horizontalDimension(dims.maxDiameter, profile.widestHeight, y(profile.widestHeight));
}
