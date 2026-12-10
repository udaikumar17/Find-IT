import mongoose from 'mongoose';

const imageAnalysisCacheSchema = new mongoose.Schema(
  {
    imageHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    analysis: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    provider: {
      type: String,
      enum: ['gemini', 'simulated'],
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

export const ImageAnalysisCache = mongoose.model(
  'ImageAnalysisCache',
  imageAnalysisCacheSchema
);
