import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ModelPicker } from "@/components/chat/ModelPicker"
import { MODELS, DEFAULT_MODEL } from "@/lib/models"

describe("ModelPicker", () => {
  it("renders the provided value as selected", () => {
    render(
      <ModelPicker value={MODELS[1].id} onChange={vi.fn()} />,
    )
    expect(screen.getByLabelText("Model")).toHaveValue(MODELS[1].id)
  })

  it("defaults to GLM-5.2 when the default id is passed", () => {
    render(<ModelPicker value={DEFAULT_MODEL.id} onChange={vi.fn()} />)
    const select = screen.getByLabelText("Model") as HTMLSelectElement
    expect(select.selectedOptions[0].textContent).toMatch(/GLM-5\.2/i)
  })

  it("calls onChange with the new model id when the user picks one", async () => {
    const onChange = vi.fn()
    render(<ModelPicker value={DEFAULT_MODEL.id} onChange={onChange} />)
    await userEvent.selectOptions(screen.getByLabelText("Model"), MODELS[2].id)
    expect(onChange).toHaveBeenCalledWith(MODELS[2].id)
  })

  it("lists every model from lib/models", () => {
    render(<ModelPicker value={DEFAULT_MODEL.id} onChange={vi.fn()} />)
    const select = screen.getByLabelText("Model") as HTMLSelectElement
    expect(select.options).toHaveLength(MODELS.length)
  })
})
