import { getCoordinatesFromPincode } from "./utils/geoService.js"; // adjust path if needed

(async () => {
  const pincode = "400709"; // 👈 Change this to any Indian pincode you want to test
  const coords = await getCoordinatesFromPincode(pincode);

  if (coords) {
    console.log(`✅ Coordinates for ${pincode}:`, coords);
  } else {
    console.log(`❌ No coordinates found for ${pincode}`);
  }
})();
