// Automated tests. run-tests.ps1 adds this file to a copy of the built page,
// so that exactly the delivered code is tested. Results go into <pre id="testResults">.

const testLines = [];
let failures = 0;

function check(name, condition, details = "") {
  if (!condition) failures++;
  testLines.push(`${condition ? "ok  " : "FAIL"} ${name}${condition ? "" : ` ${details}`}`);
}

function checkClose(name, actual, expected, tolerance = 1e-6) {
  check(name, Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    `actual ${actual}, expected ${expected}`);
}

// Simpson's rule, independent of the closed formulas in geometry.js.
// The substitution z = zTo * sin^2(t) removes the vertical tangents at the ends.
function integrateVolume(profile, zTo, steps = 20000) {
  const width = Math.PI / 2 / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const weight = i === 0 || i === steps ? 1 : i % 2 ? 4 : 2;
    const t = i * width;
    sum += weight * profile.radiusAt(zTo * Math.sin(t) ** 2) ** 2 * zTo * Math.sin(2 * t);
  }
  return Math.PI * sum * width / 3;
}

function testGeometry() {
  // Known solids
  const cylinder = SHAPES.straightCup.build({ height: 10, diameter: 8, rounding: 0 });
  checkClose("cylinder", cylinder.volumeTo(10), Math.PI * 16 * 10);
  const halfSphere = SHAPES.straightCup.build({ height: 5, diameter: 10, rounding: 5 });
  checkClose("half sphere", halfSphere.volumeTo(5), 2 / 3 * Math.PI * 125);
  const sphereZone = SHAPES.bulgyCup.build({ height: 8, topDiameter: 6, bottomDiameter: 6, maxDiameter: 10 });
  checkClose("sphere zone", sphereZone.volumeTo(8), Math.PI * 8 / 6 * (3 * 9 + 3 * 9 + 64));
  const noBulge = SHAPES.bulgyCup.build({ height: 10, topDiameter: 8, bottomDiameter: 8, maxDiameter: 8 });
  checkClose("bulgy cup without bulge", noBulge.volumeTo(10), Math.PI * 160);
  const cone = SHAPES.jug.build({ height: 20, bottomDiameter: 12, topDiameter: 9 });
  checkClose("truncated cone", cone.volumeTo(20), Math.PI * 20 / 12 * (144 + 108 + 81));

  // Closed formulas against numerical integration, at several fill heights
  const cases = [
    ["straightCup", { height: 10, diameter: 8, rounding: 2 }],
    ["straightCup", { height: 4, diameter: 12, rounding: 4 }],
    ["bulgyCup", { height: 9, topDiameter: 7, bottomDiameter: 6, maxDiameter: 9 }],
    ["bulgyCup", { height: 10, topDiameter: 9, bottomDiameter: 5, maxDiameter: 9 }],
    ["bulgyCup", { height: 10, topDiameter: 8, bottomDiameter: 8, maxDiameter: 8.01 }],
    ["jug", { height: 20, bottomDiameter: 12, topDiameter: 9 }],
    ["jug", { height: 15, bottomDiameter: 6, topDiameter: 14 }],
  ];
  for (const [shape, dims] of cases) {
    const name = `${shape} ${Object.values(dims).join("/")}`;
    const profile = SHAPES[shape].build(dims);
    check(`${name} is valid`, findError(shape, dims, 1, 11.5) === null);
    for (const part of [0.1, 0.5, 0.9, 1]) {
      const z = part * dims.height;
      checkClose(`${name} filled to ${part}`, profile.volumeTo(z), integrateVolume(profile, z), 1e-5);
    }
    if (shape === "bulgyCup") {
      checkClose(`${name} bottom radius`, profile.radiusAt(0), dims.bottomDiameter / 2);
      checkClose(`${name} top radius`, profile.radiusAt(dims.height), dims.topDiameter / 2);
      checkClose(`${name} widest radius`, profile.radiusAt(profile.widestHeight), dims.maxDiameter / 2);
    }
  }

  // Shrinkage
  checkClose("10 cm wet become 8.85 cm fired", 10 * firedFactor(11.5), 8.85);
  const volumes = firedVolumesDl("straightCup", { height: 10, diameter: 8, rounding: 0 }, 1, 11.5);
  checkClose("fired volume to brim", volumes.toBrim, Math.PI * 1.6 * 0.885 ** 3);
  checkClose("fired volume to fill line", volumes.toFillLine, Math.PI * 1.44 * 0.885 ** 3);
}

function testValidation() {
  const code = (shape, dims, fill = 1, shrinkage = 11.5) => findError(shape, dims, fill, shrinkage)?.code;
  const cup = { height: 10, diameter: 8, rounding: 2 };
  const bulgy = { height: 9, topDiameter: 7, bottomDiameter: 6, maxDiameter: 9 };
  const cases = [
    ["not a number", code("straightCup", { ...cup, height: NaN }), "notANumber"],
    ["zero height", code("straightCup", { ...cup, height: 0 }), "notPositive"],
    ["too large", code("straightCup", { ...cup, height: 101 }), "tooLarge"],
    ["rounding above radius", code("straightCup", { ...cup, rounding: 4.1 }), "roundingAboveRadius"],
    ["rounding above height", code("straightCup", { ...cup, height: 2, rounding: 3 }), "roundingAboveHeight"],
    ["max. diameter too small", code("bulgyCup", { ...bulgy, maxDiameter: 6.5 }), "maxDiameterTooSmall"],
    ["bulge too strong", code("bulgyCup", { ...bulgy, height: 4, maxDiameter: 20 }), "bulgeTooStrong"],
    ["fill line at floor", code("straightCup", cup, 10), "fillDistanceRange"],
    ["fill line above brim", code("straightCup", cup, -1), "fillDistanceRange"],
    ["shrinkage out of range", code("straightCup", cup, 1, 31), "shrinkageRange"],
  ];
  for (const [name, actual, expected] of cases) check(`validation: ${name}`, actual === expected, `got ${actual}`);

  check("format 9 cm fired", formatLength(9 * 0.885) === "7,97", formatLength(9 * 0.885));
  checkClose("parse comma", parseNumber("8,5"), 8.5);
  checkClose("parse point", parseNumber(" 8.5 "), 8.5);
  for (const text of ["", "abc", "1.000,5", "5cm"]) check(`reject "${text}"`, Number.isNaN(parseNumber(text)));
}

function testTargetVolume() {
  // All dimensions scaled
  for (const [name, shape] of Object.entries(SHAPES)) {
    for (const target of [0.5, 3, 25]) {
      const { dims } = scaleToVolume(name, shape.fields, 1, 11.5, target, Object.keys(shape.fields));
      const reached = firedVolumesDl(name, dims, 1, 11.5).toFillLine;
      // Rounding to 0.1 cm moves the volume by a few percent for small pots.
      checkClose(`target ${name} ${target} dl`, reached, target, target < 1 ? 0.05 : 0.03);
    }
  }
  for (let target = 0.5; target < 10; target += 0.37) {
    const cup = { height: 10, diameter: 8, rounding: 4 };
    const { dims } = scaleToVolume("straightCup", cup, 1, 11.5, target, Object.keys(cup));
    check(`full rounding stays valid at ${target.toFixed(2)} dl`, dims !== null);
  }

  // Every combination of scaled fields, with targets spread over the reachable range:
  // the result must be valid and close to the target, and fixed fields must not change.
  // The start values with 2 decimals show whether fixed fields get rounded.
  const starts = {
    straightCup: { height: 12.25, diameter: 8.15, rounding: 2.05 },
    bulgyCup: { height: 12.25, topDiameter: 7.15, bottomDiameter: 6.05, maxDiameter: 9.35 },
    jug: { height: 12.25, bottomDiameter: 11.95, topDiameter: 9.05 },
  };
  for (const [name, start] of Object.entries(starts)) {
    const allFields = Object.keys(start);
    for (let mask = 1; mask < 2 ** allFields.length; mask++) {
      const fields = allFields.filter((_, i) => mask & (2 ** i));
      const volumeOf = (dims) => firedVolumesDl(name, dims, 1, 11.5).toFillLine;
      const { range } = scaleToVolume(name, start, 1, 11.5, 5, fields);
      const problems = [];
      if (!(range.min <= volumeOf(start) && volumeOf(start) <= range.max)) problems.push("range");
      const upper = Math.min(range.max, 30);
      const lower = Math.max(range.min, 1);
      for (const part of [0.01, 0.2, 0.5, 0.8, 0.99]) {
        const target = lower + part * (upper - lower);
        const { dims } = scaleToVolume(name, start, 1, 11.5, target, fields);
        if (!dims) { problems.push(`${target}: no result`); continue; }
        if (findError(name, dims, 1, 11.5)) problems.push(`${target}: invalid`);
        if (allFields.some((f) => !fields.includes(f) && dims[f] !== start[f])) problems.push(`${target}: fixed field changed`);
        if (Math.abs(volumeOf(dims) / target - 1) > 0.06) problems.push(`${target}: reached ${volumeOf(dims)}`);
      }
      const outside = scaleToVolume(name, start, 1, 11.5, range.max * 1.01, fields);
      if (outside.dims) problems.push("result above the range");
      check(`scale ${name}: ${fields.join(", ")}`, problems.length === 0, problems.join("; "));
    }
  }
}
function testUserInterface() {
  const type = (id, text) => {
    byId(id).value = text;
    byId(id).dispatchEvent(new Event("input"));
  };
  const text = (id) => byId(id).textContent;
  const press = (shape) => document.querySelector(`[data-shape=${shape}]`).click();

  check("UI: brim volume of default cup", text("volumeBrim") === "3,35", text("volumeBrim"));
  check("UI: fired height", text("heightFired") === "gebrannt 8,85 cm", text("heightFired"));
  type("fillDistance", "0");
  check("UI: fill line at brim", text("volumeFillLine") === text("volumeBrim"));
  type("fillDistance", "1");

  type("height", "abc");
  check("UI: error is shown", text("error").startsWith("Höhe:") && text("volumeBrim") === "–");
  type("height", "10");
  check("UI: error is cleared", text("error") === "" && text("volumeBrim") === "3,35");

  type("shrinkage", "0");
  check("UI: no shrinkage", text("volumeBrim") === "4,83", text("volumeBrim"));
  type("shrinkage", "11,5");

  press("bulgyCup");
  check("UI: bulgy cup", text("volumeBrim") === "3,31", text("volumeBrim"));
  press("jug");
  check("UI: jug", text("volumeBrim") === "12,09", text("volumeBrim"));

  for (const shape of Object.keys(SHAPES)) {
    press(shape);
    type("targetVolume", "2,5");
    document.querySelector("#targetForm button").click();
    const reached = parseNumber(text("volumeFillLine"));
    check(`UI: target volume ${shape}`, Math.abs(reached - 2.5) < 0.08 && text("error") === "", `reached ${reached}`);
    const path = document.querySelector("#drawing .wet").getAttribute("d");
    check(`UI: drawing ${shape}`, path.length > 100 && !document.querySelector("#drawing").innerHTML.includes("NaN"));
  }
  // Height fixed at 12 cm, volume 5 dl
  for (const shape of Object.keys(SHAPES)) {
    press(shape);
    for (const [field, value] of Object.entries(SHAPES[shape].fields)) type(field, formatLength(value));
    type("height", "12");
    byId("heightScale").click();
    type("targetVolume", "5");
    document.querySelector("#targetForm button").click();
    const reached = parseNumber(text("volumeFillLine"));
    check(`UI: fixed height ${shape}`, byId("height").value === "12" && Math.abs(reached - 5) < 0.15,
      `height ${byId("height").value}, reached ${reached}`);
    press("jug");
    press(shape);
    check(`UI: selection is kept ${shape}`, !byId("heightScale").checked);
  }
  press("straightCup");
  byId("diameterScale").click();
  type("targetVolume", "50");
  document.querySelector("#targetForm button").click();
  check("UI: reachable range is shown", text("targetMessage").includes("Möglich sind"), text("targetMessage"));
  byId("roundingScale").click();
  document.querySelector("#targetForm button").click();
  check("UI: nothing selected", text("targetMessage") === TEXTS.errors.nothingToScale, text("targetMessage"));
}

try {
  testGeometry();
  testValidation();
  testTargetVolume();
  testUserInterface();
} catch (error) {
  failures++;
  testLines.push(`FAIL exception: ${error.stack}`);
}
const testOutput = document.createElement("pre");
testOutput.id = "testResults";
testOutput.textContent = [...testLines, `RESULT: ${testLines.length - failures} passed, ${failures} failed`].join("\n");
document.body.replaceChildren(testOutput);
