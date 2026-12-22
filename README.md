# Ledgerly mobile

The iOS and Android app for Ledgerly, built with Expo SDK 58, Expo Router and TanStack Query against the Ledgerly backend (`/api/v1`).

## Run it

Needs Node 22 or later and the backend running (see the backend README).

```bash
npm install
cp .env.example .env        # point EXPO_PUBLIC_API_URL at your API
npx expo start
```

- **iOS simulator:** `http://localhost:4000/api/v1` works as is.
- **Android emulator:** use `http://10.0.2.2:4000/api/v1`.
- **A real phone:** use your computer's LAN address, e.g. `http://192.168.1.20:4000/api/v1`, on the same Wi-Fi.

Expo Go only supports SDK 58 once its store release is out. Until then, build and run it locally with `npx expo run:ios` / `npx expo run:android`, or build in the cloud with `npx eas-cli@latest build --profile development`.

```bash
npm run typecheck           # tsc --noEmit
```

## What's in it

| Area | Screens |
| --- | --- |
| Auth | Sign in, sign up, 6-digit email verification, forgot / reset password |
| Onboarding | First account with opening balance, optional business workspace |
| Overview | Total balance, this month's income / spending / net, 6-month cash-flow chart, accounts, budgets, upcoming bills, goals, recent activity, expected payments |
| Activity | Paged transaction list with search, type / status / account filters; add income, expense or transfer; detail, edit, post pending, void with reason, history |
| Plan | Budgets (weekly, monthly, custom; category limits; rollover; alert %), savings goals (contributions / withdrawals, optional account transfer, pause / complete / archive), bills, subscriptions and debts (pay, part-pay, skip, cancel), expected payments (receive, part-receive, cancel, income sources) |
| Insights | Income vs spending by month, category breakdown (spending or income), net worth; ranges from this month to this year |
| More | Accounts (edit, archive / restore), categories, workspaces (create business, rename, archive), profile & theme, default workspace, notification settings, password, signed-in devices, delete account, notifications inbox |

The workspace switcher sits at the top of every tab. Every screen reads only the selected workspace, so personal and business records never mix.

## How it follows the API's rules

- **Money is integer kobo.** Amounts are typed as naira text, parsed to kobo with string maths (`src/lib/money.ts`), and shown from the API's decimal strings through `BigInt`. No floating point touches a stored value.
- **Idempotency keys** go on every money-moving write (transactions, transfers, goal contributions, bill payments, expected payments). One key per user action, reused on retry, replaced after success (`useIdempotencyKey`).
- **Sessions:** the token from sign-in / verify is kept in the iOS Keychain or Android Keystore via `expo-secure-store`. On any 401 it's dropped and the sign-in screen shows; there's no refresh call.
- **Corrections, not edits:** editing a posted transaction sends a `PATCH`, which the server records as a reversal plus a new revision. Voiding posts the reversal. Reconciled transactions are shown as locked.
- **Pending vs posted:** future-dated transactions are forced to pending. Pending ones can be posted from the detail screen.
- **Viewers** (workspace role `viewer`) see everything but get no add / edit buttons.

## Layout

```
src/
  app/                  Expo Router routes
    (auth)/             sign-in, sign-up, verify, forgot-password, reset-password
    (app)/              signed-in stack (guarded), onboarding, detail and form screens
      (tabs)/           Overview, Activity, Plan, Insights, More
  components/           UI kit, charts, forms, workspace header
  lib/                  api client, session, workspace, queries, money, dates, theme, types
```

## Tools

| Feature | Where |
| --- | --- |
| CSV import | More › Import a bank statement, or an account's **Import CSV**. Pick the account and file, match the columns (suggested from the headings), then review every row: likely duplicates start unticked, invalid rows can't be imported, categories can be set per row. Nothing is recorded until you confirm. |
| Reconciliation | An account's **Reconcile**. Enter the statement date and closing balance, tick off what's on the statement until the difference is zero, then finish. You can also finish with an adjustment for the difference. The latest reconciliation can be reopened to fix a mistake. |
| Split transactions | **Split across categories** in the transaction form. Lines must add up to the amount to the kobo. |
| Recurring transactions | More › Recurring transactions. Pending by default; switch a rule to automatic, pause or end it. |
| Income allocation | More › Income allocation, or **Plan this income** on any posted income. Templates mix percentages and fixed amounts; lines can point to an account, goal or budget. Account lines get a **Move money** button that records the transfer. |
| Moves between workspaces | New transaction › Transfer › *Moving it to another workspace instead?* Recorded on both sides as an owner contribution or withdrawal. |
