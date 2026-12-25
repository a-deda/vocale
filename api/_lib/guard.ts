/**
 * Wie mag de AI gebruiken?
 *
 * Iedereen kan een account aanmaken en deze code is openbaar. Zonder slot zou een
 * vreemde dus op jouw rekening oefeningen kunnen laten maken. Daarom staat de AI
 * dicht tot ALLOWED_EMAILS is ingevuld, en controleert elke aanroep het token bij
 * Supabase zelf in plaats van het alleen te lezen.
 */

export type Refusal = 'not_configured' | 'signed_out' | 'not_allowed';

const env = (name: string) => process.env[name]?.trim() ?? '';

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

const STATUS: Record<Refusal, number> = { not_configured: 503, signed_out: 401, not_allowed: 403 };

export const refuse = (reason: Refusal) => json({ error: reason }, STATUS[reason]);

export async function guard(request: Request): Promise<Refusal | null> {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const key = env('SUPABASE_PUBLISHABLE_KEY') || env('VITE_SUPABASE_PUBLISHABLE_KEY');
  const allowed = env('ALLOWED_EMAILS').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  if (!url || !key || allowed.length === 0 || !env('ANTHROPIC_API_KEY')) return 'not_configured';

  const header = request.headers.get('authorization') ?? '';
  if (!/^Bearer \S+$/.test(header)) return 'signed_out';

  let user: { email?: string; email_confirmed_at?: string | null };
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: key, authorization: header },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return 'signed_out';
    user = await res.json();
  } catch {
    return 'signed_out';
  }
  // Een adres dat nooit bevestigd is, bewijst niet dat het van jou is.
  if (!user.email || !user.email_confirmed_at) return 'not_allowed';
  return allowed.includes(user.email.toLowerCase()) ? null : 'not_allowed';
}

/** Lees de aanvraag als JSON-object, met een grens aan de grootte. */
export async function readBody(request: Request, maxChars = 20_000): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > maxChars) return null;
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Een tekstveld uit de aanvraag: bijgesneden, of leeg als het er niet is. */
export function textOf(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
