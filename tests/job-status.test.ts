import { JobStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { ensureTransition } from "../src/common/job-status.js";

describe("ensureTransition", () => {
  it("allows valid transitions", () => {
    expect(() => ensureTransition(JobStatus.REQUESTED, JobStatus.ACCEPTED)).not.toThrow();
    expect(() => ensureTransition(JobStatus.ACCEPTED, JobStatus.IN_PROGRESS)).not.toThrow();
    expect(() => ensureTransition(JobStatus.IN_PROGRESS, JobStatus.COMPLETED)).not.toThrow();
  });

  it("rejects invalid transitions", () => {
    expect(() => ensureTransition(JobStatus.REQUESTED, JobStatus.COMPLETED)).toThrow();
    expect(() => ensureTransition(JobStatus.COMPLETED, JobStatus.CANCELLED)).toThrow();
  });
});
