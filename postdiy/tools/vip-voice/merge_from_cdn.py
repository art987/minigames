# -*- coding: utf-8 -*-
"""从 CDN 下载 v5 的 29 段分段音频，拼接转码为完整 MP3 并上传 vip-voice/v5/trust-full.mp3"""
import base64
import hashlib
import hmac
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
TMP = os.path.join(os.environ.get('TEMP', '/tmp'), 'vip-voice-merge')
os.makedirs(TMP, exist_ok=True)
DOMAIN = 'https://7ncdn.peacelove.top'
KEY = 'vip-voice/v5/trust-full.mp3'
AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'


def dur(path):
    p = subprocess.run([FF, '-hide_banner', '-nostats', '-loglevel', 'info', '-i', path, '-f', 'null', '-'],
                       capture_output=True, text=True)
    t = re.findall(r'time=(\d+):(\d+):(\d+\.?\d*)', p.stderr)[-1]
    return int(t[0]) * 3600 + int(t[1]) * 60 + float(t[2])


def main():
    segs = []
    for i in range(1, 30):
        p = os.path.join(TMP, f'cdn-{i:02d}.mp3')
        if not (os.path.exists(p) and os.path.getsize(p) > 1000):
            for attempt in range(5):
                try:
                    urllib.request.urlretrieve(f'{DOMAIN}/vip-voice/v5/{i}.mp3', p)
                    if os.path.getsize(p) > 1000:
                        break
                except Exception as e:
                    if attempt == 4:
                        raise
                    time.sleep(1)
        segs.append(p)
    raw = os.path.join(TMP, 'trust-raw2.mp3')
    with open(raw, 'wb') as fo:
        for f in segs:
            fo.write(open(f, 'rb').read())
    final = os.path.join(TMP, 'trust-full.mp3')
    subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', raw,
                    '-ac', '1', '-ar', '24000', '-b:a', '32k', final], check=True)
    print(f'merged {os.path.getsize(final) // 1024}KB, {dur(final):.2f}s')

    policy = json.dumps({'scope': f'posterbg:{KEY}', 'deadline': int(time.time()) + 3600})
    enc = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = base64.urlsafe_b64encode(hmac.new(SK.encode(), enc.encode(), hashlib.sha1).digest()).decode()
    token = f'{AK}:{sign}:{enc}'
    boundary = uuid.uuid4().hex
    with open(final, 'rb') as f:
        data = f.read()
    body = b''
    for k, v in (('token', token), ('key', KEY)):
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    body += (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="trust-full.mp3"\r\n'
        f'Content-Type: audio/mpeg\r\n\r\n'
    ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request('https://up-z2.qiniup.com', data=body,
                                 headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    for attempt in range(3):
        try:
            urllib.request.urlopen(req, timeout=180).read()
            break
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2)
    print(f'OK -> {DOMAIN}/{KEY}')


if __name__ == '__main__':
    main()
