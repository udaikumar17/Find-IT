import mongoose from 'mongoose';

const verificationQuestionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    prompt: { type: String, required: true },
    topic: { type: String, default: 'detail' },
    expectedHint: { type: String, default: '' },
  },
  { _id: false }
);

const verificationAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    answer: { type: String, required: true, maxlength: 500 },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true,
    },
    claimantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    verificationQuestions: {
      type: [verificationQuestionSchema],
      default: [],
    },
    verificationAnswers: {
      type: [verificationAnswerSchema],
      default: [],
    },
    verificationResults: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    attemptCount: {
      type: Number,
      default: 0,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: [
        'pending_questions',
        'pending_review',
        'approved_pending_handover',
        'rejected',
        'recovered',
      ],
      default: 'pending_questions',
      index: true,
    },
    adminNotes: {
      type: String,
      default: '',
    },
    handoverCode: {
      type: String,
      default: '',
    },
    recoveredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

export const Claim = mongoose.model('Claim', claimSchema);
