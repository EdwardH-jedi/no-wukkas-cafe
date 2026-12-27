# Changelog

What changed for players, release by release. `package.json` holds the version.

## 0.1.0 (unreleased)

The first public web build: the Day 1 trial, the Day 2 rush, a playable week and the practice bench.

### Play

- New look for every screen: bottle green, tile white and the machine's red, one clean typeface for headings, a title screen that leaves the café in view, and flat, easier-to-read panels during service.
- Day 1 barista trial: grind, pull a shot, steam the milk and pour a heart for Gaz, three goes.
- Day 2 morning rush: six customers order out loud; ring each order up by ear, make it, serve it, read the shift report.
- The week: Monday to Friday shifts with generated orders, shift events, tips and an autosaved save.
- Café upgrades shop between shifts: the price, a one-line effect, Owned once bought, and a refused buy says why.
- Endless Rush, unlocked once Monday is passed.
- Latte art practice: no customers and no clock; pour, review with reasons, reset, or watch Gaz's demo.
- Easy, Normal and Hard difficulty.
- Week 1 difficulty tuned from headless bot runs: Thursday and Friday arrive faster, and upgrades cost $15 to $100.
- Regulars come back: a correct serve to a regular builds affinity, and "the usual" can come up.
- Week shifts after the first skip Gaz's first-shift intro.

### Look

- The café: brick, floorboards, green tiles, terrazzo, beams and brass; low morning sun through the shop window onto a Surry Hills street with terraces and jacarandas; a pastry cabinet, plants, prints and a proper two-group machine. Chairs go up on the tables before opening and come down for the rush.
- People: shaped bodies, hair and clothes that fit who they are (hi-vis, scrubs, a cardigan, blazers); Gaz has an apron, a tea towel and a watch.
- Title: one menu board on the left with the café lit up beside it. The week's shifts hang as dockets on a rail, and each upgrade has an icon.
- Tickets tuck into a steel rail and feed out when they print; the shift report sits to the right on wide screens, so Gaz's face shows.
- The quiet buttons over the counter ("Bin it") have their own glass and can be read; on a phone, practice's buttons sit beside the jug-height buttons, not under them.

### Listening and service

- The daily listening challenge, at `?listen`: three spoken orders (easy, normal, hard), the same three for everybody that day in Sydney. Hear it, ring it up, see what was said. It opens without the 3D café, uses the browser's own voice and says so, and shows the order to read when the device has no voice.
- Replay, repeat (slow) and clarify at the register, with each one's patience cost shown on the button.
- Docket rail in arrival order with a patience bar per ticket; a misheard field is marked after a hand-back.
- Returning regulars show by name on their ticket.
- Event cards: choices with their cost, keys 1–3, placed clear of the cup.
- Gauges for the shot timer, steam temperature and both hands; the milk shows as text and an icon.
- Top chips for the shift, drinks served and walk-outs.
- Shift report: one screen for Day 2, the week and Endless, with listening and event rows.
- A result card after every serve, hand-back and walk-out: how happy they were, the tip, what they noticed, and what to do next.
- Kenji, an exchange student with Japanese-accented English, orders in Endless Rush; when a recording is missing, the browser voice keeps each speaker's accent where the browser has one.
- Spoken dialogue from pre-rendered clips with subtitles; without clips the game uses the browser's voice and says so.
- In the rush, subtitles start when the voice does, not before.

### Screens, settings and accessibility

- Title screen with Day 1, Day 2, The week, Endless, Practice, Scores and Settings; works by keyboard and trackpad.
- Shift select: Monday to Friday with locked, open and done states and the best grade.
- Settings: four volume sliders, voices on or off, subtitles, text size (Small, Medium, Large), learning mode.
- Colour-blind-safe milk labels (a shape and the name), reduced motion, and remappable keys with "Usual keys" to reset.
- Phone layout (390 px wide): the register sits under the tickets, and the subtitle box stays on screen at Medium and Large text.
- "Bin it" never sits under the register's "Ring it up".

### Scores

- Local Scores screen: the best Monday to Friday shift per difficulty and the Endless top 10.
- The shift report says "New best!" or shows the best so far.
- Gaz says so when a week shift beats your best.

### Sharing and playtests

- The page is titled "No Wukkas Café" and has a share description and preview image.
- Playtest log in Settings: Export log downloads this browser's shift records as JSON; Clear log empties it.

### Fixed

- An order line that loads slowly is still spoken instead of skipped.
- A reaction or walk-out line no longer plays after the customer has left.
- After pausing to the title, "Replay last line" no longer replays the old customer's order.
- The café murmur goes back to its normal level after a Hard shift.
- The bin chicken waits until nobody is mid-order before it walks in or honks.
- Day 1's shot timer says whether the shot is approaching, in range or over-extracted, shows a "Stop now" banner in the window, and explains that the training clock runs 3.4× fast.
- Day 1's second and third goes are judged on Gaz's own shot (full marks), not the first go's shot; the first go keeps its own score.
- Making a drink with someone at the register: the register panel waits, with their choices kept, until the drink is on the pass or binned, and Enter, R and clicks only work the machine meanwhile.
- The Day 1 pause menu has a "Title screen" button.
- Space no longer gets swallowed when a button has focus.
- Gaz's end-of-shift praise no longer says "Five for five" after six drinks.
- A line cut off while the browser has suspended audio stays cut off when sound comes back.
- Closing Settings while it waits for a new key stops waiting.
- Week 2 and later show the current shift's state correctly on the shift select.
- Saves, scores and the playtest log keep the last good copy when browser storage starts failing.
