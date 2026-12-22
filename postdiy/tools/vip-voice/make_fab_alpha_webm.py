# -*- coding: utf-8 -*-
"""代言人悬浮按钮透明视频：绿幕 MP4 → 抠绿 → 透明 WebM（VP9 alpha，H5 播放）→ 上传七牛。

用法：python make_fab_alpha_webm.py [源绿幕mp4路径]
- 源默认：C:/Users/ThinkPad/Desktop/a2c92b0a66b2e0f95da2ef96e49dd611.mp4（356x858，185 帧）
- 步骤：逐帧 chroma-key 抠绿（软边缘 alpha）→ 全帧并集 bbox 裁剪 → 高度缩放 400px
  → 写 PNG 序列 → ffmpeg 编码 WebM VP9 yuva420p（带 alpha）→ 上传 vip-voice/v4/spokes-fab-mp4.webm
- 播放循环由前端 Video loop 属性控制，无需打包循环帧
"""
import base64
import hashlib
import hmac
import json
import os
import subprocess
import sys
import time
import urllib.request
import uuid

import cv2
import numpy as np
import imageio_ffmpeg

SRC = sys.argv[1] if len(sys.argv) > 1 else r'c:\Users\ThinkPad\Desktop\a2c92b0a66b2e0f95da2ef96e49dd611.mp4'

AK = '4TVRjmuj-nLeEcwFFOCbCBMiWlQR2BYt2Ee4ZPdb'
SK = 'C_y75p4asBDZ22BJ0JjGl1I1CsBSUcoiixDG262O'
BUCKET = 'posterbg'
DOMAIN = 'https://7ncdn.peacelove.top'
UPLOAD_URL = 'https://up-z2.qiniup.com'
KEY = 'vip-voice/v4/spokes-fab-mp4.webm'

TARGET_H = 400  # 输出像素高度（页面容器约屏幕 1/4 高，2x 分辨率保证清晰）

# 绿幕基准色（RGB）与抠色阈值
GREEN = np.array([116.0, 215.0, 79.0])
GREEN_HARD = 60.0   # 距绿超过该值 → 完全不透明
GREEN_SOFT = 18.0   # 距绿低于该值 → 完全透明（软边过渡区在两者之间）


def qiniu_token(key):
    policy = json.dumps({'scope': f'{BUCKET}:{key}', 'deadline': int(time.time()) + 3600})
    encoded = base64.urlsafe_b64encode(policy.encode()).decode()
    sign = hmac.new(SK.encode(), encoded.encode(), hashlib.sha1).digest()
    sign64 = base64.urlsafe_b64encode(sign).decode()
    return f'{AK}:{sign64}:{encoded}'


def upload(path, key, content_type='video/webm'):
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
    """基于与绿幕色的距离生成 alpha（软边缘），并去溢色（绿边抑制）"""
    dist = np.linalg.norm(rgb.astype(np.float32) - GREEN, axis=2)
    # alpha：0(全透明，接近绿) → 255(不透明)
    alpha = np.clip((dist - GREEN_SOFT) / (GREEN_HARD - GREEN_SOFT) * 255.0, 0, 255).astype(np.uint8)
    # 溢色抑制：半透明边缘像素去掉绿色偏移
    g_excess = rgb[:, :, 1].astype(np.int16) - np.maximum(rgb[:, :, 0], rgb[:, :, 2]).astype(np.int16)
    spill = np.clip(g_excess, 0, None).astype(np.uint8)
    rgb = rgb.copy()
    rgb[:, :, 1] = np.clip(rgb[:, :, 1].astype(np.int16) - spill.astype(np.int16), 0, 255).astype(np.uint8)
    out = np.dstack([rgb, alpha])
    return out


def keep_largest_component(rgba):
    """只保留最大连通域（人物），去掉绿幕不均造成的边框/斑点残留"""
    mask = (rgba[:, :, 3] > 24).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    if n <= 1:
        return rgba
    largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    keep = labels == largest
    out = rgba.copy()
    out[:, :, 3] = np.where(keep, out[:, :, 3], 0)
    return out


def main():
    cap = cv2.VideoCapture(SRC)
    fps = cap.get(cv2.CAP_PROP_FPS) or 23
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
    print(f'抠绿完成 {len(frames)} 帧')

    # 全帧人物并集 bbox（4px 边距）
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
    out_h = TARGET_H
    # VP9 要求宽高为偶数
    if out_w % 2: out_w += 1
    if out_h % 2: out_h += 1
    print(f'输出尺寸: {out_w}x{out_h}')

    # 写 PNG 序列（rgba）
    tmp_dir = os.path.join(os.environ.get('TEMP', '/tmp'), 'fab-webm-frames')
    os.makedirs(tmp_dir, exist_ok=True)
    for old in os.listdir(tmp_dir):
        os.remove(os.path.join(tmp_dir, old))
    for i, f in enumerate(frames):
        crop = np.ascontiguousarray(f[y0:y1 + 1, x0:x1 + 1])
        crop = cv2.resize(crop, (out_w, out_h), interpolation=cv2.INTER_AREA)
        # 半透明边缘预乘处理交给 VP9（yuva420p 存未预乘 alpha）
        cv2.imwrite(os.path.join(tmp_dir, f'{i:04d}.png'), cv2.cvtColor(crop, cv2.COLOR_RGBA2BGRA))
    print('PNG 序列写出完成')

    # ffmpeg 编码 WebM VP9 alpha
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    out_path = os.path.join(os.environ.get('TEMP', '/tmp'), 'spokes-fab-mp4.webm')
    cmd = [
        ff, '-y', '-hide_banner', '-loglevel', 'error',
        '-framerate', str(int(round(fps))),
        '-i', os.path.join(tmp_dir, '%04d.png'),
        '-c:v', 'libvpx-vp9',
        '-pix_fmt', 'yuva420p',
        '-auto-alt-ref', '0',
        '-crf', '24',
        '-b:v', '0',
        '-an',
        out_path,
    ]
    subprocess.run(cmd, check=True)
    kb = os.path.getsize(out_path) // 1024
    print(f'输出: {out_path} {kb}KB')

    upload(out_path, KEY)
    print(f'OK -> {DOMAIN}/{KEY}  尺寸 {out_w}x{out_h} @ {int(round(fps))}fps')


if __name__ == '__main__':
    main()
