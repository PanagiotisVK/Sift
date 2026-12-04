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

- [ ] **Make `siftmusic.app` resolve.** Verified: the domain still has no A record today, so
      it cannot go on an end card or in a bio. `.app` is HTTPS-only, so wait for the
      certificate before printing it anywhere. S · dash. Only you can do this one:
  1. At the registrar, add four A records for `siftmusic.app`: `185.199.108.153`,
     `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (GitHub Pages), and a CNAME
     `www` → `panagiotisvk.github.io`. Leave the Resend email records alone.
  2. GitHub → Sift repo → Settings → Pages → Custom domain → `siftmusic.app` → Save, then
     tick **Enforce HTTPS** once it is offered (can take up to a day).
  3. Do step 2 only after step 1 has taken effect. GitHub starts redirecting the
     `github.io` address to the custom domain straight away, so doing it early takes the
     site down until DNS catches up.
  4. Afterwards: the `og:url` / `og:image` addresses in `index.html` and `go.html`, and the
     Supabase site URL and redirect list, still say `github.io`. The old address should
     keep redirecting, but I have not been able to test that: straight after the switch,
     run one password reset and one email signup on the web build, and one Sign in with
     Apple on the phone. If any of them breaks, clearing the Custom domain box undoes it.
- [x] **Route by device.** `go.html`: iPhone and iPad → App Store page; everything else → the
      web build. Many TikTok viewers are on Android, and an App Store link is a dead end for
      them. Works at `panagiotisvk.github.io/Sift/go.html` after the merge, and at
      `siftmusic.app/go.html` once the domain resolves. `?c=tiktok` / `?c=ig` name the campaign.
- [x] **Smart App Banner tag** on the web build. iPhone visitors in Safari get Apple's own
      "Open in App Store" bar. (Only a real iPhone can show the bar; the tag is checked.)
- [x] **Link-preview tags** and a preview picture (`og-image.png`, Shef and "Songs you've
      never heard") on `index.html` and `go.html`. A pasted link now shows a card.
- [ ] **Fill in the provider id for campaign links.** `go.html` already builds them; it
      needs one number. App Store Connect → Analytics → Acquisition → Campaigns → Generate
      Campaign Link, copy the number after `pt=`, and put it in `var PT = "";` near the
      bottom of `go.html`. Until then `?c=` is accepted and ignored, and the link still
      works. Without it there is no way to tell which account produced an install. S · web
- [ ] **Finish the Shef screenshots** drafted in `02fac2a` and ship them with 1.1.1, so the
      store page matches the character people saw in the ad. M · dash
- [ ] **Merge `release-1.1.1` into `main`.** Verified: `main` is 5 commits behind and does not
      have the Shef rebrand. S

## 2. Stale things a new user will see

- [x] **"Sift · early access"** removed from the You-tab footer. The app is on the App
      Store now. I left "your taste lives on this device": the privacy policy says the same
      (on the device by default, Finds backed up for accounts), so my first note that it
      was wrong was itself wrong.
- [x] **The error toast is a plain sentence now** ("Something went wrong. Try that again.")
      in place of raw text like "(Failed to fetch)". The detail still goes in the log.
- [ ] **Sign in with Apple still asks for `name`** and throws it away (line 7067). S · build
- [x] **Stale Deezer comment** above the audio analysis corrected (I checked that Apple's
      preview host really does send the header the comment describes).
- [ ] **Delete Supabase test users** `+sift7251`, `+sift8842`, `+sift9163` if they are still
      there; they can show up in friend search. From notes. S · dash

## 3. Growth loops inside the app

- [ ] **App Store review prompt.** Verified: nothing in the code asks for a rating. Ask once,
      after a happy moment (third love in a session, or hitting the daily 20). Ratings are
      what make an ad click convert on the store page. M · build
- [ ] **Share cards as images.** Verified: all four share calls send text and a link only;
      nothing renders a picture. Three cards, text and Shef only, no album art:
  - [ ] the taste card (`#tasteCard`)
  - [ ] the daily sheet, including the empty-day "Guess I didn't cook" version
  - [ ] one find: "Shef found me this" with song and artist name
      PROJECT.md parked this until 1.0 was through review. It is. M · build
- [ ] **"Sift Wrapped", small version.** Verified: no recap exists. Even a one-screen
      December card ("412 heard · 61 kept · 88% new to me") gives users something to post in
      the weeks everyone posts Wrapped. M · build
- [ ] **A "What's new" card after an update.** Verified missing. 1.1 added Cookbook, sending
      songs, reactions and push; existing users have no way to find out. S · build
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
      headless Chrome, 17 checks, no dependencies. It caught a syntax error I introduced
      while making these changes. Run on Windows only so far; the Mac Chrome path is in
      the script but untried.
- [ ] Extend it to the real flow: onboard → card plays → love → appears in Finds. M
- [x] **Opt-in error report.** "send feedback" in the You tab now puts the last errors in
      the email body, where the sender can read and delete them. The app sends nothing itself.
- [ ] **VoiceOver pass.** Verified: no `role="dialog"` or `aria-modal` on any sheet and 26
      `aria-label`s in 8,400 lines. Reduce Motion is already handled. M · build

## 7. App Store page

- [ ] **Custom product pages**, one per ad theme (friends / deep cuts / Shef). Each gets its
      own URL, so the ad and the page it lands on tell the same story. M · dash
- [ ] **App preview video.** Must be captured on a device from the real app; no AI footage. M
- [ ] **Localise the listing text** for Greece, Germany, Turkey and Romania. Metadata only,
      no code. The engine already handles those scenes and non-Latin names. M · dash
- [ ] **Reply to every review** for the first months. S · dash

## 8. Money (after there are retention numbers)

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
