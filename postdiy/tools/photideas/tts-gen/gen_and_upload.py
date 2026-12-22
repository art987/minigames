# -*- coding: utf-8 -*-
"""拍摄灵感「指导建议」TTS 预合成 + 七牛上传工具。

用法：python gen_and_upload.py
- 数据源：wechat-mini/src/data/photo-tasks.json（fields + items 数组行，与面板 guideText 拼接规则一致）
- 语音：edge-tts（微软神经网络语音，zh-CN-XiaoxiaoNeural）
- 上传：七牛 form 上传（bucket=posterbg，华南 z2），key = photo-tts/{id}.mp3
- 重新生成（数据在后台被修改后）重跑本脚本即可，URL 不变，注意刷新 CDN 缓存
"""
import asyncio
import base64
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.request
import uuid

import edge_tts

VOICE = 'zh-CN-XiaoxiaoNeural'
ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_JSON = os.path.normpath(os.path.join(ROOT, '..', '..', '..', 'wechat-mini', 'src', 'data', 'photo-tasks.json'))
OUT_DIR = os.path.join(os.environ.get('TEMP', '/tmp'), 'photo-tts')

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
DOMAIN = 'https://7ncdn.peacelove.top'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY_PREFIX = 'photo-tts'

# 与面板 GUIDE_STEPS 一致（label 去掉圈号）
STEPS = [
    ('拍什么', 'subject'),
    ('怎么拍', 'method'),
    ('拍摄角度', 'angle'),
    ('构图建议', 'composition'),
    ('光线建议', 'lighting'),
    ('拍摄时注意', 'tips'),
    ('拍完可以这样宣传', 'usage'),
]


def guide_text(task, key):
    v = task.get(key, '')
    if isinstance(v, list):
        return '；'.join(str(x) for x in v)
    return '' if v is None else str(v)


def speech_text(task):
    return '。'.join(f'{label}，{guide_text(task, key)}' for label, key in STEPS)


def qiniu_token(key):
    policy = json.dumps({'scope': f'{BUCKET}:{key}', 'deadline': int(time.time()) + 3600})
    encoded = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = hmac.new(SK.encode(), encoded.encode(), hashlib.sha1).digest()
    sign64 = base64.urlsafe_b64encode(sign).decode()
    return f'{AK}:{sign64}:{encoded}'


def upload(path, key):
    token = qiniu_token(key)
    boundary = uuid.uuid4().hex
    with open(path, 'rb') as f:
        data = f.read()
    body = b''
    for k, v in (('token', token), ('key', key)):
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    body += (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{os.path.basename(path)}"\r\n'
        f'Content-Type: audio/mpeg\r\n\r\n'
    ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(
        UPLOAD_URL,
        data=body,
        headers={'Content-Type': f'multipart/form-data; boundary={boundary}'},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


async def gen(task, out_path):
    tts = edge_tts.Communicate(speech_text(task), VOICE)
    await tts.save(out_path)


async def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(DATA_JSON, encoding='utf-8') as f:
        data = json.load(f)
    idx = {name: i for i, name in enumerate(data['fields'])}
    items = data['items']
    # 可选：命令行传入任务 id 列表，只重试指定条目（如 python gen_and_upload.py 1 2 79 80）
    only_ids = {str(x) for x in sys.argv[1:]}
    if only_ids:
        items = [row for row in items if str(row[idx['id']]) in only_ids]
        print(f'只重试 {len(items)} 条: {sorted(only_ids)}')
    total = len(items)
    print(f'共 {total} 条任务，输出目录 {OUT_DIR}')
    ok, fail = 0, []
    for n, row in enumerate(items, 1):
        task = {f: row[i] for f, i in idx.items()}
        tid = task['id']
        key = f'{KEY_PREFIX}/{tid}.mp3'
        out = os.path.join(OUT_DIR, f'{tid}.mp3')
        try:
            await gen(task, out)
            upload(out, key)
            ok += 1
            print(f'[{n}/{total}] id={tid} OK -> {DOMAIN}/{key}')
        except Exception as e:
            fail.append(tid)
            print(f'[{n}/{total}] id={tid} FAIL: {e}')
    print(f'DONE ok={ok} fail={len(fail)} ids={fail}')


if __name__ == '__main__':
    asyncio.run(main())
