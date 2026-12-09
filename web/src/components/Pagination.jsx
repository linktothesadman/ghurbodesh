export default function Pagination({ page, pages, total, shown, noun = "hotels", onPage }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 text-[13px] text-muted">
      <span>Showing {shown} of {total} {noun}</span>
      <div className="flex items-center gap-3">
        <button className="btn-secondary h-8 px-3" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span>Page {page}{pages > 1 ? ` of ${pages}` : ""}</span>
        <button className="btn-secondary h-8 px-3" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
