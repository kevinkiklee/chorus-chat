export default function AIStreamingMessage({ content, provider }: { content: string; provider: string }) {
  return (
    <div className="flex gap-3 items-start">
      <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-semibold shrink-0 mt-0.5">
        A
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className="text-sm font-semibold text-indigo-400">AI · {provider}</span>
          <span className="text-xs text-slate-600">streaming...</span>
        </div>
        <div className="text-sm text-slate-200 rounded-lg px-3 py-2 bg-slate-900 border-l-2 border-indigo-500">
          {content}
          <span className="inline-block w-1.5 h-4 bg-indigo-400 ml-0.5 animate-pulse" />
        </div>
      </div>
    </div>
  )
}
