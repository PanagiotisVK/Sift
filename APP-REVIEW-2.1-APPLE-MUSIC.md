# Guideline 2.1 question, 29 Oct 2026: "Please specify Apple Music API in your app"

Submission fa435dca-725d-442c-be5e-95569aa81177. Goes back as 1.0.1 (28), with
Sift-Rights-Evidence-Corrected.pdf attached.

Cause: the notes, reply and PDF of 25 Sep claimed full-song playback through MusicKit.
The app has none, so the reviewer could not find it. Corrected everywhere below.

## App Review notes

Sift is a music-discovery app, usable with or without an account. This is version 1.0.1, build 28.

WHERE THE APPLE MUSIC API IS USED (your 2.1 question of 29 Oct):
1. Save to Apple Music: swipe right on a song in Discover, open the Finds tab, tap "Save to Apple Music". The button appears only once a song is saved. After the system permission prompt, Sift creates or updates a "Sift Finds" playlist in the user's library. Completing this needs an Apple Music subscription.
2. Similar artists: a background catalogue request made with a developer token while the Discover deck is built. It has no screen of its own and needs no sign-in.

CORRECTION: my earlier materials said Sift offers full-song playback through MusicKit. That was wrong. Sift plays no full songs. All audio is 30-second iTunes Search API previews. MusicKit JS is not used in the iOS app, only in the separate web version.

GUIDELINE 5.2.3: "Sift-Rights-Evidence-Corrected.pdf" is attached and replaces the earlier PDF. It lists every third-party content service, its use and its licence.

5.1.1 (account deletion): "Delete my account" is on the You tab in every signed-in state, including before a username is chosen. Deletion is immediate and permanent, with a two-tap confirmation. New in this build: deleting an account created with Sign in with Apple also revokes Sift's Sign in with Apple grant.

Demo account is pre-filled, so the deck populates on launch. Sign in with Apple and email signup: You tab. Friends are consent-based; any friend or requester can be blocked or reported from the Friends tab; usernames are filtered on entry.

## Reply to App Review

Hello,

Sift uses the Apple Music API in two places:

1. Saving to the user's library. Swipe right on a song in Discover, open the Finds tab, and tap "Save to Apple Music". The button appears only once a song is saved. After the system permission prompt, Sift creates or updates a playlist called "Sift Finds" in the user's library. Completing this needs an Apple Music subscription.

2. Catalogue lookups. While building the Discover deck, Sift requests similar artists from the Apple Music API using a developer token. This runs in the background, has no screen of its own and needs no sign-in.

I also need to correct my earlier materials: they said Sift offers full-song playback through MusicKit, and that is wrong. Sift plays no full songs. All audio is 30-second previews from the iTunes Search API. MusicKit JS is used only on the web version, not in this iOS app. The corrected evidence document is attached in App Review Information as "Sift-Rights-Evidence-Corrected.pdf".

This submission is now version 1.0.1, build 28. It also adds Sign in with Apple token revocation when an account is deleted.

Peter Vlahos
