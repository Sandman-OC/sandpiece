// Cloudflare Pages runs this before every request to the published site; see
// src/gate/gate.ts for the password screen it puts in front of the app.
import { gate, type GateEnv } from '../src/gate/gate.ts';

interface PagesContext {
  request: Request;
  env: GateEnv;
  next: () => Promise<Response>;
}

export const onRequest = (context: PagesContext): Promise<Response> => gate(context.request, context.env, context.next);
