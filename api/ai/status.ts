import { guard, json, refuse } from '../_lib/guard.js';

/** Vraagt of de AI voor deze gebruiker aan staat. Kost niets: er gaat geen vraag naar het model. */
export async function GET(request: Request): Promise<Response> {
  const refusal = await guard(request);
  return refusal ? refuse(refusal) : json({ ready: true });
}
