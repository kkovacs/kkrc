#!/bin/sh
# Format a markdown table from stdin
awk -F'|' '{ l=$0; sub(/^ *[|]/, "", l); sub(/[|] *$/, "", l); n=split(l, c, "|"); if (n>m) m=n; for (i=1; i<=n; i++) { gsub(/^ +| +$/, "", c[i]); a[NR,i]=c[i]; if (length(c[i])>w[i]) w[i]=length(c[i]) } } END { for (r=1; r<=NR; r++) { printf "|"; for (i=1; i<=m; i++) printf " %-*s |", w[i], ((r,i) in a ? a[r,i] : ""); printf "\n" } }'
