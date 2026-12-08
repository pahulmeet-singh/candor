# Setup guide: run Mockroom with payments, contact page and admin portal

This guide covers everything, including the three new features:

1. **Razorpay payments**: every slot costs **₹20** (change with `SLOT_FEE_RUPEES`).
2. **Contact us page** (`/contact`) that sends queries to your inbox with **EmailJS**.
3. **Admin portal** (`/admin`) with a **User / Admin** role picker on the sign-in and sign-up pages.

Nothing that already worked was removed. Booking, live sessions, AI feedback and resumes behave exactly as before.

---

## Step 0: what you need

| Thing | Free? | Where |
| --- | --- | --- |
| Node.js 20.19+ or 22.12+ | yes | <https://nodejs.org> |
| Supabase project (you already have one) | yes | <https://supabase.com> |
| Gemini API key (or `GEMINI_MOCK=true`) | yes | <https://aistudio.google.com> |
| Razorpay account, **Test Mode** keys | yes, no KYC needed for test mode | <https://dashboard.razorpay.com> |
| EmailJS account | yes (free plan has a monthly email limit) | <https://www.emailjs.com> |

---

## Step 1: install

From the project folder (the one that contains `server/` and `client/`):

```bash
npm run setup
```

Run this even if you had `node_modules` before: the client now also uses `@emailjs/browser`.

---

## Step 2: update the database (one SQL file)

Supabase dashboard → **SQL Editor** → **New query** → paste the whole of
`server/db/migrations/001_payments_admin.sql` → **Run**.

It only **adds** things (a `role` column on users, a `payments` table, a `blocked_slots` table). It does not delete or
change any existing data, and it is safe to run twice.

> Brand-new Supabase project? Run `server/db/schema.sql` instead (it already includes the same statements), then
> optionally `server/db/seed.sql` for the demo account.

---

## Step 3: Razorpay keys (Test Mode)

1. Sign up / log in at <https://dashboard.razorpay.com>.
2. Make sure the toggle at the top says **Test Mode**.
3. **Account & Settings → API Keys → Generate Test Key**. Copy the **Key Id** (starts with `rzp_test_`) and the
   **Key Secret** (shown only once, so save it).

Test Mode never moves real money. To accept real payments later you complete Razorpay's KYC, generate **Live** keys
(`rzp_live_...`) and put those in `.env` instead. No code changes are needed.

---

## Step 4: EmailJS (Contact us page)

1. Sign up at <https://www.emailjs.com>.
2. **Email Services → Add New Service → Gmail** (or any provider) → connect the inbox that should receive queries.
   Copy the **Service ID**.
3. **Email Templates → Create New Template**. Set:
   - **To Email**: your inbox (for example `you@gmail.com`)
   - **From Name**: `{{from_name}}`
   - **Reply To**: `{{reply_to}}` (so pressing Reply in Gmail answers the student)
   - **Subject**: `[Mockroom] {{query_type}}: {{subject}}`
   - **Content** (paste this):

     ```
     New message from the Mockroom contact form

     Name:        {{from_name}}
     Email:       {{from_email}}
     Type:        {{query_type}}
     Payment id:  {{payment_id}}
     Account:     {{account_email}}
     Sent:        {{sent_at}}

     Subject: {{subject}}

     {{message}}
     ```

   Save, and copy the **Template ID**.
4. **Account → General**: copy the **Public Key**.
5. Recommended: **Account → Security → Allowed origins**: add `http://localhost:5173` and your deployed site's URL, so
   nobody else can use your keys from their own website.

---

## Step 5: fill in the two `.env` files

If you do not have them yet: `cp server/.env.example server/.env` and `cp client/.env.example client/.env`.
Keep everything you already had, and **add** these lines.

**`server/.env`**

```env
# Razorpay
PAYMENTS_ENABLED=true
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
SLOT_FEE_RUPEES=20

# Admin portal: anyone who knows this code can create an admin account. Pick something hard to guess.
ADMIN_SIGNUP_CODE=choose-a-long-secret-code
```

**`client/.env`**

```env
NEXT_PUBLIC_EMAILJS_SERVICE_ID=service_xxxxxxx
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=template_xxxxxxx
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=xxxxxxxxxxxxxxx
```

The Razorpay **secret** stays on the server only. The EmailJS values are public by design (they end up in the browser
bundle), which is why step 4.5 locks them to your own domains.

---

## Step 6: start it

```bash
npm run dev
```

- Web app: <http://localhost:5173>
- API: <http://localhost:5000>

The API should print lines like:

```
API listening on http://localhost:5000  (development, AI: ..., payments: Razorpay ₹20/slot (test mode))
[ok]   Supabase reachable, tables found
[ok]   Payments and admin tables found
```

If you see `[warn] The payments / admin tables are missing`, step 2 has not been run on this Supabase project.
If the API refuses to start with `RAZORPAY_KEY_ID: is missing`, fill in step 5 (or set `PAYMENTS_ENABLED=false`).
After editing `client/.env`, stop and restart `npm run dev` (Next.js only reads it at start-up).

---

## Step 7: try the three features

### Create your admin account

1. Open <http://localhost:5173/register>.
2. Choose **Admin** under *Account type*, type the `ADMIN_SIGNUP_CODE` from `server/.env`, fill in the rest → **Create admin account**.
3. Next time, on the sign-in page choose **Admin** and you land straight in the admin portal.

Other ways to make an admin:
- From the portal: **Admin → Users → Make admin** on someone's row.
- With SQL (works even when `ADMIN_SIGNUP_CODE` is empty):
  `update public.users set role = 'admin' where lower(email) = lower('you@example.com');`

Students simply keep **User** selected. If a student picks **Admin**, sign-in is refused with a clear message.

### Book a paid slot (as a student)

1. Sign in as a normal user → **Book a session** → choose category, difficulty and a time.
2. The button now says **Pay ₹20 & book**. Razorpay Checkout opens.
3. In Test Mode, pay with any of these (from Razorpay's test docs):
   - **UPI**: `success@razorpay` (succeeds) or `failure@razorpay` (fails)
   - **Card**: `5267 3181 8797 5449` (Mastercard) or `4386 2894 0766 0153` (Visa), any future expiry, any CVV
   - **Netbanking / wallet**: pick any, then press **Success** on the mock bank page
4. After a successful payment you land on the booked session. The payment appears in **Admin → Payments**.

How it is kept safe: the server creates the order with the fixed amount. After Checkout, it checks Razorpay's
signature with your secret key **and** asks Razorpay for the payment's real status. The slot is booked only if
Razorpay says the ₹20 was captured. A failed, unfinished or wrong-amount payment shows a **"Payment failed"** popup and
books nothing. A slot cannot be booked without a verified payment, even by calling the API directly
(`POST /api/interviews` answers `402 Payment Required`).

To test a failure: pay with UPI `failure@razorpay`, or press **Failure** on the mock bank page, then close Checkout.

Razorpay Test Mode quirk: if you choose UPI and then *cancel* the payment, Razorpay's test mode reports it as
**successful**, so that slot is booked. This only happens with test keys.

### Joining a session

- A booked session can only be started **from its slot time until 20 minutes after it** (`SESSION_JOIN_MINUTES`).
- Pressing **Start session** earlier shows a popup with the slot's date and time and the joining window.
- If nobody joins within 20 minutes, the session is marked **Missed**, cannot be opened, and the student books a new slot.
- For testing only, `ALLOW_ANYTIME_START=true` in `server/.env` lets any session start at any time.

### Contact us

- Open <http://localhost:5173/contact> (works signed in or out; signed-in students also see it in the sidebar).
- Send a test message and check your inbox.

### Admin portal (`/admin`)

| Page | What you can do |
| --- | --- |
| **Overview** | Students, upcoming bookings, completed sessions, revenue, refunds due, average AI score, current settings |
| **Slots** | See who booked each slot. Select slots (or a whole day) and **Close** them for holidays or clashes, with an optional reason. **Reopen** any time. Cancel a booking. Closed slots show as "Closed" to students. |
| **Bookings** | Every session on the platform, search by student, filter by status, cancel |
| **Payments** | Every Razorpay order with its ids. Filter by status. **Mark refunded** after refunding in the Razorpay Dashboard. |
| **Users** | Everyone with an account, how many sessions they booked, give or remove admin access |

Refunds: when an **admin** cancels a paid booking, or someone pays for a slot that was taken a moment earlier, the
payment is flagged **Refund due**. Refund it in the Razorpay Dashboard (**Transactions → Payments → open payment →
Refund**), then press **Mark refunded** in the portal. When a **student** cancels their own booking, the fee is not
refunded automatically (the booking page tells them this, and points them to Contact us).

---

## Tests

```bash
npm test            # server + client unit and component tests (75 tests)
```

The end-to-end smoke script cannot complete a real Razorpay payment, so run it with payments off:
set `PAYMENTS_ENABLED=false` and `ALLOW_ANYTIME_START=true` in `server/.env`, restart the API, then `npm run smoke`.
Turn both back afterwards.

---

## Settings reference (new)

| Variable | File | Default | Meaning |
| --- | --- | --- | --- |
| `PAYMENTS_ENABLED` | server | `true` | `false` = free booking, exactly like before |
| `RAZORPAY_KEY_ID` | server | | Key Id from the Razorpay Dashboard (`rzp_test_...` or `rzp_live_...`) |
| `RAZORPAY_KEY_SECRET` | server | | Key Secret. **Never** put it in the client. |
| `SLOT_FEE_RUPEES` | server | `20` | Price of one slot in rupees |
| `ADMIN_SIGNUP_CODE` | server | empty | Code needed to sign up as Admin. Empty = admin sign-up switched off. |
| `SESSION_JOIN_MINUTES` | server | `20` | Minutes after the slot time during which a session can still be started |
| `ALLOW_ANYTIME_START` | server | `false` | Testing only: lets sessions start at any time. Replaces the old `SLOT_ENFORCE_WINDOW`, which is no longer used. |
| `NEXT_PUBLIC_EMAILJS_SERVICE_ID` | client | | EmailJS service |
| `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID` | client | | EmailJS template |
| `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY` | client | | EmailJS public key |

## Deploying

Same as before (see README section 3), plus: put the Razorpay and admin variables in the API host's environment, put
the three `NEXT_PUBLIC_EMAILJS_*` variables in the static host's build environment, and add the live site's URL to EmailJS's
allowed origins.

## What changed (for your viva)

| Area | Files |
| --- | --- |
| Database | `server/db/migrations/001_payments_admin.sql` (also appended to `schema.sql`) |
| Payments API | `services/razorpay.service.js` (order + HMAC signature check), `services/booking.service.js` (booking rules shared by free and paid booking), `controllers/payments.controller.js`, `routes/payments.routes.js` |
| Roles | `schemas/auth.schema.js`, `controllers/auth.controller.js`, `middleware/admin.js` (role read from the database on every admin request) |
| Admin API | `controllers/admin.controller.js`, `routes/admin.routes.js`, `schemas/admin.schema.js`; `/api/slots` now also reports `blocked` slots |
| Client: payments | `services/paymentService.js`, `services/razorpay.js` (Checkout script loaded on demand), `hooks/usePayments.js`, `app/(protected)/(app)/book/page.js` ("Pay ₹20 & book") |
| Client: roles | `components/auth/RoleToggle.js`, `app/(public-only)/login/page.js`, `app/(public-only)/register/page.js`, `AdminRoute` in `components/auth/ProtectedRoute.js` |
| Client: admin | `app/(protected)/admin/*`, `components/admin/AdminComponents.js`, `services/adminService.js`, `hooks/useAdmin.js`, `app/(protected)/admin/layout.js` |
| Client: contact | `app/(open)/contact/page.js`, `services/emailService.js`, `validation/contactSchemas.js`, `components/layout/FlexibleShell.js` |
| Tests | `server/src/services/razorpay.service.test.js`, `server/src/controllers/payments.controller.test.js`, `client/test/features.test.js` |

Also fixed along the way: after signing in, the app now reliably returns you to the page you were headed to (the
sign-in page's own redirect could win the race and always send you to the dashboard).

`generate_repo.sh` still has 7 stages; these new files are picked up by stage 7's closing "final polish" commit.
