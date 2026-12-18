import { z } from 'zod';

/** What the app sends: the text exactly as it was said or typed. */
export const UnderstandItemsRequest = z.object({
  householdId: z.string().uuid(),
  text: z.string().trim().min(1).max(500),
  language: z.enum(['de', 'en']).default('de'),
});

export type UnderstandItemsRequest = z.infer<typeof UnderstandItemsRequest>;
