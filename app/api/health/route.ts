export function GET() {
  // Liveness only: a shared dependency outage should not eject both ALB targets.
  return new Response("ok\n", { headers: { "Cache-Control": "no-store" } });
}
