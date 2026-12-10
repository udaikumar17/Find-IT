import mongoose from 'mongoose';
import { ITEM_CATEGORIES } from '../config/campusLocations.js';

const foundItemSchema = new mongoose.Schema(
  {
    finderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
    foundLocation: {
      type: String,
      required: [true, 'Found location is required'],
      trim: true,
      maxlength: 150,
    },
    foundAt: {
      type: Date,
      required: [true, 'Found date and time are required'],
    },
    privateCharacteristics: {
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

foundItemSchema.index({ createdAt: -1 });
foundItemSchema.index({ category: 1, status: 1 });

export const FoundItem = mongoose.model('FoundItem', foundItemSchema);
