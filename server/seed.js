// Database seed script.
//
// This generates a realistic catalogue of 200+ adhesive-tape products and
// their individual physical rolls, matching the ACTUAL schema in
// server/models/Roll.js (rollId, productId, productName, sku, width,
// originalLength, remainingLength, status, vendor, purchaseRef,
// damageReason, archived). There is no separate Product model in this
// codebase — product metadata lives directly on each Roll document, the
// same way server.js's own hardcoded `products` array works.
//
// Usage:
//   cd server
//   npm run seed
//
// The script wipes the Roll and History collections first so it is safe
// to re-run for a reproducible demo (see DECISIONS.md §7).

require("dotenv").config();
const mongoose = require("mongoose");
const Roll = require("./models/Roll");
const History = require("./models/History");

// --- Deterministic pseudo-random generator (same seed = same data) ---
function createRng(seed) {
  let state = seed;
  return function next() {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

const rng = createRng(42);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const randomInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;

// --- Catalogue building blocks ---
const categories = [
  { code: "DSF", name: "Double-Sided Foam Tape" },
  { code: "VHB", name: "VHB Acrylic Tape" },
  { code: "PMT", name: "Paint Masking Tape" },
  { code: "ALF", name: "Aluminium Foil Tape" },
  { code: "RFT", name: "Reflective Tape" },
  { code: "PET", name: "PET Film Tape" },
  { code: "PIT", name: "Polyimide Tape" },
  { code: "WHT", name: "Wire Harness Tape" },
  { code: "CVT", name: "Cast Vinyl Tape" },
  { code: "CFW", name: "Carbon-Fibre Wrap Tape" },
  { code: "EMB", name: "Emblem Mounting Tape" },
  { code: "SPT", name: "Surface Protection Tape" },
  { code: "BST", name: "Butyl Sealing Tape" },
  { code: "SDT", name: "Sound Damping Tape" },
  { code: "ASQ", name: "Anti-Squeak Tape" },
  { code: "TFT", name: "Transfer Adhesive Tape" },
  { code: "AMT", name: "Automotive Masking Tape" },
  { code: "DST", name: "Double Sided Adhesive Tape" },
  { code: "IFT", name: "Industrial Foam Tape" },
  { code: "SLT", name: "Thread Sealant Tape" }
];

const widths = ["6 mm", "9 mm", "12 mm", "18 mm", "24 mm", "36 mm", "48 mm", "50 mm"];
const brands = ["Motobond", "MB-Pro", "MB-Industrial", "MB-Flex"];
const standardLengths = [25, 30, 50, 60, 100];
const vendors = [
  "Shree Adhesives Pvt Ltd",
  "Nationwide Tape Supplies",
  "Orbit Industrial Materials",
  "Vertex Polymers",
  "Horizon Converting Co",
  "Sterling Adhesive Solutions",
  "Prime Industrial Supply",
  "Everlock Materials"
];

/**
 * Builds the product catalogue: one entry per category x width combination,
 * capped so the total count stays comfortably above 200.
 */
function buildCatalogue() {
  const catalogue = [];
  let counter = 1;

  for (const category of categories) {
    // Each category gets a handful of width variants so the total product
    // count comfortably exceeds 200 (20 categories x ~11 widths = 220).
    for (let i = 0; i < 11; i++) {
      const width = widths[i % widths.length];
      const sku = `MB-${category.code}-${String(counter).padStart(3, "0")}`;

      catalogue.push({
        productId: `MB-${String(1000 + counter)}`,
        sku,
        name: `${category.name} ${width}`,
        width,
        brand: pick(brands),
        standardLength: pick(standardLengths)
      });

      counter++;
    }
  }

  return catalogue;
}

/**
 * Creates the rolls for one product: a mix of available, low-stock,
 * finished and (occasionally) damaged rolls so the dashboard and filters
 * have realistic data to show on first run.
 */
function buildRollsForProduct(product, rollSequenceStart) {
  const rollCount = randomInt(3, 6);
  const rolls = [];
  let sequence = rollSequenceStart;

  for (let i = 0; i < rollCount; i++) {
    const originalLength = product.standardLength;
    const outcome = rng();

    let remainingLength;
    let status;
    let damageReason = "";

    if (outcome < 0.08) {
      // Damaged roll — excluded from available totals.
      remainingLength = Number((originalLength * pick([0.3, 0.5, 0.7])).toFixed(2));
      status = "Damaged";
      damageReason = pick([
        "Water damage during storage",
        "Torn during handling",
        "Adhesive degraded",
        "Contaminated with dust"
      ]);
    } else if (outcome < 0.2) {
      // Finished roll.
      remainingLength = 0;
      status = "Finished";
    } else if (outcome < 0.4) {
      // Low stock roll (<= 15 m remaining, matching server.js's threshold).
      remainingLength = Number(randomInt(1, 15).toFixed(2));
      status = "Low Stock";
    } else {
      // Available roll with some tape already used.
      const used = Number((rng() * originalLength * 0.5).toFixed(2));
      remainingLength = Number((originalLength - used).toFixed(2));
      status = remainingLength <= 15 ? "Low Stock" : "Available";
    }

    rolls.push({
      rollId: `${product.sku}-R${String(sequence).padStart(3, "0")}`,
      productId: product.productId,
      productName: product.name,
      sku: product.sku,
      width: product.width,
      originalLength,
      remainingLength,
      status,
      vendor: pick(vendors),
      purchaseRef: `PO-${randomInt(10000, 99999)}`,
      damageReason,
      archived: false
    });

    sequence++;
  }

  return rolls;
}

async function seed() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error(
      "Missing MONGO_URI (or MONGODB_URI) environment variable. " +
      "Copy server/.env.example to server/.env and set your connection string."
    );
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB for seeding");

  await Roll.deleteMany({});
  await History.deleteMany({});
  console.log("Cleared existing rolls and history");

  const catalogue = buildCatalogue();
  console.log(`Generated ${catalogue.length} products`);

  const allRolls = [];
  let sequence = 1;

  for (const product of catalogue) {
    const rolls = buildRollsForProduct(product, sequence);
    allRolls.push(...rolls);
    sequence += rolls.length;
  }

  await Roll.insertMany(allRolls);
  console.log(`Inserted ${allRolls.length} rolls across ${catalogue.length} products`);

  const belowMinimum = allRolls.filter(r => r.status === "Low Stock").length;
  const damaged = allRolls.filter(r => r.status === "Damaged").length;
  console.log(`Low stock rolls: ${belowMinimum}`);
  console.log(`Damaged rolls: ${damaged}`);

  await History.create([
    { action: "Database Seeded", details: `${catalogue.length} products and ${allRolls.length} rolls generated` },
    { action: "Stock Added", details: "Initial receipt recorded for seeded inventory" }
  ]);

  console.log("Seed complete");
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(error => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
