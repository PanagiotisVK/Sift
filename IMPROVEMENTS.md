# Sift — improvement checklist

Written 2026-12-04 against `release-1.1.1` (TestFlight 40). Line numbers are that
branch's `index.html`. "Verified" means I checked the code or the live service today;
"from notes" means it comes from ROADMAP.md / PROJECT.md and I could not check it from here.

**Done on 2026-12-04, on the branch `feature/web-funnel`** (ticked below). Nothing is live
until that branch is merged into `main`, which is what GitHub Pages serves. The in-app
parts also need the next archive.

Size: **S** = under an hour, **M** = an afternoon, **L** = several days.
Ships via: **dash** = dashboard or DNS only, **web** = push to GitHub Pages, **build** = needs a new archive.

---

## 1. Before any ad goes out (these leak installs)

Ads send strangers to a link. Right now the link side is the weakest part of the funnel.

- [x] **`siftmusic.app` forwards to `go.html`.** Done 2026-12-04 at Porkbun and checked from
      outside: `siftmusic.app`, `www.`, `tt.` (TikTok campaign) and `ig.` (Instagram campaign)
      all answer over HTTPS and forward correctly. Resend's email records were not touched.
      How it was set up, for the record:
  1. Porkbun → Domain Management → `siftmusic.app` → Details → **URL Forwarding**.
  2. Add three forwards, each **temporary (302)**, path forwarding off:
     - (blank host) → `https://panagiotisvk.github.io/Sift/go.html`
     - `tt` → `https://panagiotisvk.github.io/Sift/go.html?c=tiktok`
     - `ig` → `https://panagiotisvk.github.io/Sift/go.html?c=ig`
  3. Do not touch the existing `send` and `resend._domainkey` records; those are email.
  4. Check in a private window that `https://siftmusic.app` opens without a certificate
     warning, on an iPhone and on a laptop.
- **Not recommended now: moving the web app itself onto `siftmusic.app`** (GitHub Pages
  "Custom domain"). An earlier version of this file suggested it without the cost. A
  browser keeps saved data per address, so every web user's taste, Finds and login would
  appear empty at the new address, and password reset, email confirmation and every
  shared deck and add-me link would start depending on a redirect. Forwarding gets the
  short link with none of that. Revisit only if the web app's own address starts to matter.
- [x] **Route by device.** `go.html`: iPhone and iPad → App Store page; everything else → the
      web build. Many TikTok viewers are on Android, and an App Store link is a dead end for
      them. Live at `panagiotisvk.github.io/Sift/go.html`; `siftmusic.app` will forward to it. `?c=tiktok` / `?c=ig` name the campaign.
- [x] **Smart App Banner tag** on the web build. iPhone visitors in Safari get Apple's own
      "Open in App Store" bar. (Only a real iPhone can show the bar; the tag is checked.)
- [x] **Link-preview tags** and a preview picture (`og-image.png`, Shef and "Songs you've
      never heard") on `index.html` and `go.html`. A pasted link now shows a card.
- [x] **Provider id for campaign links.** Filled in 2026-12-06 (`var PT` in `go.html`, read
      from App Store Connect's campaign link generator). `tt.siftmusic.app` now reaches the
      App Store as campaign `tiktok`, `ig.siftmusic.app` as `ig`. Installs show under
      Analytics → Acquisition → Campaigns once 5 or more people have installed from a link.
- [x] **Finish the Shef screenshots.** Done 2026-12-05 on the Mac (`6318c46`): five Shef
      panels recaptured from build 41 (to-go box, Share my vibe) and uploaded to the 1.1.2
      version in App Store Connect. Live since 1.1.2 was approved on 2026-12-07.
- [x] **Merge `release-1.1.1` into `main`.** Done 2026-12-04. Before that, `main` was 5 commits behind and did not
      have the Shef rebrand. S

## 2. Stale things a new user will see

- [x] **"Sift · early access"** removed from the You-tab footer. The app is on the App
      Store now. I left "your taste lives on this device": the privacy policy says the same
      (on the device by default, Finds backed up for accounts), so my first note that it
      was wrong was itself wrong.
- [x] **The error toast is a plain sentence now** ("Something went wrong. Try that again.")
      in place of raw text like "(Failed to fetch)". The detail still goes in the log.
- [x] **Sign in with Apple no longer asks for the name.** Done 2026-12-04 on
      `feature/polish-batch`: it asks for the email only. Sift never used the name. Check
      on the iPhone that signing in still works after the next build.
- [x] **Stale Deezer comment** above the audio analysis corrected (I checked that Apple's
      preview host really does send the header the comment describes).
- [ ] **Delete Supabase test users** `+sift7251`, `+sift8842`, `+sift9163` if they are still
      there; they can show up in friend search. From notes. S · dash

## 3. Growth loops inside the app

- [x] **App Store review prompt.** Built 2026-12-04 on `feature/togo-review`. It uses Apple's
      own rating sheet, as Guideline 5.6.1 requires (a home-made "enjoying Sift?" prompt is
      disallowed). Sift asks when someone with 5+ finds, who kept 2+ songs today, opens the
      Finds tab; never in the first two days, never within 30 minutes of an error, and at
      most every 60 days. iOS itself shows it at most three times a year. The You tab footer
      also has a permanent **rate Sift** link.
  - [ ] **Needs a Mac build to exist at all.** The call is native Swift (added to
        `SiftSocial.swift`, so no new file in the Xcode project). I could not compile it
        from Windows: if Xcode reports an error in `requestReview`, that is the place.
        In TestFlight the sheet appears but cannot submit a rating; that is normal.
- [x] **Share cards as images.** Built 2026-12-04 on `feature/share-cards`. Each button opens
      a preview of a 1080x1920 picture (text and Shef only, no album art, `siftmusic.app` at
      the foot) with **Share picture**:
  - [x] the taste card: **Share my vibe** on the You tab
  - [x] the daily sheet: **Share today**, including the empty-day "Guess I didn't cook." version
  - [x] one find: the share button on a Find; **Send the link instead** keeps the old behaviour
  - [ ] **Check on a real iPhone before submitting.** I could only run it in desktop Chrome.
        Two things to confirm in a TestFlight build: that **Share picture** appears (if the
        app's web view cannot share files, the sheet falls back to "Take a screenshot" and,
        for a find, the link), and that choosing **Save Image** in the iOS share sheet works.
        `Info.plist` gained the photo-saving sentence iOS requires for that
        (`NSPhotoLibraryAddUsageDescription`); run `./mac.sh` so the sync picks it up.
  - [ ] Count shares in `usage_daily` (needs a new column in Supabase), so there is a number
        for whether anyone uses them. S · build + dash
- [x] **The to-go box (Sift's small Wrapped).** Built 2026-12-04 on `feature/togo-review`. One
      share card: "My 2026 to-go box", songs kept, songs heard, % new, top genre, most-kept
      artist, deepest cut and top decade. **My to-go box** on the You tab opens it any time;
      each December the Finds tab offers it once ("Shef packed your 2026 to-go box"). It
      needs 5 finds. Finds are now dated and the heard count restarts each January, so next
      year's box is next year's only.
- [x] **A "What's new" note after an update.** Built 2026-12-04 on `feature/polish-batch`. The
      Welcome back screen shows "New in Sift" (share pictures, to-go box, Cookbook, sending
      a song) until Resume is tapped once. A first-time install never sees it. To show a
      new list after a later update, change `NEWS` in `index.html` (both the id and the items).
- [x] **Add to home screen, for the web build.** Built 2026-12-04 on `feature/polish-batch`.
      Ads send Android and desktop visitors to the web build; Chrome can install it as an
      app but hides the offer in a menu. The Welcome back screen now shows "Add Sift to
      your home screen" whenever Chrome is offering. Never appears in Safari or the iPhone app.
- [ ] **Invite reward.** "2 friends joined from your link" → a badge or an extra Cookbook
      slot. The friends table already knows who added whom. M · build

## 4. Retention

- [ ] **Pushes for people with no friends on Sift.** Verified: every push is social (song
      sent, songs loved, friend request, request accepted). A solo user never hears from the
      app. Add at most one a week: "an artist you follow released something" or "Shef has
      a new batch". M · build
- [ ] **Home-screen widget**: today's first find. Verified missing. L · build
- [ ] **Calibration deck on first run**: swipe 8 well-known songs before the real deck. It
      teaches the gesture and seeds taste. The one-time coach overlay exists; this replaces
      reading with doing. M · build
- [x] **Offline message.** Losing the connection now says "You're offline. Sift needs a
      connection." and coming back says "Back online".
- [ ] A fuller offline screen: Shef with "No signal, kitchen's closed" and a retry button. S · build

## 5. Recommendation engine

- [x] **Stay on-genre when MusicBrainz is busy or down.** Merged 2026-12-07 (`31b8991`), live
      on the web; on iPhone since 1.1.3 (43), live 2026-12-08. Busy: two retries per
      request. Down: a one-minute breaker keeps the first card at ~9 s instead of 25 s.
      Blank tag profile: Apple neighbours must share a label with a seed. Measured with
      musicbrainz.org blocked, Kaytranada + Peggy Gou: main served Lil Baby, Travis Scott,
      Gunna; the fix serves Disclosure, Flume, AlunaGeorge, ODESZA.
- [x] **First song in half a second.** Built 2026-12-07 (branch `feature/fast-first-card`).
      Start now plays a song by the first artist you typed (or a genre pick's anchor) straight
      from Apple, and builds the deck behind it. Measured in headless Chrome, brand-new user,
      alternating with today's code so network weather hits both:

      | Seeds | Today: first song | Now: first song | Now: rest of deck ready |
      |---|---|---|---|
      | Kaytranada + Peggy Gou | 11.2 s, 9.2 s | 0.5 s, 0.5 s | 6.7 s, 21.0 s |
      | Bon Iver + Sufjan Stevens | 2.0 s, 14.9 s | 0.5 s, 0.5 s | 3.6 s, 3.1 s |
      | Mitski + Japanese Breakfast | 15.9 s, 10.3 s | 0.5 s, 0.5 s | 8.2 s, 15.3 s |
      | Fred again.. + Four Tet | 15.3 s, 9.2 s | 0.5 s, 0.5 s | 16.4 s, 12.3 s |
      | Afro House + Indie Folk (chips) | 8.7 s | 0.6 s | 7.7 s |

      The deck builds no faster; it builds while a song plays. Swipe the first song before the
      deck is ready and Shef's kitchen comes back until it is. Undo, Finds and the why-sheet
      work on that first card. `record.js` waits for the deck before swiping and
      `make-post.py` squeezes that wait to half a second, so post videos keep their pace.
      Live on the web; on iPhone since 1.1.3 (43), 2026-12-08. The shared store below
      would still shorten the wait for the second song. S · build
- [x] **Half the chart pop, no more feature leaks.** Merged 2026-12-07, live on the web;
      on iPhone since 1.1.3 (43), 2026-12-08. Two fixes. (1) A pull is the artist's own song:
      Apple's song lookup also returns their features on other people's hits, so Syd
      served "ZAYN feat. Syd", Blood Orange served Mariah Carey and The Blessed Madonna
      served Dua Lipa. Now only songs the artist leads count, unless they lead fewer than two.
      (2) Household names wait their turn: neighbours with 20k+ ListenBrainz listeners
      are pulled after the quieter ones, never dropped. 20k catches 12 of 19 chart names and
      1 of 30 genuine finds (Beck). Measured in headless Chrome, brand-new user, 12 decks of
      20 cards each side, alternating with the old code:

      | Seeds (2 decks each) | Before: chart cards | After |
      |---|---|---|
      | Black Coffee + Keinemusik | 12 | 3 |
      | Charli xcx + Caroline Polachek | 9 | 3 |
      | Mitski + Japanese Breakfast | 5 | 0 |
      | Bon Iver + Sufjan Stevens | 5 | 4 |
      | Kaytranada + Peggy Gou | 5 | 5 |
      | Fred again.. + Four Tet | 4 | 3 |
      | **All** | **40 of 237 (17%)** | **18 of 240 (7.5%)** |

      Feature leaks went from 30 to 0. The seeds' own songs held at 20-21%. Where the old code
      served Calvin Harris, Avicii and Dua Lipa in a Black Coffee deck, the new one serves
      Jamie xx and Au/Ra. Taylor Swift duets no longer come up as "More from Bon Iver".
      S · build
- [x] **"Because you loved X" answers with the quieter neighbours too.** Merged 2026-12-07,
      live on the web, on iPhone since 1.1.3 (43). After the fix above, 10 of the 18 chart
      cards left came from this path ("Espresso" after a Charli xcx song, "Anti-Hero",
      "Believer"). Same 20k rule, over the song's 15 closest matches instead of 10. Trap:
      ListenBrainz's similar-recordings rows carry no artist ids (`artist_credit_mbids` is
      null), so the first version counted everyone as 0 listeners and did nothing. Artist
      ids now come from one `/1/metadata/recording?inc=artist` call (~0.6 s). Measured on
      the 258 loved songs from both benchmarks, comparing the two answers each version
      gives: household names 97 of 516 (19%) → 10 of 516 (2%). Portishead → Zero 7 and
      Morcheeba instead of Massive Attack; Radiohead → Joy Division and Mazzy Star instead of
      Pixies and The Smiths; Frank Ocean → Steve Lacy instead of Tyler, The Creator. The
      full deck benchmark couldn't see it: decks swing too much (the version that did
      nothing scored 25 vs 18). S · build
- [ ] **"Reaching further out…" can cross through a household name.** A Portishead + Massive
      Attack deck went to Gorillaz, then Queen, ZZ Top and Lynyrd Skynyrd. The 2-hop bridge
      is picked for genre fit, not size; a bridge with 20k+ listeners lands among other
      household names. Prefer quiet bridges the way `fameLast` prefers quiet targets. S · build
- [x] **Shared MusicBrainz store: the deck is ready in ~4 s instead of ~12 s.** Built and
      deployed 2026-12-08, live on the web; iPhone gets it with the next build (1.1.4).
      Measured in headless Chrome, brand-new user each run, alternating with the live app:

      | Seeds (2 runs each) | Live app: deck ready | With the store |
      |---|---|---|
      | Fred again.. + Four Tet | 17.4 s, 10.7 s | 2.0 s, 5.1 s |
      | Kaytranada + Peggy Gou | 13.3 s, 12.8 s | 5.6 s, 3.6 s |
      | Mitski + Japanese Breakfast | 12.2 s, 10.7 s | 6.1 s, 6.1 s |
      | Bon Iver + Sufjan Stevens | 8.7 s, 7.6 s | 3.1 s, 3.1 s |

      First song unchanged (0.5 s), songs on-genre as before. How it works: Supabase tables
      `mb_artist` (artist name, aliases and tags by MusicBrainz id), `mb_name` (name-search
      answers for artists people seed with, by nameKey) and `mb_want` (requests). Anyone can
      read; only the `mb-fill` edge function writes, with data it fetched from MusicBrainz
      itself (one batched request covers 100 artists), under a 70-second lease, called by
      pg_cron every minute when something is queued. Phones ask for a missing artist by
      MusicBrainz id only, so nobody can put fake tags in front of other users and nothing
      typed is saved. Each store read is capped at 1.2 s, then the app asks MusicBrainz as
      before. Files: `supabase/2026-12-mb-store.sql`, `supabase/functions/mb-fill/index.ts`.
      The privacy policy has a sentence about it. The store fills itself as people use the
      app; the first person to seed with an artist still waits on MusicBrainz. M · build
- [ ] **Listen time as a signal.** Verified missing. A skip at 2 seconds and a skip at 25
      seconds count the same today. M · build
- [ ] **Late-deck chart drift** (the `pool < 3` fallback, line 3225). It was "the next engine
      fix" in September. The condition has changed since, so re-run the benchmark before
      touching it. M · build
- [ ] **Same-name artist tiebreak** on Apple (four "Akcent"s; currently right by luck).
      From notes. M · build
- [ ] **Score decay**: an artist loved in July should not dominate in December. Verified
      missing. S · build
- [ ] **Decide what happens to `sift-pro-seed-songs`.** One unmerged commit from August:
      "Hand Shef the songs you already love". It is the planned Pro headline and it is
      sitting on a branch. Free onboarding, or paid? M
- [ ] **Love-rate per source** in `usage_daily`. Today it stores opens, swipes, loves and
      decks per device per day. Adding which path produced each love (seed / neighbour /
      2-hop / "because you loved") turns tuning into a measurement. Still anonymous. M · build

## 6. Reliability

- [x] **A smoke test.** `npm run smoke` (`scripts/smoke.js`): opens the app and `go.html` in
      headless Chrome, 52 checks, no dependencies. It caught a syntax error I introduced
      while making these changes. Run on Windows only so far; the Mac Chrome path is in
      the script but untried.
- [ ] Extend it to the real flow: onboard → card plays → love → appears in Finds. M
- [x] **Opt-in error report.** "send feedback" in the You tab now puts the last errors in
      the email body, where the sender can read and delete them. The app sends nothing itself.
- [ ] **VoiceOver pass.** Partly done 2026-12-04 on `feature/polish-batch`: all 11 sheets are
      now announced as named dialogs, and the swipe buttons (Nope, Heard it, Love, Play)
      have spoken names. Reduce Motion was already handled. Still to do, and it needs a
      real iPhone with VoiceOver on: swipe through each screen and listen; check that
      focus moves into a sheet when it opens and back out when it closes. M · build

## 7. App Store page

- [ ] **Custom product pages**, one per ad theme (friends / deep cuts / Shef). Each gets its
      own URL, so the ad and the page it lands on tell the same story. M · dash
- [ ] **App preview video.** Must be captured on a device from the real app; no AI footage. M
- [ ] **Localise the listing text** for Greece, Germany, Turkey and Romania. Metadata only,
      no code. The engine already handles those scenes and non-Latin names. M · dash
- [ ] **Reply to every review** for the first months. S · dash

## 8. Money (after there are retention numbers)

- [ ] **MusicBrainz licence for genre tags.** Found 2026-12-07: names and IDs are CC0, but
      the tags the engine uses as genres are CC BY-NC-SA. Emailed support@metabrainz.org
      from hello@siftmusic.app. **Answered 2026-12-08 by Nicolás Tamargo (MetaBrainz):**
      - Sift counts as commercial, but no fee now. Register as a **"stealth startup"**
        (free) at metabrainz.org/supporters/account-type. That commercial agreement covers
        the tag/genre data too, pre-revenue.
      - Get back in touch at **~$500/year of income** to agree a support amount.
      - **Attribution required**: help/about section, maybe the App Store entry. Already in
        the app's About note, support.html, terms.html and privacy.html.
      - **Server-side cache is fine** ("win-win"). Rate limits are per IP, so a server
        fetching for everyone would get 1 req/s in total; the suggested setup is the one
        planned: phones check our store first and send back what MusicBrainz returned.
      Done 2026-12-08: thanks sent; MetaBrainz account `siftmusic` (contact hello@siftmusic.app)
      applied for Stealth Start-Up, state Pending until they review it. To do: verify the
      email; optionally add a MusicBrainz credit line to the App Store description.
      S · account
- [ ] Confirm **Small Business Program** enrolment (15% instead of 30%). From notes. S · dash
- [ ] **Sift Pro**: verified nothing is built. Shape already decided in PROJECT.md:
      $2.99/month, $19.99/year, selling the Apple Music library import. L · build

## 9. Later

- [ ] Android build (the web core is done)
- [ ] iPad layout
- [ ] Group decks or taste battle (one, not both)
- [ ] "More like this one" from any find

---

## If you only do five

1. `siftmusic.app` resolving, with device routing
2. Smart App Banner and link-preview tags
3. Campaign links per account
4. Review prompt
5. Share cards as images

The first three need no build and decide whether ad views can become installs at all.
The last two make each install worth more.
