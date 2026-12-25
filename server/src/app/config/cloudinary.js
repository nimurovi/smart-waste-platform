import { v2 as cloudinary } from "cloudinary";
import "./index.js";
// Read Cloudinary environment variables
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
// Validate required credentials
if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Missing required Cloudinary environment variables");
}
// Configure Cloudinary
cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
});
export default cloudinary;
//# sourceMappingURL=cloudinary.js.map