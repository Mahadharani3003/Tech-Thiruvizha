export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-aubergine-800">
      <div className="w-8 h-8 rounded-full border-4 border-aubergine-200 border-t-marigold-500 animate-spin" />
      <span className="text-sm font-medium text-slate-600">{label}</span>
    </div>
  );
}
