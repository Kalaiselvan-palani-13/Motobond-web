
const mongoose = require("mongoose");

const rollSchema = new mongoose.Schema(
  {
    rollId: {
      type: String,
      required: true,
      unique: true
    },
    productId: {
      type: String,
      required: true
    },
    productName: {
      type: String,
      required: true
    },
    sku: String,
    width: String,
    originalLength: {
      type: Number,
      required: true
    },
    remainingLength: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: ["Available", "Low Stock", "Finished", "Damaged"],
      default: "Available"
    },
    vendor: {
      type: String,
      default: "Not specified"
    },
    purchaseRef: {
      type: String,
      default: "Not specified"
    },
    damageReason: {
      type: String,
      default: ""
    },
    archived: {
      type: Boolean,
      default: false
    },
    archivedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Roll", rollSchema);
