import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LostItem',
      required: true,
      index: true,
    },
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoundItem',
      required: true,
      index: true,
    },
    imageScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    descriptionScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    locationScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timeScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    overallScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      index: true,
    },
    confidenceTier: {
      type: String,
      enum: ['strong', 'possible', 'low'],
      required: true,
    },
    explanation: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'claimed', 'rejected', 'verified', 'recovered'],
      default: 'pending',
      index: true,
    },
    agentResults: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isSimulatedAI: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });

export const Match = mongoose.model('Match', matchSchema);
