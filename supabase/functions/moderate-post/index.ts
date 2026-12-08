const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { text } = await req.json();
    if (typeof text !== "string" || !text.trim()) {
      return new Response(JSON.stringify({ verdict: "ok" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resp = await fetch("https://text.pollinations.ai/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "qwen-coder",
        system: "You are a forum moderator classifier. Classify the user post text. Reply with ONLY one word, no punctuation, no explanations: ok, spam, ads or toxic.",
        messages: [{ role: "user", content: text.slice(0, 2000) }],
      }),
    });

    if (!resp.ok) {
      return new Response(JSON.stringify({ verdict: "error", code: resp.status }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const raw = await resp.text();
    const match = raw.toLowerCase().match(/\b(ok|spam|ads|toxic)\b/);
    const verdict = match ? match[1] : "error";

    return new Response(JSON.stringify({ verdict, raw: raw.slice(0, 100) }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (_err) {
    return new Response(JSON.stringify({ verdict: "error" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
