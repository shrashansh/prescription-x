# How it works

## From talk to sheet

1. **Speech to text.** The browser streams audio to ElevenLabs using a single-use token. A recording runs beside it in memory, as a backup if the live words fail. Speakers appear as "Voice A" and "Voice B", because the service knows only that the voice changed.
2. **Hide personal details.** Names, phones, IDs and addresses become tags in the browser, and the server checks again.
3. **Read.** Three narrow agents read the same talk side by side. If one fails, its part of the sheet stays as it was and the doctor is told.
4. **Trace.** Plain code looks for each quote in the talk and compares numbers with the words behind them.
5. **Check again.** A second reader compares the main lines with the talk. It can remove a line, never add one.
6. **Merge.** The result joins the sheet without touching what the doctor entered, changed or removed.

| Agent | Writes | When |
|---|---|---|
| Story | Allergy, complaints, history | During and after |
| Desk | Readings, examination, tests | During and after |
| Plan | Diagnosis, medicines, advice, follow-up | After only |
| Second reader | Nothing. It takes unsupported lines off | After only |
| Doctor's line | Changes from the closing line | When it is sent |
| Paper reader | What is on a report, prescription or strip, read twice | When a photo is confirmed |

## Checks in plain code

| Check | Where |
|---|---|
| A quote that is not in the talk drops the line | `isTraced` in `lib/note.ts` |
| A dose, frequency or duration that disagrees with its words becomes a blank | `lib/numbers.ts` |
| Words that say weekly or monthly are not accepted for a daily dose | `lib/numbers.ts` |
| "Bukhar nahi hai" is not accepted as "Fever" | `denied` in `lib/note.ts` |
| Allergy conflicts, repeated ingredients and undecided medicines are raised before printing | `checksFor` in `lib/note.ts` |
| Medicines and a BP that were said but not written are pointed out | `buildNote` in `lib/note.ts` |
| Two readings of an old paper that differ are marked | `lib/papers.ts` |

## Where things are

| Path | What |
|---|---|
| `components/Visit.tsx` | Main screen and state |
| `components/` | Parts of the sheet, photo covering and print layout |
| `lib/note.ts` | The note, tracing, merging, blanks and print checks. Start here |
| `lib/model.ts` | Every language model call, with strict schemas |
| `lib/privacy.ts` | Hides and restores personal details |
| `lib/medicines.ts` | Brands, ingredients and allergy groups |
| `lib/questions.ts` | What to ask the doctor |
| `lib/profile.ts` | What the app learns about this doctor, kept in this browser |
| `lib/useListening.ts`, `lib/speakers.ts` | Live listening and voice labels |
| `lib/guard.ts` | Origin check and rate limits |
| `lib/cases.ts` | The made-up visits behind `/tests` |
| `app/api/` | Server routes. API keys stay here |

## Settings

| Variable | Needed | What it does |
|---|---|---|
| `OPENAI_API_KEY` | Yes | Reads the talk, the doctor's line and old papers |
| `ELEVENLABS_API_KEY` | For voice | Without it, pasting a conversation still works |
| `OPENAI_MODEL`, `OPENAI_EFFORT` | No | Default `gpt-6.1-terra`, `low` |
| `ELEVENLABS_LIVE_MODEL`, `ELEVENLABS_MODEL` | No | Default `scribe_v3_live`, `scribe_v3` |
| `ELEVENLABS_ZERO_RETENTION` | No | `1` asks ElevenLabs not to keep the audio, on plans that allow it |
| `OPENAI_BASE_URL`, `ELEVENLABS_BASE_URL` | No | Another region, or a stand-in server |

## Privacy

- There is no database. Learned doses and sets stay in the doctor's browser.
- OpenAI calls use `store: false`, but OpenAI may still keep abuse-monitoring logs for up to 30 days unless zero data retention is approved.
- Audio reaches ElevenLabs as spoken, because names can be hidden only once there are words.
