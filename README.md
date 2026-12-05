# Twenty-Nine · The Card Room

A responsive, dependency-free browser game and interactive tutorial for the South Asian card game 29.

- **Guided hand:** Learn with a fixed deal. Bid, pick hidden trump, lead a trick, reveal trump, and finish all eight tricks with contextual feedback.
- **Practice match:** Shuffled deals, a computer partner and two opponents, optional hints, and a choice of 28 or 29 card points.
- **Interface:** Touch and keyboard controls, optional synthesized audio, and system reduced-motion support. No accounts, wagers, tracking or external assets.

Open `index.html` or serve this directory with any static HTTP server. The app makes no network requests for gameplay.

## House rules

32 cards, four players, opposite partners. Rank: J, 9, A, 10, K, Q, 8, 7. Card values: 3, 2, 1, 1, 0, 0, 0, 0. Bid 16–28 from your first four cards; pass drops out, and bids must raise. The high bidder chooses a secret trump from those four cards, then all get four more. Follow suit if possible. A player who cannot follow suit may call for trump; the caller must play trump if they hold it. Once revealed, trump takes precedence immediately. Optional last-trick bonus. The bidding team gets +1 or −1 depending on the contract. Match ends at either team's +6 or −6. This beginner table omits pairing, doubles, solo hands and equal bids. See [Pagat’s Twenty-Nine rules and variations](https://www.pagat.com/jass/29.html).

## Verification

Run `node tests/rules.cjs`. To run the browser verification, make Playwright available (for example, `npm install --no-save playwright && npx playwright install chromium`), then run `node tests/browser.cjs`. Set `TEST_URL` to exercise a deployed site or `CHROMIUM` to use an installed Chromium binary.
