# -*- coding: utf-8 -*-
"""VIP 页「形象代言人」语音万全方案：29 段合并为单个 MP3 + 输出各段时间轴偏移。

用法：python merge_voice.py
- 逐段 edge-tts 合成（与 gen_and_upload.py SEGMENTS 文案一致）
- 用 ffmpeg concat: 协议无损拼接（同为 edge-tts 输出，编码参数一致）
- 转码 24kHz 单声道 32kbps 控制体积（时长不变，字幕时间轴不变）
- 上传 vip-voice/v4/trust-full.mp3
- 打印各段起始时间（秒，2 位小数）——粘贴到前端 vip-voice.ts 的 SEGMENT_OFFSETS
"""
import asyncio
import json
import os
import re
import subprocess
import sys

import edge_tts
import imageio_ffmpeg

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_and_upload import SEGMENTS, KEY_PREFIX, DOMAIN  # noqa: E402

import base64
import hashlib
import hmac
import time
import urllib.request
import uuid

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
UPLOAD_URL = 'https://up-z2.qiniup.com'
FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT_DIR = os.path.join(os.environ.get('TEMP', '/tmp'), 'vip-voice-merge')
TARGET_KEY = f'{KEY_PREFIX}/trust-full.mp3'


def qiniu_token(key):
    policy = json.dumps({'scope': f'{BUCKET}:{key}', 'deadline': int(time.time()) + 3600})
    encoded = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = base64.urlsafe_b64encode(hmac.new(SK.encode(), enc.encode(), hashlib.sha1).digest()).decode()
    return f'{AK}:{sign}:{enc}'


def upload(path, key, content_type='audio/mpeg'):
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
        f'Content-Type: {content_type}\r\n\r\n'
    ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(UPLOAD_URL, data=body, headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    urllib.request.urlopen(req, timeout=180).read()
    return f'{DOMAIN}/{key}'


def duration_of(path):
    """完整解码实测时长（秒）：MP3 容器头的 Duration 不含编码器延迟/补白帧的精确值，
    逐段累加会漂移；-f null - 解析最后一帧的 time= 才是与拼接后时间轴一致的真实时长"""
    p = subprocess.run([FF, '-hide_banner', '-nostats', '-loglevel', 'info', '-i', path, '-f', 'null', '-'],
                       capture_output=True, text=True)
    times = re.findall(r'time=(\d+):(\d+):(\d+\.?\d*)', p.stderr)
    if not times:
        raise RuntimeError(f'无法解析时长: {path}')
    h, m, s = times[-1]
    return int(h) * 3600 + int(m) * 60 + float(s)


async def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    total = len(SEGMENTS)
    seg_files = []
    durs = []
    for i, text in enumerate(SEGMENTS, 1):
        out = os.path.join(OUT_DIR, f'{i:02d}.mp3')
        await edge_tts.Communicate(text, 'zh-CN-XiaoxiaoNeural').save(out)
        durs.append(duration_of(out))
        seg_files.append(out)
        print(f'[{i}/{total}] 合成 OK ({durs[-1]:.2f}s)')

    # concat: 协议无损拼接（同参数编码可直接拼接）
    raw = os.path.join(OUT_DIR, 'trust-raw.mp3')
    with open(raw, 'wb') as fo:
        for f in seg_files:
            with open(f, 'rb') as fi:
                fo.write(fi.read())
    total_dur = duration_of(raw)
    print(f'拼接完成: {total_dur:.2f}s')

    # 转码压缩：24kHz 单声道 32kbps（时长不变）
    final = os.path.join(OUT_DIR, 'trust-full.mp3')
    subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', raw,
                    '-ac', '1', '-ar', '24000', '-b:a', '32k', final], check=True)
    print(f'转码完成: {os.path.getsize(final) // 1024}KB, 时长 {duration_of(final):.2f}s')

    # 各段起始偏移（秒）：真实解码时长累加；每段提前 0.1s 触发，观感更同步
    SUBTITLE_LEAD = 0.1
    offsets = [0.0]
    for d in durs[:-1]:
        offsets.append(max(0.0, round(offsets[-1] + d - SUBTITLE_LEAD, 2)))
    print('SEGMENT_OFFSETS =', json.dumps(offsets))
    print(f'校验: 逐段合计 {sum(durs):.2f}s / 拼接实测 {total_dur:.2f}s（差值应 < 0.1s）')

    url = upload(final, TARGET_KEY)
    print(f'OK -> {url}')


if __name__ == '__main__':
    asyncio.run(main())
