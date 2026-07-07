import {
  BarChart3,
  Gamepad2,
  LayoutTemplate,
  ListTodo,
  TimerReset,
  Waves,
  type LucideIcon,
} from "lucide-react"

export type ExamplePrompt = {
  label: string
  prompt: string
  icon: LucideIcon
  /** Tailwind classes for the icon's chip background + foreground tint. */
  chipClassName: string
}

/**
 * Shown on the landing screen so a first-time visitor has something to click
 * instead of staring at an empty textarea. Each covers a different artifact
 * runtime (html, react, python, video-ish/canvas) to hint at the range of
 * things the picker can generate. Each gets its own tint so the grid reads
 * as a set of distinct destinations rather than a flat list.
 */
export const EXAMPLE_PROMPTS: ExamplePrompt[] = [
  {
    label: "Bouncing ball physics animation",
    prompt:
      "Build a colorful bouncing ball animation with realistic gravity and bounce physics",
    icon: Waves,
    chipClassName: "bg-sky-500/10 text-sky-600",
  },
  {
    label: "Todo app with local storage",
    prompt:
      "Build a React todo app with add, complete, delete, and persistence to local storage",
    icon: ListTodo,
    chipClassName: "bg-violet-500/10 text-violet-600",
  },
  {
    label: "Sales data dashboard",
    prompt:
      "Create a Python script that visualizes sample quarterly sales data with matplotlib charts",
    icon: BarChart3,
    chipClassName: "bg-emerald-500/10 text-emerald-600",
  },
  {
    label: "SaaS landing page",
    prompt:
      "Design a modern SaaS landing page with a hero section, feature grid, and pricing table",
    icon: LayoutTemplate,
    chipClassName: "bg-amber-500/10 text-amber-600",
  },
  {
    label: "Multiple-choice quiz game",
    prompt: "Build an interactive multiple-choice quiz game with a score tracker",
    icon: Gamepad2,
    chipClassName: "bg-rose-500/10 text-rose-600",
  },
  {
    label: "Pomodoro countdown timer",
    prompt: "Create a pomodoro countdown timer app with start, pause, and reset controls",
    icon: TimerReset,
    chipClassName: "bg-cyan-500/10 text-cyan-600",
  },
]
