/**
 * @jest-environment node
 */
import { describe, test, expect, beforeAll } from "@jest/globals";
import {
  sanitizeFilename,
  buildProgressPhotoPath,
  extractStoragePath,
} from "./progress-photos";

describe("progress-photos storage utilities", () => {
  beforeAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-1234567890";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-1234567890";
  });

  test("sanitizeFilename strips unsafe characters", () => {
    expect(sanitizeFilename("my photo (1).jpg")).toBe("my_photo__1_.jpg");
  });

  test("buildProgressPhotoPath includes userId and sanitized filename", () => {
    const path = buildProgressPhotoPath("user-abc", "my photo.jpg");
    expect(path).toMatch(/^user-abc\/\d+-my_photo\.jpg$/);
  });

  test("extractStoragePath returns path-only values unchanged", () => {
    expect(extractStoragePath("user-123/1234-photo.jpg")).toBe("user-123/1234-photo.jpg");
  });

  test("extractStoragePath handles legacy S3 URLs", () => {
    const url =
      "https://my-bucket.s3.ap-south-1.amazonaws.com/progress-photos/user-123/p1.jpg";
    expect(extractStoragePath(url)).toBe("user-123/p1.jpg");
  });

  test("extractStoragePath handles Supabase public URLs", () => {
    const url =
      "https://test.supabase.co/storage/v1/object/public/progress-photos/user-123/p1.jpg";
    expect(extractStoragePath(url)).toBe("user-123/p1.jpg");
  });
});
