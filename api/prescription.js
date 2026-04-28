// Serverless Function for prescription analysis.
// Keeps the Gemini API key on the server.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { image, imageMimeType, text, type } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'API key is missing on the server.' });
  }

  try {
    const prompt = type === 'image'
      ? `Analyze this prescription image. Extract all medicines.
        For each medicine, provide a brief 'analysis' (what it is for and critical warnings).
        Respond STRICTLY in JSON format:
        {
          "medicines": [
            { "name": "string", "dose": "string", "freq": "string", "route": "string", "duration": "string", "times": ["HH:mm"], "analysis": "brief info" }
          ]
        }`
      : `Extract medicines from this text: "${text}". For each, add a brief 'analysis' (purpose/warnings). Respond in JSON format with a "medicines" array.`;

    const body = {
      contents: [{
        parts: type === 'image'
          ? [
              { text: prompt },
              { inline_data: { mime_type: imageMimeType || 'image/jpeg', data: image } }
            ]
          : [{ text: prompt }]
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

    if (!response.ok) {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      );
    }

    if (!response.ok) {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${apiKey}`,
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
    const parsedResult = JSON.parse(aiText);

    return res.status(200).json(parsedResult);
  } catch (error) {
    console.error('Prescription API Error:', error);
    return res.status(500).json({ error: 'Failed to analyze prescription.' });
  }
}