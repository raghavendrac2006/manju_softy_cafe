<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

<!-- AGENT-MEMORY:BEGIN -->
- Keep the fixed bill total above the 89px Home navigation plus the device safe-area inset, so both remain accessible.
- Use unnested history routes and local-device calendar days for daily summaries, so history mounts independently and midnight totals match the shop's clock.
- Use an unnested owner route and optional shop edit search state so owner navigation opens the actual edit form without changing the billing routes.
- Derive weekly rows, top-item rankings, and clipboard summaries from paid snapshots through owner-data; use local calendar arithmetic so reports share the daily formulas across daylight-saving changes.
- Keep all owner data in Lovable Cloud through CloudStoreProvider (mounted in the _authenticated layout); every write is an idempotent Op applied optimistically and queued in a per-user localStorage outbox, so bills stay on screen offline and retry without duplicates.
- Keep open ticket quantities and item identities in cloud bill rows with optimistic outbox updates; store the selected ticket in CloudStoreProvider, so switching and reloading preserve bill numbers and contents.
- Never hard-delete bills or expenses: the Repo interface has no delete, grants exclude DELETE and a trigger blocks it; cancel/void instead, and keep supabase/tests/day7_rules.sql passing when the schema changes.
- Snapshot cost and missing-price identity into the paid bill at payment so past profit never depends on current buy prices.
- Keep shop pages as unnested routes under src/routes/_authenticated/ so each renders independently behind sign-in; hidden shop types stay as template data via visibleShopTypes.
- The café is its own shop type (defaultShopType) whose template in src/data/shopTemplates.ts holds the menu with category, emoji and photo link; Home (/shop/$type) is the billing screen and the older templates stay only as hidden data and test fixtures, so earlier tests and trial records are untouched.
- Model the takeaway charge as a fixed last ticket line (src/lib/takeaway.ts) rather than a bill column, so the cart total, the UPI QR amount and the paid snapshot can never disagree.
- Read live items from the owner catalog; archive and grid visibility are separate, while open tickets and paid bills retain item snapshots so catalog changes never erase bill lines.
- Use dnd-kit pointer and keyboard sensors for grid sorting with move buttons as a touch-accessible alternative.
- Hydrate the persistent auth session in the client-only gate rather than interpreting a getUser network failure as logout; database policies remain the authority for every private request.
- Maintain expense-name statistics on insert/void and read owner-scoped lifetime aggregates through expense_name_suggestions, including unnamed legacy expenses by category, so suggestions do not depend on the recent report window.
<!-- AGENT-MEMORY:END -->
