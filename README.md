# ကဲကဲ POS

A simple point-of-sale for a retail shop. Prices are in Myanmar kyats (Ks); times are Myanmar time.

## What it does (v0.4)

- **Log in**: each staff member has their own account. **Owners** manage products, stock, staff and can
  edit or cancel transactions; **cashiers** sell, record payments and reprint receipts. Every sale records who made it.
- **New sale**: tap products or scan/type a SKU. Stock is checked as you add items.
- **Checkout**: enter the customer name and the amount paid (defaults to the full total); the rest is
  **credit**, and a customer name is required for it. One database transaction checks stock again,
  prices the order from the database, subtracts stock and records the sale. If anything is short, nothing changes.
- **Receipt**: opens and prints automatically after checkout, with paid and balance due for credit sales.
  Laid out for an 80mm/58mm thermal roll; also prints fine on A4.
  **Share** sends it as a PDF through the device's share menu (Viber, WeChat, Messenger...), or downloads it where that is unsupported.
  Computers open the print window after each sale; phones show the receipt with Share first.
- **English or Burmese**: the switch is on the login page and in the header, remembered on each device.
  Receipts follow it too; Excel files stay in English. Change the wording in `public/js/my.js`.
- **Phones**: menu along the bottom, the order opens from a bar, tables become cards. Can be added to the home screen.
- **Transactions**: filter by From / To date, only-with-credit, or include cancelled; click any column
  header to sort; **Export to Excel** (`kaekae_pos_transaction_YYYYMMDD_HHMM.xlsx`, sheets: Transactions, Items, Payments).
- **Credit owed at month end**: per customer, what was still unpaid on the last day of a chosen month; exportable.
- **Transaction page**: payment history and **Record payment** for later payments toward credit.
  Owners can **edit** items, quantities and customer (stock adjusts by the difference; old items keep
  their sale price), remove a mistaken payment, or **cancel** the sale (stock returned, kept in the list as Cancelled).
- **Products** (owner): add or edit products, add or remove stock (every change is logged), archive products you no longer sell.
- **Staff** (owner): add staff, reset passwords, disable accounts.

## Run it on your computer

Needs Node.js 22.13 or newer.

```bash
npm install
copy .env.example .env   # then edit OWNER_USERNAME / OWNER_PASSWORD
npm run seed             # optional: adds 5 sample products
npm start                # http://localhost:3000
```

Locally the data is in `data/pos.db`. The owner account is created from `.env` the first time the app starts
with no users. `npm test` runs the tests.

> Windows PowerShell blocks `npm` by default. Use `npm.cmd`, or run once:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## Put it online (free): Render + Turso

Render runs the website; Turso stores the data (Render's free plan erases local files on every restart).

1. **Turso database**: sign up at https://turso.tech, create a database (pick the location closest to
   Singapore), then copy its **Database URL** (`libsql://...turso.io`) and create a **token**.
2. **Render**: sign up at https://render.com with GitHub, choose **New → Blueprint**, select this
   repository. Render reads `render.yaml` and asks for:
   - `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`: from step 1
   - `OWNER_USERNAME`, `OWNER_PASSWORD`: the first owner login (8+ characters, use a strong one)
3. Open the `https://kaekae-pos....onrender.com` address Render gives you, log in, add your products on
   **Products** and your cashiers on **Staff**.

Every `git push` to `main` redeploys automatically.

**Free plan limits:** the site sleeps after 15 minutes without visits; the first visit afterwards takes
about a minute to load. Turso's free plan (5 GB) is far more than a shop needs.

## Change the receipt header

Edit `src/config.js` (shop name, address, phone numbers, footer), then push.

## Layout

```
src/config.js     shop details, time zone
src/db.js         database (libSQL: local file or Turso) + transaction helper
src/auth.js       passwords, sessions, staff accounts
src/products.js   products and stock changes
src/sales.js      checkout, receipts, transaction history
src/app.js        HTTP API, login checks (Express)
public/js/my.js   the Burmese wording
public/           the screens (plain HTML/CSS/JS, no build step)
render.yaml       Render deployment settings
test/             node:test tests
```
