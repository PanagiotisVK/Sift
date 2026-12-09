# Sift on TikTok and Instagram: setup guide

Written 2026-12-06. The working plan for both accounts, for Peter (**P**) and Claude (**C**).
Ideas and rules live in `ADVERTISING-IDEAS.md`; this file is the order to do things in.
Finished posts are in `design/social/posts/`, one folder each, with a `caption.txt`.

## How we split the work

- **P** creates the accounts, holds the passwords and two-factor codes, posts from the phone
  (that is where sounds get added), and replies to comments in his own voice.
- **C** makes the posts and captions, keeps this file current, and, once P is logged in on
  a computer, edits the profiles and reads the numbers.
- **C never logs in with a password.** Don't paste passwords into the chat. P logs in
  in Chrome himself; C works in the logged-in tab.
- **C never posts, comments, follows or sends a message without P's yes for that one
  action.** Profile edits need a yes too: "go ahead with the profile" covers that step.

## 1. Decide (P)

- [ ] **Handle: `@siftmusic.app` on both.** Checked 2026-12-06: free on TikTok and
      Instagram, and it matches the link people type. Taken: `@siftmusic` (Instagram, a
      London deep-house label) and `@sift.music`. Note `@siftmusicapp` on Instagram is a
      different app, "Sift • Music Cleanup", which also swipes through songs, so the Shef
      picture and the word "discovery" are what tell people which Sift this is.
      Backup handle: `@shef.sift`. Availability can change; signup confirms it.
- [ ] **A brand page, not a persona.** The account is Sift's own, so nothing needs
      disclosing. (A "guy who finds songs" persona needs "made by the developer of Sift"
      in the bio. See ADVERTISING-IDEAS.md.)
- [ ] **Account type, and with it the music.** As far as I know, Business accounts on
      both apps can only use each app's commercial music library, while personal and
      Creator accounts get the full catalogue under terms written for personal use. Sift's
      posts advertise an app, so **my recommendation is Business on both, with sounds from
      the commercial library or your own voice.** It keeps the account safe from takedowns,
      and on TikTok a Business account can, as far as I know, add a link in the bio without
      waiting for 1,000 followers. Check both points on screen while signing up; if they
      differ from this, tell C and this file gets corrected.
      **Checked 6 Dec 2026, TikTok:** the app no longer has a plain "Switch to Business
      Account". The only route is Business verification (company documents, the account
      name matching them), so @siftmusic.app stays a personal account for now. That means:
      no bio link until TikTok unlocks it (around 1,000 followers), and every post gets
      "Disclose post content → Your brand" with a sound from TikTok's commercial library or
      your voice. Instagram is a Business account.
- [ ] **Signup email:** `petervlahosk2000@gmail.com`, the Sift address. Password in a
      password manager, two-factor on.

## 2. Create the accounts (P, on the phone)

- [ ] Instagram: sign up with the handle above, then Settings → Account type and tools →
      Switch to professional account → **Business**, category **App Page** (or **Music**).
- [x] TikTok: signed up with the same handle (6 Dec). It stays personal: see the note in
      step 1 about Business verification.
- [ ] Log in to both on this PC's Chrome (or the Mac's), then tell C "go ahead with the
      profile".

## 3. The profile (C, once P is logged in and says go; or P by hand)

Files are in `design/social/profile/`.

| Field | Instagram | TikTok |
| --- | --- | --- |
| Picture | `avatar.png` | `avatar.png` |
| Name | `Sift · Music Discovery` | `Sift — Music Discovery` |
| Bio | see below (150 max) | see below (80 max) |
| Link | `https://ig.siftmusic.app` | `https://tt.siftmusic.app` |

Instagram bio:
```
Songs you've never heard, one swipe at a time 🎧
Type 2 artists you love. Shef cooks the rest.
Free on iPhone 👇
```

TikTok bio (in use from 9 Dec; no bio link until ~1,000 followers):
```
Songs you've never heard, best part first 🎧
Search "Sift Music Discovery" 📲
```
Once TikTok unlocks the link, swap the second line for `Free on iPhone 👇` and add `https://tt.siftmusic.app`.

- The two links are different on purpose: each counts installs separately in App Store
  Connect (Analytics → Acquisition → Campaigns). Never swap them or use the plain App
  Store link.
- If TikTok will not take a link yet, end the bio with `Search "Sift Music Discovery"`.
- Instagram highlights, once there is a story for each: covers are
  `highlight-how.png` (How it works), `highlight-finds.png` (Finds),
  `highlight-recipes.png` (Recipes), `highlight-togo.png` (To-go box).

## 4. The first week (P posts, C has the files ready)

| Day | TikTok | Instagram | Files |
| --- | --- | --- | --- |
| 1 | Photo post: Wrapped | Carousel: Wrapped | `posts/01-wrapped/` |
| 2 | Video: If you like Fred again.. & Four Tet | Reel: same video | `posts/02-if-you-like/video.mp4` |
| 3 | A Shef clip | Same clip as a Reel | On the Mac: `~/Desktop/Sift-Content/Videos/`, captions and order in `~/Desktop/Sift-Content/CAPTIONS.md` |
| 4 | A reply to a "2 artists or genres" comment (C makes it) | Carousel: If you like… | `posts/02-if-you-like/ig-*.png` |
| 5 | Build story: you, talking (ADVERTISING-IDEAS #11) | Same as a Reel | filmed by P |
| 6–7 | Reply videos to "2 artists or genres" comments (C makes them) | Stories with the link sticker | `posts/05-…` |

**Scheduled on TikTok (6 Dec, by C), all 6:00 PM New York time:** 02 Fred again.. & Four Tet on
7 Dec, 03 Khruangbin & Tame Impala on 9 Dec, 04 Kaytranada & Peggy Gou on 11 Dec. Each has a
TikTok-library sound, "Your brand" on, and passed TikTok's music copyright check. On 7 Dec all
three were swapped for the re-recorded versions (60 fps, open on a love) with the new captions.
TikTok Studio on the web can delete them, but a post with "Your brand" on can only be edited
in the TikTok app. Instagram's website can't schedule or add music, so the
same posts go up as Reels from the Instagram app (+ → Reel → add audio → More options /
Advanced settings → Schedule), captions in each post's `caption.txt`.

**Also scheduled (7 Dec evening, by C), 6:00 PM New York:** 05 Bon Iver & Sufjan Stevens on
8 Dec, 06 Mitski & Japanese Breakfast on 10 Dec, 07 Afro House & Black Coffee on 12 Dec. With
these the feed has a post every day from 7 to 12 Dec. Sounds: "In The Forest (Acoustic Indie)",
"Choices - Dreamy Indie", "Afro Vibes".

**Hashtags on the web uploader:** a hashtag typed into the description stays plain text (no
link, no reach) unless it is picked from TikTok's suggestion list: type `#tag`, wait for the
list, press Enter on the exact match. It turns bold when it took. 05-07 have real tags; the
7, 9 and 11 Dec posts went up with plain-text tags. A sound added in the web Sounds editor is
baked into the video and shows as "Original sound - SiftMusicApp", so that label does not
mean a post is silent.

**Re-scheduled 8 Dec (by C), all 6:00 PM New York, every one with a sound and 5 real tags:**
05 Bon Iver 8 Dec ("In The Forest (Acoustic Indie) (Instrumental)", Lesfm), 03 Khruangbin 9 Dec
("Funk Groovy bass rhythm", MoppySound), 06 Mitski 10 Dec ("Choices - Dreamy Indie", CAN-I),
04 Kaytranada 11 Dec ("Funky House Groove", Funky Jack), 07 Afro House 12 Dec ("Afro Vibes",
RealMusic), 08 Tame Impala & Arctic Monkeys 13 Dec ("Happy Indie Pop Rock - Instrumental"),
09 Frank Ocean & SZA 14 Dec ("RnB Love - Beats Instrumental", Lofi Coffee Shop). The live
7 Dec Fred again.. post went up silent (checked TikTok's own audio track) and stays as it is.
To check a post for sound, measure TikTok's copy: the files in `posts/` are always silent.
**Dead tags:** #newmusic shows "1 post" (restricted), now #musicrecommendations everywhere;
#psychedelic gives no suggestions, now #psychedelicrock.

- **Pin three posts** on each: Wrapped, the first "If you like" video and the build story.
- **Wrapped is time-limited.** Post 01 is worth most this week and nearly nothing in
  January. If the accounts aren't ready by about 15 December, skip it.
- **Swap in your real to-go box.** On your phone: You → My to-go box → Save Image, and use
  it in place of the example on Wrapped slide 3.
- **TikTok: tick "Disclose post content" → "Your brand"** on every post (web: Show more;
  app: More options). TikTok requires it for posts that promote your own product.
  A new account's first posts sit in "Content under review" (Only me) for a while; that's normal.

### Sound
The videos are silent on purpose. In the app's editor, add one of:
- **Your voice** (best for "If you like"): "I typed in Fred again.. and Four Tet. Here's what
  Sift cooked." Voice makes people stay.
- **A track from the commercial music library** that fits the genre, at low volume.
Not the songs from the deck, unless step 1 settled that the account may use them.

## 5. Making more posts (C)

Each "If you like" post is a real run of the web build, recorded in headless Chrome:
```
node   design/social/src/record.js "Artist one|Artist two" <scratch folder> 13
node   design/social/src/record.js "genre:Afro House|Black Coffee" <scratch folder> 13   # genres too, any mix
python design/social/src/make-post.py <scratch folder>
```
- The songs on the slides are whatever Sift served on that run, in order, minus songs by
  the artists typed in. They are never typed in by hand.
- Album art and artist photos are blurred in the recording (`record.js`), because they are
  not ours to post and some are an artist's face.
- **Reply to a comment in one command:** `design/social/src/reply.sh @handle "Artist|genre:Genre"`
  records a real run of their two picks and writes slides, video and caption.txt to
  `design/social/posts/reply-<handle>/`. Nothing is posted; P checks it and posts it as a
  video reply. Needs ffmpeg (installed on both machines; on the Mac in ~/.local/bin).
- A commenter's genre is matched to Sift's own genre name ("neo soul" → Neo-Soul); if Sift
  has no such genre the run stops, so pick the nearest one by hand. Onboarding needs two
  picks, which is why the ask is "2 artists or genres".
- Each post gets its own folder: `make-post.py <scratch folder> 03-khruangbin` writes
  `posts/03-khruangbin/` (slides, video, the run's `likes.json`). Then add a `caption.txt`.
- Static posts (carousels, covers) are HTML in `design/social/src/`, rendered by
  `node design/social/src/render.js`.
- **Read every name on the run before using it.** Runs differ, so record a pair two or three
  times and keep the best honest one. Drop a run that puts a household name in the top six
  (it undercuts "songs you've never heard") or anyone you wouldn't want Sift's name next to:
  the first Clairo run served a track featuring Kris Wu, convicted of rape in 2022.

Done: Fred again.. & Four Tet (02), Khruangbin & Tame Impala (03), Kaytranada & Peggy Gou (04),
Bon Iver & Sufjan Stevens (05), Mitski & Japanese Breakfast (06), Afro House & Black Coffee (07).
Tried on 7 Dec and skipped: **Charli xcx & Caroline Polachek** (both runs chart pop: Katy Perry,
Ellie Goulding, Lady Gaga), **Black Coffee & Keinemusik** (both runs chart EDM: Jung Kook,
Tiësto & Ava Max), **MF DOOM & Madlib** (three runs: Kanye West, Alicia Keys, Gorillaz). Watch
for duos made of the seeds: `make-post.py` leaves out songs whose artist contains a seed's
name, so Madvillain (MF DOOM + Madlib) would land on the slides as if Sift had found it.
Commenters' picks come first once there are any. Clairo & Men I Trust was tried three times
on 6 Dec and every run leaned on chart names (Lorde, Lana Del Rey, Rex Orange County); skip
that pair until the engine goes deeper there.

## 6. Every week

- [ ] **P:** post daily for the first 30 days; reply to comments the same day.
- [ ] **C:** read installs per campaign in App Store Connect (tiktok vs ig) and, if P is
      logged in, each post's views, 3-second hold, profile visits and link taps. Write the
      results into ADVERTISING-IDEAS.md under "How to judge a post".
- [ ] **Both:** after two weeks, drop the two weakest formats and double the two strongest.

**Noon slot added 9 Dec (by C), 12:00 PM New York, real tags, "Your brand" on:** 11 Swipe right
10 Dec (its own original sound, nothing added), 12 Shef doesn't do intros 11 Dec ("Playful Funky
Rhythm", Echoia), 13 Heard it 12 Dec ("Comedy Pizzicato", Korolkov), 14 Order up 13 Dec ("Cooking
Time", Lux-Inspira), 15 Beat drops 14 Dec ("Funny and Groovy", Audiosphere). The 6 PM "If you like"
posts are unchanged. Instagram: everything is on design/social/phone.html, in posting order.
Also at noon: 16 Spinning record 15 Dec ("Chill Vibes", Tollan Kim), 17 Mustache tingle 16 Dec
("Whistle Happy", Ferenc Hegedus). On Instagram these two are Stories with a link sticker (ig.siftmusic.app).
