# Manju Softy Café

- [x] Chalkboard menu-board theme, brand header, tagline and ice cream icon.
- [x] Full menu with exact prices, category tabs, stock photos with emoji fallback, editable photo link and category per item.
- [x] Home is the billing counter; Checkout asks Dine in or Takeaway (₹10 charge line), then UPI QR, Mark as paid, Start new bill.
- [x] Earlier features kept: sign-in, manage items, open bills, bill numbers, cancel, history search, profit and expenses, copy summary, cloud saving status.
- [x] Tests for dine in, takeaway, menu items and prices, bill numbers and cancelled bills (64 pass).
- [x] Home shows the whole menu in sections with jump buttons; the bill panel is replaced by a cart bar with an item count (66 tests pass).
- [ ] Signed-in screens (bottom navigation, Settings, History, Profit) checked on a real phone by the owner: no test account is available to sign in from here.

# Day 9

- [x] Preserve the current page, open bills and cart through session expiry and re-sign-in.
- [x] Verify real expired-session renewal (HTTP 200) and show a startup session check.
- [x] Remove temporary owners and visible demo data; cancel/void test bills/expenses under the no-hard-delete rule.
- [x] Add first-item and no-bills first-run screens, with tests.
- [x] Verify the phone-sized owner flow end to end; all 56 tests and typecheck pass.

# Day 8

- [x] Persistent login and signed-in reload/restart verification; automatic refresh covered by generated-client tests.
- [x] Cloud item management, archive/restore, emojis and editable tile ordering.
- [x] Multiple open bills, persistent quantities, bottom cart and QR return flow.
- [x] Expense-name matching with lifetime spending statistics, including earlier unnamed expenses.
- [x] Tests, temporary-owner browser verification at 360px/390px/desktop and Day 7/8 database safeguards.

Live expired-token renewal could not be verified: the temporary injected session has no valid refresh token, and converting it to a normal email session returned an auth-service error. Stored-session reload/restart is verified; automatic renewal passes controlled generated-client tests.

## Day 7 Ice Cream shop + cloud

- [x] Show only the Ice Cream Shop; keep other templates as hidden data.
- [x] Cloud database with owner email sign-in; each owner sees only their data.
- [x] Sequential bill numbers, Find bill search, cancel bills and void expenses (no deletes).
- [x] One-time upload of earlier phone records, Saving…/Saved ✓ status, offline retry.
- [x] Owner profit, weekly view and copy summary reading from the cloud.
- [x] Tests for numbering, cancelled bills, no deletes and owner-only access.
