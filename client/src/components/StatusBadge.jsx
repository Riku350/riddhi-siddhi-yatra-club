export function StatusBadge({ status }) {
  const styles = {
    Pending: 'bg-sky-50 text-[#04245C] border-sky-200',
    Confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Completed: 'bg-sky-50 text-sky-800 border-sky-200',
    Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
        styles[status] || styles.Pending
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'Confirmed'
            ? 'bg-emerald-600'
            : status === 'Pending'
            ? 'bg-sky-500 animate-pulse'
            : status === 'Completed'
            ? 'bg-sky-600'
            : status === 'Rejected'
            ? 'bg-rose-600'
            : 'bg-slate-500'
        }`}
      />
      {status}
    </span>
  );
}
