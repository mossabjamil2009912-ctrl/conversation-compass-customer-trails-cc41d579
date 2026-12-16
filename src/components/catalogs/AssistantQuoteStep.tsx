import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { QuoteResult, AnswerValue } from "@/lib/customer-quote-engine";
export function AssistantQuoteStep({
  result,
  draft,
  disabled,
  onAnswer,
}: {
  result: QuoteResult;
  draft: AnswerValue;
  disabled: boolean;
  onAnswer: (text: string, option?: string) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const step = result.step;
  return (
    <div
      className="mt-2 flex flex-col gap-2"
      data-testid="assistant-quote-step"
      data-step-id={step.id}
    >
      {step.options
        .filter((o) => !o.disabled && (!step.terminal || o.id === "reset"))
        .map((o) => (
          <Button
            key={o.id}
            disabled={disabled}
            variant="outline"
            className="h-auto justify-start whitespace-normal py-2 text-right"
            aria-pressed={step.multi && typeof draft === "object" ? !!draft[o.id] : undefined}
            onClick={() => onAnswer(o.label, o.id)}
          >
            {typeof draft === "object" && draft[o.id] ? "✓ " : ""}
            {o.label}
            {o.description ? ` — ${o.description}` : ""}
          </Button>
        ))}
      {!!step.fields.length && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAnswer(
              step.fields.length === 1
                ? (values[step.fields[0]!.id] ?? "")
                : step.fields.map((f) => values[f.id] ?? "").join(","),
            );
          }}
          className="flex flex-col gap-2"
        >
          {step.fields.map((f) => (
            <label key={f.id} className="text-xs">
              {f.label}
              <input
                required={!f.optional}
                aria-label={f.label}
                value={values[f.id] ?? ""}
                onChange={(e) => setValues((p) => ({ ...p, [f.id]: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border bg-background px-2"
              />
            </label>
          ))}
          <Button disabled={disabled} type="submit">
            متابعة
          </Button>
        </form>
      )}
      {result.state.answers.length > 0 && !step.terminal && (
        <Button variant="ghost" disabled={disabled} onClick={() => onAnswer("رجوع", "back")}>
          رجوع خطوة
        </Button>
      )}
    </div>
  );
}
