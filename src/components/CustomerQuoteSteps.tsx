import { useEffect, useMemo, useState } from "react";
import {
  customerQuote,
  type QuoteContext,
  type QuoteResult,
  type QuoteState,
  type AnswerValue,
} from "@/lib/customer-quote-engine";
import { useBackLayer, markSteppedBack } from "@/lib/use-back-layer";

/** Render the same steps the bot-step API returns, without maintaining a second wizard. */
export function CustomerQuoteSteps({
  context,
  initialState,
  onResult,
}: {
  context: QuoteContext;
  initialState?: QuoteState | undefined;
  onResult: (result: QuoteResult | null) => void;
}) {
  const [state, setState] = useState<QuoteState>(initialState ?? { answers: [] });
  const result = useMemo(
    () => customerQuote({ state, action: "refresh" }, context),
    [state, context],
  );
  const [values, setValues] = useState<Record<string, string | number>>({});
  const [error, setError] = useState("");
  const step = result.step;
  useEffect(() => {
    setValues(Object.fromEntries(step.fields.map((f) => [f.id, f.value ?? ""])));
    setError("");
  }, [step.id]);
  useEffect(() => {
    onResult(step.terminal ? result : null);
  }, [result, onResult, step.terminal]);
  const back = () => {
    markSteppedBack();
    setState(customerQuote({ state: result.state, action: "back" }, context).state);
  };
  useBackLayer(result.state.answers.length > 0, back);
  const answer = (value: AnswerValue) => {
    const next = customerQuote({ state: result.state, action: "answer", value }, context);
    if (next.error) {
      setError(next.error);
      return;
    }
    setState(next.state);
  };
  return (
    <div className="flex flex-col gap-3 text-center" data-testid="customer-quote-steps">
      <h2 className="text-lg font-bold">إنشاء عرض سعر</h2>
      {result.state.answers.length > 0 && (
        <button
          type="button"
          onClick={back}
          className="self-start rounded-lg bg-muted px-3 py-1.5 text-xs font-bold"
        >
          → رجوع
        </button>
      )}
      <div className="text-sm font-bold">{step.title}</div>
      {step.description && (
        <p className="whitespace-pre-line text-xs leading-6 text-muted-foreground">
          {step.description}
        </p>
      )}
      {!step.terminal && (
        <>
          <div className="flex flex-col gap-2">
            {step.options.map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={o.disabled}
                aria-pressed={step.multi && o.id !== "continue" ? !!values[o.id] : undefined}
                onClick={() =>
                  step.multi && o.id !== "continue"
                    ? setValues((p) => ({ ...p, [o.id]: p[o.id] ? 0 : 1 }))
                    : answer(step.multi ? values : o.id)
                }
                className={`rounded-xl border px-3 py-3 text-right text-sm font-bold ${step.multi && values[o.id] ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}
              >
                <div>
                  {step.multi && values[o.id] ? "✓ " : ""}
                  {o.label}
                </div>
                {o.description && (
                  <div className="text-xs font-normal text-muted-foreground">{o.description}</div>
                )}
              </button>
            ))}
          </div>
          {step.fields.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                answer(step.fields.length === 1 ? Number(values[step.fields[0]!.id]) : values);
              }}
              className="flex flex-col gap-3"
            >
              {step.fields.map((f) => (
                <label key={f.id} className="flex flex-col gap-1 text-right text-xs font-semibold">
                  {f.label}
                  <input
                    aria-label={f.label}
                    value={values[f.id] ?? ""}
                    onChange={(e) => setValues((p) => ({ ...p, [f.id]: e.target.value }))}
                    inputMode={f.id === "periods" ? "text" : "decimal"}
                    className="h-12 w-full min-w-0 rounded-lg border bg-card px-3 text-center text-base"
                  />
                </label>
              ))}
              <button
                type="submit"
                className="h-12 rounded-lg bg-primary text-sm font-bold text-primary-foreground"
              >
                متابعة
              </button>
            </form>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
