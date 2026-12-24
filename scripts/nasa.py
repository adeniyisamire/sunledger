import re, requests
B='https://nasa-power.s3.amazonaws.com/'
def ls(prefix):
    t=requests.get(B,params={'list-type':2,'prefix':prefix,'delimiter':'/','max-keys':200},timeout=60).text
    return re.findall(r'<Prefix>([^<]+)</Prefix>',t)+re.findall(r'<Key>([^<]+)</Key>',t) or [t[:400]]
for p in ['','syn1deg/','syn1deg/temporal/','merra2/','merra2/temporal/','ceres/','ceres/temporal/']: print(p, ls(p)[:60])
