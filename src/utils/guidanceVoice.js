const SPEECH_LANG = {
  en: 'en-US',
  ur: 'ur-PK',
  roman: 'en-PK',
}

const TRANSCRIBE_PROMPTS = {
  en: 'Transcribe this audio in English. Return only the transcript text, nothing else.',
  ur: 'Transcribe this audio in Urdu using Arabic/Nastaliq script (اردو). Return only the transcript text, nothing else.',
  roman: 'Transcribe this audio in Roman Urdu (Urdu written in Latin script). Return only the transcript text, nothing else.',
}

const TRANSCRIBE_MODELS = [
  'gemini-2.5-flash',
  'gemini-3-flash-preview',
]

export function isSpeechRecognitionSupported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

export function getSpeechRecognitionLang(language) {
  return SPEECH_LANG[language] || SPEECH_LANG.en
}

export function createSpeechRecognition(language, { onResult, onError, onEnd }) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SpeechRecognition) return null

  const recognition = new SpeechRecognition()
  recognition.lang = getSpeechRecognitionLang(language)
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.continuous = false

  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript?.trim()
    if (transcript) onResult(transcript)
  }
  recognition.onerror = (event) => onError?.(event.error || 'speech_error')
  recognition.onend = () => onEnd?.()

  return recognition
}

export function startAudioRecording() {
  return new Promise(async (resolve, reject) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      const recorder = new MediaRecorder(stream, { mimeType })
      const chunks = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      let stopResolve
      let stopReject
      const blobPromise = new Promise((res, rej) => {
        stopResolve = res
        stopReject = rej
      })

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        stopResolve(new Blob(chunks, { type: mimeType }))
      }

      recorder.onerror = () => {
        stream.getTracks().forEach((t) => t.stop())
        stopReject(new Error('recording_failed'))
      }

      recorder.start()

      resolve({
        recorder,
        stop: () => {
          if (recorder.state === 'recording') recorder.stop()
          return blobPromise
        },
      })
    } catch (err) {
      reject(err)
    }
  })
}

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const base64 = reader.result.split(',')[1]
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

export async function transcribeWithGemini(audioBlob, language, apiKey) {
  if (!apiKey) throw new Error('API key missing')

  const base64 = await blobToBase64(audioBlob)
  const mimeType = audioBlob.type || 'audio/webm'
  const prompt = TRANSCRIBE_PROMPTS[language] || TRANSCRIBE_PROMPTS.en

  let lastError = null

  for (const model of TRANSCRIBE_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64 } },
              ],
            }],
          }),
        }
      )

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        lastError = new Error(errorData.error?.message || `HTTP ${res.status}`)
        continue
      }

      const data = await res.json()
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      if (text) return text
      lastError = new Error('No transcript returned')
    } catch (err) {
      lastError = err
    }
  }

  throw lastError || new Error('Transcription failed')
}
