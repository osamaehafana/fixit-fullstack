import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const trades = [
  {
    id: "plumber",
    slug: "plumber",
    nameEn: "Plumber",
    nameAr: "سباك",
    description: "Pipes, fixtures, drainage, and urgent water-system repairs.",
    color: "#3b82f6",
  },
  {
    id: "electrician",
    slug: "electrician",
    nameEn: "Electrician",
    nameAr: "كهربائي",
    description: "Power issues, wiring, switches, outlets, and safety checks.",
    color: "#f59e0b",
  },
  {
    id: "carpenter",
    slug: "carpenter",
    nameEn: "Carpenter",
    nameAr: "نجار",
    description: "Doors, cabinetry, repairs, fittings, and woodwork.",
    color: "#92400e",
  },
  {
    id: "ac_technician",
    slug: "ac-technician",
    nameEn: "AC Technician",
    nameAr: "فني تكييف",
    description: "AC installation, maintenance, diagnostics, and repairs.",
    color: "#06b6d4",
  },
  {
    id: "tiler",
    slug: "tiler",
    nameEn: "Tiler",
    nameAr: "مبلط",
    description: "Floor and wall tiling, surface fixes, and refinishing.",
    color: "#10b981",
  },
  {
    id: "appliance_repair",
    slug: "appliance-repair",
    nameEn: "Appliance Repair",
    nameAr: "فني أجهزة منزلية",
    description: "Washing machines and home appliances troubleshooting and repair.",
    color: "#6366f1",
  },
];

async function main() {
  for (const trade of trades) {
    await prisma.tradeCategory.upsert({
      where: { id: trade.id },
      create: trade,
      update: trade,
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
