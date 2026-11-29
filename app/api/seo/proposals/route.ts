import { NextResponse } from "next/server";
import { db as prisma } from "@/lib/db";

const ALLOWED = ["metaTitle", "metaDescription", "h1", "intro", "faq"] as const;

export async function POST(req: Request) {
  const secret = process.env.SEO_PROPOSALS_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { path, primaryKeyword, current, proposed } = body ?? {};
  if (typeof path !== "string" || !path.startsWith("/")) {
    return NextResponse.json(
      { error: "path must start with /" },
      { status: 400 },
    );
  }
  if (typeof primaryKeyword !== "string" || !primaryKeyword.trim()) {
    return NextResponse.json(
      { error: "primaryKeyword required" },
      { status: 400 },
    );
  }
  if (!proposed || typeof proposed !== "object") {
    return NextResponse.json({ error: "proposed required" }, { status: 400 });
  }

  const clean: Record<string, unknown> = {};
  for (const key of ALLOWED) {
    if (proposed[key] !== undefined) clean[key] = proposed[key];
  }

  if (typeof clean.metaTitle === "string" && clean.metaTitle.length > 60) {
    return NextResponse.json(
      { error: "metaTitle over 60 chars" },
      { status: 422 },
    );
  }
  if (
    typeof clean.metaDescription === "string" &&
    clean.metaDescription.length > 160
  ) {
    return NextResponse.json(
      { error: "metaDescription over 160 chars" },
      { status: 422 },
    );
  }

  const [, created] = await prisma.$transaction([
    prisma.seoProposal.updateMany({
      where: { path, status: "pending" },
      data: { status: "superseded", reviewedAt: new Date() },
    }),
    prisma.seoProposal.create({
      data: {
        path,
        primaryKeyword: primaryKeyword.trim(),
        current: current ?? {},
        proposed: clean as any,
      },
    }),
  ]);

  return NextResponse.json({ ok: true, id: created.id });
}
