import { JobStatus } from "@prisma/client";
import { AppError } from "./errors.js";

const transitions: Record<JobStatus, JobStatus[]> = {
  REQUESTED: [JobStatus.ACCEPTED, JobStatus.CANCELLED],
  ACCEPTED: [JobStatus.IN_PROGRESS, JobStatus.CANCELLED],
  IN_PROGRESS: [JobStatus.COMPLETED],
  COMPLETED: [],
  CANCELLED: [],
};

export function ensureTransition(current: JobStatus, next: JobStatus) {
  if (!transitions[current].includes(next)) {
    throw new AppError(409, `Cannot move job from ${current} to ${next}`);
  }
}
