const mongoose = require('mongoose');

const analystReportSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dataHash: { type: String, required: true },
    dailyMinutes: { type: Number, default: 90, min: 20, max: 480 },
    analyticsSummary: { type: mongoose.Schema.Types.Mixed, required: true },
    aiReport: { type: mongoose.Schema.Types.Mixed, required: true },
    modelUsed: { type: String, default: 'gemini-4-hydrogen', trim: true, maxlength: 100 },
    isFallback: { type: Boolean, default: false },
  },
  { timestamps: true }
);

analystReportSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('AnalystReport', analystReportSchema);
