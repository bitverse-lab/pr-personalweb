# ADR-0001: Keuangan (money) is a deliberate deviation from the V1 spec

- Status: accepted · Date: 2026-12-11
- Source: `docs/superpowers/specs/2026-12-11-keuangan-design.md`, commit `63cdee2`

**Context.** The frozen spec has no money domain and lists "not a full fitness or medical
application" style non-goals. The owner asked for a Jago-style pockets view.

**Decision.** Add `/me/money` as a private-only domain. It records money and never moves it, and
connects to no bank, e-wallet or aggregator. Balances are `sum(amount)` over `finance_txn`,
never stored; a move is two rows sharing `transfer_id`. Delivered in 3 PRs; only PR 1 exists.

**Consequences.** Spec Appendix C asks for deviations to be documented: this is that record.
New tables `finance_*` and migration `0004`. Dates use `todayInUserTz()`. Not on `main` yet (AUD-08).
