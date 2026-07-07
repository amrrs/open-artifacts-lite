"use client"

import { Cpu } from "lucide-react"
import { MODELS, DEFAULT_MODEL, type ModelOption } from "@/lib/models"

export type ModelPickerProps = {
  value: string
  onChange: (modelId: string) => void
  models?: ModelOption[]
}

export function ModelPicker({
  value,
  onChange,
  models = MODELS,
}: ModelPickerProps) {
  return (
    <label className="flex items-center gap-2 rounded-full border border-border bg-secondary/50 py-1 pl-1.5 pr-2.5 text-xs text-muted-foreground">
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Cpu className="h-3 w-3" strokeWidth={2.5} />
      </span>
      <select
        aria-label="Model"
        className="bg-transparent pr-1 text-xs font-medium text-foreground outline-none"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} — {m.provider}
          </option>
        ))}
      </select>
    </label>
  )
}

export { DEFAULT_MODEL }
