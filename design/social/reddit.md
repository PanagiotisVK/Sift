# Reddit drafts (written 2026-12-08)

Post after 1.1.3 is live. Check each subreddit's sidebar rules on the day: account age,
karma, flair, and whether self-promotion is allowed outside a weekly thread. Stay for the
first hour and answer every comment. P posts these himself, from his own account.

---

## r/SideProject

**Title:** I listen to a bit of everything (even songs in languages I don't understand), and finding more music I liked was harder than it should be, so I built an app for it

**Body:**

Hey r/SideProject! Solo dev here. Sift is my first app on the App Store, and it's free.

I like a bunch of different genres, even songs in languages I don't understand. But it was
always tough to find more songs based on what I already liked, especially from artists I'd never
heard of. Apple Music and Spotify (Spotify does it better) mostly kept recommending things I
already knew, so I wanted to make an easier way to find new songs.

So Sift works like this:

- You pick 2 artists or genres you love.
- It deals you a deck of songs, one at a time, each starting at **the best part** (not the intro).
- Swipe right to keep it, left to pass, up for "heard it". Anything you've heard is never served again.
- It learns from every swipe, and leans toward smaller artists instead of chart hits.

There's also a mascot, Shef (a little chef with a waveform mustache), because "Shef cooked your
deck" was more fun than "your recommendations are ready".

Some things I learned building it:

- The hardest part wasn't the swiping, it was keeping recommendations on-genre. If you say you
  like Kaytranada, a lot of "similar artist" data drifts straight into mainstream rap. I ended up
  checking every suggestion against genre tags from MusicBrainz, and pushing artists with huge
  audiences to the back of the line.
- First impressions are everything: the first song used to take ~10 seconds to load. Now it
  plays in half a second and the rest of the deck cooks in the background.

It's iPhone only for now (there's a web version too). Previews come from Apple Music; if you use
Spotify, every song has a Copy button so you can paste it into Spotify's search.

I'd really love feedback, especially: did the first deck you got actually feel like *you*?

App Store: search "Sift Music Discovery" (or https://siftmusic.app)

**First comment (post it yourself right after):**
Happy to answer anything about how it works under the hood. Also, if you drop 2 artists you
love, I'll tell you what Sift serves for them.

---

## r/ifyoulikeblank

This subreddit is for asking and answering "If I like X, what else will I like?". A promo
post will likely be removed. Two honest ways to use it:

### 1. Answer request threads (the main way)

Look for posts tagged **[IIL]** about artists Sift handles well (indie, electronic, soul,
alternative). Give a genuinely good answer first: three songs with a line each. Mention Sift only
sometimes, and only when it's true that's where you found them.

**Template:**

> If you like [their artists], try:
>
> - **[Song] — [Artist]**: [one line on why: same warm bass, same lo-fi vocals, etc.]
> - **[Song] — [Artist]**: [why]
> - **[Song] — [Artist]**: [why]
>
> (Full disclosure: I found these with a free app I built, Sift. You type 2 artists and it
> plays songs you've never heard, starting at the best part. Happy to run any other pair through it.)

How to fill it: run their two artists through `design/social/src/record.js` (or the app),
take the best three songs from the real run, and check them by ear. Only use songs you'd
actually recommend.

Keep it to roughly 1 in 4 answers mentioning Sift. The rest are plain good answers. That's what
builds the account's trust in the subreddit.

### 2. One "I made this" post, only if the rules allow it

Check the sidebar first. If self-promotion is allowed (or there's a weekly thread for it):

**Title:** [IIL] the feeling of finding a song nobody's played you before, WEWIL? (I built a free app for it)

**Body:**

> Bit of a meta one. I'm a solo dev and I built Sift, a free iPhone app where you give it two
> artists or genres and it plays songs you've never heard, each starting at the best part.
>
> Example: I typed Khruangbin & Tame Impala and it served Mild High Club, Mac DeMarco and Good
> Morning. Fred again.. & Four Tet gave me Logic1000, Joker and Channel Tres.
>
> Comment two artists you love and I'll reply with the 3 best songs it finds for you, app or no app.

The "comment two artists" offer is the hook: every reply is a real recommendation, which is what
the subreddit is for, and it shows what Sift does without a hard sell.
