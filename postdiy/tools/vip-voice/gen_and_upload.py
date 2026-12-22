# -*- coding: utf-8 -*-
"""VIP 页「形象代言人」语音合成 + 七牛上传工具。

用法：python gen_and_upload.py [段号...]（如 python gen_and_upload.py 3 只重试第 3 段）
- 文案：SEGMENTS（信任打造语音稿，按段落拆分）
- 语音：edge-tts（zh-CN-XiaoxiaoNeural），每段一个 mp3，前端按顺序连播
- 上传：七牛 form 上传（bucket=posterbg，华南 z2），key = vip-voice/{N}.mp3
- 同时把 spokesperson.jpg 裁掉底部水印后压缩上传为 vip-voice/spokesperson.jpg
- 修改文案后重跑即可，URL 不变，注意刷新 CDN 缓存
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
from PIL import Image

VOICE = 'zh-CN-XiaoxiaoNeural'
ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(os.environ.get('TEMP', '/tmp'), 'vip-voice')
PORTRAIT_SRC = os.path.join(ROOT, 'spokesperson.jpg')

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
DOMAIN = 'https://7ncdn.peacelove.top'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY_PREFIX = 'vip-voice/v5'  # 每次全量更新文案时递增版本号，避免 CDN/端侧缓存旧音频

# 语音稿分段（2026-12-20 v4：用户新版文案，细分短句避免字幕多行）
SEGMENTS = [
    '哈喽，我是你们的好朋友，闪喵海报代言人闪闪！',
    '我发现好多老板都在头痛同一件事，',
    '自家产品那么好，朋友圈客户也有需求，',
    '可成交率就是上不去。',
    '其实啊，答案就俩字：信任。',
    '而信任，来自客户一次次的了解你。',
    '但别想靠用户主动了解你，',
    '要让客户不知不觉就了解了你：',
    '比如每天的早安、晚安、',
    '全年的节日节气祝福问候、真实经营日常呈现……',
    '把这些做成朋友圈宣传海报，不但不招人烦，',
    '反而能让她对你产生好感与信任。',
    '但对于中小实体商家，有效果的海报可不好做，',
    '没设计师，AI图改起来又费劲，',
    '找人做一张最少两三百，全年节日下来，成本吓人。',
    '好在现在有了「闪喵海报」，全变简单了。',
    '砍掉复杂设计，你只要填名称、logo、二维码，',
    '推广文案也有示范模板直接改。',
    '有人说闪喵海报的「视觉效果不能改」是缺点，',
    '但对实体店老板来说，「不用改」恰恰是最大的优点，',
    '大量精美模板库已经覆盖全年节日、节气、早安晚安，随心挑！',
    '还能把日常照片做成海报，',
    '配套文案模板一键置入、还有近百个日常拍摄灵感，',
    '宣传推广更省心。',
    '闪喵海报可以说是最高性价比、',
    '成本几乎可以忽略不计的创业升级工具，',
    '我们投入大量的研发和设计，不断迭代版本，',
    '只为让您用起来更加的简单且有效。',
    '赢得更多潜在客户的信任，让您的生意节节高攀，红红火火。',
]


def qiniu_token(key):
    policy = json.dumps({'scope': f'{BUCKET}:{key}', 'deadline': int(time.time()) + 3600})
    encoded = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = hmac.new(SK.encode(), encoded.encode(), hashlib.sha1).digest()
    sign64 = base64.urlsafe_b64encode(sign).decode()
    return f'{AK}:{sign64}:{encoded}'


def upload(path, key, content_type='audio/mpeg'):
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


async def gen_seg(idx, text, out_path):
    tts = edge_tts.Communicate(text, VOICE)
    await tts.save(out_path)


def prepare_portrait(out_path):
    """裁掉底部水印区并压缩为 900 宽 jpg"""
    img = Image.open(PORTRAIT_SRC).convert('RGB')
    w, h = img.size
    img = img.crop((0, 0, w, int(h * 0.9)))
    img.thumbnail((900, 1200))
    img.save(out_path, 'JPEG', quality=85)


async def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    only = {int(x) for x in sys.argv[1:]}
    ok, fail = 0, []

    if not only or 0 in only:  # 0 表示连代言人图一起处理
        pout = os.path.join(OUT_DIR, 'spokesperson.jpg')
        prepare_portrait(pout)
        upload(pout, f'{KEY_PREFIX}/spokesperson.jpg', 'image/jpeg')
        print(f'portrait OK -> {DOMAIN}/{KEY_PREFIX}/spokesperson.jpg ({os.path.getsize(pout) // 1024}KB)')

    total = len(SEGMENTS)
    for n, text in enumerate(SEGMENTS, 1):
        if only and n not in only:
            continue
        key = f'{KEY_PREFIX}/{n}.mp3'
        out = os.path.join(OUT_DIR, f'{n}.mp3')
        try:
            await gen_seg(n, text, out)
            upload(out, key)
            ok += 1
            print(f'[{n}/{total}] OK ({len(text)}字) -> {DOMAIN}/{key}')
        except Exception as e:
            fail.append(n)
            print(f'[{n}/{total}] FAIL: {e}')
    print(f'DONE ok={ok} fail={len(fail)} ids={fail}')


if __name__ == '__main__':
    asyncio.run(main())
