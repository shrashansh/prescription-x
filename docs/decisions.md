# Design decisions

| Decision | Why |
|---|---|
| A blank instead of a guess | A gap is easy to see and fill. An invented dose is easy to miss |
| Do not depend on medicine names being said aloud | Many doctors write silently. Medicines can come from the closing line, saved sets, typing, or a pen on the blank |
| No suggested diagnosis or medicine | In a short visit, a wrong suggestion is easy to accept. The position is "not yet", not "never" |
| Offer what this doctor usually writes | It saves the most writing without the app choosing. The whole diagnosis must match, so medicines for "fever" are not offered for "typhoid fever" |
| Several narrow agents, not one large prompt | Each has fewer rules, may return nothing, and can fail without losing the rest |
| Medicines are read only when the talk ends | Doctors change their minds while talking |
| Safety checks are plain code | They give the same answer every time and can be tested |
| At most three questions, all skippable | More would slow the queue. A safety conflict still holds the print |
| Old papers are read twice | Where the two readings differ, the doctor is asked to look |
| A dose that is not daily keeps its words | Printing a weekly tablet as 1-0-0 would be a serious error |
| No database | There are no stored patient records to leak |

## Next

- Read the doctor's own handwritten prescription and check it against the talk.
- Add more Indian languages, each with number and "no" words checked by someone who speaks it.
- Have a clinician review the medicine list, then add interaction and dose limit checks.
- Add consent, logins and an audit trail before any real patient.
