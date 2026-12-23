#!/bin/bash
# Cuts the 15-second version out of a rendered 46 s film, on the beat grid (120 BPM): hook and drop, layers, scan, search, mix, the room, end card.
# usage: cut15.sh in.mp4 out.mp4
set -e
IN="$1"; OUT="$2"; T=$(mktemp -d)
SEGS="1.5:4.5 7.5:9.5 12.5:14.0 17.5:19.0 21.0:22.5 33.0:35.0 42.5:46.0"
i=0; : > $T/list.txt
for s in $SEGS; do a=${s%:*}; b=${s#*:}; d=$(python3 -c "print($b-$a)"); fo=$(python3 -c "print($d-0.02)")
  ffmpeg -v error -y -ss $a -i "$IN" -t $d -af "afade=t=in:d=0.015,afade=t=out:st=$fo:d=0.02" -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 30 -c:a aac -b:a 256k -ar 48000 $T/s$i.mp4
  echo "file '$T/s$i.mp4'" >> $T/list.txt; i=$((i+1)); done
ffmpeg -v error -y -f concat -safe 0 -i $T/list.txt -c copy $T/joined.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $T/joined.mp4)
ffmpeg -v error -y -i $T/joined.mp4 -af "afade=t=out:st=$(python3 -c "print($D-0.8)"):d=0.8" -c:v copy -c:a aac -b:a 256k -movflags +faststart "$OUT"
rm -rf $T; ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
