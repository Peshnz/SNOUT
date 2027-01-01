# SNOUT

*Nose where it goes.* A piggy bank budgeting app that shows where your money goes.

- Import transactions from your bank as CSV files, and see where your money goes by category. Moves between your own accounts are matched and left out.
- Track regular payments separately, with weekly, 2 weekly, monthly and yearly totals.
- Installs to your phone's home screen and works offline.

## Privacy

Your data stays in your browser on your device. There is no SNOUT server, account or tracking.

**Live feeds are optional.** If you turn them on, SNOUT reads your transactions from [Lunch Flow](https://www.lunchflow.app) through a private relay you run on your own Cloudflare account (see `feed/`). The relay holds your Lunch Flow key, only reads, and stores nothing. The page's security policy only lets it connect to `workers.dev` addresses.

 Use **Back up** in the app to save a copy or move to another device.

Never commit bank CSVs or backup files to this repository. `.gitignore` skips the usual names.

## Hosting

It is plain HTML, CSS and JavaScript with no build step. To host it on GitHub Pages: **Settings > Pages > Deploy from a branch > main, / (root)**.

To run it locally: `python3 -m http.server`, then open http://localhost:8000.

| File | What it is |
| --- | --- |
| `app.js` | The whole app |
| `style.css` | Colours and layout |
| `sw.js` | Offline support. If you add a file the app needs, list it here and raise the number in `CACHE` |
| `feed/` | The optional relay for live bank feeds |
| `fonts/` | Fonts, under the SIL Open Font License (licences included) |
