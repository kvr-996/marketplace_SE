// utils/geoService.js
const axios = require("axios");

// ✅ 1. Zippopotam (backup API)
async function getCoordinatesFromZipcode(zipcode) {
  try {
    if (!zipcode || zipcode.length < 5) {
      console.warn("⚠️ Invalid zipcode:", zipcode);
      return null;
    }

    const response = await axios.get(`https://api.zippopotam.us/in/${zipcode}`);

    if (!response.data || !Array.isArray(response.data.places)) {
      console.warn("⚠️ No places found in Zippopotam response for:", zipcode);
      return null;
    }

    const place = response.data.places[0];
    return {
      latitude: parseFloat(place.latitude),
      longitude: parseFloat(place.longitude),
    };
  } catch (err) {
    console.error("❌ Error fetching coordinates (Zippopotam):", err.message);
    return null;
  }
}

// ✅ 2. Nominatim (main API)
async function getCoordinatesFromPincode(pincode) {
  try {
    if (!pincode || pincode.length < 5) {
      console.warn("⚠️ Invalid pincode:", pincode);
      return null;
    }

    console.log("🌍 Fetching coordinates for:", pincode);

    const response = await axios.get(
      "https://nominatim.openstreetmap.org/search",
      {
        params: {
          postalcode: pincode,
          country: "India",
          format: "json",
        },
        headers: {
          "User-Agent": "HyperlocalMarketplace/1.0 (contact@yourapp.com)",
        },
      }
    );

    if (!Array.isArray(response.data) || response.data.length === 0) {
      console.warn("⚠️ No location found in Nominatim for:", pincode);
      return null;
    }

    const { lat, lon } = response.data[0];
    return { latitude: parseFloat(lat), longitude: parseFloat(lon) };
  } catch (err) {
    console.error("❌ Error fetching location (Nominatim):", err.message);
    return null;
  }
}

module.exports = {
  getCoordinatesFromZipcode,
  getCoordinatesFromPincode,
};
