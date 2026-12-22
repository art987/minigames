# -*- coding: utf-8 -*-
"""提取代言人视频首帧并上传七牛 vip-voice/v2/spokes-firstframe.jpg（弹窗打开即显示，替代白屏）"""
import os
import subprocess
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import imageio_ffmpeg

from upload_shan88 import qiniu_upload  # noqa: E402 复用上传函数

FF = imageio_ffmpeg.get_ffmpeg_exe()
TMP = os.path.join(os.environ.get('TEMP', '/tmp'), 'vip-voice-merge')
MP4 = os.path.join(TMP, 'spokesperson.mp4')
JPG = os.path.join(TMP, 'spokes-firstframe.jpg')
URL = 'https://7ncdn.peacelove.top/vip-voice/v2/spokesperson.mp4'

if not os.path.exists(MP4):
    print('下载视频…')
    urllib.request.urlretrieve(URL, MP4)

subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', MP4,
                '-frames:v', '1', '-q:v', '3', JPG], check=True)
print(f'首帧提取: {os.path.getsize(JPG) // 1024}KB')
print(qiniu_upload(JPG, 'vip-voice/v2/spokes-firstframe.jpg'))
