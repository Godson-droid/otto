#!/usr/bin/env python3
"""Assemble the Otto short second video (December 2026): stills + zoompan + narration + burned captions.
Mirrors assemble-v4.py exactly, with the five scenes of script-short.md over the genuine
v4 captures (delegation tree, delegation timeline, challenge top, attempts feed) and the
v2 end card."""
import subprocess, os, sys

DEMO = '/home/hatch/workspace/aevum-build/otto/demo'
SHOTS2 = f'{DEMO}/shots-v2'
SHOTS4 = f'{DEMO}/shots-v4'
AUD = f'{DEMO}/audio-short'
WORK = f'{DEMO}/work/build-short'
os.makedirs(WORK, exist_ok=True)
FPS = 30

def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        print(r.stdout[-2000:]); print(r.stderr[-3000:]); sys.exit(1)
    return r

def dur(path):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                   '-of', 'csv=p=0', path])
    return float(out)

segs = ['s1', 's2', 's3', 's4', 's5']
durs = {s: dur(f'{AUD}/{s}.mp3') for s in segs}
print('segment durations:', {k: round(v, 2) for k, v in durs.items()})

GAP = 0.6
TAIL = 3.5
starts, t = {}, 0.0
for s in segs:
    starts[s] = t
    t += durs[s] + GAP
TOTAL = t - GAP + TAIL
print('scene starts:', {k: round(v, 2) for k, v in starts.items()}, 'total', round(TOTAL, 2))

# ---------- audio track ----------
concat_list = []
for i, s in enumerate(segs):
    wav = f'{WORK}/{s}.wav'
    run(['ffmpeg', '-y', '-v', 'error', '-i', f'{AUD}/{s}.mp3', '-ar', '48000', '-ac', '1', wav])
    concat_list.append(wav)
    if s != segs[-1]:
        gw = f'{WORK}/gap{i}.wav'
        run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', str(GAP), gw])
        concat_list.append(gw)
tailw = f'{WORK}/tail.wav'
run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', str(TAIL), tailw])
concat_list.append(tailw)
with open(f'{WORK}/audio-concat.txt', 'w') as f:
    for p in concat_list:
        f.write(f"file '{p}'\n")
run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{WORK}/audio-concat.txt',
     '-c:a', 'pcm_s16le', f'{WORK}/narration.wav'])

# ---------- subtitles (narration text, script-short, verbatim) ----------
SENTENCES = {
 's1': ["In Otto, delegation only ever narrows.",
        "A root capped at nought point one two tUSD8 in total hands a child nought point zero six, and a grandchild nought point zero two five.",
        "Every spend below counts against the root."],
 's2': ["The owner can tighten it live.",
        "A child paid nought point zero one five under a cap of nought point zero two.",
        "The cap dropped to nought point zero one, and the same payment was refused: per payment cap exceeded."],
 's3': ["Then the root was revoked.",
        "The child was never revoked itself, but its next payment died on the ancestor check: ancestor revoked.",
        "One call at the top killed the whole tree."],
 's4': ["And the challenge is open.",
        "Budget sixteen publishes its agent key on purpose.",
        "Nought point one zero is spent of nought point five zero, and nought point four zero is still open."],
 's5': ["Attackers have already tried.",
        "Seventeen attempts across the trial and challenge budgets, twelve refusals, one tUSD8 kept safe.",
        "The budget is still open, and the key is public.",
        "Come and take it."],
}

def ts(x):
    h = int(x // 3600); m = int((x % 3600) // 60); s = int(x % 60); ms = int(round((x - int(x)) * 1000))
    if ms == 1000: s += 1; ms = 0
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'

srt = []
idx = 1
for s in segs:
    start = starts[s]; total = durs[s]
    words = [max(1, len(x.split())) for x in SENTENCES[s]]
    wsum = sum(words)
    cur = start
    for sent, w in zip(SENTENCES[s], words):
        d = total * w / wsum
        srt.append(f'{idx}\n{ts(cur)} --> {ts(cur + d)}\n{sent}\n')
        idx += 1
        cur += d
with open(f'{WORK}/subs.srt', 'w') as f:
    f.write('\n'.join(srt))
with open(f'{DEMO}/otto-short.srt', 'w') as f:
    f.write('\n'.join(srt))
print('srt cues:', idx - 1)

# ---------- video segments ----------
def seglen(s):
    return durs[s] + GAP

s5a = round(durs['s5'] * 0.72, 2)
s5b = round(durs['s5'] - s5a + TAIL, 2)
plan = [
    (f'{SHOTS4}/v16-delegation-tree.png',     seglen('s1'), 'in'),
    (f'{SHOTS4}/v17-delegation-timeline.png', seglen('s2'), 'in'),
    (f'{SHOTS4}/v17-delegation-timeline.png', seglen('s3'), 'in'),
    (f'{SHOTS4}/v18-challenge-top.png',       seglen('s4'), 'in'),
    (f'{SHOTS4}/v22-feed-close.png',          s5a, 'in'),
    (f'{SHOTS2}/v8-endcard.png',              s5b, 'out'),
]
segfiles = []
for i, (img, d, mode) in enumerate(plan):
    frames = max(1, round(d * FPS))
    if mode == 'in':
        z = f"1+0.06*on/{max(1, frames - 1)}"
    else:
        z = f"1.06-0.06*on/{max(1, frames - 1)}"
    out = f'{WORK}/vseg{i:02d}.mp4'
    vf = (f"scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,"
          f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps={FPS},"
          f"fade=t=in:st=0:d=0.4,fade=t=out:st={max(0, d - 0.4):.2f}:d=0.4,format=yuv420p")
    run(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-i', img, '-vf', vf,
         '-t', str(d), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', out])
    segfiles.append(out)
    print('segment', i, os.path.basename(img), round(d, 2), 's')

with open(f'{WORK}/video-concat.txt', 'w') as f:
    for p in segfiles:
        f.write(f"file '{p}'\n")
run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{WORK}/video-concat.txt',
     '-c', 'copy', f'{WORK}/video.mp4'])

# ---------- final mux with burned captions ----------
run(['ffmpeg', '-y', '-v', 'error', '-i', f'{WORK}/video.mp4', '-i', f'{WORK}/narration.wav',
     '-vf', f"subtitles={WORK}/subs.srt:force_style='FontName=DejaVu Sans,FontSize=19,PrimaryColour=&HFFFFFF,OutlineColour=&H90000000,BorderStyle=3,Outline=1,Shadow=0,Alignment=2,MarginV=36'",
     '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-c:a', 'aac', '-b:a', '128k',
     '-shortest', f'{DEMO}/otto-short.mp4'])
print('final duration:', round(dur(f'{DEMO}/otto-short.mp4'), 2))
print('DONE')
