# CricFlash

Follow cricket in Hindi or English. Pick an international, domestic, women's or league match from the available listings. Search across groups by team, city, series or match ID. Paste a Cricbuzz match link to open a fixture outside the current list.

**मैच चुनें** दबाएँ। जारी, आगामी या पुराने मैच खोलें। टीम, शहर, सीरीज़ या Cricbuzz लिंक से भी खोज सकते हैं। समय भारतीय मानक समय (IST) में है। **पुराना स्कोर** का मतलब है कि ताज़ा स्थिति की पुष्टि नहीं हुई है। **समाप्त** के साथ दिख रहा स्कोर अंतिम है।

## Run and verify

Use Node.js 22 or later and Bash. There are no npm dependencies, API keys or paid subscriptions.

```sh
git clone https://github.com/americanboy20/CricFlash.git
cd CricFlash
npm run build
npm test
npm run validate
npm run dev
```

Open [the app](http://localhost:3000) or [the first Zimbabwe ODI](http://localhost:3000/?match=151679). The browser needs the worker routes. Opening the HTML directly will not load scores. The offline build regenerates `worker/index.js` and copies it to `dist/server/index.js`. Deploy that ES module separately to update a hosted instance. The [previous Pune deployment](https://cricflash-pune-27.youtuber-0195.chatgpt.site) has its own release process.

## Coverage and sources

- [Cricbuzz live](https://www.cricbuzz.com/cricket-match/live-scores), [upcoming](https://www.cricbuzz.com/cricket-match/live-scores/upcoming-matches), [schedule](https://www.cricbuzz.com/cricket-schedule/upcoming-series/all) and [recent](https://www.cricbuzz.com/cricket-match/live-scores/recent-matches) data populate the chooser. The server refreshes its list every three minutes. If a page fails, the app marks the list as partial. Coverage depends on what the provider publishes. Its page format and endpoints can change.
- On 28 December 2026 the [BCCI announcement](https://www.bcci.tv/news/article/indias-squad-for-zimbabwe-odi-series-is-announced) and [first ODI match centre](https://www.bcci.tv/matches/99495e36-73b6-4bb7-a58a-580bedadb400/india-vs-zimbabwe/match-details) confirmed India men vs Zimbabwe at Eden Gardens, Kolkata on 3 January 2027 at 2 pm IST. The [Zimbabwe ODIs](https://www.bcci.tv/series/international/c348c2a2-885d-4261-ba60-0af0c6ebf4ec/zimbabwe-in-india-9062) and [Australia Tests](https://www.bcci.tv/series/international/8ffad180-4e39-4c12-a7a5-dd972d16900d/australia-in-india-9063) have pinned board and Cricbuzz IDs in `src/fixtures.json`. To pin another official fixture, verify both IDs, teams, time and venue before adding a record. Other fixtures are discovered automatically.
- `src/data.json` contains the [Pune final](https://www.bcci.tv/matches/a22a8c66-5014-4f14-9ce8-dd38bb7f6c5a/india-vs-sri-lanka/scorecard) with [Cricbuzz deliveries](https://www.cricbuzz.com/live-cricket-scores/151668). It belongs only to match 151668.
- The worker checks match and batting team identity. Pinned BCCI scorecards also require the board ID, UUID, teams and start time. A BCCI final has priority. Two sources are labelled together only when their innings agree. Ball details require matching innings, totals, overs and wickets. A result without a supported innings may be unavailable. Original team names, grounds, dismissals and some match commentary can remain in English.
- The live badge requires active play, a successful recent check and a score timestamp under 140 seconds old. Cached scores and failed updates cannot trigger the badge. Completed scores remain marked final. Scores refresh about every 12 seconds while visible, with a slower retry after errors. Only the selected match is polled.

## Routes

| Route | Purpose |
| --- | --- |
| `/matches` | Combined fixture list and partial availability flag |
| `/match/{id}` | Resolve a numeric Cricbuzz match ID from the catalog or the match facts page |
| `/score/{id}` | Verified summary and available current innings details |
| `/score/{id}?innings=0` | Select a zero-based innings for delivery details |

Run the build after editing `src/` and commit the regenerated worker with the source. The tests use local data and simulated failures. To check real coverage, open the chooser, select a current match, compare the linked source, then take the browser offline and check the warning.

Barlow Condensed and Inter are included under the [SIL Open Font License](FONT-LICENSE.txt).
