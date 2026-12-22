# -*- coding: utf-8 -*-
"""用 Whisper 对合并后的 trust-full.mp3 做语音识别，取每段文案的真实起始时间。

用法：python transcribe_offsets.py
- 逐字时间戳：拼接全部识别词流，按 SEGMENTS 文案（去标点归一化）在词流中顺序匹配
- 匹配到某段首字 → 该词的 start 即该段起始时间（提前 0.1s 触发）
- 输出 SEGMENT_OFFSETS 数组（粘贴到 wechat-mini/src/utils/vip-voice.ts）
"""
import json
import os
import re
import struct
import subprocess
import sys
import wave

import numpy as np
from faster_whisper import WhisperModel
from zhconv import convert as zh_convert

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_and_upload import SEGMENTS  # noqa: E402

MP3 = os.path.join(os.environ.get('TEMP', '/tmp'), 'vip-voice-merge', 'trust-full.mp3')
WAV = MP3.replace('.mp3', '-16k.wav')
FF = os.environ.get('FFMPEG_EXE') or 'ffmpeg'
SUBTITLE_LEAD = 0.1

PUNCT = re.compile(r'[，。！？、：；""\u201c\u201d（）,.!?;:\s]')


def norm(s):
    """去标点 + 繁转简（Whisper 输出繁简不稳定）"""
    return PUNCT.sub('', zh_convert(str(s), 'zh-cn'))


def load_audio():
    """ffmpeg 解码 16kHz 单声道 PCM，绕过 PyAV 兼容问题"""
    subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', MP3,
                    '-ac', '1', '-ar', '16000', WAV], check=True)
    with wave.open(WAV, 'rb') as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1
        raw = w.readframes(w.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return data, len(data) / 16000.0


def main():
    model = WhisperModel('small', device='cpu', compute_type='int8')
    audio, duration = load_audio()
    # 传入真实文稿引导 ASR：输出贴近原文（简体、正确用字），大幅提升匹配稳定性
    prompt = '以下是普通话的句子。' + ''.join(SEGMENTS)
    segments_iter, info = model.transcribe(audio, language='zh', word_timestamps=True, initial_prompt=prompt)
    words = []
    for seg in segments_iter:
        for w in seg.words:
            words.append((norm(w.word), float(w.start)))
    print(f'识别完成: {len(words)} 词, 音频 {info.duration:.2f}s')
    for w in words[:6]:
        print(f'  词样本: {w[0]!r} @{w[1]:.2f}s')

    # 展开成逐字符序列（记录每字所属词下标），滑窗容错匹配（容忍同音字误识别）
    chars = []
    for wi, (w, st) in enumerate(words):
        for ch in w:
            chars.append((ch, wi))
    full = ''.join(c[0] for c in chars)
    print(f'词流头部: {full[:24]!r}')

    def find_from(target, pos, min_start):
        """从 pos 起按时间单调约束找 target 前缀，两级容错（先严后松），返回 (字符位置, 词起始时间)"""
        head_len = min(len(target), 6)
        head = target[:head_len]
        for tol in (0, 1, 2):
            for p in range(pos, max(pos, len(full) - head_len + 1)):
                st = words[chars[p][1]][1]
                if st < min_start - 0.05:  # 起点必须不早于上一段（时间单调）
                    continue
                mism = sum(1 for a, b in zip(full[p:p + head_len], head) if a != b)
                if mism <= tol:
                    return p, st
        return None, None

    offsets = []
    pos = 0
    min_start = 0.0
    for i, text in enumerate(SEGMENTS, 1):
        target = norm(text)
        if not target:
            offsets.append(round(max(0.0, min_start - SUBTITLE_LEAD), 2))
            continue
        if i == 1:
            # 第 1 段就是音频开头，起始恒为 0（ASR 对开头拟声词常转写成英文/别字，无法靠文本匹配）
            offsets.append(0.0)
            print(f'[ 1] @   0.00s  {text[:14]}')
            continue
        p, start = find_from(target, pos, min_start)
        if start is None:
            print(f'[{i}] !! 未匹配: {text[:12]}… — 沿用上一段起点')
            start = min_start
        else:
            pos = p + max(1, len(target) - 2)  # 跳过本段已消耗的字符（ASR 字数略有出入，留 2 字余量）
            min_start = start
            print(f'[{i:2d}] @{start:7.2f}s  {text[:14]}')
        offsets.append(round(max(0.0, start - SUBTITLE_LEAD), 2))
    print('SEGMENT_OFFSETS =', json.dumps(offsets))
    print(f'段数 {len(offsets)}（应为 29）')


if __name__ == '__main__':
    main()
