import { describe, expect, it } from "vitest";
import { extractPublicId } from "@/lib/cloudinary";

describe("extractPublicId", () => {
  it("extracts the public id with the version stripped", () => {
    expect(
      extractPublicId(
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1789900235/side_projects/test_hafa.png",
      ),
    ).toBe("side_projects/test_hafa");
  });

  it("extracts the public id without a version", () => {
    expect(
      extractPublicId(
        "https://res.cloudinary.com/ovrsv8lw/image/upload/side_projects/test_hafa.jpg",
      ),
    ).toBe("side_projects/test_hafa");
  });

  it("strips the extension from the final segment only", () => {
    expect(
      extractPublicId(
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/folder.with.dots/cover.png",
      ),
    ).toBe("folder.with.dots/cover");
  });

  it("returns null for a non-Cloudinary host", () => {
    expect(
      extractPublicId("https://example.com/avatars/ada.png"),
    ).toBeNull();
  });

  it("returns null for a malformed url", () => {
    expect(extractPublicId("not-a-url")).toBeNull();
  });

  it("returns null when there is no upload segment", () => {
    expect(
      extractPublicId("https://res.cloudinary.com/ovrsv8lw/image/fetch/abc.png"),
    ).toBeNull();
  });
});
