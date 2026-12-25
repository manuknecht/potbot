// Connects the input fields with the calculation and the drawing.

const byId = (id) => document.getElementById(id);

let currentShape = "straightCup";

// Input texts per shape, so that they are kept when switching between shapes.
const enteredTexts = {};
// Fields per shape that are changed when scaling to a desired volume.
const fieldsToScale = {};
for (const [name, shape] of Object.entries(SHAPES)) {
  fieldsToScale[name] = new Set(Object.keys(shape.fields));
  enteredTexts[name] = {};
  for (const [field, value] of Object.entries(shape.fields)) {
    enteredTexts[name][field] = formatLength(value);
  }
}

function createShapeButtons() {
  for (const name of Object.keys(SHAPES)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.shape = name;
    button.textContent = TEXTS.shapes[name];
    button.addEventListener("click", () => selectShape(name));
    byId("shapes").appendChild(button);
  }
}

function selectShape(name) {
  currentShape = name;
  for (const button of byId("shapes").children) {
    button.setAttribute("aria-pressed", button.dataset.shape === name);
  }
  createDimensionFields();
  createScaleCheckboxes();
  byId("targetMessage").textContent = "";
  update();
}

function createDimensionFields() {
  byId("dimensions").replaceChildren();
  for (const field of Object.keys(SHAPES[currentShape].fields)) {
    const row = byId("dimensionTemplate").content.firstElementChild.cloneNode(true);
    const input = row.querySelector("input");
    row.querySelector("label").textContent = TEXTS.fields[field];
    row.querySelector("label").htmlFor = field;
    row.querySelector(".fired-value").id = `${field}Fired`;
    input.id = field;
    input.value = enteredTexts[currentShape][field];
    input.addEventListener("input", () => {
      enteredTexts[currentShape][field] = input.value;
      byId("targetMessage").textContent = "";
      update();
    });
    byId("dimensions").appendChild(row);
  }
}

// One checkbox per dimension, to choose what is changed for a desired volume.
function createScaleCheckboxes() {
  const selected = fieldsToScale[currentShape];
  byId("scaleFields").replaceChildren();
  for (const field of Object.keys(SHAPES[currentShape].fields)) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `${field}Scale`;
    checkbox.checked = selected.has(field);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selected.add(field);
      else selected.delete(field);
      byId("targetMessage").textContent = "";
    });
    label.append(checkbox, TEXTS.fields[field]);
    byId("scaleFields").appendChild(label);
  }
}

function readInputs() {
  const dims = {};
  for (const field of Object.keys(SHAPES[currentShape].fields)) {
    dims[field] = parseNumber(enteredTexts[currentShape][field]);
  }
  return {
    dims,
    fillDistance: parseNumber(byId("fillDistance").value),
    shrinkage: parseNumber(byId("shrinkage").value),
  };
}

// Shows the error (or clears it, if error is null) and marks the field.
function showError(error) {
  for (const input of document.querySelectorAll("input")) {
    if (input.id !== "targetVolume") input.setAttribute("aria-invalid", input.id === error?.field);
  }
  byId("error").textContent = error ? `${TEXTS.fields[error.field]}: ${TEXTS.errors[error.code]}` : "";
  document.body.classList.toggle("has-error", error !== null);
}

// Recalculates and redraws everything from the current inputs.
function update() {
  const { dims, fillDistance, shrinkage } = readInputs();
  const error = findError(currentShape, dims, fillDistance, shrinkage);
  showError(error);

  const firedValues = document.querySelectorAll(".fired-value");
  if (error) {
    for (const element of firedValues) element.textContent = "";
    byId("volumeFillLine").textContent = "–";
    byId("volumeBrim").textContent = "–";
    byId("shrinkageNote").textContent = "";
    byId("drawing").replaceChildren();
    return;
  }

  for (const [field, value] of Object.entries({ ...dims, fillDistance })) {
    byId(`${field}Fired`).textContent = TEXTS.fired(value * firedFactor(shrinkage));
  }
  const volumes = firedVolumesDl(currentShape, dims, fillDistance, shrinkage);
  byId("volumeFillLine").textContent = formatVolume(volumes.toFillLine);
  byId("volumeBrim").textContent = formatVolume(volumes.toBrim);
  byId("shrinkageNote").textContent = TEXTS.shrinkageNote(shrinkage);
  drawPot(byId("drawing"), SHAPES[currentShape].build(dims), dims, fillDistance, shrinkage);
}

// Scales the dimensions to the desired volume.
function applyTargetVolume() {
  const { dims, fillDistance, shrinkage } = readInputs();
  if (findError(currentShape, dims, fillDistance, shrinkage)) return; // already shown

  const target = parseNumber(byId("targetVolume").value);
  const fields = [...fieldsToScale[currentShape]];
  let message = "";
  let scaled = null;
  if (Number.isNaN(target)) message = TEXTS.errors.notANumber;
  else if (target <= 0) message = TEXTS.errors.notPositive;
  else if (fields.length === 0) message = TEXTS.errors.nothingToScale;
  else {
    const result = scaleToVolume(currentShape, dims, fillDistance, shrinkage, target, fields);
    scaled = result.dims;
    if (!scaled) message = TEXTS.targetImpossible(result.range);
  }

  byId("targetVolume").setAttribute("aria-invalid", !scaled && fields.length > 0);
  if (!scaled) {
    byId("targetMessage").textContent = message;
    return;
  }
  for (const field of fields) {
    enteredTexts[currentShape][field] = formatLength(scaled[field], 3);
    byId(field).value = enteredTexts[currentShape][field];
  }
  update();
  const reached = firedVolumesDl(currentShape, scaled, fillDistance, shrinkage).toFillLine;
  byId("targetMessage").textContent = TEXTS.scaled(reached);
}

createShapeButtons();
for (const id of ["fillDistance", "shrinkage"]) {
  byId(id).addEventListener("input", () => {
    byId("targetMessage").textContent = "";
    update();
  });
}
byId("targetForm").addEventListener("submit", (event) => {
  event.preventDefault();
  applyTargetVolume();
});
selectShape(currentShape);
