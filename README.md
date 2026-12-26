# Prescription X

A doctor's scribe for busy Indian OPDs. It listens to the visit in Hindi, English or a mix of both, writes the prescription, and leaves a visible blank where nothing was said.

**The scribe knows what it did not hear.**

## The problem

In a busy OPD, a doctor may have only a few minutes with each patient, and much of that goes into writing. A tool that writes for them has to deal with three things:

- **Doctors do not say everything aloud.** Many decide on a medicine and write it down without naming it.
- **A confident mistake is worse than a gap.** A wrong dose that looks finished is easy to sign.
- **Checking a long generated note is work too.** If it takes longer than writing by hand, nobody will keep using it.

## The solution

1. **Listen.** Words appear live. Complaints, history, readings and tests fill in as people talk.
2. **Check.** When the talk ends, the full note is written. Every line taken from the talk must point to the words it came from, and doses must match those words. If not, they stay off the sheet.
3. **Ask.** Anything unclear becomes one short question, which the doctor can skip.
4. **Finish in one line.** "Viral fever, Dolo 650 teen baar 3 din", spoken or typed.
5. **Print.** Whatever is still blank prints as a dotted rule for a pen.

It gets quicker with use. After a doctor prints the same medicines for an illness three times, it offers them the next time that illness is the diagnosis. Nothing is written without a tap.

### What it will not do

- Suggest a diagnosis, or choose a medicine.
- Fill in something that was not said, written or tapped.
- Call a BP, sugar or other clinic reading high or low.
- Overwrite what the doctor entered.

## Also included

- Old lab reports, prescriptions and medicine strips can be photographed. Names can be covered before the photo is sent.
- Plain-code checks for allergies and for the same ingredient written twice.
- Names, phone numbers, IDs and addresses are replaced with tags before text goes to the language model.
- Ink colours show the source: black was heard, blue was written by the doctor, green came from old papers.

## Run it

You need Node.js 24 (or 22.13 and later in the 22 line), an OpenAI API key, and an ElevenLabs API key with speech to text turned on.

    git clone https://github.com/shrashansh/prescription-x.git
    cd prescription-x
    npm install
    cp .env.example .env.local    # add the two keys
    npm run dev

Open http://localhost:3000 and allow the microphone. Without an ElevenLabs key, you can still paste a conversation.

To see it with some history behind it, press **Day 30**, which loads an invented doctor's saved sets and usual doses.

## Test it

    npx tsc --noEmit        # types
    npm test                # unit tests, no keys needed
    ./test/e2e/go.sh        # the whole app in Chrome, no keys needed

The browser test needs Google Chrome and `pip install playwright pillow`. It uses stand-in services on ports 3000 and 4010.

With real keys, open `/tests` to send 23 made-up visits through the language model and see every miss. This costs money.

## Deploy it

    npx vercel
    npx vercel env add OPENAI_API_KEY production
    npx vercel env add ELEVENLABS_API_KEY production
    npx vercel --prod

Set a spending limit on both accounts first. The built-in limits per visitor slow abuse, but they are not a hard ceiling.

## Built with

Next.js, React and TypeScript. OpenAI reads the conversation and old papers, and ElevenLabs turns speech into text. There is no database.

## Limits

**This is a proof of concept, for made-up patients only.** It has not been tested with real doctors or patients.

- For adults seeing a general physician. It has no doses for children, drug interaction checks or dose limit checks.
- The safety checks know Hindi and English. Other Indian languages work only in part.
- The medicine list has 220 common brands and has not been reviewed by a clinician. Anything outside it is marked "not checked".
- Voice reaches the speech service as spoken, and an unusual name can get past the rules that hide names.
- Consent, logins and an audit trail are not built.

## More

- Assumptions and architecture: open `/assumptions` and `/architecture` in the app
- [How it works](docs/how-it-works.md): the steps, the checks and where the code is
- [Design decisions](docs/decisions.md): what was chosen, and why
