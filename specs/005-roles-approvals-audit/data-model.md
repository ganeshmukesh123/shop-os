# Data Model: Roles, Approvals, Audit Log and Cash Day-Close

Builds on 001's target shape and 002's `exception_event`. Conventions unchanged. Decisions in `research.md` D1 to D12.

## Migration 0027

The first device seeds the same five roles and 100 permission rows for new and upgraded shops. The device keeps the profile ID from `shop_profile.device_id`. No user or PIN is created automatically. Manager stock adjustments above zero require approval until the owner sets a threshold. Delegation starts empty. The initial denomination list covers ₹1 through ₹500 in common notes and coins. Historical bills and stock movements retain a null user ID.

## Overview

```
app_role 1--* role_permission
app_role 1--* app_user 1--* approval_request (requested_by / decided_by)
app_user 1--* audit_log (hash chain per device)
app_user 0..1--1 discount_limit (per role or per user)
cash_session (per counter, business date) 1--* cash_entry, 1--0..1 cash_count
problem_report    device (one row for this computer)    owner_recovery (hash)
```

## Tables

### `app_role`

`code` (`owner`, `manager`, `counter`, `godown`, `accountant`), `label`, `discount_limit_bp` (nullable, basis points of the bill; 1000 = 10%), `discount_limit_paise` (nullable, rupees per bill); seeded; the owner cannot delete roles in this feature (custom roles later). Seeded limits: Manager `discount_limit_bp` 1000, Counter 300, others null (no own limit; `discount.give` mode decides). A user's `discount_limit_bp` or `discount_limit_paise`, when set, overrides the role's value of the same unit. Every limit that is set then applies on its own, and the discount must be within all of them: `effectiveDiscountLimit(role, user, billTotalPaise)` is the smallest of the set limits, the percent one converted to paise of that bill. Example: Manager role 10%, user ₹50, bill ₹1,000: the limit is ₹50 (not ₹100), so ₹75 needs approval.

### `role_permission`

`role_id`, `permission` (text key, list below), `mode` (`allow`, `request`, `deny`), `threshold_paise` (nullable, for "up to threshold"). `UNIQUE(role_id, permission)`. Editable by the owner; every change is audited.

Mode governs the actor’s own action. In the seed table, “approve” means the owner may decide others’ requests; use request mode for the owner’s own gated action. Decision authority is independent: the owner may decide any kind; a manager may decide only kinds in the owner’s `manager_delegated_kinds` setting. Delegation never changes the manager’s action mode or permits self-approval.

Permission keys: `bill.create`, `quote.create`, `discount.give`, `bill.below_cost`, `bill.cancel`, `return.without_bill`, `credit.over_limit`, `payment.receive`, `stock.receive`, `stock.move`, `stock.count`, `stock.adjust`, `item.edit`, `price.edit`, `tier.edit`, `report.profit`, `data.export`, `settings.edit`, `users.manage`, `bill.edit_same_day`.

### Seeded permissions (PRD section 15)

| Permission                                        | Owner   | Manager                        | Counter    | Godown  | Accountant |
| ------------------------------------------------- | ------- | ------------------------------ | ---------- | ------- | ---------- |
| bill.create, quote.create                         | allow   | allow                          | allow      | deny    | deny       |
| discount.give (own limit)                         | allow   | allow (10%)                    | allow (3%) | deny    | deny       |
| bill.below_cost, bill.cancel, return.without_bill | approve | request (approve if delegated) | request    | deny    | deny       |
| credit.over_limit                                 | approve | request                        | request    | deny    | deny       |
| payment.receive                                   | allow   | allow                          | allow      | deny    | deny       |
| stock.receive, stock.move, stock.count            | allow   | allow                          | deny       | allow   | deny       |
| stock.adjust                                      | approve | allow up to threshold          | deny       | request | deny       |
| item.edit, price.edit, tier.edit                  | allow   | allow                          | deny       | deny    | deny       |
| report.profit                                     | allow   | deny (optional)                | deny       | deny    | allow      |
| data.export                                       | allow   | deny                           | deny       | deny    | allow      |
| settings.edit, users.manage                       | allow   | deny                           | deny       | deny    | deny       |
| bill.edit_same_day                                | allow   | allow                          | deny       | deny    | deny       |

`bill.edit_same_day` is not in the PRD table; it follows FR-BIL-017 ("roles with permission") and is seeded for Owner and Manager (owner may change).

### `app_user`

`name` (1-60), `role_id`, `pin_hash` (`scrypt$N$r$p$salt$hash`), `is_active`, `failed_pin_count`, `locked_until` (epoch ms, nullable), `discount_limit_bp` (nullable; overrides the role), `discount_limit_paise` (nullable, rupees per bill). Users are deactivated, never deleted. At least one active owner (service check).

### `owner_recovery`

`user_id` (the owner), `code_hash`, `created_at`, `used_at` (nullable). One unused row per owner.

### `device`

One row for this computer: `kind` (`desktop`), `counter_code`, `label`, `revoked_at` (nullable; set remotely in 010). The existing device id from `shop_profile` becomes this row's id.

### `approval_request`

| Field                                                                                     | Rule                                                                                                                                                                |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| kind                                                                                      | `below_cost`, `over_discount`, `over_credit`, `cancel`, `return_without_bill`, `tinted_return`, `stock_adjust_over_threshold`, `edit_after_save`                    |
| subject_type, subject_id, subject_fingerprint                                             | for example `draft_bill` and the `client_bill_id`; `bill_line` and the draft line key, with a fingerprint of its cost-relevant fields; `bill` and its id for cancel |
| amount_paise                                                                              | the exact amount allowed (price, discount, credit, bill total), nullable for cancel                                                                                 |
| detail_json                                                                               | what the approver sees (item, price, cost, limit)                                                                                                                   |
| requested_by, device_id, requested_at, expires_at                                         | expiry = requested + 120,000 ms                                                                                                                                     |
| status                                                                                    | `requested`, `approved`, `rejected`, `expired`, `consumed`; trigger allows only the transitions in the state machine                                                |
| decided_by, decided_at, decision_mode (`pin`, `remote`), reason (required for `rejected`) | `decided_by <> requested_by` (CHECK)                                                                                                                                |
| consumed_by_type, consumed_by_id, consumed_at                                             | set once                                                                                                                                                            |

### `audit_log` (append-only)

| Field                   | Rule                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| seq                     | integer, unique per **device**, increasing by 1 (`UNIQUE(device_id, seq)`); each device keeps its own chain so offline devices never collide |
| action                  | for example `item.update`, `bill.cancel`, `approval.decide`, `user.sign_in`, `pin.failed`, `settings.update`, `data.export`                  |
| entity_type, entity_id  | nullable for sign-in                                                                                                                         |
| user_id, device_id      | user nullable only for failed PINs of unknown users                                                                                          |
| device_time             | epoch ms (local clock); `server_time` nullable, reserved as null on device. Feature 010 stores receipts separately                                                                                |
| before_json, after_json | changed fields only, nullable                                                                                                                |
| reason                  | nullable text up to 200                                                                                                                      |
| prev_hash, row_hash     | 64 hex characters each; first row's `prev_hash` is 64 zeros                                                                                  |

Triggers reject UPDATE and DELETE. Verification walks each device's chain in `seq` order and recomputes each `row_hash`. Require seq 1 at the start, consecutive numbers and matching links. An intact prefix still verifies: without an independently trusted head, removing the tail (or a whole chain) or rebuilding the hashes cannot reliably be detected offline. Triggers still forbid every role from deleting or editing rows. With sync (010), the server verifies every device's chain as it arrives and records the order it received entries in; a single business-wide sequence is impossible while devices work offline.

### `cash_session`

`counter_code`, `business_date`, `status` (`open`, `counting`, `closed`), `opening_float_paise`, `opened_by`, `opened_at`, `expected_paise` (stored at close), `counted_paise`, `variance_paise`, `variance_reason` (required when variance is not 0), `closed_by`, `closed_at`. `UNIQUE(shop_id, counter_code, business_date, session_no)` (positive session number allocated on open); partial unique index on `(shop_id, counter_code) WHERE status IN ('open','counting')`. Updates allowed only along open, counting, closed (trigger); a closed session never changes.

### `cash_entry` (append-only)

`session_id`, `kind` (`opening_float`, `cash_sale`, `cash_sale_reverse`, `cash_receipt`, `cash_refund`, `cash_expense`, `cash_drop`, `cash_in_other`), `amount_paise` (signed: in positive, out negative; `kind` is a foreign key to a `cash_entry_kind` lookup table with a `sign` column, checked by a trigger, so 006, 009 and 011 add kinds by INSERT; 002 research D17), `doc_type`, `doc_id`, `note` (required for `cash_expense`, `cash_drop`, `cash_in_other`), `user_id`, `occurred_at`.

### `cash_count`

`session_id` unique, `denominations_json` (for example `{"50000": 30, "10000": 20, "1000": 7}`: note value in paise to count), `total_paise` (must equal the sum, checked in core).

### `problem_report`

`screen` (route name), `user_id`, `text` (up to 1,000), `photo_path` and `voice_path` (nullable, inside the data folder), `status` (`new`, `seen`, `done`), `created_at`. Status may change; text and attachments do not.

### `setting` additions (`shop_profile` or a settings table)

`idle_lock_minutes` (default 5, 1 to 60), `cash_variance_alert_paise` (default ₹200), `denominations_paise` (JSON list), `manager_delegated_kinds` (JSON list of approval kinds).

## Changed tables

Nullable `user_id` added to `bill`, `bill_line` not needed (the bill has it), `stock_movement`, `bill_tender` not needed; the item, party and settings changes are recorded in `audit_log`.

## Derived values (in `@shopos/core`)

- `seedPermissions(role, adjustmentThresholdPaise)` and `permissionMode(policy, key, amountPaise?)` return the seed map and the actor's mode respectively. The desktop supplies the persisted policy after setup.
- `discountLimit(role, user)` resolves each nullable cap separately.
- `canTransition(request, to, now, actor)` checks status, expiry, identity and delegation. The consuming transaction must also check the signed-in requester, subject, fingerprint and amount.
- `hashAuditRow(prevHash, payload, sha256)` and `verifyAuditChain(rows, sha256)` take a synchronous UTF-8 to lowercase hex SHA-256 function from the caller. Hash the previous link followed by canonical JSON of the camelCase payload, using only declared payload fields with serverTime fixed to null, excluding both hash fields. Keep beforeJson and afterJson as stored strings. Stream rows in ascending sequence per device. Verification returns the first device and expected sequence in error, or null.
- `expectedCash(entries)`, `countTotal(denominations, declaredPaise?)` and `cashVariance(expectedPaise, countedPaise)` use integer paise.
- `buildDayCloseSummary(input)` receives amounts grouped by the caller for one business day. Each figure carries its document IDs. Null means the feature is not in use. An empty list means zero transactions.
- `validPin(pin)` checks 4 to 6 digits. Add `lockoutMs(failedAttempts)` to the time of the failed attempt to obtain the lock deadline.

Example: expected ₹18,450.00, counted ₹18,200.00: variance -₹250.00; above the ₹200.00 alert, so an exception is raised for the owner.

## Indexes

- `app_user(role_id)`; `role_permission(role_id, permission)` unique.
- `approval_request(status, expires_at)`, `approval_request(subject_type, subject_id)`.
- `audit_log(device_id, seq)` unique, `audit_log(entity_type, entity_id)`, `audit_log(action, device_time)`.
- `cash_entry(session_id)`, cash session identity and active-session indexes as defined above.

### Migration 0028

Device alerts share the exception table with inventory reports. The migration preserves old rows and reinstalls the open-to-resolved trigger. An audit scan or a backwards clock creates the corresponding lookup code and open device alert in one transaction. Inventory queries only return item subjects. The scan checks 256 rows per page up to the captured device sequence and yields between pages.

### Migration 0029

The first owner receives a single-use, printable recovery code. Store only its salted scrypt hash. Persist failed recovery attempts and the lock deadline separately from PIN attempts. The old code becomes used in the same transaction as PIN replacement, code rotation and the audit record. A new sign-in is required after recovery.

Manager delegation is opt-in. Only cancellations and stock adjustments may be delegated.
