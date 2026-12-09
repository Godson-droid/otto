# Otto — Short Second Video Script (December 2026)

Format: 1080p H.264, narration (British male voice, Magnus) plus burned in captions.
Target length: 60 to 90 seconds, two beats only.
Covers: delegation tightening live, then the break it challenge invitation. Nothing else.

This cut covers only what nobody else in the field has. It reuses the v4 production
pipeline, format and captions treatment (assemble-short.py mirrors assemble-v4.py),
and the genuine v4 captures in shots-v4, which were taken from the production app at
otto-rust-gamma.vercel.app on 9 December 2026, reading the live Aevum testnet
deployment. No new captures were needed and no capture is a mock.

Key facts used on camera (all verified from chain state at production time):

| Fact | Value | Source |
|---|---|---|
| Delegation proof tree 1 | root total cap 0.12 tUSD8, child total cap 0.06, grandchild total cap 0.025; every descendant spend counts against the root | DELEGATION_EVIDENCE.md, app Delegation page |
| Live tightening (tree 2) | child two paid 0.015 under a per payment cap of 0.02; owner tightened the cap live to 0.01; the same 0.015 payment was refused with PerPaymentCapExceeded | DELEGATION_EVIDENCE.md, app Delegation page timeline |
| Cascade revocation | root two revoked; child two, itself never revoked, refused with AncestorRevoked on its next payment | DELEGATION_EVIDENCE.md, app Delegation page timeline |
| Budget 16 (challenge) | per payment cap 0.10, total cap 0.50, spent 0.10, 0.40 open, challenge agent key published on the Challenge page and in mcp/README.md | mcp/challenge-state.json, chain read, app Challenge page |
| Trial and challenge totals | 17 attempts, 5 settlements, 12 refusals, 1.00 tUSD8 kept safe | mcp/scoreboard.md |

## Shot list and narration

### Scene 1 — Delegation only ever narrows

Visual: The Delegation page proof tree: root session 1 spent of total cap, child
session 2 below it, grandchild below that. Reuse v4 shot v16-delegation-tree.png.

Narration: "In Otto, delegation only ever narrows. A root capped at nought point one two tUSD8 in total hands a child nought point zero six, and a grandchild nought point zero two five. Every spend below counts against the root."

### Scene 2 — Tightened live, then refused

Visual: The Delegation page judge moments timeline, steps 1 to 3: child two pays,
the owner tightens the cap live, the same payment refused with
PerPaymentCapExceeded. Reuse v4 shot v17-delegation-timeline.png.

Narration: "The owner can tighten it live. A child paid nought point zero one five under a cap of nought point zero two. The cap dropped to nought point zero one, and the same payment was refused: per payment cap exceeded."

### Scene 3 — The root dies, the tree dies

Visual: The same timeline, steps 4 and 5: the root of tree two revoked, child two
refused with AncestorRevoked. Reuse v4 shot v17-delegation-timeline.png.

Narration: "Then the root was revoked. The child was never revoked itself, but its next payment died on the ancestor check: ancestor revoked. One call at the top killed the whole tree."

### Scene 4 — The challenge invitation

Visual: The Challenge page: the break it challenge invitation, Budget 16 read live
(spent 0.10 of 0.50, 0.40 still open), and the challenge agent key published on
purpose. Reuse v4 shot v18-challenge-top.png.

Narration: "And the challenge is open. Budget sixteen publishes its agent key on purpose. Nought point one zero is spent of nought point five zero, and nought point four zero is still open."

### Scene 5 — Attempts, refusals, and the invitation again

Visual: The Challenge page attempts feed against Budget 16 with its summary line,
then the end card. Reuse v4 shot v22-feed-close.png and v2 shot v8-endcard.png.

Narration: "Attackers have already tried. Seventeen attempts across the trial and challenge budgets, twelve refusals, one tUSD8 kept safe. The budget is still open, and the key is public. Come and take it."

### End card

Visual: Dark card, Otto wordmark, the line "Exact bills, paid exactly.", the
SettleCheckout address 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf, and
github.com/Godson-droid/otto. Reuse v2 shot v8-endcard.png, whose content is
unchanged and still accurate.

## Production notes

- All captures are the genuine v4 production captures; no fresh capture was needed
  because the Delegation tree, the Delegation timeline, the Challenge top and the
  attempts feed were all already on file from the v4 shoot.
- The delegation sessions read Expired in the captures: their proof window ended
  9 December 2026, 01:42, before the v4 captures were taken. The figures, the
  timeline and the refusal badges are the live contract state, shown as they stand.
- Narration is synthesized per scene with the Magnus voice (avocado_v2:magnus) so
  shot lengths lock to the measured audio, following assemble-v4.py. Captions are
  the narration text, burned in, with the same captions shipped as the
  otto-short.srt sidecar.
- The video is not uploaded anywhere. Upload and the DoraHacks page embed wait for
  Godson's approval of the finished file.
