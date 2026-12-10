export default function Pagination({ page, pages, total, shown, onPage, noun = 'hotels' }) {
  return (
    <div className="flex items-center justify-between px-5 py-3 text-xs text-gray-500">
      <span>Showing {shown} of {total} {noun}</span>
      <div className="flex items-center gap-2">
        {pages > 1 && (
          <button className="btn-outline !px-2 !py-1" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
        )}
        <span>Page {page}{pages > 1 ? ` of ${pages}` : ''}</span>
        {pages > 1 && (
          <button className="btn-outline !px-2 !py-1" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
        )}
      </div>
    </div>
  );
}
