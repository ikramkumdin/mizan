# MIZAN · ሚዛን · ميزان

**Your money, in balance.** A personal planner and money companion: plan your days, weeks and months on one calendar, track what you earn and spend, and save for the things you want.

*Spend mindfully. Save purposefully. Live freely.*

## What's inside

- **Calendar planner**: month, week and day views. Tap a day to plan work, life, travel, health, family, learning, faith, money and home. Plans can repeat (daily, weekdays, weekly, monthly), and a repeating plan can be removed for one day only.
- **Focus**: intentions for the month, the week and each day.
- **Money on the calendar**: every day shows what you spent, what came in and which bills are due.
- **Money**: accounts (cash, bank, mobile money, cards) in ETB and other currencies, income, expenses, transfers, monthly budgets, and bills and subscriptions you can mark as paid.
- **Income**: one card for every job or client, with paydays on the calendar, salaries paid in USD and converted to birr, and a saving plan that splits each payment into your goals.
- **Savings and wishlist**: goals with progress and "how much per month" to reach them on time. "Save for this" turns a wish into a goal; when it's reached, "Buy it" records the purchase from the goal.
- **Overview**: a balance scale that tilts with your month, today's plans, your week, upcoming bills, budgets, goals and a "life balance" view of where your plans went.
- **Reports**: 6-month trend, spending by category, savings rate, plans kept, CSV export.
- **Shopping lists** with expected and actual prices.
- Works offline and installs on your phone (PWA).

## Stack

React 19 · TypeScript · Vite · Firebase (Google sign-in, Firestore with offline cache) · Vercel.

Data lives at `users/{uid}/…` in Firestore, and `firestore.rules` lets each person read and write only their own space. Without Firebase settings the app runs in **demo mode** with example data kept in the browser.

## Set up

1. Create a Firebase project. Turn on **Authentication → Google** and **Email/Password**, and **Firestore** (production mode).
2. In Firestore → **Rules**, paste `firestore.rules` and publish.
3. Register a web app, then put its config into Vercel → Settings → **Environment Variables** using the names in `.env.example`. Never commit a real `.env`.
4. In Firebase → Authentication → Settings → **Authorized domains**, add your Vercel domain.
5. Deploy on Vercel (Vite is detected automatically).

```bash
npm install
npm run dev     # demo mode unless .env.local has the Firebase values
npm run build
```
