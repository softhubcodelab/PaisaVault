# PaisaVault: Expense Tracker

A multi-page, installable expense tracker built with plain HTML, CSS and JavaScript (no frameworks or libraries).

## Pages
| Page | File | What it does |
|------|------|--------------|
| Home | `index.html` | Hero with live balance, totals, insights, recent transactions |
| Transactions | `transactions.html` | Full list, search, category / type filter, sort, edit, delete, refresh |
| Add Entry | `add.html` | Add or edit an entry |
| Analytics | `analytics.html` | Donut chart by category, 6-month bars, top expenses |
| Settings | `settings.html` | Theme, currency, install, PDF report, backup / import, sample data |
| About | `about.html` | What PaisaVault is and what you can do with it |

## Features
- Title, amount, category, date and Income / Expense type
- Choosing **Other** opens a required input for a custom category
- Total Income, Total Expense and Current Balance
- Edit, delete (with confirm), search and category filter
- Dark / light mode, remembered after refresh
- Data saved in localStorage
- PDF report download (made with plain JavaScript in `pdf.js`)
- Installable app that also works offline (manifest + service worker)
- Responsive, mobile friendly

## Files
- `common.js` shared code: storage, formatting, header / footer, theme, toast, install
- `home.js`, `transactions.js`, `add.js`, `analytics.js`, `settings.js` one script per page
- `pdf.js` builds the PDF report
- `style.css` styling, themes and responsive rules
- `manifest.webmanifest`, `sw.js` app install and offline support
- `favicon.svg`, `icons/`, `preview.jpg` favicon, app icons and link preview image
- `vercel.json` clean URLs (no `.html` in the address) and cache headers

## Deploy on Vercel
1. Put all files in a GitHub repo (keep the `icons` folder and `preview.jpg`).
2. Import the repo in Vercel. Leave the build command empty and the output directory as the root.
3. `vercel.json` turns on clean URLs, so pages open as `/transactions`, `/about` and so on.
4. The link preview image is `https://paisavault.vercel.app/preview.jpg`. If your site address is different, replace it in the `og:image`, `og:url`, `canonical` and `twitter:image` tags of every page.

## Run locally
Open `index.html` in a browser. For install and offline support use a server that supports clean URLs (for example `npx serve`) or deploy to Vercel, because service workers need http(s).
