# -*- coding: utf-8 -*-
"""代言人悬浮按钮透明 GIF 处理：MP4 → rembg 人物抠图 → 透明背景往复循环 GIF → 上传七牛。

用法：python make_fab_alpha_gif.py [源mp4路径]
- 源默认：微信收到的 c715ad0e99f609cbce15627af7ff35fc.mp4（480x840，73 帧，纯白背景）
- 步骤：逐帧 rembg 抠出人物（保留白衬衫等内部区域）→ 取全帧人物并集 bbox 裁剪
  → 高度缩放到 ~340px（页面上约等于屏幕 1/4 高）→ 隔帧采样 + 正放/倒放拼接
  → 透明 GIF（alpha>=128 二值化，边缘 1px 收缩去白边）→ 上传 vip-voice/v4/spokes-fab-mp4.gif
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

import cv2
import numpy as np
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else (
    r'c:\Users\ThinkPad\Documents\xwechat_files\OMIGART_9d94\msg\video\2026-12'
    r'\c715ad0e99f609cbce15627af7ff35fc.mp4'
)

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
DOMAIN = 'https://7ncdn.peacelove.top'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY = 'vip-voice/v4/spokes-fab-mp4.gif'

TARGET_H = 340     # 输出人物像素高度（页面上约占屏幕 1/4 高）
FRAME_STEP = 2     # 隔帧采样（23fps → ~11.5fps，运动仍流畅且体积减半）
DUR_MS = 85        # GIF 每帧时长
ERODE_PX = 1       # alpha 边缘收缩像素（去除抠图残留白边）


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
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read().decode())


def erode_alpha(rgba):
    """alpha 通道按 ERODE_PX 收缩，去掉边缘白晕"""
    a = rgba[:, :, 3]
    kernel = np.ones((ERODE_PX * 2 + 1, ERODE_PX * 2 + 1), np.uint8)
    rgba[:, :, 3] = cv2.erode(a, kernel, iterations=1)
    return rgba


def main():
    from rembg import remove, new_session
    session = new_session('u2net')

    cap = cv2.VideoCapture(SRC)
    fps = cap.get(cv2.CAP_PROP_FPS) or 23
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    print(f'源视频: {total} 帧 @ {round(fps, 1)}fps')

    frames_rgba = []
    cache_dir = os.path.join(os.environ.get('TEMP', '/tmp'), 'fab-rembg-cache')
    os.makedirs(cache_dir, exist_ok=True)
    for i in range(total):
        ok, frame = cap.read()
        if not ok:
            break
        cache_path = os.path.join(cache_dir, f'f{i:03d}.png')
        if os.path.exists(cache_path):
            out = cv2.imread(cache_path, cv2.IMREAD_UNCHANGED)  # 缓存为 BGRA
            out = cv2.cvtColor(out, cv2.COLOR_BGRA2RGBA)
        else:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            out = remove(rgb, session=session)
            cv2.imwrite(cache_path, cv2.cvtColor(out, cv2.COLOR_RGBA2BGRA))
        frames_rgba.append(out)
        if (i + 1) % 10 == 0 or i + 1 == total:
            print(f'抠图进度 {i + 1}/{total}')
    cap.release()

    # 隔帧采样 + 正放/倒放（去掉首尾重复帧）
    picked = frames_rgba[::FRAME_STEP]
    seq = picked + picked[-2:0:-1]

    # 全序列人物并集 bbox（含 4px 边距），保证容器内人物不跳动
    mask_any = np.zeros(seq[0].shape[:2], dtype=np.uint8)
    for f in seq:
        mask_any |= (f[:, :, 3] > 24).astype(np.uint8)
    ys, xs = np.where(mask_any > 0)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    pad = 6
    y0 = max(0, y0 - pad); x0 = max(0, x0 - pad)
    y1 = min(seq[0].shape[0] - 1, y1 + pad); x1 = min(seq[0].shape[1] - 1, x1 + pad)
    print(f'人物并集 bbox: x[{x0},{x1}] y[{y0},{y1}]')

    # 统一裁剪并缩放到目标高度
    ratio = TARGET_H / (y1 - y0 + 1)
    out_w = max(1, int(round((x1 - x0 + 1) * ratio)))
    pil_frames = []
    for f in seq:
        crop = np.ascontiguousarray(f[y0:y1 + 1, x0:x1 + 1]).copy()
        crop = erode_alpha(crop)
        crop = cv2.resize(crop, (out_w, TARGET_H), interpolation=cv2.INTER_AREA)
        pil_frames.append(Image.fromarray(crop, 'RGBA'))

    # 透明 GIF：alpha>=128 为前景，其余为透明索引色
    out_path = os.path.join(os.environ.get('TEMP', '/tmp'), 'spokes-fab-mp4.gif')
    pil_frames[0].save(
        out_path,
        save_all=True,
        append_images=pil_frames[1:],
        duration=DUR_MS,
        loop=0,
        transparency=0,
        disposal=2,
        optimize=True,
    )
    kb = os.path.getsize(out_path) // 1024
    print(f'输出: {len(pil_frames)} 帧, {out_w}x{TARGET_H}, {kb}KB -> {out_path}')

    upload(out_path, KEY)
    print(f'OK -> {DOMAIN}/{KEY}')


if __name__ == '__main__':
    main()
