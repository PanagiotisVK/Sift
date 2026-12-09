# Sift — advertising ideas for the TikTok and Instagram accounts

Written 2026-12-04. This adds to what already exists: the Higgsfield hook banks in
PROJECT.md (kitchen / villain / payoff) and the three Shef clips with captions in
`design/stories/captions.txt`. Nothing here repeats those.

---

## Account setup (do once)

The step-by-step version, with the handle, bios and who does what, is `SOCIAL-SETUP.md`.

- [ ] Same handle on both, with "sift" in it.
- [ ] Bio: one line saying what it does, then "Free on iPhone".
- [ ] **Say who runs it.** If the account is a persona ("a guy who finds songs") rather than
      Sift's own page, put "made by the developer of Sift" in the bio. Promoting your own
      product from an account that looks unconnected breaks the FTC's disclosure rule and
      both platforms' policies, and being caught costs more than the disguise earns.
- [ ] Bio link: `tt.siftmusic.app` on TikTok, `ig.siftmusic.app` on Instagram. Each one counts
      installs separately in App Store Connect (Analytics → Acquisition → Campaigns).
- [ ] Pin three posts: what Sift is, how a swipe works, why you built it.
- [ ] End card on every video: "Sift — free on iPhone" plus the words to search. Instagram
      captions are not tappable and many people search the store instead of tapping.
- [ ] Check which account type you pick on TikTok. As far as I know a Business account is
      limited to TikTok's Commercial Music Library, while a personal account gets the full
      sound library but its terms cover personal use. Confirm in the app before choosing.

## Series ideas

Each one is a repeatable format, so one idea is ten or more posts.

### 1. "Comment 2 artists or genres, I'll cook your deck"
Someone comments two artists or genres (any mix). You reply with a video: type them in, swipe the deck,
show the two best finds. Every reply is a new post, the commenter comes back to watch,
and others comment to get their turn. This is the one I would start with.

### 2. "This song has 400 listeners"
One find a day. Play the best part, show the listener count, tag the artist. Small
artists repost anything that names them, which puts Sift in front of their followers
for free.

### 3. Wrapped counter-programming (do it this month)
Wrapped lands in early December and everyone posts it. "Wrapped shows what you already
played. Here's what you haven't heard." Or: "My top 5 was the same five artists as last
year, so I tried this." It only works for a few weeks.

### 4. "I sent my friend 10 songs"
Send a deck, film them swiping, cut to the results screen: "loved 3 of 10". Couples,
siblings, a parent, a friend with opposite taste. It shows the 1.1 social features
without explaining them.

### 5. Street version: "Name your favourite artist"
Hand a stranger the phone. "Three swipes and you'll hear something you've never heard."
Their face when it lands is the ad. Campus, a record shop, a queue outside a venue.

### 6. "How many swipes until I know one?"
Set the dial to Adventurous and count swipes until a song you recognise appears. Then
do it on Cozy. It demonstrates the dial as a game.

### 7. "100 listeners or 100 million?"
Play five seconds, viewers guess in the comments, reveal. Ends on "the first one came
from Sift".

### 8. Genre rabbit holes
"Five days into UK garage", one song a day. On Instagram, a carousel: "5 afro house
songs you haven't heard", text cards in Sift's own type. Carousels get saved, and saves
are what Instagram rewards.

### 9. "If you like ___, swipe these"
People type "songs like Fred again" into TikTok search. Title the video that way and
show the deck that artist seeds. Naming an artist in text is fine; do not use their face.

### 10. Recipes from Shef's Cookbook
"Recipe: 2am drive." Show the saved recipe, then three songs it served. Viewers ask for
recipes in the comments, which feeds series 1.

### 11. The build story
"Apple rejected my app four times. Here is each reason." "I built this because my
recommendations were the same 40 songs." Your face, your voice, no polish. Solo-developer
stories do well, and the review saga is real material that nobody else has.

### 12. "Why your recommendations loop"
Twenty seconds on why streaming apps keep playing what you know (popular songs get
recommended, which makes them more popular). End on the "Why this song" sheet as proof
Sift shows its reasoning.

### 13. More Shef
The three clips exist. Next: Shef reacting to listener habits, as a short overlay on
real footage. "Shef watching you play the same song for the 400th time." "Shef when
you skip at two seconds."

### 14. Guest decks from small artists
Ask an artist with 1k–20k followers to pick 20 songs for a deck. It takes them twenty
minutes and it is theirs to post. (Already assessed in PROJECT.md; listed here because
this account is where the result gets published.)

## Hooks bank (2026-12-08)

The first second has to work with the sound off. Shef has held people best so far, so he
appears in every intro. Test one hook at a time on the same back half, and judge by the
3-second hold and link taps, not views.

1. "Swipe right on songs, not people." **Made: post 11** (`scenes.html?s=swipe`, 15 s, loops)
2. "Spotify kept recommending songs I already knew, so I built this."
3. "Every song starts at the best part. No intros."
4. "This song has 412 listeners. It's better than your whole playlist."
5. "Your Discover Weekly, week 1 vs. week 52." (same songs)
6. "Name 2 artists. I'll find you a song you've never heard."
7. "How many swipes until you find a new favourite song?"
8. "POV: your playlist has played the same 30 songs since 2019."

Recipe for a smooth one: draw it in `design/social/shef/scenes.html`, render with
`SHEF_FPS=240 SHEF_BLUR=4` (motion blur at 60 fps), write its sound from scratch timed to the
scene (`design/social/src/swipe-sounds.py` is the model), keep text clear of TikTok's buttons,
and make the last frame dissolve into the first so it loops.

## Growth and rewards (brainstorm, 2026-12-07)

### The rule every reward follows
A reward is earned when a friend **installs Sift and makes an account** from your invite
link, never for the act of sharing, posting or tagging. Apple's Guideline 3.2.2 bars
rewarding people for actions like rating the app or downloading other apps, and Instagram
and TikTok bar paying for shares or tags. "5 friends joined" is allowed; "share to 5 people"
is not.

What counts as "joined":
- They opened Sift from **your** link (the add-link already records who brought whom).
- They **made an account** (Sign in with Apple or a confirmed email) and picked a username.
- They **actually used it**: finished onboarding and swiped at least ~10 songs. This stops
  someone farming rewards with throwaway accounts.
- One reward per person, ever: a deleted-and-remade account doesn't count twice.

Until Sift Pro exists, rewards are saved as **Pro days** on the You tab and granted when Pro
launches. Say exactly that; never imply a date.

### Referral rewards
1. **Bring friends, earn Pro days.** 1 friend joins = 3 days, 3 = a week, 5 = a month. The
   friend gets a few days too, so the invite is a gift, not a favour.
2. **Founding Cook badge.** The first 500 people who bring in a friend get a permanent badge
   on their profile and taste card. Costs nothing; early users like being early.
3. **Shef's guest list.** Each friend who joins adds a Cookbook slot (the "invite reward"
   item in IMPROVEMENTS.md). Rewards with something that already exists.

### Sharing built into the app (no reward needed)
4. **Taste match.** "Our taste is 73% compatible. See yours →" with a link. The other person
   has to join to see their side.
5. **Sift Wrapped all year.** The to-go box exists; a monthly "Shef's November menu" gives a
   regular reason to post.
6. **"I found it first."** When a song you loved on Sift later blows up: "You found this 3
   months before it charted." Every brag is an ad. Needs a chart or listener-count check
   over time.
7. **Blind taste test.** Send a friend 5 songs with the names hidden; they guess which one
   you love most. A game they join to play.

### Community and creators
8. **"Comment 2 artists or genres"** (series 1 above). Every reply is a new post.
9. **Small artists.** "This song has 400 listeners" (series 2), tagging the artist.
10. **Guest Shef decks.** A local DJ or small artist curates a deck; Sift features it and
    they share it.
11. **Campus Shefs.** One student per school runs a campus page in exchange for free Pro.

### Moments
12. **"Beat Wrapped" week**, every December (series 3).
13. **Milestone posts** with real numbers: "Sift just served its 100,000th new song."

**First three to build:** taste match (4), friends earn Pro days (1), "I found it first" (6).

## Instagram-only

- [ ] Stories with a link sticker: the only tappable link outside the bio.
- [ ] Story polls: "Cozy or Adventurous?", "Kept or skipped?" with a song playing.
- [ ] Highlights: "How it works", "Finds of the week", "Recipes".
- [ ] Upload Reels natively. A TikTok watermark gets a Reel shown to fewer people.

## Working rhythm

- [ ] One post a day for the first 30 days. Volume finds the format; polish does not.
- [ ] Film in batches: ten "cook your deck" replies in one sitting.
- [ ] Keep the existing rule from PROJECT.md: one fixed back half, many hooks.
- [ ] After two weeks, drop the two weakest series and double the two strongest.

## How to judge a post

Views are not the number. In order:

1. Did people stay past three seconds?
2. Profile visits and link taps
3. Installs on that account's campaign link
4. Whether those installs come back (`usage_daily`)

A post with 2,000 views and 40 installs beats one with 200,000 views and 10.

## Lines to hold

- No AI-generated people praising Sift. (Already decided in PROJECT.md.)
- No real artist's face or likeness without written permission.
- Never put money behind a post that has a commercial song in it. Keep an original-audio
  cut of anything that might get boosted.
- No real album art in paid ads. Use the generated sleeves.
- Never say "coming soon". The app is live.
- Spotify: say only what is true today, in words: "On Spotify? Tap Copy on any song and
  paste it into Spotify's search." No Spotify logo or green, nothing that suggests a
  partnership, and never promise a Spotify connection (it needs ~250k monthly users, a
  company and Spotify's own approval). Social posts only; never in the App Store text.

## When there is budget

- Boost only posts that already worked unpaid (Spark Ads on TikTok).
- Apple Search Ads on the app's own name and "music discovery". Small daily cap.
