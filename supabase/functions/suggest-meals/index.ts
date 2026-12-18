// suggest-meals: asks an AI for lunch ideas and puts them into the household's meal plan.
//
//   app ──POST {householdId, dates, preferences}──► here
//        1. check the request and the daily limit
//        2. collect recent meals, so the AI doesn't repeat itself
//        3. ask the configured AI provider (see ../_shared/ai/index.ts)
//        4. check and tidy the answer (suggestions.ts)
//        5. save each meal with save_meal(), which also updates the shopping list
//
// Runs as the logged-in user: Row Level Security and the membership checks in the
// database functions apply exactly as in the app.

import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildPrompt } from './prompt.ts';
import { createProvider } from '../_shared/ai/index.ts';
import { fakeMealAnswer } from './fake-meals.ts';
import { SuggestMealsRequest } from './request.ts';
import { InvalidSuggestionsError, MealSuggestion, parseSuggestions } from './suggestions.ts';

/** How far around the planned days we look for meals the AI should not repeat. */
const RECENT_DAYS_BEFORE = 21;
const RECENT_DAYS_AFTER = 14;

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return errorResponse(405, 'method-not-allowed');
    }

    const parsedRequest = SuggestMealsRequest.safeParse(await req.json().catch(() => null));
    if (!parsedRequest.success) {
      return errorResponse(400, 'invalid-request', parsedRequest.error.message);
    }
    const request = parsedRequest.data;

    const { data: isAllowed, error: limitError } = await ctx.supabase.rpc('register_ai_request', {
      target_household_id: request.householdId,
    });
    if (limitError) {
      return errorResponse(403, 'not-a-member');
    }
    if (!isAllowed) {
      return errorResponse(429, 'daily-limit-reached');
    }

    let suggestions: MealSuggestion[];
    try {
      const recentMealTitles = await loadRecentMealTitles(ctx.supabase, request);
      const answer = await createProvider(fakeMealAnswer).complete(buildPrompt(request, recentMealTitles));
      suggestions = parseSuggestions(answer, request.dates.length);
    } catch (error) {
      console.error('AI suggestion failed', error);
      const code = error instanceof InvalidSuggestionsError ? 'invalid-ai-answer' : 'ai-unavailable';
      return errorResponse(502, code);
    }

    const savedMeals = [];
    for (const [index, date] of request.dates.entries()) {
      const meal = suggestions[index];
      const { error } = await ctx.supabase.rpc('save_meal', {
        target_household_id: request.householdId,
        meal_date: date,
        title: meal.title,
        description: meal.description,
        ingredients: meal.ingredients,
        pantry_items: meal.pantryItems,
        source: 'ai',
      });
      if (error) {
        console.error('Saving a suggested meal failed', error);
        return errorResponse(500, 'save-failed');
      }
      savedMeals.push({ date, ...meal });
    }

    return Response.json({ meals: savedMeals });
  }),
};

/** Meals planned shortly before or after the requested days (but not on them). */
async function loadRecentMealTitles(
  supabase: SupabaseClient,
  request: SuggestMealsRequest,
): Promise<string[]> {
  const sortedDates = [...request.dates].sort();
  const { data, error } = await supabase
    .from('meals')
    .select('title, meal_date')
    .eq('household_id', request.householdId)
    .gte('meal_date', shiftDate(sortedDates[0], -RECENT_DAYS_BEFORE))
    .lte('meal_date', shiftDate(sortedDates[sortedDates.length - 1], RECENT_DAYS_AFTER));

  if (error) {
    throw error;
  }
  return (data as { title: string; meal_date: string }[])
    .filter((meal) => !request.dates.includes(meal.meal_date))
    .map((meal) => meal.title);
}

function shiftDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function errorResponse(status: number, code: string, details?: string): Response {
  return Response.json({ error: code, details }, { status });
}
