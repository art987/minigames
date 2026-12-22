# -*- coding: utf-8 -*-
"""上传用户提供的代言人 GIF（shan88.gif）原样到七牛 vip-voice/v4/spokes-fab-shan88.gif"""
import base64
import hashlib
import hmac
import json
import os
import time
import urllib.request
import uuid

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shan88.gif')
AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY = 'vip-voice/v4/spokes-fab-shan88.gif'

def qiniu_upload(path: str, key: str) -> str:
    policy = json.dumps({'scope': f'{BUCKET}:{key}', 'deadline': int(time.time()) + 3600})
    enc = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = base64.urlsafe_b64encode(hmac.new(SK.encode(), enc.encode(), hashlib.sha1).digest()).decode()
    token = f'{AK}:{sign}:{enc}'
    boundary = uuid.uuid4().hex
    with open(path, 'rb') as f:
        data = f.read()
    body = b''
    for k, v in (('token', token), ('key', key)):
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    body += (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{os.path.basename(path)}"\r\n'
        f'Content-Type: image/jpeg\r\n\r\n'
    ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(UPLOAD_URL, data=body, headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    urllib.request.urlopen(req, timeout=120).read()
    return f'OK -> https://7ncdn.peacelove.top/{key} ({len(data) // 1024}KB)'


if __name__ == '__main__':
    print(qiniu_upload(SRC, KEY))
