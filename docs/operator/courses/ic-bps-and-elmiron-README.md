# IC/BPS and Elmiron course -- how to load it

`ic-bps-and-elmiron.md` is the rep course written on 14 October 2026 from the client's conference
videos (5 modules, 19 lessons, 11 video lessons). `ic-bps-and-elmiron-outline.md` is the outline it
was written from. **It is a DRAFT: nothing here is approved text.** The header of the course file lists
what must be settled before publishing (safety wording checked against the Indian prescribing
information, the Instill brand name, the `product:` field), and the client's medical or regulatory
reviewer must approve it in writing (`docs/operator/lesson-videos.md`, "Who must approve").

## Why this file is in git

The course was first loaded straight into a database from `D:\elmiron-videos\` and never committed, so
a checkout built from git had none of it -- not the text, not the lessons. This file is the source of
record. The videos are not (below).

## The clips are NOT in git

The lessons name 11 clips (`clips/l11-why-missed.mp4` ... `clips/l42-case-study.mp4`, each with a
`.jpg` poster), about 44 MB each. They stay outside the repository (`docs/operator/lesson-videos.md`).
The originals are in `D:\elmiron-videos\clips\` on Pratham's machine; the full source videos are in
`D:\elmiron-videos\src\`. Ask for the folder, do not re-cut it.

The loader resolves `Video:` and `Poster:` paths **relative to the course file**, so copy
`ic-bps-and-elmiron.md` next to the `clips\` folder (as it was in `D:\elmiron-videos\`) before running:

    node services/api/scripts/load-course.mjs D:\elmiron-videos\elmiron-course.md           # check only, writes nothing
    node services/api/scripts/load-course.mjs D:\elmiron-videos\elmiron-course.md --write --url <address> --key <publishable key> --email <admin email>

Last check, 28 November 2026: "IC/BPS and Elmiron", 5 module(s), 19 lesson(s), 11 video(s), loadable.

## The transcripts

`ic-bps-and-elmiron-transcripts/` holds the automatic transcripts of the 8 complete conference videos the
course was written from (one `.txt` per video, named after it). **They are machine-made: drug names and
numbers may be misheard, so check the video before quoting one.** They are the client's conference
speakers talking, including patient stories; keep the repository private and do not paste them into the
app or any lesson (the course file already leaves out identifiable stories). Video 8 (Phenotyping) was cut
off in the download and has no transcript.
