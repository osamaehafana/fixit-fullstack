import type {
  Job,
  JobStatusEvent,
  Review,
  TradeCategory,
  TradespersonProfile,
  User,
  CustomerProfile,
} from "@prisma/client";

type PublicUserInput = User & {
  customerProfile: CustomerProfile | null;
  tradespersonProfile: TradespersonProfile | null;
};

type PublicJobInput = Job & {
  customer: User;
  tradesperson: User | null;
  trade: TradeCategory;
  review: Review | null;
  events: JobStatusEvent[];
};

function normalizeRole(role: string) {
  return role.toLowerCase();
}

function normalizeStatus(status: string) {
  return status.toLowerCase();
}

export function toPublicUser(user: PublicUserInput) {
  return {
    id: user.id,
    role: normalizeRole(user.role),
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    city: user.city,
    locale: user.locale,
    createdAt: user.createdAt.toISOString(),
    customerProfile: user.customerProfile
      ? {
          address: user.customerProfile.address,
        }
      : null,
    tradespersonProfile: user.tradespersonProfile
      ? {
          tradeId: user.tradespersonProfile.tradeId,
          bio: user.tradespersonProfile.bio,
          yearsExperience: user.tradespersonProfile.yearsExperience,
          hourlyRate: user.tradespersonProfile.hourlyRate,
          isAvailable: user.tradespersonProfile.isAvailable,
          isVerified: user.tradespersonProfile.isVerified,
          verificationStatus: normalizeRole(user.tradespersonProfile.verificationStatus),
          serviceRadiusKm: user.tradespersonProfile.serviceRadiusKm,
          lat: user.tradespersonProfile.lat ? Number(user.tradespersonProfile.lat) : null,
          lng: user.tradespersonProfile.lng ? Number(user.tradespersonProfile.lng) : null,
        }
      : null,
  };
}

export function toPublicJob(job: PublicJobInput) {
  return {
    id: job.id,
    description: job.description,
    address: job.address,
    status: normalizeStatus(job.status),
    estimatedArrivalMinutes: job.estimatedArrivalMinutes,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    customer: {
      id: job.customer.id,
      fullName: job.customer.fullName,
      phone: job.customer.phone,
      city: job.customer.city,
    },
    tradesperson: job.tradesperson
      ? {
          id: job.tradesperson.id,
          fullName: job.tradesperson.fullName,
          phone: job.tradesperson.phone,
          city: job.tradesperson.city,
        }
      : null,
    trade: {
      id: job.trade.id,
      nameEn: job.trade.nameEn,
      nameAr: job.trade.nameAr,
    },
    review: job.review
      ? {
          id: job.review.id,
          rating: job.review.rating,
          comment: job.review.comment,
        }
      : null,
    events: job.events.map((event) => ({
      id: event.id,
      status: normalizeStatus(event.status),
      note: event.note,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}
