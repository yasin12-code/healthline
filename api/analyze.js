// This is a Serverless Function that will run on Vercel's backend.
// It is completely invisible to the browser.

export default async function handler(req, res) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { symptoms, mode } = req.body;
  const apiKey = process.env.GEMINI_API_KEY; // Pulled securely from Vercel Environment Variables

  if (!apiKey) {
    return res.status(500).json({ error: 'API key is missing on the server.' });
  }

  try {
    // 1. Build the prompt for the AI based on the PRD's Context Engineering requirements
    const prompt = `
      You are a medical triage assistant. The user is asking about a ${mode} (human or pet).
      Symptoms described: "${symptoms}"
      
      Respond STRICTLY in JSON format with exactly these keys:
      {
        "urgency": "low" | "medium" | "high",
        "explanation": "Brief explanation of what might be happening",
        "immediateAction": ["step 1", "step 2", "step 3"],
        "destination": "hospital" | "urgent_care" | "vet_clinic" | "emergency_vet" | null,
        "followUp": ["question 1", "question 2"]
      }
    `;

    // 2. Call the Gemini API securely
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          // response_mime_type: "application/json"
        }
      })
    });

    if (!response.ok) {
      throw new Error('Failed to reach Gemini API');
    }

    const data = await response.json();
    
    // 3. Extract the JSON response and send it back to the React frontend
    let aiText = data.candidates[0].content.parts[0].text;
    aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsedResult = JSON.parse(aiText);

    return res.status(200).json(parsedResult);
    
  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ error: 'Failed to process symptoms.' });
  }
}
