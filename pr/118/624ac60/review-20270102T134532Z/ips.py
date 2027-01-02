import re,sys,subprocess,glob,json
S=sys.argv[1]; p=re.compile(r'\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})\b')
for f in sorted(glob.glob(S+'/scan/run/*/transcript.jsonl')):
    c=f.split('/')[-2]; h=json.load(open(f'{S}/r2/{c}/meta.json'))['head']; v=set(p.findall(open(f).read()))
    for x in sorted(v):
        r=subprocess.run(['git','-C',S+'/clone','grep','-l','-F',x,h],capture_output=True,text=True).stdout.split()
        print(c,'one value: in',len(r),'files of the head, e.g.',(r or ['NONE'])[0].split(':')[-1])
