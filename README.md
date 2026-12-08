# Online Money Saving System — Personal Tracker

Personal Tracker is a simple, responsive money-saving dashboard for recording income, spending, savings contributions, and progress toward personal goals.

## Features

- Dashboard with available balance, monthly income and spending, and total savings
- Monthly activity chart for income, spending, and savings
- Starts with zero balances and an empty transaction history
- Savings goals with target dates and progress bars
- Optional starting savings amount when creating a goal; it is also recorded as a savings entry
- Add savings contributions to a goal from the goal card
- Transaction history with type filters and search
- Monthly category budgets with spending progress, edit, and remove actions
- Monthly reports with totals, savings rate, and spending by category
- Playful money quests with activity-based XP levels and unlockable badges
- Full-page Transactions, Savings goals, Budget planner, and Reports views with direct URLs
- Scrollable dashboard with mobile navigation and direct links to each feature
- Sign-in and account creation screen with password confirmation and validation
- My Profile page with editable display name, email, membership date, and account totals
- Separate tracker data for each signed-in browser account
- Download transaction history as a CSV file
- Responsive layout for desktop, tablet, and phone
- Saves information in the browser with `localStorage`

## Technologies

- HTML5
- CSS3
- Vanilla JavaScript
- Browser `localStorage` API
- Web Crypto API for salted PBKDF2 password hashing

## Run the project

No installation or server is required for this front-end demo.

1. Open `index.html` in a modern web browser (or `auth.html`, which redirects to sign in).
2. Create an account, then sign in.
3. Use the sidebar to open Overview, Transactions, Savings goals, Budget planner, Reports, or My profile.
4. Add entries, goals, and category limits to see the dashboard and reports update.

You can also serve the folder with a local development server if you prefer. There are no external packages or build steps.

## Project files

```text
onlinemoneysaving/
├── auth.html    # Shortcut to the sign-in screen
├── auth.js      # Local account registration and sign-in behavior
├── index.html   # Sign-in/register screen, dashboard, features, and profile
├── style.css    # Layout, colors, scrolling, and responsive styling
├── app.js       # Tracker interactions, calculations, and user data
└── README.md    # Project information and run instructions
```

## Data storage note

This student project is a browser-only demo. Accounts and tracker entries are saved in the current browser on the current device; they are not uploaded to a server or synchronized with other devices. Passwords are stored as salted PBKDF2 hashes. Clearing browser storage removes the accounts and saved data. Existing tracker entries from before login was added are assigned to the first account that signs in.

## Project title

**Online Money Saving System (OMSS) — Personal Tracker**
