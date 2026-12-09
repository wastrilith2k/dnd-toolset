// The run's spending cap, counted from the cost OpenRouter reports for each step.

export class Budget {
  spent = 0;
  /** a step came back with no cost: what is being spent is unknown, so the run stops */
  blind = false;
  readonly cap: number;
  constructor(cap: number) { this.cap = cap; }

  /** add one step's providerMetadata */
  add(meta: unknown): void {
    const cost = (meta as { openrouter?: { usage?: { cost?: unknown } } } | undefined)?.openrouter?.usage?.cost;
    if (typeof cost === "number" && Number.isFinite(cost)) this.spent += cost;
    else this.blind = true;
  }

  get stop(): boolean { return this.blind || this.spent >= this.cap; }
}
