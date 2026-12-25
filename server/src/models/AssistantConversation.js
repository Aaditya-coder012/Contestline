const mongoose = require('mongoose');

const assistantMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 5000 },
    pagePath: { type: String, default: '/', maxlength: 120 },
    modelUsed: { type: String, default: '', maxlength: 100 },
    isFallback: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const assistantConversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    messages: { type: [assistantMessageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AssistantConversation', assistantConversationSchema);
