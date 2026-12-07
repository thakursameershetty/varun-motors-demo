# Varun Motors · WhatsApp prototype

A clickable demo with dummy data: no backend, no database, nothing really sent. The dashboard uses SendON v2's own
stylesheet and icons (copied into `public/sendon/`), so it looks the same.

## Run

    npm start          # or: node server.mjs   (no install needed)

- Dashboard: http://localhost:5180/ (Overview, Inbox, Contacts, Campaigns, Numbers, Templates, Settings)
- Customer's phone: http://localhost:5180/whatsapp-demo

Open both in the same browser: they share the data (localStorage) and update each other live.

## Demo script

1. Contacts → **Add customer** (name, WhatsApp number, then each vehicle: model typed in, reg. no., bought on;
   **Add another vehicle** for more), leave
   "Start WhatsApp messages from today" on.
2. The phone tab switches to that customer and the welcome message arrives, with **Select Branch**.
3. On the phone, pick a branch, then tap **Book a Service** / **My Service Dates** / **Talk to Us**: the bot answers.
   "Talk to Us" or any typed question marks the chat **Needs you** in the dashboard Inbox, where the team can reply.
4. Press **Next day** (banner or phone page), or pick any day on the phone page's **Demo date** calendar: tomorrow's 9 AM greeting arrives. Keep going (Settings → +7 days) to
   reach the 1st free-service reminder (3 days before, day 30) and the checklist on the day; the 2nd is at day 180.
5. Type PAUSE / STOP / START on the phone to try opting out. In Contacts, open a customer to choose what they get:
   greetings every day / weekly / off, service reminders on or off, offers and campaigns on or off.
6. Campaigns → **New campaign**: pick a template (winter check-up, accessories week, …), send to all customers, one
   branch or one model, now or later. It lands on every customer's phone; the campaign page shows sent, read and
   replied as they happen. Paused and stopped customers are skipped.

Settings → Reset demo data puts the sample customers back.

## Files

- `public/js/store.js`: dummy data, the bot's schedule (welcome, daily greetings, service 1 and 2) and its replies
- `public/js/dashboard.js`: the six dashboard pages (SendON markup)
- `public/js/phone.js`, `public/css/phone.css`: the WhatsApp phone (dark theme, as in the reference recording)
