#!/usr/bin/env python3
"""Assemble the Otto demo video v4 (December 2026): stills + zoompan + narration + burned captions.
Mirrors assemble-v3.py exactly. Scene 1 reuses the v3 audio and v2 shot verbatim;
scenes 2 to 5 are compressed rewrites over v2 and v3 shots; scenes 6 to 10 use the
new captures in shots-v4; scene 11 closes over the v2 explorer shot and end card."""
import subprocess, os, sys

DEMO = '/home/hatch/workspace/aevum-build/otto/demo'
SHOTS2 = f'{DEMO}/shots-v2'
SHOTS3 = f'{DEMO}/shots-v3'
SHOTS4 = f'{DEMO}/shots-v4'
AUD = f'{DEMO}/audio-v4'
WORK = f'{DEMO}/work/build-v4'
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

segs = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11']
durs = {s: dur(f'{AUD}/{s}.mp3') for s in segs}
print('segment durations:', {k: round(v, 2) for k, v in durs.items()})

GAP = 0.6
TAIL = 5.0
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

# ---------- subtitles (narration text, script v4, verbatim) ----------
SENTENCES = {
 's1': ["Freelancers and small merchants are starting to bill in stablecoins.",
        "But the checkout most teams build on has a dangerous flaw: anyone can pay any amount on any order, and the order is marked paid.",
        "Otto fixes that, live on the Aevum testnet."],
 's2': ["Every Otto bill is a signed quote: the invoice, the buyer's address, the exact amount and an expiry, signed by the seller.",
        "The contract checks all four before a single coin moves, and anything else is rejected."],
 's3': ["A payment request is one signed link or scan code, and its amount cannot be changed.",
        "The buyer needs no gas token: they sign an authorisation on the token itself, a relayer sends it, and the contract records the exact amount."],
 's4': ["An AI agent can pay inside strict limits: a total cap, a cap per payment, an approved payee list and an expiry, revocable at any moment.",
        "When one payment broke the per payment cap, the chain itself refused it, and nothing settled."],
 's5': ["A session key goes narrower: its own seller list, caps and expiry, enforced on every payment, revocable instantly.",
        "Every payment also asks the identity gate whether the seller is registered, and if the gate cannot answer, the answer is no.",
        "A smart account pays through the platform bundler, approval and payment in one operation."],
 's6': ["The home page opens with the record itself, read from the chain.",
        "Two thousand one hundred and forty seven settlements, forty one point four four eight one four three tUSD8, and two hundred and twenty four refusals, every figure read from the contracts' own records and from replays of the refused transactions."],
 's7': ["Delegation subdivides the leash.",
        "A session hands a narrower copy of itself to a child, and the child to a grandchild, and every descendant's spend counts against the root.",
        "On this page a child paid, the owner tightened its cap live and the same payment was refused, then the root was revoked and the whole tree died."],
 's8': ["Budget sixteen turns the trial into an open challenge: a dedicated agent funded with exactly half a tUSD8, its key published on purpose, capped at nought point one per payment and nought point five in total.",
        "Anyone may try to break it, by any route through the contracts."],
 's9': ["The first attack round has already run: nine transactions straight at the contract from the published key.",
        "One genuine bill settled; eight attacks were refused, each by the check it was aimed at.",
        "Across both budgets the feed counts seventeen attempts, twelve refusals, and one tUSD8 kept safe."],
 's10': ["You can ask the contract yourself, with no wallet.",
         "Pick an attack, and the page replays a real recorded call as a reading.",
         "We offered nought point one five against a cap of nought point one, and the contract answered: per payment cap exceeded."],
 's11': ["Otto is open source: two hundred and eighty five tests, one hundred and eight adversarial cases with none paid wrongly, and one command that re reads the whole record from chain.",
         "Otto.",
         "Exact bills, paid exactly."],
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
with open(f'{DEMO}/otto-demo-v4.srt', 'w') as f:
    f.write('\n'.join(srt))
print('srt cues:', idx - 1)

# ---------- video segments ----------
def seglen(s):
    return durs[s] + GAP

def split(s, parts):
    total = seglen(s)
    out, left = [], total
    for i, frac in enumerate(parts):
        if i == len(parts) - 1:
            out.append(round(left, 2))
        else:
            d = round(total * frac, 2)
            out.append(d); left -= d
    return out

s3a, s3b = split('s3', [0.55, 0.45])
s4a, s4b = split('s4', [0.55, 0.45])
s5a, s5b, s5c = split('s5', [0.34, 0.33, 0.33])
s7a, s7b = split('s7', [0.5, 0.5])
s11a = round(durs['s11'] * 0.55, 2)
s11b = round(durs['s11'] - s11a + TAIL, 2)
plan = [
    (f'{SHOTS2}/v1-dashboard.png',        seglen('s1'), 'in'),
    (f'{SHOTS2}/v2-invoice-waiting.png',  seglen('s2'), 'in'),
    (f'{SHOTS2}/v3-request.png',          s3a, 'in'),
    (f'{SHOTS2}/v4-invoice-paid.png',     s3b, 'in'),
    (f'{SHOTS2}/v5-budget.png',           s4a, 'in'),
    (f'{SHOTS2}/v6-explorer-refused.png', seglen('s4') - s4a, 'in'),
    (f'{SHOTS3}/v9-sessionkeys-contract.png', s5a, 'in'),
    (f'{SHOTS3}/v13-app-budget-identity.png', s5b, 'in'),
    (f'{SHOTS3}/v12-smartaccount-pay.png',    s5c, 'in'),
    (f'{SHOTS4}/v15-home-record.png',     seglen('s6'), 'in'),
    (f'{SHOTS4}/v16-delegation-tree.png', s7a, 'in'),
    (f'{SHOTS4}/v17-delegation-timeline.png', s7b, 'in'),
    (f'{SHOTS4}/v18-challenge-top.png',   seglen('s8'), 'in'),
    (f'{SHOTS4}/v22-feed-close.png',      seglen('s9'), 'in'),
    (f'{SHOTS4}/v19-probe-answer.png',    seglen('s10'), 'in'),
    (f'{SHOTS2}/v7-explorer-settle.png',  s11a, 'in'),
    (f'{SHOTS2}/v8-endcard.png',          s11b, 'out'),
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
     '-shortest', f'{DEMO}/otto-demo-v4.mp4'])
print('final duration:', round(dur(f'{DEMO}/otto-demo-v4.mp4'), 2))
print('DONE')
