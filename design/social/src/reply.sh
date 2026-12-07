#!/bin/bash
# One comment -> one reply post.
#   design/social/src/reply.sh @handle "Artist|genre:Genre"
# Records a real Sift run of their two picks, builds the slides and video in
# design/social/posts/reply-<handle>/, and writes caption.txt. Nothing is posted:
# P reviews it and posts it as a video reply to their comment.
set -e
[ $# -eq 2 ] || { echo 'usage: reply.sh @handle "Artist|genre:Genre"'; exit 1; }
cd "$(dirname "$0")/../../.."
HANDLE="@${1#@}"; SEEDS="$2"
NAME="reply-$(printf %s "${HANDLE#@}" | tr -cs "A-Za-z0-9._-" "-")"
RUN="${TMPDIR:-/tmp}/sift-$NAME"; rm -rf "$RUN"
node design/social/src/record.js "$SEEDS" "$RUN" 13
SIFT_FOR="$HANDLE" python3 design/social/src/make-post.py "$RUN" "$NAME"
OUT="design/social/posts/$NAME"
PICKS=$(python3 -c "import json;print(json.load(open('$OUT/likes.json'))['seed'])")
TOP=$(python3 -c "import json;s=json.load(open('$OUT/likes.json'))['songs'];a=[];[a.append(n) for n in (x['artist'].split(',')[0].split(' & ')[0] for x in s) if n not in a];print(', '.join(a[:3]))")
cat > "$OUT/caption.txt" <<CAP
REPLY to $HANDLE ("$PICKS"). Post video.mp4 as a video reply to their comment.
Add a sound in the app. Slides ig-*.png / tiktok-*.png if you want a carousel too.

TIKTOK CAPTION
$HANDLE asked for $(echo "$PICKS" | tr 'A-Z' 'a-z'), shef cooked: $(echo "$TOP" | tr 'A-Z' 'a-z') 👇 comment 2 artists or genres and you're next. on spotify? tap copy on any song and paste it into spotify search #newmusic #musicdiscovery

INSTAGRAM CAPTION
$HANDLE asked for $PICKS. Shef cooked $TOP and more, each starting at its best part.
Comment 2 artists or genres and you're next.
On Spotify? Tap Copy on any song in Sift and paste it into Spotify's search.
Sift is free on iPhone. Link in bio.
CAP
echo; echo "Ready: $OUT"; cat "$OUT/caption.txt"
