import assert from "node:assert/strict";
import { test } from "node:test";

// Enable live testing only when explicitly requested

const runLive =
  process.env.RUN_CLOUDINARY_TESTS === "1";

// Temporary 8x8 PNG image

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMwmFGAFTEMLQkAaopOAQ/vHiQAAAAASUVORK5CYII=",
  "base64"
);

// Define test cases

const cases = [
  {
    purpose: "category",
    folder: "categories",
    deliveryType: "upload",
  },
  {
    purpose: "collectionProof",
    folder: "collection-proofs",
    deliveryType: "authenticated",
  },
] as const;

// Run upload and deletion tests

for (const item of cases) {
  test(
    "Upload and delete " + item.purpose + " image",

    { skip: !runLive },

    async () => {
      // Import upload utility

      const { default: upload } = await import(
        "../src/app/utils/uploadToCloudinary.js"
      );

      // Import deletion utility

      const { default: remove } = await import(
        "../src/app/utils/deleteFromCloudinary.js"
      );

      // Upload temporary image

      const image = await upload(
        png,
        item.purpose
      );

      console.log(
        "Temporary image ID:",
        image.publicId
      );

      try {
        // Verify Cloudinary folder

        const prefix =
          "smart-waste/" + item.folder + "/";

        assert.ok(
          image.publicId.startsWith(prefix)
        );

        // Verify delivery type

        assert.equal(
          image.deliveryType,
          item.deliveryType
        );

        // Verify public and protected image URLs

        if (item.deliveryType === "upload") {
          assert.ok(
            image.url?.startsWith("https://")
          );
        } else {
          assert.equal(image.url, null);
        }
      } finally {
        // Delete the temporary uploaded image

        const result = await remove(image);

        // Verify deletion

        assert.equal(result, "deleted");
      }
    }
  );
}