#!/usr/bin/env bash
# per case and block: patched runs that failed with catches matched and a ✖ line; clean runs rc=0 with ✔ line and tests=1; max load
awk -F'\t' '
{ id=$3; blk=$2; mode=$4; load=$7; sub("load=","",load); rc=$8; sub("rc=","",rc); key=id"\t"blk;
  keys[key]=1; if (load+0>maxl[key]) maxl[key]=load+0;
  if (mode=="patched") { pn[key]++; if (rc!="0" && $10=="catches=yes" && ($11 ~ /^✖ / || $11 ~ /^FAIL /)) pok[key]++ }
  else { cn[key]++; if (rc=="0" && $10=="catches=no" && ($11 ~ /^✔ / || $11 ~ /1 passed/) && ($12 ~ /tests=1 / || $12 ~ /1 passed/)) cok[key]++ }
}
END { for (k in keys) printf "%s\tpatched %d/%d\tclean %d/%d\tmaxload %.2f\n", k, pok[k], pn[k], cok[k], cn[k], maxl[k] }' <scratch>/logs/runs.tsv | sort
