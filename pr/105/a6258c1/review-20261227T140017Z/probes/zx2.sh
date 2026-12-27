#!/usr/bin/env bash
P=<scratch>/p2/zx2; Z=<scratch>/p2/src
Q=<scratch>/p7/v-X2-python-failure-is-empty-log/scripts/qa
source <scratch>/p2/zh.sh
ZIP=$Z/cut.zip probe "X2: a zip cut short"
ZIP=$Z/html.bin probe "X2: a body that is not a zip"
Q=<scratch>/p7/v-X3-sorted-not-zip-order/scripts/qa
python3 -I -c 'import zipfile
with zipfile.ZipFile("<scratch>/p2/zx2/order.zip", "w") as z:
    for n in ["0_build.txt", "1_api.txt", "10_e2e.txt", "2_web.txt", "build/system.txt"]: z.writestr(n, n + "\n")'
ZIP=$P/order.zip probe "X3: names whose sort differs from the zip order"
Q=<scratch>/clone/scripts/qa
ZIP=$P/order.zip probe "head: the same zip"
