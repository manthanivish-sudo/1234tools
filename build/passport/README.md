# How the passport photo check was measured

`engine/img-passport-checks.js` was run in Chrome on FairFace photos (CC BY 4.0, 448 px) that were labelled by hand. Only faces within 20° of straight-on are counted, since a passport photo is one.

| check | limits set on: 173 faces (validation 0–299) | counted on: 237 faces (training shard 0, rows 12000–12399, unseen) |
|---|---|---|
| glasses | 33 of 36 found, 2 of 136 false | 43 of 43 found, 9 of 193 false |
| smile or open mouth | 53 of 56 found, 3 of 63 false | 81 of 85 found, 7 of 85 false |

Photos whose label was unclear were left out of a row. The limits were fixed before the second set was labelled.

Turning upright: each of the 300 validation photos was turned by 90°, 180° or 270°; 171 of the 173 near-frontal ones came back the right way up.

The eyes, pose, light and sharpness limits were set by looking at the extremes of the first set and have no counted error rate. Brightness of the face is never judged, because it cannot be told apart from skin tone; only the difference between the two cheeks and blown-out highlights are.

Not checked, and said so on the page: head coverings, hair across the eyes, anything covering the face, shadows on the wall, red eye, the photo's age.
