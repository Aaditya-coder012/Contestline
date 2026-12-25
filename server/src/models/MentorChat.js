const mongoose = require('mongoose');

const mentorMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 4000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const mentorChatSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    messages: { type: [mentorMessageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MentorChat', mentorChatSchema);
