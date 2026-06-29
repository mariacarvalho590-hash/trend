import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  onChange: (file: File | null) => void;
  aspect?: "square" | "banner";
}

export function ImageUpload({ label, onChange, aspect = "square" }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    onChange(file);
    if (file) setPreview(URL.createObjectURL(file));
  }

  function clear() {
    setPreview(null);
    onChange(null);
    if (ref.current) ref.current.value = "";
  }

  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handle}
      />
      {preview ? (
        <div className="relative">
          <img
            src={preview}
            alt=""
            className={cn(
              "w-full rounded-lg border object-cover",
              aspect === "square" ? "h-40" : "h-28"
            )}
          />
          <Button
            type="button"
            variant="destructive"
            size="icon"
            className="absolute right-2 top-2 size-7"
            onClick={clear}
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className={cn(
            "border-input hover:bg-muted flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm transition-colors",
            aspect === "square" ? "h-40" : "h-28"
          )}
        >
          <ImagePlus className="text-muted-foreground size-6" />
          <span className="text-muted-foreground">Clique para enviar</span>
        </button>
      )}
    </div>
  );
}
