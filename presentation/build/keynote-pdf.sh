#!/bin/bash
# Usage: keynote-pdf.sh in.pptx out.pdf   (exports a PDF through Keynote.app)
IN="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
OUT="$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"
osascript <<EOF
tell application "Keynote"
  set d to open POSIX file "$IN"
  export d to POSIX file "$OUT" as PDF
  close d saving no
end tell
EOF
