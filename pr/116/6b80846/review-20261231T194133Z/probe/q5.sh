W=<scratch>/work; L=<scratch>/logs
until [ -e $W/q4.done ]; do sleep 5; done
mkdir -p $W/mclone/m
for w in main head; do bash $W/probe/try.sh $w race $L/slept.txt slept-one-ms-longer slept-twice-the-print waits-outside-sleep; done
echo done > $W/q5.done
