"use server";

import { revalidatePath } from "next/cache";
import { db as prisma } from "@/lib/db";

async function assertAdmin() {
  // Reuse the same admin check your other admin actions use.
  // Server actions can be called directly, so don't skip this.
}

const FIELDS = ["metaTitle", "metaDescription", "h1", "intro", "faq"] as const;

function pick(obj: any) {
  const out: Record<string, any> = {};
  for (const k of FIELDS) if (obj?.[k] !== undefined) out[k] = obj[k];
  return out;
}

export async function approveProposal(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id"));
  const p = await prisma.seoProposal.findUnique({ where: { id } });
  if (!p || p.status !== "pending") return;

  const data = pick(p.proposed);
  const now = new Date();

  await prisma.$transaction([
    prisma.seoPage.upsert({
      where: { path: p.path },
      update: { primaryKeyword: p.primaryKeyword, ...data },
      create: { path: p.path, primaryKeyword: p.primaryKeyword, ...data },
    }),
    prisma.seoProposal.updateMany({
      where: { path: p.path, status: "approved" },
      data: { status: "replaced" },
    }),
    prisma.seoProposal.update({
      where: { id },
      data: { status: "approved", reviewedAt: now, publishedAt: now },
    }),
  ]);

  revalidatePath(p.path);
  revalidatePath("/admin/seo");
}

export async function rejectProposal(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id"));
  await prisma.seoProposal.updateMany({
    where: { id, status: "pending" },
    data: { status: "rejected", reviewedAt: new Date() },
  });
  revalidatePath("/admin/seo");
}

export async function revertProposal(formData: FormData) {
  await assertAdmin();
  const id = String(formData.get("id"));
  const p = await prisma.seoProposal.findUnique({ where: { id } });
  if (!p || p.status !== "approved") return;

  await prisma.$transaction([
    prisma.seoPage.deleteMany({ where: { path: p.path } }),
    prisma.seoProposal.update({
      where: { id },
      data: { status: "reverted", revertedAt: new Date() },
    }),
  ]);

  revalidatePath(p.path);
  revalidatePath("/admin/seo");
}
