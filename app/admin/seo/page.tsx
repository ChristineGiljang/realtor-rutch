import { db as prisma } from "@/lib/db";
import { approveProposal, rejectProposal, revertProposal } from "./actions";

export const dynamic = "force-dynamic";

const FIELDS = [
  ["metaTitle", "Meta title"],
  ["metaDescription", "Meta description"],
  ["h1", "H1"],
  ["intro", "Intro"],
  ["faq", "FAQ"],
] as const;

const dateFmt = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});

function show(v: unknown) {
  if (v === undefined || v === null || v === "") return "—";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    return v.map((f: any) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n") || "—";
  }
  return JSON.stringify(v, null, 2);
}

function daysSince(d: Date) {
  return Math.floor((Date.now() - d.getTime()) / 86_400_000);
}

function nextCheck(days: number) {
  if (days < 3) return { label: "Check indexed on day 3", ready: false };
  if (days < 14) return { label: "Week-2 check on day 14", ready: false };
  if (days < 28) return { label: "Judge on day 28", ready: false };
  return { label: "Ready to judge", ready: true };
}

export default async function SeoAdminPage() {
  const [pending, done] = await Promise.all([
    prisma.seoProposal.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.seoProposal.findMany({
      where: { status: { in: ["approved", "replaced", "reverted"] } },
      orderBy: { publishedAt: "desc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-12 p-6">
      <h1 className="text-2xl font-semibold">SEO proposals</h1>

      {/* DONE LIST */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">
          Done ({done.filter((d) => d.status === "approved").length} live)
        </h2>
        {done.length === 0 ? (
          <p className="text-sm text-gray-500">Nothing approved yet.</p>
        ) : (
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left">
                <tr>
                  <th className="p-3">Page</th>
                  <th className="p-3">Keyword</th>
                  <th className="p-3">Published</th>
                  <th className="p-3">Days live</th>
                  <th className="p-3">Next step</th>
                  <th className="p-3">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {done.map((d) => {
                  const live = d.status === "approved" && d.publishedAt;
                  const days = live ? daysSince(d.publishedAt!) : null;
                  const check = days !== null ? nextCheck(days) : null;
                  return (
                    <tr
                      key={d.id}
                      className={`border-t ${d.status !== "approved" ? "text-gray-400" : ""}`}
                    >
                      <td className="p-3">
                        <a href={d.path} target="_blank" className="underline">
                          {d.path}
                        </a>
                      </td>
                      <td className="p-3">{d.primaryKeyword}</td>
                      <td className="p-3">
                        {d.publishedAt ? dateFmt.format(d.publishedAt) : "—"}
                      </td>
                      <td className="p-3">{days ?? "—"}</td>
                      <td className="p-3">
                        {check ? (
                          <span
                            className={
                              check.ready ? "font-semibold text-green-700" : ""
                            }
                          >
                            {check.label}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="p-3 capitalize">{d.status}</td>
                      <td className="p-3">
                        {d.status === "approved" && (
                          <form action={revertProposal}>
                            <input type="hidden" name="id" value={d.id} />
                            <button className="rounded border px-3 py-1 text-xs hover:bg-gray-50">
                              Revert
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-gray-500">
          Dates are Philippine time. Compare each page in Search Console using
          the publish date as the cutoff.
        </p>
      </section>

      {/* PENDING REVIEW */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">
          Pending review ({pending.length})
        </h2>
        {pending.length === 0 && (
          <p className="text-sm text-gray-500">No pending proposals.</p>
        )}
        <div className="space-y-8">
          {pending.map((p) => {
            const cur = p.current as any;
            const prop = p.proposed as any;
            return (
              <div key={p.id} className="rounded border p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{p.path}</div>
                    <div className="text-sm text-gray-500">
                      Keyword: {p.primaryKeyword} · Proposed{" "}
                      {dateFmt.format(p.createdAt)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <form action={rejectProposal}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="rounded border px-4 py-1.5 text-sm hover:bg-gray-50">
                        Reject
                      </button>
                    </form>
                    <form action={approveProposal}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="rounded bg-green-700 px-4 py-1.5 text-sm text-white hover:bg-green-800">
                        Approve and publish
                      </button>
                    </form>
                  </div>
                </div>

                <div className="grid grid-cols-[110px_1fr_1fr] gap-3 text-sm">
                  <div></div>
                  <div className="font-semibold">Current</div>
                  <div className="font-semibold">Proposed</div>
                  {FIELDS.map(([key, label]) => (
                    <div key={key} className="contents">
                      <div className="text-gray-500">{label}</div>
                      <div className="whitespace-pre-wrap rounded bg-gray-50 p-2">
                        {show(cur?.[key])}
                      </div>
                      <div className="whitespace-pre-wrap rounded bg-green-50 p-2">
                        {show(prop?.[key])}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
