const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 8000 },
    suggestedActions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    proposedTasks: { type: [mongoose.Schema.Types.Mixed], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const copilotConversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Career Strategy Session',
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
    summary: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    pendingAction: {
      type: {
        actionType: { type: String, enum: ['create_learning_tasks'] },
        tasks: { type: [mongoose.Schema.Types.Mixed], default: [] },
        status: { type: String, enum: ['pending', 'confirmed', 'rejected'], default: 'pending' },
        createdAt: { type: Date, default: Date.now },
      },
      default: null,
    },
    usageStats: {
      totalMessages: { type: Number, default: 0 },
      lastModel: { type: String, default: null },
      lastUsedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

copilotConversationSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model('CopilotConversation', copilotConversationSchema);
