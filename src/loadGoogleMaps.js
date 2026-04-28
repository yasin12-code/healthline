/**
 * Dynamically loads the Google Maps API script
 * Uses API key from environment variable
 */
export function loadGoogleMapsScript() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_KEY;
  
  if (!apiKey) {
    console.warn('Google Maps API key not found in environment variables');
    return;
  }

  // Check if script is already loaded
  if (window.google?.maps) {
    return;
  }

  const script = document.createElement('script');
  script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
  script.async = true;
  script.defer = true;
  document.head.appendChild(script);
}
