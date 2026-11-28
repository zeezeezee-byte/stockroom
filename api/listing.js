module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const image = req.body.image;
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: 800,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
            { type: "text", text:
              "You write resale listings for clothing. Look at this photo and reply in exactly this format:\n" +
              "TITLE: (under 80 characters, keyword-rich, brand first if you can read it)\n" +
              "DESCRIPTION: (3 to 4 short sentences: item type, color, material, style, and any condition details you can actually see)\n" +
              "Do not guess the brand, size, or measurements unless they are visible. If something is unclear, leave it out." }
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
