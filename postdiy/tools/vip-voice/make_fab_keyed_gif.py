# -*- coding: utf-8 -*-
"""代言人悬浮按钮透明 GIF（小程序端兜底）：均匀纯色背景 MP4 → 抠色 → 透明循环 GIF → 上传七牛。

用法：python make_fab_keyed_gif.py [源mp4路径]
- 源默认：C:/Users/ThinkPad/Desktop/9998.mp4（800x1920，53 帧，深红纯色背景）
- 步骤：逐帧与背景基准色算距离做软边缘 alpha → 只保留最大连通域（去残留）
  → 全帧并集 bbox 裁剪 → 高度缩放 340px → 隔帧采样 → 透明 GIF（alpha>=128 二值）→ 上传
- 上传 key：vip-voice/v4/spokes-fab-v2.gif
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

SRC = sys.argv[1] if len(sys.argv) > 1 else r'c:\Users\ThinkPad\Desktop\9998.mp4'

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
DOMAIN = 'https://7ncdn.peacelove.top'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY = 'vip-voice/v4/spokes-fab-v2.gif'

TARGET_H = 340    # 输出人物像素高度（页面上约屏幕 1/4 高）
FRAME_STEP = 2    # 隔帧采样（30fps → 15fps，时长按 2 倍帧距保持原速）
BG_REF = np.array([93.0, 31.0, 28.0])  # 背景基准色（RGB，取自边角采样）
KEY_HARD = 55.0   # 距背景超过该值 → 完全不透明
KEY_SOFT = 16.0   # 距背景低于该值 → 完全透明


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


def chroma_key(rgb):
    dist = np.linalg.norm(rgb.astype(np.float32) - BG_REF, axis=2)
    alpha = np.clip((dist - KEY_SOFT) / (KEY_HARD - KEY_SOFT) * 255.0, 0, 255).astype(np.uint8)
    return np.dstack([rgb, alpha])


def keep_largest_component(rgba):
    mask = (rgba[:, :, 3] > 24).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    if n <= 1:
        return rgba
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    out = rgba.copy()
    out[:, :, 3] = np.where(labels == largest, out[:, :, 3], 0)
    return out


def erode_alpha(rgba, px=1):
    a = rgba[:, :, 3].copy()
    kernel = np.ones((px * 2 + 1, px * 2 + 1), np.uint8)
    rgba[:, :, 3] = cv2.erode(a, kernel, iterations=1)
    return rgba


def main():
    cap = cv2.VideoCapture(SRC)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    print(f'源视频: {total} 帧 @ {round(fps, 1)}fps')

    frames = []
    for i in range(total):
        ok, frame = cap.read()
        if not ok:
            break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        frames.append(keep_largest_component(chroma_key(rgb)))
    cap.release()
    print(f'抠色完成 {len(frames)} 帧')

    mask_any = np.zeros(frames[0].shape[:2], dtype=np.uint8)
    for f in frames:
        mask_any |= (f[:, :, 3] > 24).astype(np.uint8)
    ys, xs = np.where(mask_any > 0)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    pad = 6
    y0 = max(0, y0 - pad); x0 = max(0, x0 - pad)
    y1 = min(frames[0].shape[0] - 1, y1 + pad); x1 = min(frames[0].shape[1] - 1, x1 + pad)
    print(f'人物并集 bbox: x[{x0},{x1}] y[{y0},{y1}]')

    ratio = TARGET_H / (y1 - y0 + 1)
    out_w = max(1, int(round((x1 - x0 + 1) * ratio)))
    picked = frames[::FRAME_STEP]
    dur = max(20, int(round(FRAME_STEP * 1000 / fps)))
    pil_frames = []
    for f in picked:
        crop = np.ascontiguousarray(f[y0:y1 + 1, x0:x1 + 1]).copy()
        crop = erode_alpha(crop)
        crop = cv2.resize(crop, (out_w, TARGET_H), interpolation=cv2.INTER_AREA)
        pil_frames.append(Image.fromarray(crop, 'RGBA'))
    print(f'输出: {len(picked)} 帧, {out_w}x{TARGET_H}, 每帧 {dur}ms')

    out_path = os.path.join(os.environ.get('TEMP', '/tmp'), 'spokes-fab-v2.gif')
    pil_frames[0].save(
        out_path,
        save_all=True,
        append_images=pil_frames[1:],
        duration=dur,
        loop=0,
        transparency=0,
        disposal=2,
        optimize=True,
    )
    kb = os.path.getsize(out_path) // 1024
    print(f'GIF 大小: {kb}KB -> {out_path}')

    upload(out_path, KEY)
    print(f'OK -> {DOMAIN}/{KEY}')


if __name__ == '__main__':
    main()
