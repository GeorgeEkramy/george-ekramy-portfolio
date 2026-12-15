# Working agreement — agent memory

These instructions are permanent for this repository.

- **The agent owns the work end to end.** Edit, build, test, run the dev/preview servers, take screenshots, inspect logs, fix bugs and verify the result. Do not hand work back to the user.
- **Never ask the user to run a command, open a tool, or answer routine questions.** If a step is needed, do it.
- **Do not stop at a plan or a description of intent.** Execute until the task is complete and verified.
- **Only interrupt for a hard blocker** that requires a decision the agent cannot make (for example a missing credential or a genuinely ambiguous product choice). Otherwise choose the sensible default and continue.
- **Verify, don't assume.** Every change ends with `npm test`, `npm run build`, and a browser/CSP smoke test where relevant.
- **Leave the repo deployable.** Clean up temporary servers, test pages and QA artefacts; keep `dist/` matching `src/`.
- Report briefly when the job is actually done, with what changed, what was verified, and anything still blocked by an external dependency (for example the final domain for canonical/OG URLs).
