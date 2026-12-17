import { beforeEach, expect, test, vi, type Mock } from "vitest";

const remove = vi.fn().mockResolvedValue({ error: null });
vi.mock("@/server/storage/client", () => ({
  BUCKETS: {},
  ensureBucket: vi.fn(),
  publicObjectUrl: vi.fn(),
  getStorageClient: () => ({ storage: { from: () => ({ remove }) } }),
}));
vi.mock("@/server/repositories/media-repository", () => ({
  mediaRepository: { stalePending: vi.fn(), delete: vi.fn(), list: vi.fn() },
}));

import { mediaRepository as repo } from "@/server/repositories/media-repository";
import { mediaService } from "./media-service";

const r = repo as unknown as Record<"stalePending" | "delete" | "list", Mock>;

beforeEach(() => vi.clearAllMocks());

// Cleanup must only ever touch the caller's own pending uploads, never another user's.
test("list cleans up only the caller's stale uploads", async () => {
  r.stalePending.mockResolvedValue([{ id: "m1", bucket: "public", storageKey: "k1" }]);
  r.list.mockResolvedValue([]);
  await mediaService.list("owner-1");
  expect(r.stalePending).toHaveBeenCalledWith("owner-1", expect.any(Date));
  expect(r.delete).toHaveBeenCalledWith("owner-1", "m1");
});
