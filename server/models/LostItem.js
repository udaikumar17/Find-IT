import mongoose from 'mongoose';
import { ITEM_CATEGORIES } from '../config/campusLocations.js';

const lostItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ITEM_CATEGORIES,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: 5,
      maxlength: 1200,
    },
    colour: {
      type: String,
      required: [true, 'Colour is required'],
      trim: true,
      maxlength: 60,
    },
    brand: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    imageUrl: {
      type: String,
      default: '',
    },
    imageHash: {
      type: String,
      default: '',
      index: true,
    },
    imageAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    lastSeenLocation: {
      type: String,
      required: [true, 'Last seen location is required'],
      trim: true,
      maxlength: 150,
    },
    lostAt: {
      type: Date,
      required: [true, 'Lost date and time are required'],
    },
    privateVerificationFacts: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    status: {
      type: String,
      enum: ['open', 'matched', 'claim_pending', 'recovered', 'closed', 'flagged'],
      default: 'open',
      index: true,
    },
    isFlagged: {
      type: Boolean,
      default: false,
    },
    flagReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

lostItemSchema.index({ createdAt: -1 });
lostItemSchema.index({ category: 1, status: 1 });

export const LostItem = mongoose.model('LostItem', lostItemSchema);
