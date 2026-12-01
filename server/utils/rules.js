// Pure, dependency-free inventory business rules.
// No database or network calls here — this module can be unit tested
// in isolation (see server/test/rules.test.js) and is shared by the
// cutting and stock-receiving routes in server.js.

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function hasMoreThanTwoDecimals(value) {
  const str = String(value);
  const match = str.match(/\.(\d+)$/);
  return Boolean(match && match[1].length > 2);
}

/**
 * Validates and computes the result of cutting `cutLength` metres from a
 * roll that currently has `remainingLength` metres left.
 *
 * This is the "friendly pre-check" described in DECISIONS.md §2 — it
 * produces a clear error message for the UI. The actual safety guarantee
 * against concurrent over-cutting comes from the atomic, guarded
 * `findOneAndUpdate` in server.js, not from this function.
 */
function computeCut({ remainingLength, cutLength }) {
  if (!Number.isFinite(cutLength) || cutLength <= 0) {
    return { ok: false, message: "Cutting length must be greater than zero" };
  }

  if (hasMoreThanTwoDecimals(cutLength)) {
    return {
      ok: false,
      message: "Cutting length cannot have more than 2 decimal places"
    };
  }

  if (cutLength > remainingLength) {
    return {
      ok: false,
      message: `Cannot cut ${cutLength} m \u2013 only ${remainingLength} m is left on this roll`
    };
  }

  return { ok: true, remainingLength: round2(remainingLength - cutLength) };
}

/**
 * Derives a roll's display status from its remaining length and the
 * product's configured minimum stock threshold (defaults to 15 m to match
 * the existing behaviour in server.js).
 */
function computeStatus({ remainingLength, minimumStock = 15 }) {
  if (remainingLength <= 0) return "Finished";
  if (remainingLength <= minimumStock) return "Low Stock";
  return "Available";
}

module.exports = {
  round2,
  hasMoreThanTwoDecimals,
  computeCut,
  computeStatus
};
