interface LoadStateComponentProps {
  /** What is loading, for the messages: "fields", "branding". */
  what: string;
  isPending: boolean;
  /** The load's error, when it failed. */
  error: Error | null;
  onRetry: () => void;
}

/** A section's "Loading …" line, or why it failed with Try again. */
export function LoadStateComponent({
  what,
  isPending,
  error,
  onRetry,
}: LoadStateComponentProps) {
  if (isPending) {
    return (
      <p className="py-8 text-center text-sm text-[#7F7B92]">Loading {what}…</p>
    );
  }
  if (!error) return null;

  return (
    <div role="alert" className="py-8 text-center text-sm text-[#C4122F]">
      <p>
        Couldn't load the {what}: {error.message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 cursor-pointer font-bold text-[#450094] underline"
      >
        Try again
      </button>
    </div>
  );
}
