# -*- coding: utf-8 -*-
"""代言人悬浮按钮 GIF 处理：正序 + 倒序拼接成往复循环（ping-pong），上传七牛。

用法：python make_fab_gif.py [源gif路径]
- 源默认：C:/Users/ThinkPad/Desktop/shanshan2.gif（200x480，15 帧）
- 输出：源帧全部正序播放后，再倒序回放（去掉首尾重复帧），循环即为「正放→倒放→正放…」
- 上传 key：vip-voice/v4/spokes-fab.gif（新 key 无旧缓存问题）
"""
import base64
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.request
import uuid

from PIL import Image, ImageSequence

SRC = sys.argv[1] if len(sys.argv) > 1 else r'C:\Users\ThinkPad\Desktop\shanshan2.gif'

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
DOMAIN = 'https://7ncdn.peacelove.top'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY = 'vip-voice/v4/spokes-fab.gif'


def qiniu_token(key):
    policy = json.dumps({'scope': f'{BUCKET}:{key}', 'deadline': int(time.time()) + 3600})
    encoded = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = hmac.new(SK.encode(), encoded.encode(), hashlib.sha1).digest()
    sign64 = base64.urlsafe_b64encode(sign).decode()
    return f'{AK}:{sign64}:{encoded}'


def upload(path, key, content_type='image/gif'):
    token = qiniu_token(key)
    boundary = uuid.uuid4().hex
    with open(path, 'rb') as f:
        data = f.read()
    body = b''
    for k, v in (('token', token), ('key', key)):
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    body += (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{os.path.basename(path)}"\r\n'
        f'Content-Type: {content_type}\r\n\r\n'
    ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(
        UPLOAD_URL,
        data=body,
        headers={'Content-Type': f'multipart/form-data; boundary={boundary}'},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode())


def main():
    im = Image.open(SRC)
    durations = []
    frames = []
    for i, fr in enumerate(ImageSequence.Iterator(im)):
        durations.append(fr.info.get('duration', 30) or 30)
        frames.append(fr.convert('RGB'))
    # 正序 + 倒序（去掉首尾重复帧），拼接为往复循环
    seq = frames + frames[-2:0:-1]
    durs = durations + durations[-2:0:-1]
    out = os.path.join(os.environ.get('TEMP', '/tmp'), 'spokes-fab.gif')
    seq[0].save(
        out,
        save_all=True,
        append_images=seq[1:],
        duration=durs,
        loop=0,
        optimize=True,
    )
    size_kb = os.path.getsize(out) // 1024
    print(f'ping-pong gif: {len(seq)} 帧, {size_kb}KB, 尺寸 {im.size}')
    upload(out, KEY)
    print(f'OK -> {DOMAIN}/{KEY}')


if __name__ == '__main__':
    main()
