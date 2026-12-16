import { Icon } from './Icon'

export function LoadingState({ label = 'Memuat...' }: { label?: string }) {
  return (
    <div
      aria-live="polite"
      className="flex min-h-56 flex-col items-center justify-center gap-3 text-sm text-stone-500"
    >
      <span className="size-8 animate-spin rounded-full border-[3px] border-stone-200 border-t-[#28785f]" />
      {label}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div
      aria-live="assertive"
      className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center"
      role="alert"
    >
      <p className="font-semibold text-red-800">Terjadi kendala</p>
      <p className="mt-1 text-sm text-red-700">{message}</p>
      {onRetry && (
        <button
          className="mt-4 rounded-full bg-red-800 px-4 py-2 text-sm font-semibold text-white"
          onClick={onRetry}
          type="button"
        >
          Coba lagi
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string
  message: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl bg-[#f3f1ec] px-6 py-10 text-center">
      <div className="mb-4 grid size-14 place-items-center rounded-full bg-white text-[#28785f]">
        <Icon className="size-6" name="bag" />
      </div>
      <h2 className="text-lg font-bold text-stone-900">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-stone-500">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
