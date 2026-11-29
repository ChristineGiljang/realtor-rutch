import { cache } from "react";
import { db as prisma } from "@/lib/db";

export const getSeoPage = cache(async (path: string) => {
  return prisma.seoPage.findUnique({ where: { path } });
});
