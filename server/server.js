
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const Roll = require("./models/Roll");
const History = require("./models/History");

const app = express();

app.use(cors());
app.use(express.json());

const products = [
  { id: "MB-1001", sku: "AMT-001", name: "Automotive Masking Tape", width: "24 mm", initial: 120, length: 70 },
  { id: "MB-1002", sku: "DS-002", name: "Double Sided Adhesive Tape", width: "12 mm", initial: 85, length: 60 },
  { id: "MB-1003", sku: "SPT-003", name: "Surface Protection Tape", width: "48 mm", initial: 32, length: 60 },
  { id: "MB-1004", sku: "IFT-004", name: "Industrial Foam Tape", width: "18 mm", initial: 64, length: 60 }
];

app.get("/", (req, res) => {
  res.send("Motobond Industries API is running");
});

// Employee login
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;

  if (
    username === process.env.EMPLOYEE_USERNAME &&
    password === process.env.EMPLOYEE_PASSWORD
  ) {
    return res.json({
      success: true,
      message: "Login successful"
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
app.put("/api/rolls/:rollId/cut", async (req, res) => {
  try {
    const length = Number(req.body.length);

    const roll = await Roll.findOne({
      rollId: req.params.rollId,
      archived: { $ne: true }
    });

    if (!roll) {
      return res.status(404).json({ message: "Roll not found" });
    }

    if (
      !Number.isFinite(length) ||
      length <= 0 ||
      length > roll.remainingLength
    ) {
      return res.status(400).json({
        message: "Invalid cutting length"
      });
    }

    if (
      roll.status === "Damaged" ||
      roll.status === "Finished"
    ) {
      return res.status(400).json({
        message: "This roll cannot be cut"
      });
    }

    roll.remainingLength = Number(
      (roll.remainingLength - length).toFixed(2)
    );

    roll.status = roll.remainingLength <= 0
      ? "Finished"
      : roll.remainingLength <= 15
        ? "Low Stock"
        : "Available";

    await roll.save();

    await History.create({
      action: "Tape Cut",
      details: `${length} m cut from ${roll.rollId}`,
      rollId: roll.rollId
    });

    res.json(roll);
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

mongoose.connect(process.env.MONGO_URI)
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
  });
