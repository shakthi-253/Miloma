# Miloma

Dairy farm management for owners, workers and milk buyers. English and Tamil.
React + Vite + Tailwind on the front, Supabase (Postgres, Auth, Row Level Security, Storage) on the back.
This is Miloma (original logo, name and business logic) merged with the CattleCare features and layout.

## What is in it

| Area | Owner | Worker | Buyer |
|---|---|---|---|
| Dashboard (milk, income, dues, investment, cattle, feed, alerts, charts) | all | operational only | – |
| Milk entry, milk analytics | yes | yes | – |
| Cattle profiles, per-cow milk, health events, breeding | yes | yes | – |
| Feed stock and low-stock alerts | yes (incl. purchases/prices) | log daily use | – |
| Nutrition guide, disease guide, vet contacts | yes (can add vet contacts) | read | – |
| Government schemes, Farm assistant | yes | – | – |
| Income, buyers, prices, payments, buyer logins | yes | – | – |
| Investments (item, price, date) | yes | – | – |
| Team (workers), CSV export, settings | yes | – | – |
| Own milk portal (litres, price, dues, payments) | – | – | own data only |

Removed as requested: To-do, Expenses, Salary (see "Removed features" below).

## Setup

1. `npm install`
2. Create a Supabase project.
3. Apply the migrations **in order** (SQL Editor, or `supabase db push` with the CLI):
   `supabase/migrations/0001_base.sql` → `0002_money_feed.sql` → `0003_investment_reminders_health.sql` → `0004_buyer_logins.sql` → `0005_merge_cattlecare.sql` → `0006_reference_data.sql`.
   - **Existing Miloma project (v4 already applied):** run only `0005` and `0006`.
   - **New project:** run all six. Note `0001` drops the old starter test tables, as it always did.
4. Supabase > Authentication > Providers > Email: turn **off** "Confirm email" (logins use usernames that are mapped to an internal email, as in the original Miloma).
5. `cp .env.example .env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never put the `service_role` key in the frontend.
6. `npm run dev` (or `npm run build` and host `dist/`).
7. Sign up the first account in the app: it becomes the **owner** and creates the farm. Add workers under Team and buyer logins under Income > buyer.

### Farm assistant (optional AI answers)
The page works without any setup: it answers from the disease guide and schemes in the database. For AI answers deploy the edge function:
```
supabase functions deploy farm-assistant
supabase secrets set ANTHROPIC_API_KEY=your-key
```
The key stays on Supabase; buyers are refused by the function. Without the function the page falls back to the local guide.

## Migrating existing data

Nothing is dropped or overwritten. Migration `0005`:
- **Cows** gain gender, date of birth, weight, health status and notes; status also allows heifer and calf. Existing cows keep all data.
- **Breedings** gain event type (existing rows become "inseminated"), semen/bull, expected calving, result, notes.
- **health_logs** gain title, severity, status (existing rows become "info / resolved").
- **investments**: existing `product`, `amount`, `invested_on`, `note` are the item name, price, date and note. The investor link becomes optional, and deleting an investor no longer deletes money records (it was `on delete cascade`, now `set null`). Existing investors stay and are shown under the item.
- **expenses, staff, salary_months, reminders (To-do)** are **renamed** to `archived_*` and made owner-only; no screen uses them. After you have exported/checked them, the drop statements are at the bottom of `0005` (commented out).
- A trigger now blocks any change of role, farm or buyer link on `members` (nobody can promote themselves).

Owner/worker/buyer accounts, milk entries, buyers, prices, payments and feed data are untouched.

**CattleCare data:** only the CattleCare frontend was provided, not its FastAPI server or database, so there were no CattleCare records to import. Mapping if you have an export: `tag_number→cows.tag_no`, `name→name`, `breed→breed`, `gender→gender`, `lactation_stage→status` (lactating→milking), `health_status→health_status`, `weight_kg→weight_kg`, milk records→`cow_milk_records` (`recorded_date→recorded_on`, `liters→litres`, `fat_percent`), health events→`health_logs` (`event_date→log_on`, `title`, `severity`, `status`), breeding records→`breedings` (`event_date→breeding_date`, `semen_bull`, `expected_calving_date`, `result`, `notes`). CattleCare "farms" and "finance" pages were not carried over: Miloma has one farm per login and finance is Miloma's Income/Investment (Expenses were to be removed).

## Where milk numbers come from
- **Farm totals sold to buyers** (`milk_entries`) drive the dashboard, income and dues, exactly as before.
- **Per-cow records** (`cow_milk_records`) feed the "top cows" chart only. They are never added to farm totals, so nothing is double counted.

## Investments
`investments` rows are individual records (item = `product`, price = `amount`, date = `invested_on`). The total shown is `investment_summary()` (a database `SUM` over the farm's current rows) and is re-read after every add, edit and delete. Future dates are allowed.

## Security model
All rules are enforced by Row Level Security and SQL functions, not by the menu. `src/lib/roles.js` only hides links.
- Owner-only tables: buyer prices and payments, receipts, feed purchases, investments, investors, archived tables.
- Workers: cattle, per-cow milk, health, breeding, feed use, milk entries, read buyer names, read guides.
- Buyers have no farm (`current_farm_id()` is null), so every farm table returns nothing; they only reach their own data through `buyer_*` functions scoped to their own buyer record.
- Reference tables (diseases, schemes, feed guides, shared vet lines) are readable by owners and workers only.

## Known limits
- Guides (diseases, schemes, nutrition, helplines) were written for this project as general guidance. Check scheme rules and phone numbers before relying on them; edit rows in Supabase as needed. Tamil text for these guides is partly English; the interface itself is fully switchable.
- Tamil interface strings should be reviewed by a native speaker.
- Worker access is farm-wide (workers are not assigned to particular cattle).
- Retained Miloma screens (milk entry, income/buyers, feed, team, export, buyer portal) keep their original logic and use their original component styling, scoped under `.lg` and shown inside the new layout; the new and merged screens use Tailwind. 
