# CricFlash

[Open CricFlash · ऐप खोलें](https://cricflash-pune-27.youtuber-0195.chatgpt.site)

India vs Sri Lanka · 3rd T20I · Pune · 27 December 2026

Switch between Hindi and English to follow the score, inspect batting and bowling figures, and review deliveries and over-by-over progress.

यह संस्करण पुणे के भारत–श्रीलंका मैच के लिए है। स्कोर अपडेट में देरी हो सकती है। इंटरनेट या फ़ीड रुकने पर आखिरी उपलब्ध स्कोर दिखाई दे सकता है।

## Run locally

Use Node.js 22 or newer and Bash. No npm packages are required.

```sh
git clone https://github.com/americanboy20/CricFlash.git
cd CricFlash
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). The server routes under `/score/` are needed for updates. Opening the HTML file alone will not run the app.

## Edit and test

Edit the page, styles and browser logic in `src/`. The build bundles both fonts, the flags and the saved match data into `worker/index.js`.

```sh
npm run build
npm test
npm run validate
```

The offline build uses the included match snapshot. The tests check delivery totals, scorecard entries, the chart, and the generated page against that fixture. The deployable ES module is `dist/server/index.js`. The hosted app has a separate deployment process. Pushing to GitHub alone does not change it.

## Data and assets

- The worker requests [Cricbuzz](https://www.cricbuzz.com/live-cricket-scores/151668/ind-vs-sl-3rd-t20i-sri-lanka-tour-of-india-2026) and [BCCI](https://www.bcci.tv/matches/a22a8c66-5014-4f14-9ce8-dd38bb7f6c5a/india-vs-sri-lanka/scorecard) data for this fixture. Availability and timing depend on those services. The bundled snapshot is a fallback, not a guarantee of the latest score.
- To adapt to a different fixture, update the feed URLs and ID checks in `src/backend.mjs`, the team details, player mappings and labels in `src/app.js`, the links in `src/index.html`, the data snapshot and tests.
- Barlow Condensed and Inter are included under the [SIL Open Font License](FONT-LICENSE.txt).
