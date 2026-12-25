# SNOUT

*Nose where it goes.* A piggy bank budgeting app that shows where your money goes.

- Import transactions from your bank as CSV files, and see spending by category, payee, account and how it was paid.
- Track regular payments separately, with weekly, 2 weekly, monthly and yearly totals.
- Installs to your phone's home screen and works offline.

## Privacy

Everything stays in your browser on your device. There is no server, account or tracking, and the page's security policy blocks it from connecting to any other site. Use **Back up** in the app to save a copy or move to another device.

Never commit bank CSVs or backup files to this repository. `.gitignore` skips the usual names.

## Hosting

It is plain HTML, CSS and JavaScript with no build step. To host it on GitHub Pages: **Settings > Pages > Deploy from a branch > main, / (root)**.

To run it locally: `python3 -m http.server`, then open http://localhost:8000.

| File | What it is |
| --- | --- |
| `app.js` | The whole app |
| `style.css` | Colours and layout |
| `sw.js` | Offline support. If you add a file the app needs, list it here and raise the number in `CACHE` |
| `fonts/` | Fonts, under the SIL Open Font License (licences included) |
