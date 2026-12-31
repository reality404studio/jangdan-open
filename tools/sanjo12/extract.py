"""국립국악원 산조가야금 단음 20개 → 48 kHz 모노, 줄/주법/강약별 테이크.
Python >= 3.11 + NumPy. 이 파일과 marks.json은 이 판의 원본에만 맞는다.
"""
import json
from pathlib import Path
import struct
import sys
import zipfile

import numpy as np

ROOT = Path(__file__).resolve().parent
RATE = 48000
NOTES = (43, 48, 50, 55, 57, 60, 62, 64, 67, 69, 72, 74)
ART = dict(sus="plain", shallow="light", deep="deep", break_="break",
           chosung="rise", eaontuigim="pair", gullim="roll")
# 두 번째 손끝의 접촉 위치. 연튕김을 통째로 쓰거나 두 번째 탄현만 따로 쓴다.
SECOND_MS = [
    [88, 70, 68, 61, 62, 75, 62, 55, 51, 61, 63, 58],
    [61, 86, 70, 54, 77, 69, 78, 55, 74, 62, 66, 75],
    [87, 77, 71, 70, 76, 79, 53, 72, 78, 89, 67, 52],
]


def audio(b):
    assert b[:4] == b"RIFF" and b[8:12] == b"WAVE"
    k = 12
    valid = False
    while k + 8 <= len(b):
        tag, size = struct.unpack_from("<4sI", b, k)
        k += 8
        if tag == b"fmt ":
            valid = struct.unpack_from("<HHI", b, k) == (3, 2, RATE)
        if tag == b"data":
            assert valid, "48 kHz, 32-bit float stereo WAV expected"
            x = np.frombuffer(b, "<f4", size//4, offset=k).reshape(-1, 2)
            assert np.max(np.abs(x[:, 0]-x[:, 1])) < 1e-6, "not dual mono"
            return x[:, 0]
        k += size + (size & 1)
    raise ValueError("Missing data")


def clean(x, start, f0, weak):
    # 0 dBFS를 넘는 float 원본도 그대로 처리. 험과 마이크 저역 흔들림을 먼저 줄인다.
    n, hop = 4096, 1024
    win = np.hanning(n)
    s = start - 2*hop
    y = x[s:s+int(RATE*4.3)].astype(float)
    frames = np.lib.stride_tricks.sliding_window_view(y, n)[::hop]
    z = np.fft.rfft(frames*win, axis=1)
    f = np.fft.rfftfreq(n, 1/RATE)
    low = np.clip((f-min(85, f0*.46))/min(80, f0*.38), 0, 1)
    z *= low**2 * (3-2*low)
    # 약음의 녹음 바닥만 부드럽게 감쇠한다. 첫머리의 마찰과 배음 사이는 살린다.
    if weak:
        noise = x[max(0, start-int(.18*RATE)):start-600]
        reference = np.lib.stride_tricks.sliding_window_view(noise, n)[::512]
        floor = np.median(abs(np.fft.rfft(reference*win, axis=1))**2, axis=0)
        power = abs(z)**2
        avg = (2*power + np.roll(power, 1, axis=0) + np.roll(power, -1, axis=0))*.25
        z *= .21 + .79 * avg / (avg + 2.2*floor + 1e-16)
    out = np.zeros(len(y))
    for i, a in enumerate(np.fft.irfft(z, axis=1)):
        out[i*hop:i*hop+n] += a*win / 1.5
    return out[2*hop:-3*hop]


def soften_taps(y):
    # 깊은 농현에서 손이 닿는 순간의 짧은 광대역 소음만 감쇠. 어택과 지속되는 배음 보호.
    n, h = 1024, 256
    win = np.hanning(n)
    a = np.pad(y, n)
    spectrum = np.fft.rfft(np.lib.stride_tricks.sliding_window_view(a, n)[::h]*win)
    mag = np.abs(spectrum)
    ref = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(mag, ((6,6),(0,0)),
                                                               mode='edge'), 13, axis=0), axis=2)
    broad = (mag[:, 22:] > ref[:, 22:]*2.7).mean(axis=1)
    mask = np.convolve(np.clip((broad-.055)*12, 0, 1), [1,1,1], mode='same').clip(0, 1)
    mask[:int(.18*RATE/h)] = 0
    strength = mask[:, None] * np.clip((np.fft.rfftfreq(n, 1/RATE)-650)/1350, 0, 1)
    spectrum *= 1 - .88*strength*np.clip(1-1.9*ref/(mag+1e-10), 0, 1)
    out = np.zeros(len(a))
    for i, row in enumerate(np.fft.irfft(spectrum)):
        out[i*h:i*h+n] += row*win/1.5
    return out[n:-n]


def measure(y, f0, art):
    # 10ms마다 기본주파수를 추정한다. 저음에서 더 강한 고차 배음도 함께 따라간다.
    size = 8192
    step = 120
    win = 816 if f0 < 160 else 600 if f0 < 260 else 480
    x = np.pad(y[:int(1.85*RATE):4], win//2)
    frames = np.lib.stride_tricks.sliding_window_view(x, win)[::step]
    fft = abs(np.fft.rfft(frames*np.hanning(win), n=size, axis=1))
    grid = np.arange(-96, 417, 3)
    hz = f0 * 2**(grid/1200)
    score = np.zeros((len(frames), len(grid)))
    for h in range(1, min(11, int(4200/f0)+1)):
        pos = hz*h * size / 12000
        idx = pos.astype(int)
        a = pos - idx
        score += (fft[:, idx]*(1-a) + fft[:, idx+1]*a)**1.18
    c = grid[score.argmax(axis=1)].astype(float)
    c = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(c, 1, mode='edge'), 3), axis=1)
    # 꺾기는 풀린 뒤, 추성은 밀기 전, 농현은 되돌아온 지점이 기준이다.
    if art == 'break':
        base = np.percentile(c[50:82], 16)
    elif art == 'rise':
        base = np.median(c[5:15])
    elif art in ['deep', 'light']:
        base = np.percentile(c[3:75], 7)
    elif art == 'roll':
        base = np.median(c[25:50])
    else:
        base = np.median(c[13:34])
    base = int(np.clip(round(base), -15, 68))
    if art in ('plain', 'pair'):
        return base, []
    # 곡선은 깊이를 바꿀 때만 보정용으로 쓴다. 기본 연주는 원음 그대로.
    end = max(46, min(len(c), np.count_nonzero(np.max(fft, axis=1) > fft.max()*.012)))
    if art == 'roll':
        end = min(36, end)
    if art == 'rise':
        end = min(64, end)
    move = (c[:end] - base).clip(0, 380)
    if art != 'break':
        move[:3] = 0
    else:
        move[:3] = move[3]
    if art == 'rise':
        move = np.maximum.accumulate(move)
    elif art == 'roll':
        move[-6:] *= np.linspace(1, 0, 6)
    elif art in ('light', 'deep', 'break'):
        move[-12:] *= np.linspace(1, 0, 12)
    return base, np.rint(move).astype(int).tolist()


def extract(archive, folder):
    folder.mkdir(exist_ok=True, parents=True)
    marks = json.loads((ROOT/'marks.json').read_text())
    rows = []
    with zipfile.ZipFile(archive, metadata_encoding='cp949') as z:
        paths = {Path(p).name:p for p in z.namelist()}
        for filename, times in marks.items():
            assert len(times) == 12
            x = audio(z.read(paths[filename]))
            short = filename.removeprefix('sanjo_gayageum_')
            art = ART['break_' if short.startswith('break') else short.split('_')[0]]
            layer = next(i for i,v in enumerate(['_qui_', '_mid_', '_loud_']) if v in filename)
            for j, (mark, midi) in enumerate(zip(times, NOTES)):
                key = f"{art}-{j+1:02}-{layer}"
                f0 = 440 * 2**((midi-69)/12)
                pre = 7 if art != 'pair' else 9
                start = (mark-pre)*48
                y = clean(x, start, f0, layer == 0)
                assert np.all(np.isfinite(y))
                if art == 'deep':
                    y = soften_taps(y)
                peak = np.max(abs(y))
                assert peak > .001 and np.max(abs(y[:9600])) > peak*.25, key
                cents, curve = measure(y[pre*48:], f0, art)
                # 소리 끝을 고른다. 약음의 바닥 소리까지 늘리지 않는다.
                rms = np.sqrt(np.mean(y[:len(y)//960*960].reshape(-1, 960)**2, axis=1))
                floor = max(float(rms.max())*.004, 10**(-73/20) if layer == 0 else 1e-5)
                low = np.convolve((rms < floor).astype(int), np.ones(9), mode='valid')
                quiet = np.flatnonzero((low >= 9) & (np.arange(len(low)) > 35))
                end = (quiet[0] + 9)*960 if len(quiet) else len(y)
                limit = (3.75 if j < 5 else 3.08 if j < 8 else 2.1)
                if layer == 0:
                    limit *= .82
                y = y[:min(round(RATE*limit), end)]
                y[:96] *= np.sin(np.linspace(0, np.pi/2, 96))**2
                y[-7680:] *= np.cos(np.linspace(0, np.pi/2, 7680))**2
                y *= .94/peak
                # 기음과 고역의 세기를 모두 반영한 보정. 원음의 강약은 3개 층과 연속 곡선으로 재현한다.
                early = y[:8640]
                power = abs(np.fft.rfft(early))**2
                f = np.fft.rfftfreq(len(early), 1/RATE)
                rms = np.sqrt(2*np.sum(power*(1+1.45*f*f/(f*f+1800**2))))/len(early)
                gain = round(float(np.clip(.128/rms, .38, 1.35)), 5)
                data = np.rint(y*32767).astype("<i2")
                (folder/(key+'.raw')).write_bytes(data.tobytes())
                rows.append(dict(id=key, file=filename, ms=mark, idx=j, midi=midi, art=art,
                                 layer=layer, cents=cents, curve=curve, gain=gain, n=len(y),
                                 lead=pre*48, second=SECOND_MS[layer][j]*48 if art=='pair' else 0))
    assert len(rows) == len({r['id'] for r in rows}) == 240
    (folder/'index.json').write_text(json.dumps(rows))
    print(f"{len(rows)} takes, {sum(z['n'] for z in rows)/RATE:.1f} s")


if __name__ == '__main__':
    extract(Path(sys.argv[1]), Path(sys.argv[2]))
