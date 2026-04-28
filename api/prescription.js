// Serverless Function for prescription analysis
// Runs on backend - API key is never exposed to browser

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { image, text, type } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'API key is missing on the server.' });
  }

  try {
    const prompt = `
      Analyze this prescription ${type === 'image' ? 'image' : 'text'}. Extract all medicines.
      For each medicine, provide a brief 'analysis' (what it is for and critical warnings).
      Respond STRICTLY in JSON format:
      {
        "medicines": [
          { "name": "string", "dose": "string", "freq": "string", "route": "string", "duration": "string", "times": ["HH:mm"], "analysis": "brief info" }
        ]
      }
    `;

    const body = {
      contents: [{
        parts: type === 'image'
          ? [
              { text: prompt },
              { inline_data: { mime_type: 'image/jpeg', data: image } }
            ]
          : [{ text: `${prompt}\n\nText to analyze: "${text}"` }]
      }],
      generationConfig: {}
    };

    let response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }
    );

    // Fallback to 1.5 Flash
    if (!response.ok) {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      );
    }

    // Fallback to Flash Latest
    if (!response.ok) {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      );
    }

    if (!response.ok) {
      throw new Error('Failed to reach Gemini API');
    }

    const data = await response.json();
    let aiText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!aiText) {
      throw new Error('No AI response');
    }

    aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(aiText);

    return res.status(200).json(result);
  } catch (error) {
    console.error('Prescription analysis error:', error);
    return res.status(500).json({ error: 'Failed to analyze prescription.' });
  }
}
