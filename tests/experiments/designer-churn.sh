#!/bin/bash
# The designer churns (Josh, 2026-11-30: "I want the creator to churn"): rounds back to back, one summary line each.
#   tests/experiments/designer-churn.sh <folder> <first round> <last round>
set -e
D=$1
for n in $(seq $2 $3); do
  npx tsx --env-file=.env.local tests/experiments/designer-round.mts "$D" "$n" > "$D/round-$n.log" 2>&1 || { echo "round $n failed: $(grep -m1 -i error "$D/round-$n.log")"; exit 1; }
  echo "round $n: $(grep -m1 '^round' "$D/round-$n.log" | cut -c1-140) | $(grep -m1 'round-'"$n"': [0-9]' "$D/round-$n.log" | sed 's/.*: //') $(grep -m1 'head to head' "$D/round-$n.log" | sed 's/.*head to head/| head to head/')"
done
