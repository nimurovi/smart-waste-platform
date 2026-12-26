import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, UsersRound } from "lucide-react";
import { privateEnvelope, AccessError } from "@/lib/access";
import { DirectoryActions } from "./directory-actions";
import { path, type Directory } from "./types";

type Params = Record<string, string | string[] | undefined>;
const messages = {
  created: "Operator created. Share the temporary password privately.",
  edited: "Contact details saved.",
  activated: "Operator activated. They can sign in again.",
  deactivated: "Operator deactivated. Collection records have been kept.",
  deleted: "Unused Operator deleted.",
};

export async function OperatorDirectory({ token, params }: { token: string; params: Params }) {
  const search = typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";
  const status = params.status === "active" || params.status === "inactive" ? params.status : "";
  const order =
    params.order === "az" || params.order === "za" || params.order === "oldest"
      ? params.order
      : "newest";
  const page =
    typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const note =
    typeof params.note === "string" && Object.hasOwn(messages, params.note)
      ? messages[params.note as keyof typeof messages]
      : "";
  const query = new URLSearchParams({
    limit: "8",
    page: String(page),
    sortBy: ["az", "za"].includes(order) ? "name" : "createdAt",
    sortOrder: ["az", "oldest"].includes(order) ? "asc" : "desc",
  });
  if (search) query.set("search", search);
  if (status) query.set("status", status);
  let result;
  try {
    result = await privateEnvelope<Directory>(path + "?" + query, token);
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError && error.status === 403) redirect("/access-denied");
    throw error;
  }
  const { all, active, operators } = result.data;
  const pages = Math.max(1, result.meta?.totalPages ?? 1);
  const link = (p: number) =>
    path + "?" + new URLSearchParams({ search, order, status, page: String(p) });
  if (page > pages) redirect(link(pages));
  return (
    <section className="directory">
      {note && (
        <p role="status" className="notice">
          {note}
        </p>
      )}
      <div className="team-banner">
        <div className="team-totals">
          <div>
            <span>
              <UsersRound size={18} />
              Total Operators
            </span>
            <b>{all}</b>
          </div>
          <div>
            <span>Active</span>
            <b>{active}</b>
          </div>
          <div>
            <span>Inactive</span>
            <b>{all - active}</b>
          </div>
        </div>
        <DirectoryActions />
      </div>
      <div className="panel">
        <div className="team-title">
          <h2>Operator directory</h2>
          <span>
            {result.meta?.total} {result.meta?.total === 1 ? "result" : "results"}
          </span>
        </div>
        <form className="filters" action={path} method="get">
          <label className="field">
            <Search />
            <input
              type="search"
              maxLength={100}
              name="search"
              aria-label="Search Operators"
              defaultValue={search}
              placeholder="Name, email or phone"
            />
          </label>
          <select aria-label="Account status" name="status" defaultValue={status}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select aria-label="Sort Operators" name="order" defaultValue={order}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="az">Name A–Z</option>
            <option value="za">Name Z–A</option>
          </select>
          <button className="btn primary">Apply</button>
        </form>
        {operators.length ? (
          <DirectoryActions rows={operators} />
        ) : (
          <div className="empty">
            <UsersRound size={36} />
            <h3>{all ? "No matching Operators" : "Add your first Operator"}</h3>
            {all ? (
              <Link className="text-link" href={path}>
                Clear filters
              </Link>
            ) : (
              <p>Use Add Operator to create a collection team account.</p>
            )}
          </div>
        )}
        {pages > 1 && (
          <nav aria-label="Directory pages" className="pagination">
            {page > 1 && (
              <Link className="btn outline-btn" href={link(page - 1)}>
                Previous
              </Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link className="btn outline-btn" href={link(page + 1)}>
                Next
              </Link>
            )}
          </nav>
        )}
      </div>
    </section>
  );
}
