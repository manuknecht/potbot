// All German texts that are set by the program, and German number formatting.
// Fixed labels are in index.html.

const TEXTS = {
  shapes: {
    straightCup: "Gerade Tasse",
    bulgyCup: "Bauchige Tasse",
    jug: "Krug",
  },
  fields: {
    height: "Höhe",
    diameter: "Durchmesser",
    rounding: "Höhe der Bodenrundung",
    topDiameter: "Durchmesser oben",
    bottomDiameter: "Durchmesser unten",
    maxDiameter: "Max. Durchmesser (Bauch)",
    fillDistance: "Fülllinie unter dem Rand",
    shrinkage: "Schwindung",
    targetVolume: "Wunschvolumen",
  },
  errors: {
    notANumber: "Bitte eine Zahl eingeben.",
    notPositive: "Der Wert muss grösser als 0 sein.",
    tooLarge: `Der Wert darf höchstens ${MAX_DIMENSION} cm sein.`,
    fillDistanceRange: "Der Wert muss mindestens 0 und kleiner als die Höhe sein.",
    shrinkageRange: `Der Wert muss zwischen 0 und ${MAX_SHRINKAGE} % liegen.`,
    roundingAboveRadius: "Die Rundung darf höchstens der halbe Durchmesser sein.",
    roundingAboveHeight: "Die Rundung darf nicht höher als die Tasse sein.",
    maxDiameterTooSmall: "Der Wert darf nicht kleiner als der Durchmesser oben oder unten sein.",
    bulgeTooStrong: "Der Bauch ist zu stark für diese Höhe. Höhe vergrössern oder Bauch verkleinern.",
    nothingToScale: "Bitte mindestens ein Mass zum Anpassen auswählen.",
  },
  // The limits are rounded inwards, so that both shown values can be reached.
  targetImpossible: ({ min, max }) => "Dieses Volumen ist mit der Auswahl nicht erreichbar. Möglich sind "
    + `${formatVolume(Math.ceil(min * 100) / 100)} bis ${formatVolume(Math.floor(max * 100) / 100)} dl.`,
  fired: (value) => `gebrannt ${formatLength(value)} cm`,
  shrinkageNote: (value) => `Gebrannt, bei ${formatLength(value)} % Schwindung`,
  scaled: (value) => `Masse angepasst und gerundet: ${formatVolume(value)} dl bis zur Fülllinie.`,
};

// Up to 2 decimals (3 for very fine input values), without trailing zeros.
function formatLength(value, maxDecimals = 2) {
  const steps = 10 ** maxDecimals;
  // The tiny offset makes values such as 7.965 (stored as 7.96499...) round up.
  return String(Math.round(value * steps + 1e-6) / steps).replace(".", ",");
}

function formatVolume(value) {
  return value.toFixed(2).replace(".", ",");
}

// Accepts "8,5" and "8.5". Returns NaN for anything that is not a plain number.
function parseNumber(text) {
  const trimmed = text.trim();
  return /^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(trimmed) ? Number(trimmed.replace(",", ".")) : NaN;
}
