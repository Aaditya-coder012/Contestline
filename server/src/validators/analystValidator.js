const { z } = require('zod');

const handleStr = z.string().trim().max(80).regex(/^[a-zA-Z0-9._-]*$/, 'Invalid handle characters').optional();

const syncHistorySchema = z
  .object({
    codeforces: handleStr,
    leetcode: handleStr,
    codechef: handleStr,
    allowOfflineFallback: z.boolean().optional(),
  })
  .strict();

const importHistorySchema = z
  .object({
    format: z.enum(['json', 'csv']).default('json'),
    csv: z.string().max(400000).optional(),
    contests: z
      .array(
        z.object({
          platform: z.enum(['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual']).optional(),
          externalId: z.string().max(120).optional(),
          name: z.string().min(1).max(200),
          date: z.string().max(60).optional(),
          rank: z.number().nullable().optional(),
          oldRating: z.number().nullable().optional(),
          newRating: z.number().nullable().optional(),
          ratingChange: z.number().nullable().optional(),
          problemsAttempted: z.number().int().min(0).nullable().optional(),
          problemsSolved: z.number().int().min(0).nullable().optional(),
          score: z.number().nullable().optional(),
        })
      )
      .max(500)
      .optional(),
    problems: z
      .array(
        z.object({
          platform: z.enum(['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual']).optional(),
          externalId: z.string().max(120).optional(),
          name: z.string().min(1).max(200),
          difficulty: z.union([z.string(), z.number()]).optional(),
          topics: z.array(z.string().max(80)).max(20).optional(),
          solved: z.boolean(),
          attempts: z.number().int().min(1).max(200).optional(),
          verdicts: z.array(z.string().max(40)).max(20).optional(),
          timeTakenSec: z.number().min(0).nullable().optional(),
          contestExternalId: z.string().max(120).nullable().optional(),
          timestamp: z.string().max(60).optional(),
        })
      )
      .max(500)
      .optional(),
  })
  .strict();

const generateReportSchema = z
  .object({
    dailyMinutes: z.coerce.number().int().min(20).max(480).default(90),
    force: z.boolean().optional().default(false),
  })
  .strict();

const toggleTaskSchema = z
  .object({
    taskId: z.string().trim().min(1).max(40),
    completed: z.boolean(),
  })
  .strict();

const chatSchema = z
  .object({
    question: z.string().trim().min(2, 'Please enter a question').max(1200),
  })
  .strict();

const reportIdParamsSchema = z.object({
  reportId: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid report ID'),
});

module.exports = {
  syncHistorySchema,
  importHistorySchema,
  generateReportSchema,
  reportIdParamsSchema,
  toggleTaskSchema,
  chatSchema,
};
