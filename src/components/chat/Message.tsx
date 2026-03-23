import type { Message as MessageType } from '@/types'

export default function Message({ message }: { message: MessageType }) {
  const isAI = message.user_id === null
  const senderName = isAI
    ? `AI · ${message.ai_provider ?? 'Gemini'}`
    : (message.user_profiles?.display_name ?? 'Unknown')
  const initial = senderName[0]?.toUpperCase() ?? '?'
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex gap-3 items-start group">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 mt-0.5 ${
        isAI ? 'bg-indigo-600' : 'bg-emerald-600'
      } text-white`}>
        {initial}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className={`text-sm font-semibold ${isAI ? 'text-indigo-400' : 'text-emerald-400'}`}>
            {senderName}
          </span>
          <span className="text-xs text-slate-600">{time}</span>
        </div>
        <div className={`text-sm text-slate-200 rounded-lg px-3 py-2 ${
          isAI
            ? 'bg-slate-900 border-l-2 border-indigo-500'
            : 'bg-slate-800'
        }`}>
          {message.content}
        </div>
      </div>
    </div>
  )
}
