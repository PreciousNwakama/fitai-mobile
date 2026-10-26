# Peefit · TianGong conference talk · 20 November 2027

## Deliverables

- `Peefit_TianGong_2027_Bilingual_Talk.pptx`: the editable 10-slide, 16:9 presentation. Chinese first, English second; English speaker notes on all slides. All visible slide content is native editable PowerPoint text/shapes, including the interface illustrations.
- `Peefit_TianGong_2027_Preview.pdf`: PowerPoint-rendered reference for preview and sharing. Edit the PPTX, not this PDF.
- `Peefit_TianGong_2027_Speaker_Pack.docx`: bilingual 4-line organiser abstract, exact official title/company name, programme details, optional 2–3-minute introduction, timed 15-minute script, sources and presenter guidance.
- `talk-content.json` and `scripts/generate-tiangong-2027.js`: editable content and reproducible generator. Run `node scripts/generate-tiangong-2027.js` from the project root to regenerate PPTX/DOCX. The PDF must then be re-exported from PowerPoint.

## Stage timing

| Slide | Topic | Speaking window |
|---|---|---|
| 1 | Introduction and central idea | 00:00–01:00 |
| 2 | The everyday mile beyond medical delivery | 01:00–02:30 |
| 3 | AI and the everyday feedback loop | 02:30–04:00 |
| 4 | Peefit's product structure | 04:00–05:40 |
| 5 | Illustrative day and potential service moments | 05:40–07:20 |
| 6 | Product-building lessons and evidence boundaries | 07:20–09:00 |
| 7 | Proposed enterprise integration and responsibility | 09:00–10:30 |
| 8 | Proposed measurable pilot | 10:30–12:00 |
| 9 | Globalisation through local relevance | 12:00–13:00 |
| 10 | Three takeaways and one audience question | 13:00–15:00 |

The embedded English script has 1,591 words, leaving room for pauses and visual explanation in a 15-minute slot. Rehearse to the timing windows; the optional 246-word introduction in the speaker pack is separate and must not be added on top of the stage script.

## Facts and boundaries

The event date is 20 November **2027**, explicitly confirmed by the speaker. The organiser's original invitation describes a 2026 sixth edition. Confirm the updated conference year/edition with the organiser before printing; the deck does not repeat the conflicting 2026/edition label.

Official title: **Founder and CEO, Obimotech**. Registered company name: **Obimo (Suzhou) Technology Co., Ltd**. Product affiliation: **Founder, Peefit**.

This is a conference talk for an enterprise audience, not an investment/fundraising deck. No user-growth, retention, financial or clinical efficacy statistics have been invented. Five primary app destinations is a product-structure count; one daily loop is the narrative. Phone diagrams and the daily journey are labelled illustrations, not real screenshots or user records. Institutional integrations, patient-support programmes and the 90-day pilot are proposals. No clinical certification, established enterprise partnership, demonstrated medication-adherence benefit or international deployment is claimed.

The organiser still needs the speaker's actual professional headshot. No portrait was fabricated or substituted.

## Sources

1. WHO, *Ethics and governance of artificial intelligence for health* (2021): https://www.who.int/publications/i/item/9789240029200 — supports the general governance principle, not an endorsement of Peefit.
2. HL7, *Introducing HL7 FHIR*, R5: https://hl7.org/fhir/summary.html — supports FHIR as a healthcare exchange standard, not a claim of existing Peefit integration.
3. Local Peefit product code and store metadata at source commit `43f2e4c`: primary navigation, food/activity workflows, contextual wellness-coach inputs, community/profile features. No private user records queried or exported.

## Verification

- Generated 10 slides and 10 sets of speaker notes; timing totals exactly 900 seconds.
- 346 native editable elements; generator checks all element boxes stay within slide bounds.
- Opened and rendered in Microsoft PowerPoint 16.0, exporting all ten slides to PNG and the PDF. PowerPoint text-bound checks reported zero overflow warnings. Contact-sheet review and detailed review of the final architecture slide completed.
- Speaker pack opened in Microsoft Word: 6 pages and 69 paragraphs.
- Fonts used: Microsoft YaHei (Chinese) and Arial (English). The venue computer should be checked for Chinese rendering before the event.
- App code was not changed. This presentation does not claim to complete pending Peefit device acceptance, performance or external-post-link work.
