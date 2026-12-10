import mongoose from 'mongoose';

const agentLogSchema = new mongoose.Schema(
  {
    workflowId: {
      type: String,
      default: '',
      index: true,
    },
    stage: {
      type: String,
      default: '',
    },
    agentName: {
      type: String,
      required: true,
      index: true,
    },
    task: {
      type: String,
      required: true,
    },
    inputReference: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    output: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['completed', 'simulated', 'failed'],
      default: 'completed',
    },
    isSimulatedAI: {
      type: Boolean,
      default: false,
    },
    executionTime: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  }
);

agentLogSchema.index({ createdAt: -1 });

export const AgentLog = mongoose.model('AgentLog', agentLogSchema);
