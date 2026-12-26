// Retired Dec 25, 2026: Overpass servers turn away Supabase's shared cloud addresses (406/429),
// so the map looks place details up from the visitor's browser instead (see map3d.html, "place details").
Deno.serve(() => new Response('{"error":"retired"}', { status: 410, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "https://mylocalcircle.us" } }));
