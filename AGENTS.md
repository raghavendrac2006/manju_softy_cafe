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
- Keep bill quantities in the in-memory BillStoreProvider keyed by shop type, so the bill survives bill↔QR navigation but not reloads, without altering shop settings.
- Use the unnested shop bill route so it renders independently of the shop detail page, which has no child outlet.
- Keep the fixed bill total above the 89px Home navigation plus the device safe-area inset, so both remain accessible.
- Keep paid snapshots and draft payment identity in BillStoreProvider; save validated snapshots to per-shop localStorage with an in-memory fallback, so repeat payment clicks cannot duplicate history.
- Use unnested history routes and local-device calendar days for daily summaries, so history mounts independently and midnight totals match the shop's clock.
- Keep per-shop buy prices and dated expenses in owner-data with guarded localStorage and an in-memory fallback; snapshot cost and missing-price identity at payment so past profit never depends on current prices.
- Use an unnested owner route and optional shop edit search state so owner navigation opens the actual edit form without changing the billing routes.
- Derive weekly rows, top-item rankings, and clipboard summaries from paid snapshots through owner-data; use local calendar arithmetic so reports share the daily formulas across daylight-saving changes.
<!-- AGENT-MEMORY:END -->
