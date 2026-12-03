
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const Roll = require("./models/Roll");
const History = require("./models/History");
const { computeCut, hasMoreThanTwoDecimals, computeStatus } = require("./utils/rules");

// Log unexpected failures instead of letting the process crash silently
// or print a raw Node stack trace with no context. This is what was
// showing up as "lots of errors in the logs" during the demo — a bad
// request body or a dropped Mongo connection previously surfaced as an
// HTML error page or an unhandled rejection instead of a clean message.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
});

const app = express();

// If CLIENT_ORIGIN is set (production), only that origin is allowed.
// If it is not set (local development), all origins are allowed so the
// existing local workflow keeps working unchanged.
const allowedOrigin = process.env.CLIENT_ORIGIN;

app.use(
  cors(
    allowedOrigin
      ? { origin: allowedOrigin.split(",").map(o => o.trim()) }
      : undefined
  )
);
app.use(express.json());

// If the client sends malformed JSON, express.json() throws a SyntaxError
// that would otherwise fall through to Express's default HTML error page
// (a full stack trace dumped to the browser and to the server console).
// Catch it here and return a small, clean JSON error instead.
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Request body is not valid JSON" });
  }
  next(err);
});

const products = [
  { id: "MB-1001", sku: "AMT-001", name: "Automotive Masking Tape", width: "24 mm", initial: 120, length: 70 },
  { id: "MB-1002", sku: "DS-002", name: "Double Sided Adhesive Tape", width: "12 mm", initial: 85, length: 60 },
  { id: "MB-1003", sku: "SPT-003", name: "Surface Protection Tape", width: "48 mm", initial: 32, length: 60 },
  { id: "MB-1004", sku: "IFT-004", name: "Industrial Foam Tape", width: "18 mm", initial: 64, length: 60 }
];

app.get("/", (req, res) => {
  res.send("Motobond Industries API is running");
});

// JSON health check used by deployment platforms (e.g. Render) and by
// the client to detect whether the backend is awake.
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Role-aware login. Accepts an optional "role" field ("admin" or
// "employee", defaults to "employee") and checks the username/password
// against the credential pair configured for that role. This keeps the
// Admin Console and Employee Portal independently secured instead of
// sharing one credential pair.
app.post("/api/login", (req, res) => {
  const { username, password, role } = req.body;
  const normalizedRole = role === "admin" ? "admin" : "employee";

  // Real account first, demo account second
  const accounts = normalizedRole === "admin"
    ? [
        { u: process.env.ADMIN_USERNAME, p: process.env.ADMIN_PASSWORD },
        { u: process.env.DEMO_ADMIN_USERNAME, p: process.env.DEMO_ADMIN_PASSWORD }
      ]
    : [
        { u: process.env.EMPLOYEE_USERNAME, p: process.env.EMPLOYEE_PASSWORD },
        { u: process.env.DEMO_EMPLOYEE_USERNAME, p: process.env.DEMO_EMPLOYEE_PASSWORD }
      ];

  const isValid = accounts.some(
    (a) => a.u && a.p && username === a.u && password === a.p
  );

  if (isValid) {
    return res.json({
      success: true,
      message: "Login successful",
      role: normalizedRole
    });
  }

  return res.status(401).json({
    success: false,
    message: "Invalid username or password"
  });
});
// Load active inventory
app.get("/api/rolls", async (req, res) => {
  try {
    const rolls = await Roll.find({
      archived: { $ne: true }
    }).sort({ createdAt: -1 });

    res.json(rolls);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Load archived inventory
app.get("/api/rolls/archived", async (req, res) => {
  try {
    const rolls = await Roll.find({
      archived: true
    }).sort({ archivedAt: -1 });

    res.json(rolls);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Archive multiple rolls
app.post("/api/rolls/archive", async (req, res) => {
  try {
    const { rollIds } = req.body;

    if (!Array.isArray(rollIds) || rollIds.length === 0) {
      return res.status(400).json({
        message: "Select at least one roll to archive"
      });
    }

    const uniqueIds = [...new Set(
      rollIds.filter(id => typeof id === "string" && id.trim())
    )];

    if (uniqueIds.length !== rollIds.length) {
      return res.status(400).json({
        message: "Invalid roll selection"
      });
    }

    const result = await Roll.updateMany(
      {
        rollId: { $in: uniqueIds },
        archived: { $ne: true }
      },
      {
        $set: {
          archived: true,
          archivedAt: new Date()
        }
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({
        message: "No active rolls were found to archive"
      });
    }

    await History.create({
      action: "Stock Archived",
      details: `${result.modifiedCount} roll(s) moved to archived records`
    });

    res.json({
      success: true,
      message: `${result.modifiedCount} roll(s) archived successfully`,
      archivedCount: result.modifiedCount
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Restore multiple archived rolls
app.post("/api/rolls/restore", async (req, res) => {
  try {
    const { rollIds } = req.body;

    if (!Array.isArray(rollIds) || rollIds.length === 0) {
      return res.status(400).json({
        message: "Select at least one archived roll to restore"
      });
    }

    const uniqueIds = [...new Set(
      rollIds.filter(id => typeof id === "string" && id.trim())
    )];

    if (uniqueIds.length !== rollIds.length) {
      return res.status(400).json({
        message: "Invalid roll selection"
      });
    }

    const result = await Roll.updateMany(
      {
        rollId: { $in: uniqueIds },
        archived: true
      },
      {
        $set: {
          archived: false,
          archivedAt: null
        }
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({
        message: "No archived rolls were found to restore"
      });
    }

    await History.create({
      action: "Stock Restored",
      details: `${result.modifiedCount} roll(s) restored to active inventory`
    });

    return res.json({
      success: true,
      message: `${result.modifiedCount} roll(s) restored successfully`,
      restoredCount: result.modifiedCount
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});


// Permanently delete selected rolls
app.post("/api/rolls/delete", async (req, res) => {
  try {
    const { rollIds } = req.body;

    if (!Array.isArray(rollIds) || rollIds.length === 0) {
      return res.status(400).json({
        message: "Select at least one roll"
      });
    }

    const deletedRolls = await Roll.find({
      rollId: { $in: rollIds }
    });

    if (deletedRolls.length === 0) {
      return res.status(404).json({
        message: "No matching rolls found"
      });
    }

    await Roll.deleteMany({
      rollId: { $in: rollIds }
    });

    await History.create({
      action: "Stock Deleted",
      details: `${deletedRolls.length} roll(s) permanently deleted`,
      rollId: rollIds.join(", ")
    });

    return res.status(200).json({
      message: `${deletedRolls.length} roll(s) permanently deleted`
    });

  } catch (error) {
    console.error("Delete error:", error);

    return res.status(500).json({
      message: "Unable to delete rolls",
      error: error.message
    });
  }
});



  

// Add stock
app.post("/api/rolls/bulk", async (req, res) => {
  try {
    const { productId, quantity, length, vendor, purchaseRef } = req.body;
    const product = products.find(p => p.id === productId);

    if (
      !product ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 1 ||
      !Number.isFinite(Number(length)) ||
      Number(length) <= 0
    ) {
      return res.status(400).json({
        message: "Invalid stock details"
      });
    }

    if (hasMoreThanTwoDecimals(Number(length))) {
      return res.status(400).json({
        message: "Roll length cannot have more than 2 decimal places"
      });
    }

    const existing = await Roll.countDocuments({ productId });

    const newRolls = Array.from(
      { length: Number(quantity) },
      (_, i) => ({
        rollId: `${product.sku}-R${String(existing + i + 1).padStart(3, "0")}`,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        width: product.width,
        originalLength: Number(length),
        remainingLength: Number(length),
        status: "Available",
        vendor: vendor || "Not specified",
        purchaseRef: purchaseRef || "Not specified"
      })
    );

    const saved = await Roll.insertMany(newRolls);

    await History.create({
      action: "Stock Added",
      details: `${quantity} rolls of ${product.name} added`
    });

    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Cut tape
//
// The pre-check below (computeCut) exists only to return a clear,
// friendly error message. The actual safety guarantee against two
// employees cutting the same roll at the same time comes from the
// guarded, atomic findOneAndUpdate further down: MongoDB only applies
// the update if remainingLength is still >= length at write time, so
// a stale read can never push a roll below zero (DECISIONS.md §2).
app.put("/api/rolls/:rollId/cut", async (req, res) => {
  try {
    const length = Number(req.body.length);

    const existing = await Roll.findOne({
      rollId: req.params.rollId,
      archived: { $ne: true }
    });

    if (!existing) {
      return res.status(404).json({ message: "Roll not found" });
    }

    if (
      existing.status === "Damaged" ||
      existing.status === "Finished"
    ) {
      return res.status(400).json({
        message: "This roll cannot be cut"
      });
    }

    const precheck = computeCut({
      remainingLength: existing.remainingLength,
      cutLength: length
    });

    if (!precheck.ok) {
      return res.status(400).json({ message: precheck.message });
    }

    // Atomic guard: MongoDB only applies this update if remainingLength is
    // still >= length at write time. If another request already cut the
    // roll in between our pre-check and this write, the filter no longer
    // matches, findOneAndUpdate returns null, and we report a 409 instead
    // of silently producing a negative remaining length.
    const updated = await Roll.findOneAndUpdate(
      {
        rollId: req.params.rollId,
        archived: { $ne: true },
        remainingLength: { $gte: length }
      },
      { $inc: { remainingLength: -length } },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        message: "This roll changed since it was loaded \u2013 refresh and try again"
      });
    }

    updated.remainingLength = Number(updated.remainingLength.toFixed(2));
    updated.status = computeStatus({ remainingLength: updated.remainingLength });
    await updated.save();

    await History.create({
      action: "Tape Cut",
      details: `${length} m cut from ${updated.rollId}`,
      rollId: updated.rollId
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark roll as damaged
app.put("/api/rolls/:rollId/damage", async (req, res) => {
  try {
    const roll = await Roll.findOne({
      rollId: req.params.rollId,
      archived: { $ne: true }
    });

    if (!roll) {
      return res.status(404).json({ message: "Roll not found" });
    }

    roll.status = "Damaged";
    roll.damageReason = req.body.reason || "Not specified";

    await roll.save();

    await History.create({
      action: "Damaged Stock",
      details: `${roll.rollId} marked as damaged`,
      rollId: roll.rollId
    });

    res.json(roll);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Load stock history
app.get("/api/history", async (req, res) => {
  try {
    const history = await History.find().sort({ createdAt: -1 });
    res.json(history);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Catch-all for any route that doesn't match one of the routes above
// (e.g. a typo'd URL or an old client hitting a removed endpoint).
// Without this, Express returns an HTML "Cannot GET/POST ..." page,
// which is inconsistent with every other response the API returns.
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Final safety net: catches any error thrown or passed to next() inside a
// route handler that wasn't already caught by that handler's own try/catch.
// Must be defined last and must take 4 arguments for Express to treat it
// as an error handler. This stops an unexpected error from ever reaching
// the client as a raw HTML stack trace.
app.use((err, req, res, next) => {
  console.error("Unhandled request error:", err);
  res.status(500).json({ message: "Something went wrong on the server" });
});

// Add initial sample inventory only if database is empty
async function seedInventory() {
  const count = await Roll.countDocuments();

  if (count > 0) return;

  const initialRolls = products.flatMap(product =>
    Array.from({ length: product.initial }, (_, i) => ({
      rollId: `${product.sku}-R${String(i + 1).padStart(3, "0")}`,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      width: product.width,
      originalLength: product.length,
      remainingLength: product.length,
      status: "Available",
      vendor: "Motobond Warehouse",
      purchaseRef: "Initial Stock"
    }))
  );

  await Roll.insertMany(initialRolls);
  console.log("Initial inventory created successfully");
}

// Accept either MONGO_URI or MONGODB_URI so this works with both the
// variable name already used in this file and the name referenced in
// DEPLOYMENT.md.
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

if (!mongoUri) {
  console.error(
    "Missing MONGO_URI (or MONGODB_URI) environment variable. " +
    "Copy server/.env.example to server/.env and set your connection string."
  );
  process.exit(1);
}

// Log connection-state changes instead of letting Mongoose emit raw
// "error" events that Node prints as unhandled. A dropped connection
// (e.g. laptop sleep, Wi-Fi drop, Atlas pause) now shows one clear line
// instead of a wall of stack traces, and auto-reconnect is logged too.
mongoose.connection.on("error", (error) => {
  console.error("MongoDB connection error:", error.message);
});

mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected. Mongoose will try to reconnect automatically.");
});

mongoose.connection.on("reconnected", () => {
  console.log("MongoDB reconnected.");
});

mongoose.connect(mongoUri)
  .then(async () => {
    console.log("MongoDB connected successfully");

    await seedInventory();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(error => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
