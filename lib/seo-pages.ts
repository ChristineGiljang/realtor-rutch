import { cache } from "react";
import { db as prisma } from "@/lib/db";

// Returns the approved SEO text for a page path, or null when there is none.
// A database hiccup returns null too, so pages fall back to their default text
// instead of failing.
export const getSeoPage = cache(async (path: string) => {
  try {
    return await prisma.seoPage.findUnique({ where: { path } });
  } catch (error) {
    console.error("getSeoPage failed for", path, error);
    return null;
  }
});
