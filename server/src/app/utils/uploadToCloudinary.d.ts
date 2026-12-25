declare const folders: {
    readonly category: "categories";
    readonly customerProfile: "customer-profiles";
    readonly operatorProfile: "operator-profiles";
    readonly waste: "waste";
    readonly collectionProof: "collection-proofs";
};
export type ImagePurpose = keyof typeof folders;
export interface UploadedImage {
    publicId: string;
    deliveryType: "upload" | "authenticated";
    url: string | null;
}
declare function uploadToCloudinary(buffer: Buffer, purpose: ImagePurpose): Promise<UploadedImage>;
export default uploadToCloudinary;
//# sourceMappingURL=uploadToCloudinary.d.ts.map