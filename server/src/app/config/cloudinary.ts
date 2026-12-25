import { v2 as cloudinary } from "cloudinary";

import config from "./index.js";

// Configure Cloudinary using centralized configuration

cloudinary.config({
  ...config.cloudinary,
  secure: true,
});

export default cloudinary;