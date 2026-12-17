#!/usr/bin/env bash
# usage: job-times.sh <run id>...   planted-defects job wall time and its runner step time
for r in "$@"; do
  printf "%s\t" "$r"; gh api "repos/KaneNguyen03/poke-life/actions/runs/$r/jobs" --jq '
    .jobs[] | select(.name == "planted-defects") |
    def secs(a; b): ((b | fromdateiso8601) - (a | fromdateiso8601));
    [.head_sha[0:7], (secs(.started_at; .completed_at) | tostring) + " s job",
     ((.steps[] | select(.name | test("RUNNER --tier pr")) | secs(.started_at; .completed_at) | tostring) + " s runner"),
     ((.steps[] | select(.name | test("npm ci")) | secs(.started_at; .completed_at) | tostring) + " s npm ci"),
     .runner_name] | @tsv' 2>/dev/null || echo "$r: no data"
done
