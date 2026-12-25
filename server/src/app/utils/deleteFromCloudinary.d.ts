import type { UploadedImage } from "./uploadToCloudinary.js";
type ImageReference = Pick<UploadedImage, "publicId" | "deliveryType">;
declare function deleteFromCloudinary(image: ImageReference): Promise<"deleted" | "not_found">;
export default deleteFromCloudinary;
//# sourceMappingURL=deleteFromCloudinary.d.ts.map