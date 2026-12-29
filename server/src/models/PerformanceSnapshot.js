const mongoose = require('mongoose');

const contestHistoryEntrySchema = new mongoose.Schema(
  {
    platform: { type: String, enum: ['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual'], required: true },
    externalId: { type: String, required: true, trim: true, maxlength: 200 },
    name: { type: String, required: true, trim: true, maxlength: 300 },
    date: { type: Date, required: true },
    rank: { type: Number, default: null },
    oldRating: { type: Number, default: null },
    newRating: { type: Number, default: null },
    ratingChange: { type: Number, default: null },
    problemsAttempted: { type: Number, default: null },
    problemsSolved: { type: Number, default: null },
    score: { type: Number, default: null },
    source: { type: String, default: 'api', trim: true, maxlength: 60 },
  },
  { _id: false }
);

const problemHistoryEntrySchema = new mongoose.Schema(
  {
    platform: { type: String, enum: ['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual'], required: true },
    problemKey: { type: String, required: true, trim: true, maxlength: 240 },
    externalId: { type: String, required: true, trim: true, maxlength: 200 },
    name: { type: String, required: true, trim: true, maxlength: 300 },
    difficultyTier: { type: String, enum: ['Easy', 'Medium', 'Hard', 'Unknown'], default: 'Unknown' },
    rawDifficulty: { type: mongoose.Schema.Types.Mixed, default: null },
    topics: { type: [String], default: [] },
    solved: { type: Boolean, required: true },
    attempts: { type: Number, default: 1, min: 1 },
    verdicts: { type: [String], default: [] },
    timeTakenSec: { type: Number, default: null },
    contestExternalId: { type: String, default: null },
    timestamp: { type: Date, default: null },
    source: { type: String, default: 'api', trim: true, maxlength: 60 },
    aggregateCount: { type: Number, default: null },
  },
  { _id: false }
);

const performanceSnapshotSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    handles: {
      codeforces: { type: String, default: '' },
      leetcode: { type: String, default: '' },
      codechef: { type: String, default: '' },
    },
    contests: { type: [contestHistoryEntrySchema], default: [] },
    problems: { type: [problemHistoryEntrySchema], default: [] },
    topicAggregates: { type: mongoose.Schema.Types.Mixed, default: [] },
    platformStatus: { type: mongoose.Schema.Types.Mixed, default: {} },
    isSimulated: { type: Boolean, default: false },
    dataHash: { type: String, required: true },
    lastSyncedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PerformanceSnapshot', performanceSnapshotSchema);
