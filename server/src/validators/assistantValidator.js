const { z } = require('zod');

const assistantChatSchema = z
  .object({
    message: z.string().trim().min(1, 'Please enter a message.').max(1500),
    pageContext: z
      .object({
        path: z.string().trim().max(120).optional().default('/'),
        section: z.string().trim().max(100).optional().default(''),
        selectedTopic: z.string().trim().max(80).optional().default(''),
      })
      .optional()
      .default({ path: '/', section: '', selectedTopic: '' }),
  })
  .strict();

module.exports = {
  assistantChatSchema,
};
