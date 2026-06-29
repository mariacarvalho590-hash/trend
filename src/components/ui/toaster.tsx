import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useToastStore } from "@/store/toast";
import { cn } from "@/lib/utils";

const icons = {
  success: <CheckCircle2 className="size-5 text-[#06B6D4]" />,
  error: <XCircle className="size-5 text-destructive" />,
  info: <Info className="size-5 text-[#2563EB]" />,
  default: <Info className="size-5 text-muted-foreground" />,
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-lg border bg-card p-4 shadow-lg",
            "animate-in slide-in-from-bottom-4 fade-in"
          )}
        >
          <div className="mt-0.5">{icons[t.variant]}</div>
          <div className="flex-1">
            <p className="text-sm font-medium">{t.title}</p>
            {t.description && (
              <p className="text-muted-foreground mt-0.5 text-xs">
                {t.description}
              </p>
            )}
          </div>
          <button
            onClick={() => dismiss(t.id)}
            className="text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
