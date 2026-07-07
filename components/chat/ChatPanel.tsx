"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Textarea from "react-textarea-autosize"
import { ArrowUp, ExternalLink, Globe, Sparkles, Square, RotateCcw, History } from "lucide-react"
import { ModelPicker, DEFAULT_MODEL } from "./ModelPicker"
import { AdvancedSettings, AdvancedSettingsButton } from "./AdvancedSettings"
import { ArtifactPanel } from "@/components/artifact/ArtifactPanel"
import { Spinner } from "@/components/ui/spinner"
import { IndeterminateProgressBar } from "@/components/ui/progress-bar"
import { useObjectStream } from "@/lib/hooks/useObjectStream"
import { useProviderSettings } from "@/lib/hooks/useProviderSettings"
import { EXAMPLE_PROMPTS } from "@/lib/examples"
import { cn } from "@/lib/utils"
import type { Artifact } from "@/lib/schema"

/** A chat turn. `versionId` links an assistant turn to its committed version. */
type ChatMessage = {
  role: "user" | "assistant"
  content: string
  versionId?: string
}

/** A committed generation the user can revisit and branch edits from. */
type Version = {
  id: string
  title: string
  artifact: Partial<Artifact>
  /** Conversation snapshot ending in this version (used to branch follow-ups). */
  messages: ChatMessage[]
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `v_${Date.now()}_${Math.random().toString(36).slice(2)}`
}

/** Short capability tags shown under the landing hero to hint at the range of runtimes. */
const LANDING_CAPABILITIES = [
  "Runs in your browser",
  "React & 3D",
  "Python",
  "Video",
  "Live preview",
  "Versioning",
] as const

export function ChatPanel() {
  const [modelId, setModelId] = useState(DEFAULT_MODEL.id)
  const [input, setInput] = useState("")
  const [searchEnabled, setSearchEnabled] = useState(false)
  const [started, setStarted] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const { settings: providerSettings, save: saveProviderSettings, clear: clearProviderSettings, isCustom } =
    useProviderSettings()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const messagesRef = useRef<ChatMessage[]>([])
  const [versions, setVersions] = useState<Version[]>([])
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null)

  const { object, reasoning, submit, isLoading, error, stop, reset } = useObjectStream<Artifact>({
    api: "/api/chat",
  })

  const setConversation = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next
    setMessages(next)
  }, [])

  // Commit a version when a generation finishes: append the assistant turn and
  // snapshot the conversation so the user can revisit / branch from it.
  const wasLoadingRef = useRef(false)
  useEffect(() => {
    const justFinished = wasLoadingRef.current && !isLoading
    wasLoadingRef.current = isLoading
    if (!justFinished || error) return
    if (!object || !object.title || !object.files?.length) return

    const versionId = newId()
    const withAssistant: ChatMessage[] = [
      ...messagesRef.current,
      { role: "assistant", content: JSON.stringify(object), versionId },
    ]
    messagesRef.current = withAssistant
    setMessages(withAssistant)
    setVersions((prev) => [
      ...prev,
      { id: versionId, title: object.title as string, artifact: object, messages: withAssistant },
    ])
    setActiveVersionId(versionId)
  }, [isLoading, object, error])

  const reasoningRef = useRef<HTMLDivElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    reasoningRef.current?.scrollTo({ top: reasoningRef.current.scrollHeight })
  }, [reasoning])
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight })
  }, [messages, isLoading, reasoning])

  const activeVersion = versions.find((v) => v.id === activeVersionId) ?? null
  const artifact = ((isLoading ? object : activeVersion?.artifact ?? object) ?? {}) as Partial<Artifact>

  function generate(prompt: string) {
    const trimmed = prompt.trim()
    if (!trimmed || isLoading) return
    setStarted(true)
    setInput("")
    const next: ChatMessage[] = [...messagesRef.current, { role: "user", content: trimmed }]
    setConversation(next)
    submit({
      messages: next.map(({ role, content }) => ({ role, content })),
      modelId,
      search: searchEnabled,
      apiKey: providerSettings.apiKey || undefined,
      baseURL: providerSettings.baseURL || undefined,
    })
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    generate(input)
  }

  function onNew() {
    reset()
    setInput("")
    setStarted(false)
    setConversation([])
    setVersions([])
    setActiveVersionId(null)
  }

  function selectVersion(id: string) {
    const v = versions.find((x) => x.id === id)
    if (!v) return
    if (isLoading) stop()
    setActiveVersionId(id)
    // Branch follow-up edits from this version's point in the conversation.
    setConversation(v.messages)
  }

  if (!started) {
    return (
      <>
        <AdvancedSettings
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={providerSettings}
          onSave={saveProviderSettings}
          onReset={clearProviderSettings}
        />
        <Landing
          input={input}
          setInput={setInput}
          onSubmit={onSubmit}
          onExampleClick={generate}
          modelId={modelId}
          setModelId={setModelId}
          searchEnabled={searchEnabled}
          onToggleSearch={() => setSearchEnabled((v) => !v)}
          onOpenSettings={() => setSettingsOpen(true)}
          settingsActive={isCustom}
        />
      </>
    )
  }

  const hasArtifact = versions.length > 0

  return (
    <>
    <AdvancedSettings
      open={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      settings={providerSettings}
      onSave={saveProviderSettings}
      onReset={clearProviderSettings}
    />
    <div className="grid h-screen grid-cols-1 md:grid-cols-2">
      <section className="flex h-screen flex-col border-r border-border">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <Brand onClick={onNew} />
          <div className="flex items-center gap-2">
            <ModelPicker value={modelId} onChange={setModelId} />
            <AdvancedSettingsButton onClick={() => setSettingsOpen(true)} active={isCustom} />
            <button
              type="button"
              onClick={onNew}
              title="Start a new artifact"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.25} />
            </button>
          </div>
        </header>

        {isLoading ? <IndeterminateProgressBar /> : <div className="h-0.5 w-full" />}

        <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
          <Thread
            messages={messages}
            versions={versions}
            activeVersionId={activeVersionId}
            onSelectVersion={selectVersion}
          />

          {isLoading ? (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 font-medium text-foreground">
                <Spinner className="h-3.5 w-3.5 text-primary" />
                {object?.title ? object.title : "Thinking…"}
              </p>
              {reasoning ? (
                <div
                  ref={reasoningRef}
                  aria-live="polite"
                  className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-secondary/40 px-3 py-2 font-mono text-[11px] leading-relaxed text-muted-foreground"
                >
                  {reasoning}
                </div>
              ) : null}
            </div>
          ) : !hasArtifact ? (
            <p className="text-muted-foreground">Describe what you want to build.</p>
          ) : null}

          {error ? (
            <p className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-500">
              {String(error)}
            </p>
          ) : null}
        </div>

        <form onSubmit={onSubmit} className="border-t border-border p-3">
          <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-1.5 shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-2 focus-within:ring-ring/40">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                hasArtifact
                  ? "Ask for a change to this artifact…"
                  : "Describe the artifact you want to build…"
              }
              minRows={1}
              maxRows={6}
              className="flex-1 resize-none bg-transparent px-2.5 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  onSubmit(e as unknown as React.FormEvent)
                }
              }}
            />
            <SearchToggle
              enabled={searchEnabled}
              onToggle={() => setSearchEnabled((v) => !v)}
            />
            {isLoading ? (
              <div className="flex shrink-0 items-center gap-2">
                <Spinner className="h-4 w-4 text-muted-foreground" />
                <button
                  type="button"
                  onClick={stop}
                  title="Stop generating"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-secondary"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                title="Generate"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
              </button>
            )}
          </div>
        </form>
      </section>

      <ArtifactPanel
        artifact={artifact}
        isLoading={isLoading}
        versions={versions}
        activeVersionId={activeVersionId}
        onSelectVersion={selectVersion}
      />
    </div>
    </>
  )
}

type ThreadProps = {
  messages: ChatMessage[]
  versions: Version[]
  activeVersionId: string | null
  onSelectVersion: (id: string) => void
}

function Thread({ messages, versions, activeVersionId, onSelectVersion }: ThreadProps) {
  return (
    <>
      {messages.map((m, i) => {
        if (m.role === "user") {
          return (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                {m.content}
              </div>
            </div>
          )
        }

        const version = m.versionId ? versions.find((v) => v.id === m.versionId) : undefined
        const versionIndex = version ? versions.findIndex((v) => v.id === version.id) : -1
        const isActive = version ? version.id === activeVersionId : false

        return (
          <button
            key={i}
            type="button"
            disabled={!version}
            onClick={() => version && onSelectVersion(version.id)}
            className={cn(
              "flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
              isActive
                ? "border-primary/40 bg-primary/5"
                : "border-border bg-background hover:border-primary/30 hover:bg-secondary/50",
            )}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
              <History className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">
                {version?.title ?? "Artifact"}
              </span>
              {versionIndex >= 0 ? (
                <span className="block text-[11px] text-muted-foreground">
                  Version {versionIndex + 1}
                  {isActive ? " · viewing" : ""}
                </span>
              ) : null}
            </span>
          </button>
        )
      })}
    </>
  )
}

type LandingProps = {
  input: string
  setInput: (value: string) => void
  onSubmit: (e: React.FormEvent) => void
  onExampleClick: (prompt: string) => void
  modelId: string
  setModelId: (modelId: string) => void
  searchEnabled: boolean
  onToggleSearch: () => void
  onOpenSettings: () => void
  settingsActive: boolean
}

function Landing({
  input,
  setInput,
  onSubmit,
  onExampleClick,
  modelId,
  setModelId,
  searchEnabled,
  onToggleSearch,
  onOpenSettings,
  settingsActive,
}: LandingProps) {
  return (
    <div className="relative flex h-screen flex-col overflow-y-auto bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,hsl(var(--primary)/0.12),transparent)]">
      <header className="flex items-center justify-between gap-3 px-5 py-4">
        <Brand />
        <NebiusLink />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12">
        <div className="flex w-full max-w-2xl flex-col items-center gap-8">
          <div className="flex flex-col items-center gap-4 text-center">
            <h1 className="bg-gradient-to-br from-foreground to-foreground/50 bg-clip-text font-display text-5xl font-semibold tracking-tight text-transparent sm:text-6xl">
              Open Artifacts Lite
            </h1>
            <p className="max-w-md text-sm text-muted-foreground">
              Describe what you want to build and watch it come to life, live in
              your browser.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {LANDING_CAPABILITIES.map((cap) => (
                <span
                  key={cap}
                  className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-xs font-medium text-muted-foreground"
                >
                  {cap}
                </span>
              ))}
            </div>
          </div>

          <form onSubmit={onSubmit} className="w-full">
            <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-2 shadow-lg shadow-black/5 transition-shadow focus-within:shadow-xl focus-within:ring-2 focus-within:ring-ring/40">
              <Textarea
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Build a bouncing ball animation…"
                minRows={1}
                maxRows={6}
                className="flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-muted-foreground"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    onSubmit(e as unknown as React.FormEvent)
                  }
                }}
              />
              <button
                type="submit"
                disabled={!input.trim()}
                title="Generate"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
              >
                <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.5} />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <ModelPicker value={modelId} onChange={setModelId} />
              <SearchToggle enabled={searchEnabled} onToggle={onToggleSearch} />
              <AdvancedSettingsButton onClick={onOpenSettings} active={settingsActive} />
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground/80">
              Press <kbd className="rounded border border-border bg-secondary/60 px-1 font-sans">Enter</kbd> to
              generate, <kbd className="rounded border border-border bg-secondary/60 px-1 font-sans">Shift</kbd>+
              <kbd className="rounded border border-border bg-secondary/60 px-1 font-sans">Enter</kbd> for a new line
            </p>
          </form>

          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => onExampleClick(example.prompt)}
                className={cn(
                  "group flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5 text-left text-sm",
                  "transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md hover:shadow-black/5",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105",
                    example.chipClassName,
                  )}
                >
                  <example.icon className="h-[18px] w-[18px]" strokeWidth={2.25} />
                </span>
                <span className="truncate font-medium text-foreground/90">{example.label}</span>
              </button>
            ))}
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Self-hostable and open-source — bring your own key.{" "}
            <a
              href="https://tokenfactory.nebius.com"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
            >
              Get a free Nebius API key
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}

function SearchToggle({
  enabled,
  onToggle,
  className,
}: {
  enabled: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      title={enabled ? "Web search grounding on (Tavily)" : "Ground answers with web search (Tavily)"}
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
        enabled
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
        className,
      )}
    >
      <Globe className="h-3.5 w-3.5" strokeWidth={2.25} />
      Search
    </button>
  )
}

function Brand({ onClick }: { onClick?: () => void }) {
  const content = (
    <>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/25 to-primary/5 text-primary">
        <Sparkles className="h-4 w-4" strokeWidth={2.25} />
      </span>
      <span className="whitespace-nowrap font-display text-sm font-semibold leading-none tracking-tight">
        Open Artifacts Lite
      </span>
    </>
  )

  if (!onClick) {
    return <div className="flex items-center gap-2">{content}</div>
  }

  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2 text-left">
      {content}
    </button>
  )
}

function NebiusLink({ className }: { className?: string }) {
  return (
    <a
      href="https://tokenfactory.nebius.com"
      target="_blank"
      rel="noreferrer"
      className={cn(
        "flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      Powered by Nebius Token Factory
      <ExternalLink className="h-3 w-3" strokeWidth={2.25} />
    </a>
  )
}
