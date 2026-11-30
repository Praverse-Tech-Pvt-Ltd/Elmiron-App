# Verification checklist: "Bladder and PPS essentials"

For Maanav. Source course: `pps-bladder-basics.md` (a draft; it is not published and reps cannot see it).
Source of truth for every product fact: **the approved product document**. Nothing below may be filled
from memory, from the web, or from this repository.

## How to finish it

1. Open `pps-bladder-basics.md` and search for `[VERIFY`. Replace each marker, with its brackets, by the
   approved wording. Do not paraphrase a claim.
2. Write the page or section of the approved document next to each fact in the table below.
3. When the search finds no `[VERIFY`, check the file: `node services/api/scripts/load-course.mjs docs/operator/courses/pps-bladder-basics.md`
4. Load it as a draft, then an admin publishes it from Courses in the console.

## Product facts (lessons 5 to 8): every one needs the approved document

| Lesson | Fact to enter | Approved document, page or section | Checked by | Date |
| --- | --- | --- | --- | --- |
| What PPS is | The full name, spelled as the document spells it | | | |
| What PPS is | Drug class | | | |
| What PPS is | Bioavailability: figure, unit, the dose and route it applies to | | | |
| What PPS is | Half-life: figure, unit, and which half-life it is | | | |
| What PPS is | The approved indication (one sentence) | | | |
| How PPS works | The approved mechanism-of-action statement. If the document says the mechanism is not fully known, the lesson must say so | | | |
| How PPS works | Whether the approved material links the product to the bladder lining. If not, delete that paragraph | | | |
| Dose and strength | Each strength and pack | | | |
| Dose and strength | Usual dose and how often | | | |
| Dose and strength | How it is taken | | | |
| Dose and strength | Contraindications and warnings, copied in full, including any class warning the document carries (for example one about vision) | | | |
| What sets this product apart | Each unique selling point, in the approved promotional wording, with its reference | | | |

## Claims: extra checks

- Anything about benefits or the USP is a **claim**. It goes in only if the approved promotional material
  carries it, in the same wording and with the same limits.
- A benefit must not appear without the product's safety information beside it. The USP lesson says so
  to the rep; check the lesson does the same.
- No comparison with another product unless the approved material makes it.
- No dose advice to patients. The lesson says the dose is the doctor's decision; check it still does.

## General content (lessons 1 to 4): a check, no document needed

These are standard anatomy. A clinician should still read them once.

| Item | Check |
| --- | --- |
| Where the organs sit (torso figure) | Positions are schematic and look right |
| How the urinary system works | Nothing implies a medical instruction |
| The six layers of the lining and the three groupings (layers 2 to 4 urothelium, 1 to 6 mucosa) | The layer names, order and descriptions match the reference the client uses |
| "What each layer does" | The functions are described neutrally. The one sentence about a weakened barrier is marked `[VERIFY]` and may be reworded or removed |
| Layer count | The course shows six, with a note that textbooks differ. Pratham asked for "5 to 6": confirm six is right |

## Figures

Three illustrations are used in the lessons (`apps/field/assets/figures/`; the supplied originals are
in `source/`, and the app bundles a crop of each with its title and reading time removed, because the
lesson screen already shows those). Confirm each is anatomically acceptable, then they ship in the app:

- `body-anatomy` (lesson 1)
- `urinary-system` (lesson 2)
- `bladder-wall-layers` (lesson 3)

If a picture needs changing: replace its file in `source/`, adjust its rectangle in
`apps/field/scripts/crop-figures.mjs`, run `node apps/field/scripts/crop-figures.mjs`, and rebuild the
app. A figure is part of the app, not of the course, so a change reaches reps with the next app build
and not with a course version.
