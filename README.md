# Healthline 🏥

Healthline is a modern, AI-powered health assistant designed to provide immediate medical guidance and tools for both **humans** and **pets**. Built as a Progressive Web App (PWA), it ensures that life-saving information is always accessible, even without an internet connection.

## ✨ Features

### 🤖 AI Symptom Guidance
- **Dual Modes**: Tailored medical triage for both humans and pets (cats/dogs).
- **Intelligent Triage**: Powered by Gemini AI to analyze symptoms and provide urgency levels (High, Medium, Low).
- **Actionable Advice**: Provides immediate steps to take and locates nearest medical facilities in emergencies.
- **Persistent History**: Securely stores your prompt history using Firebase Firestore and LocalStorage.

### 📄 Prescription Scanner
- **Smart Extraction**: Analyze prescription photos or text to extract medicine names, dosages, and frequencies.
- **Calendar Sync**: Automatically create medication reminders in your **Google Calendar**.
- **Review & Edit**: Full control to review and modify extracted schedules before syncing.

### 🚑 Offline First Aid
- **40+ Protocols**: Comprehensive emergency guides covering CPR, choking, poisoning, heatstroke, and more.
- **400+ Specific Steps**: Detailed, easy-to-follow instructions for critical situations.
- **Fully Offline**: Works without internet, ensuring you have guidance when it matters most.

### 🌓 Premium Experience
- **Progressive Web App (PWA)**: Installable on iOS, Android, and Desktop for a native-app feel.
- **Dark Mode**: Sleek, modern interface with full theme support.
- **Secure Auth**: Easy sign-in with Google via Firebase.

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite
- **Styling**: Vanilla CSS (Modern CSS variables, Glassmorphism)
- **Icons**: Lucide React
- **Backend/Auth**: Firebase (Authentication & Firestore)
- **APIs**: Gemini AI (Vertex AI/Google AI), Google Calendar API
- **Deployment**: Optimized for Vercel/Netlify

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- A Firebase project
- A Gemini API Key

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/healthline.git
   cd healthline
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory and add your keys:
   ```env
   VITE_FIREBASE_API_KEY="your-api-key"
   VITE_FIREBASE_AUTH_DOMAIN="your-auth-domain.firebaseapp.com"
   VITE_FIREBASE_PROJECT_ID="your-project-id"
   VITE_FIREBASE_STORAGE_BUCKET="your-project-id.appspot.com"
   VITE_FIREBASE_MESSAGING_SENDER_ID="123456789"
   VITE_FIREBASE_APP_ID="1:1234:web:abcd"
   VITE_GOOGLE_MAPS_KEY="your_public_google_maps_key_here"
   GEMINI_API_KEY="your_secret_gemini_api_key_here"
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```

## 📱 PWA Support
Healthline is a fully functional PWA. To install:
- **Chrome/Edge**: Click the "Install" icon in the address bar.
- **iOS Safari**: Tap "Share" -> "Add to Home Screen".

## 🚀 Full Deployment Guide (Step-by-Step)

### PHASE 1: Get Your API Keys
You need 3 sets of keys. Get them in this order:

#### 1. Firebase (Database + Google Sign-In)
**Where:** [Firebase Console](https://console.firebase.google.com)
1.  **Add Project**: Name it `healthline`.
2.  **Register Web App**: Click the `</>` icon, name it `healthline-web`.
3.  **Copy Config**: Save the 6 values (apiKey, authDomain, etc.).
4.  **Enable Auth**: Go to Build → Authentication → Sign-in method → Enable **Google**.
5.  **Enable Firestore**: Go to Build → Firestore Database → Create Database → **Start in test mode**.

#### 2. Gemini AI (For Symptom Analysis)
**Where:** [Google AI Studio](https://aistudio.google.com/app/apikey)
1.  Click **"Create API Key"**.
2.  Select your Firebase project.
3.  Copy the key (starts with `AIzaSy`).

#### 3. Google Maps (For Nearby Hospitals)
**Where:** [Google Cloud Console](https://console.cloud.google.com/apis/library/maps-backend.googleapis.com)
1.  Enable **"Maps JavaScript API"**.
2.  Go to Credentials → + Create Credentials → **API Key**.
3.  **Restrict the key**: Under "Application restrictions", select "HTTP referrers" and add your Vercel URL later.

---

### PHASE 2: Enable Google Calendar & Gmail APIs
These are required for prescription reminders and appointment scanning.

**Where:** [Google Cloud Library](https://console.cloud.google.com/apis/library)
1.  Enable **"Google Calendar API"**.
2.  Enable **"Gmail API"**.
3.  **OAuth Consent Screen**:
    - Go to APIs & Services → OAuth Consent Screen → **External**.
    - Add Scopes: `.../auth/calendar.events`, `.../auth/gmail.readonly`, `openid`, `email`, `profile`.
    - **Add Test Users**: Add your own Gmail address (Required while in "Testing" mode).

---

### PHASE 3: Local Setup & GitHub
1.  **Create `.env.local`**:
    ```env
    VITE_FIREBASE_API_KEY="..."
    VITE_FIREBASE_AUTH_DOMAIN="..."
    VITE_FIREBASE_PROJECT_ID="..."
    VITE_FIREBASE_STORAGE_BUCKET="..."
    VITE_FIREBASE_MESSAGING_SENDER_ID="..."
    VITE_FIREBASE_APP_ID="..."
    VITE_GOOGLE_MAPS_KEY="..."
    VITE_GEMINI_API_KEY="..."
    GEMINI_API_KEY="..."
    ```
2.  **Push to GitHub**:
    ```bash
    git init
    git add .
    git commit -m "Initial release"
    git branch -M main
    git remote add origin https://github.com/YOUR_USERNAME/healthline.git
    git push -u origin main
    ```

---

### PHASE 4: Deploy to Vercel
1.  Import your GitHub repo to [Vercel](https://vercel.com).
2.  In **Environment Variables**, add all 9 keys from your `.env.local`.
3.  Click **Deploy**.

---

### PHASE 5: Post-Deployment Config
1.  **Firebase Auth**: Add your Vercel URL to "Authorized domains" in Firebase.
2.  **Google Cloud**: Add your Vercel URL to the API key's "HTTP referrers".

---

## 📄 License
This project is licensed under the MIT License.

---
*Disclaimer: Healthline is an AI-powered assistant and does not replace professional medical advice.*
