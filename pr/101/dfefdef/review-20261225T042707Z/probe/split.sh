#!/usr/bin/env bash
# split.sh <raw> : writes <raw>.head and <raw>.body
node -e 'const fs=require("fs");const r=fs.readFileSync(process.argv[1]);const i=r.indexOf("\r\n\r\n");fs.writeFileSync(process.argv[1]+".head",r.subarray(0,i));fs.writeFileSync(process.argv[1]+".body",r.subarray(i+4));' "$1"
