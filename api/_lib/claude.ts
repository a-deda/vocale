import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type * as z from 'zod/v4';
import { json } from './guard.js';

/** Instelbaar, zodat je zelf kunt kiezen voor een goedkoper model. */
const model = () => process.env.ANTHROPIC_MODEL?.trim() || 'claude-opus-5-6';

interface Ask<S extends z.ZodType> {
  system: string;
  prompt: string;
  schema: S;
  effort: 'low' | 'medium';
}

/**
 * Eén vraag, één antwoord in een vast formaat. Alles wat mis kan gaan wordt een
 * antwoord waar de app iets mee kan; die valt dan terug op de vaste oefenbank.
 */
export async function ask<S extends z.ZodType>(
  { system, prompt, schema, effort }: Ask<S>,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; response: Response }> {
  const fail = (error: string, status: number) => ({ ok: false as const, response: json({ error }, status) });
  try {
    const client = new Anthropic({ timeout: 55_000, maxRetries: 1 });
    const message = await client.beta.messages.parse({
      model: model(),
      max_tokens: 16_000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: prompt }],
      output_config: { effort, format: betaZodOutputFormat(schema) },
      // Weigert het model ten onrechte, dan probeert de API het zelf met een ander.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    if (message.stop_reason !== 'end_turn' || message.parsed_output == null) {
      console.error('AI-antwoord onbruikbaar:', message.stop_reason);
      return fail('no_answer', 502);
    }
    return { ok: true, data: message.parsed_output as z.infer<S> };
  } catch (error) {
    // Nooit de inhoud loggen: dat zijn iemands lessen.
    if (error instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic-sleutel geweigerd');
      return fail('not_configured', 503);
    }
    if (error instanceof Anthropic.RateLimitError) return fail('busy', 429);
    if (error instanceof Anthropic.APIConnectionError) return fail('unreachable', 502);
    if (error instanceof Anthropic.APIError) {
      console.error('Anthropic-fout', error.status);
      return fail('failed', 502);
    }
    console.error('AI-antwoord niet te lezen');
    return fail('no_answer', 502);
  }
}
