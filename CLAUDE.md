# Universal AI Handoff & Session Log

Maintain `PROJECT_HANDOFF.md` in the root of this repository as a live, AI-agnostic source of truth for any AI assistant.

## When to update `PROJECT_HANDOFF.md`
1. Automatically after completing any feature, bug fix, schema/API change, or architectural decision.
2. Immediately whenever the user says **"checkpoint"**, **"sync"**, or **"log this"**.
3. Before ending a session or whenever the conversation gets long.

## How to update `PROJECT_HANDOFF.md`
- **Update Section 1 (`Current State`)** in place so it always reflects the latest architecture, working features, known issues, and next steps.
- **Append to Section 2 (`Chronological Session Log`)** with a new dated entry (`### YYYY-MM-DD - [Topic]`) covering Goal, Changes Made, and Decisions & Gotchas. Never overwrite past log entries.
- **Security & Density Rules:** Never write API keys, tokens, passwords, or `.env` secrets into `PROJECT_HANDOFF.md`. Keep entries concise, technical, and high-signal so any AI can read the entire file quickly without wasting context tokens.
