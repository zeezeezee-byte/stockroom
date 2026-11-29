/* How many AI uses each person gets per day. Change this number anytime. */
const DAILY_LIMIT = 30;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  // Only logged-in users can use the AI
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Please log in first." });
  try {
    const u = await fetch(process.env.SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: process.env.SUPABASE_KEY, authorization: "Bearer " + token }
    });
    if (!u.ok) return res.status(401).json({ error: "Please log out and log in again." });
  } catch (e) {
    return res.status(500).json({ error: "Could not check your login." });
  }

  // Basic checks on what was sent
  const image = req.body && req.body.image;
  const mode = req.body && req.body.mode;
  if (typeof image !== "string" || image.length < 100 || image.length > 4000000) {
    return res.status(400).json({ error: "Please add a valid photo." });
  }
  if (mode && ["brand", "search"].indexOf(mode) < 0) {
    return res.status(400).json({ error: "Unknown request." });
  }

  // Daily limit per person
  try {
    const c = await fetch(process.env.SUPABASE_URL + "/rest/v1/rpc/use_ai", {
      method: "POST",
      headers: {
        apikey: process.env.SUPABASE_KEY,
        authorization: "Bearer " + token,
        "content-type": "application/json"
      },
      body: "{}"
    });
    if (!c.ok) return res.status(500).json({ error: "Could not check your daily limit." });
    const used = await c.json();
    if (typeof used !== "number") return res.status(500).json({ error: "Could not check your daily limit." });
    if (used > DAILY_LIMIT) {
      return res.status(429).json({ error: "You have used all " + DAILY_LIMIT + " AI uses for today. It resets tomorrow (UTC). You can still write listings by hand." });
    }
  } catch (e) {
    return res.status(500).json({ error: "Could not check your daily limit." });
  }

  try {
    const brand = String(req.body.brand || "").slice(0, 60).trim();
    const name = String(req.body.name || "").slice(0, 100).trim();

    let prompt;
    let maxTokens = 1000;

    if (mode === "brand") {
      maxTokens = 150;
      prompt =
        "Look at this clothing photo. Is a brand clearly visible, such as a logo, a printed name, or a readable tag? Reply in exactly this format:\n" +
        "BRAND: (the brand name, or Not visible)\n" +
        "REASON: (one short phrase on what you can see, like swoosh logo on chest)\n" +
        "Only name a brand you can actually see. Never guess from the style of the item.";
    } else if (mode === "search") {
      maxTokens = 300;
      const searchBrandLine = brand
        ? "The seller says the brand is: " + brand + ". Include it in every search line.\n"
        : "The seller did not give a brand. Only use a brand if it is clearly visible in the photo.\n";
      prompt =
        "A reseller wants to find similar pieces for sale online. " + searchBrandLine +
        "Look at this clothing photo and reply in exactly this format:\n" +
        "ITEM: (what the item is, 6 to 12 words)\n" +
        "BRAND: (the brand you can clearly see, or Not visible)\n" +
        "SEARCH1: (the most specific search words, 3 to 7 words)\n" +
        "SEARCH2: (broader search words, 2 to 4 words)\n" +
        "SEARCH3: (different wording a buyer might use)\n" +
        "Only name a brand you can actually see or that the seller gave. The search lines are plain words with no punctuation.";
    } else {
      const brandLine = brand
        ? "The seller has confirmed the brand is: " + brand + ". Use it in the titles and description.\n"
        : "The seller did not give a brand. Do not guess one unless it is clearly visible in the photo.\n";
      const nameLine = name
        ? "The seller says the item is: " + name + ". Use this name in the titles and description.\n"
        : "";
      prompt =
        "You write resale listings for clothing. " + brandLine + nameLine +
        "Look at this photo and reply in exactly this format, one item per line:\n" +
        "EBAY: (under 80 characters, keyword-heavy: brand, item, style, color, material)\n" +
        "DEPOP: (short and trendy, lead with the style or vibe, then the item)\n" +
        "GRAILED: (brand and item name first, plain and precise, no hashtags)\n" +
        "POSHMARK: (under 80 characters, brand, item, color, a selling point)\n" +
        "VINTED: (short and simple, brand and item type)\n" +
        "VESTIAIRE: (brand, item type, material, plain and factual, no hype)\n" +
        "DESCRIPTION: (3 to 4 short sentences: item type, color, material, style, and any condition details you can actually see)\n" +
        "TAGS: (6 style hashtags for Depop, separated by spaces)\n" +
        "Do not guess the size or measurements unless they are visible. If something is unclear, leave it out.";
    }

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: maxTokens,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
            { type: "text", text: prompt }
          ]
        }]
      })
    });
    const data = await r.json();
    if (!r.ok) return res.status(500).json({ error: (data.error && data.error.message) || "AI request failed" });
    const text = data.content.map(function (c) { return c.text || ""; }).join("");
    res.status(200).json({ text: text });
  } catch (e) {
    res.status(500).json({ error: "Something went wrong" });
  }
};
