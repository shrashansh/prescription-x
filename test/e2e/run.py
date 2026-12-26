import os, sys
from playwright.sync_api import sync_playwright, expect
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),"../.."))+"/"; S=ROOT+"shots/"; U="http://localhost:3000"
log=[]
def ok(name, cond): log.append((bool(cond),name)); print("PASS" if cond else "FAIL", name, flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome", args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--no-sandbox"])
    c=b.new_context(viewport={"width":1320,"height":860}, permissions=["microphone"])
    g=c.new_page(); errs=[]
    g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type=="error" and "Failed to load resource" not in m.text else None)
    g.add_init_script("window.print=()=>{window.__printed=(window.__printed||0)+1}")
    g.goto(U); g.wait_for_timeout(500); g.screenshot(path=S+"1-start.png")
    g.get_by_text("Mummy ko teen din").click()
    g.wait_for_timeout(7500); g.screenshot(path=S+"2-live.png")
    expect(g.get_by_role("button",name="Use this patient")).to_be_visible(timeout=15000); expect(g.locator(".print")).to_be_enabled(timeout=8000)
    t=g.locator(".pad").inner_text(); g.screenshot(path=S+"3-heard.png", full_page=True)
    ok("invented diabetes is kept off the note", "Diabetes" not in t and "Could not find it" in g.locator(".left").inner_text())
    ok("no medicine invented", "no medicine heard" in t); ok("sulfa allergy shown", "Sulfa" in t)
    g.get_by_role("button",name="Fever × 3 days").click(); ok("tracing marks the words", g.locator("mark.now").inner_text()=="teen din se bukhar hai"); g.screenshot(path=S+"4-trace.png"); g.get_by_role("button",name="Fever × 3 days").click()
    g.get_by_role("button",name="Use this patient").click(); g.get_by_role("button",name="Write it in").click()
    expect(g.locator(".pad").get_by_text("Throat congested")).to_be_visible(timeout=8000)
    t=g.locator(".pad").inner_text(); ok("line filled diagnosis, dose and stop", all(x in t for x in ["Viral fever","650 mg","1-1-1","stop"])); ok("no duplicate warning once stopped","twice" not in t)
    for x in g.get_by_role("button",name="Leave it").all(): g.get_by_role("button",name="Leave it").first.click()
    g.screenshot(path=S+"5-finished.png", full_page=True)
    g.locator(".print").click(); g.wait_for_timeout(200); ok("prints", g.evaluate("window.__printed")==1)
    g.pdf(path=S+"print.pdf", prefer_css_page_size=True)
    g.reload(); g.wait_for_timeout(400); ok("a refresh keeps the visit", "Viral fever" in g.locator(".pad").inner_text())
    # allergy conflict blocks printing
    g.get_by_role("button",name="Next patient").first.click(); g.get_by_text("Kaan mein bahut dard hai").first.click()
    expect(g.get_by_role("button",name="Use this patient")).to_be_visible(timeout=20000); expect(g.locator(".print")).to_be_enabled(timeout=8000)
    g.get_by_role("button",name="Use this patient").click(); g.get_by_role("button",name="Write it in").click()
    expect(g.get_by_text("Augmentin and the")).to_be_visible(timeout=8000); n=g.evaluate("window.__printed||0"); g.locator(".print").click(); g.wait_for_timeout(500)
    ok("allergy conflict stops the print", (g.evaluate("window.__printed||0"))==n and g.get_by_text("Decide this before printing").is_visible()); g.screenshot(path=S+"6-conflict.png")
    g.get_by_role("button",name="Remove Augmentin").click(); ok("removing clears it", g.get_by_text("Augmentin and the").count()==0)
    ok("changed dose shows the old one", "500 mg" in g.locator(".med s").inner_text())
    # reset asks once, then goes back to an empty front page
    g.get_by_role("button",name="Reset").click(); ok("reset asks before clearing a visit", "Dolo" in g.locator(".pad").inner_text()); g.get_by_role("button",name="Clear this visit?").click(); g.wait_for_timeout(200)
    ok("reset empties the sheet", g.get_by_text("Pick a made-up patient").is_visible() and "Dolo" not in g.locator(".pad").inner_text()); g.reload(); g.wait_for_timeout(400); ok("and it stays empty after a refresh", g.get_by_text("Pick a made-up patient").is_visible())
    g.get_by_text("Mummy ko teen din").click(); g.wait_for_timeout(6500); g.get_by_role("button",name="Reset").click(); g.get_by_role("button",name="Clear this visit?").click(); g.wait_for_timeout(2500); ok("a late answer does not refill a reset sheet", g.get_by_text("Pick a made-up patient").is_visible() and "Fever" not in g.locator(".pad").inner_text())
    # microphone with live words down: backup recording
    g.get_by_role("button",name="Start listening").click()
    expect(g.get_by_text("the visit is being recorded")).to_be_visible(timeout=8000); g.wait_for_timeout(1500); g.get_by_role("button",name="Stop listening").click()
    expect(g.locator(".words")).to_contain_text("Viral fever", timeout=10000); ok("backup recording rescues the visit", True)
    # day 30: spoken set, typed medicine, usual dose
    g.wait_for_timeout(900); g.get_by_role("button",name="Next patient").first.click(); g.get_by_role("button",name="Day 30").click()
    ok("reset does not cover the clinic name", g.evaluate("document.querySelector('.reset').getBoundingClientRect().bottom <= document.querySelector('.head').getBoundingClientRect().top"))
    g.get_by_role("button",name="paste a conversation").click(); g.locator("textarea").fill("Doctor: aaiye baithiye"); g.get_by_role("button",name="Write the prescription").click(); expect(g.locator(".print")).to_be_enabled(timeout=8000); g.get_by_label("Speak your line").click(); g.wait_for_timeout(1200); g.get_by_label("Done speaking").click(); expect(g.locator(".pad").get_by_text("Throat congested")).to_be_visible(timeout=9000); ok("spoken closing line works", True)
    g.locator(".say input").fill("viral wala set"); g.keyboard.press("Enter"); expect(g.locator(".pad").get_by_text("Cetzine")).to_be_visible(timeout=8000); ok("saved set by name", True)
    g.get_by_role("button",name="Another medicine").click(); g.get_by_label("Medicine",exact=True).fill("pan 40"); g.keyboard.press("Enter")
    g.get_by_role("button",name="Your usual").last.click(); g.locator(".med-line").first.click(); g.wait_for_timeout(200); g.screenshot(path=S+"11-edit.png"); g.locator(".med-line").first.click(); ok("usual dose in one tap", "7 days" in g.locator(".rx").inner_text()); g.screenshot(path=S+"7-day30.png", full_page=True)
    # the diagnosis brings up what this doctor usually writes, and nothing is written without a tap
    g.get_by_role("button",name="Next patient").first.click(); g.get_by_role("button",name="paste a conversation").click(); g.locator("textarea").fill("Doctor: sirf ek test visit hai bas"); g.get_by_role("button",name="Write the prescription").click(); expect(g.locator(".print")).to_be_enabled(timeout=8000)
    box=g.get_by_role("group",name="What you usually write"); ok("nothing is offered before a diagnosis", box.count()==0)
    g.get_by_role("button",name="Diagnosis: not heard, fill in").click(); g.get_by_role("button",name="Viral fever",exact=True).click(); expect(box).to_be_visible(); g.screenshot(path=S+"13-usually.png", full_page=True); ok("usual medicines are offered, not written", g.locator(".med").count()==0)
    box.get_by_role("button",name="Add Dolo").click(); g.wait_for_timeout(200); ok("one tap writes one medicine", g.locator(".med").count()==1 and box.get_by_role("button",name="Add Dolo").count()==0)
    g.set_viewport_size({"width":375,"height":760}); g.wait_for_timeout(200); ok("no sideways scroll with the offer on a phone", g.evaluate("document.documentElement.scrollWidth<=innerWidth")); box.scroll_into_view_if_needed(); g.screenshot(path=S+"14-usually-phone.png"); g.set_viewport_size({"width":1320,"height":860})
    box.get_by_role("button",name="Add all").click(); g.wait_for_timeout(200); ok("add all writes the rest", g.locator(".med").count()==3 and box.count()==0)
    # the desk types a BP and the patient has old papers
    g.get_by_role("button",name="Day 1",exact=True).click(); g.get_by_role("button",name="Next patient").first.click()
    g.locator(".reading .pen").first.fill("15/90"); g.keyboard.press("Enter"); ok("an odd BP is questioned", g.get_by_text("does not look like a full reading").is_visible())
    g.locator(".reading .pen").first.fill("146/88"); g.keyboard.press("Enter"); ok("desk entry keeps the start button", g.get_by_role("button",name="Start listening").is_visible())
    g.get_by_role("button",name="Start over").click(); g.get_by_text("Ghar pe sugar").first.click()
    expect(g.get_by_role("button",name="Use this patient")).to_be_visible(timeout=30000); expect(g.locator(".print")).to_be_enabled(timeout=9000)
    t=g.locator(".pad").inner_text(); vals=[x.input_value() for x in g.locator(".reading .pen").all()]
    ok("clinic readings are filled from the talk", "150/90" in vals and "78" in vals); ok("home sugar is history, not a reading", "at home or earlier" in t and "160-170" not in vals)
    ok("the second check takes the guess off", "Type 2 diabetes" not in g.locator(".row",has_text="History").first.inner_text() and "Type 2 diabetes" in g.locator(".question").inner_text())
    ok("nothing from old papers goes on by itself", "From reports" not in t and g.locator(".row-taking").inner_text().count("Telma")==0)
    ok("a repeated test is pointed out", "Last HbA1c: 8.4 %, 12 Nov 2026" in t); ok("only the printed range is used", "above the printed range, 4.0 - 5.6" in t)
    ok("a disputed medicine is marked", g.locator(".labs .unsure").count()>=1)
    g.locator(".labs li",has_text="HbA1c").get_by_role("button",name="Put on").click(); g.locator(".labs li",has_text="Telma").get_by_role("button",name="Still takes it").click()
    t=g.locator(".pad").inner_text(); ok("tapping puts it on", "HbA1c 8.4% (12 Nov 2026)" in t and "Telma" in g.locator(".row-taking").inner_text())
    g.locator(".pad").evaluate("e=>e.scrollTop=0"); g.screenshot(path=S+"12-papers.png"); g.set_viewport_size({"width":1320,"height":1750}); g.wait_for_timeout(200); g.screenshot(path=S+"12-papers-full.png"); g.set_viewport_size({"width":1320,"height":860}); g.pdf(path=S+"print2.pdf", prefer_css_page_size=True)
    g.get_by_role("button",name="Next patient").first.click(); g.get_by_role("button",name="paste a conversation").click(); g.locator("textarea").fill("Doctor: Kaise hain? Patient: Bas badhiya, card dene aaya tha."); g.get_by_role("button",name="Write the prescription").click()
    expect(g.get_by_text("Nothing to write yet")).to_be_visible(timeout=9000); ok("small talk leaves the sheet empty", True)
    # personal details, questions, one agent down, papers covered by hand
    def paste(text):
        g.get_by_role("button",name="Next patient").first.click(); g.get_by_role("button",name="paste a conversation").click(); g.locator("textarea").fill(text); g.get_by_role("button",name="Write the prescription").click(); expect(g.locator(".print")).to_be_enabled(timeout=9000)
    def sent(): return open(S+"sent.log").read() if os.path.exists(S+"sent.log") else ""
    paste("Patient: Mera naam Suresh Yadav hai, phone 98765 43210. Kal raat do din se acidity thi. Doctor: Pan ya Pan D likh deta hoon.")
    ok("no name or phone reaches the model", "Suresh" not in sent() and "43210" not in sent() and "[NAME-A]" in sent() and "do din se acidity" in sent())
    q=g.locator(".question"); ok("two possible medicines become a question", "Pan D or Pan?" in q.inner_text())
    g.get_by_role("button",name="See what was sent to OpenAI").click(); ok("the doctor can see what was sent", "[PHONE-A]" in g.locator(".sent pre").inner_text() and "2 personal details" in g.locator(".sent").inner_text())
    g.screenshot(path=S+"13-question.png")
    n1=g.evaluate("window.__printed||0"); g.locator(".print").click(); g.wait_for_timeout(300); ok("an undecided medicine holds the print", g.evaluate("window.__printed||0")==n1); g.screenshot(path=S+"16-undecided.png")
    q.get_by_role("button",name="Pan",exact=True).click(); ok("the doctor's tap decides it", "Pan D" not in g.locator(".rx").inner_text() and "Any allergy?" in q.inner_text())
    q.get_by_role("button",name="Skip").click(); ok("a skipped question leaves a blank", "Any allergy?" not in (q.inner_text() if q.count() else "") and "not heard" in g.locator(".pad").inner_text().lower())
    before=sent(); g.locator(".say input").fill("Suresh Yadav ko phone 9876543210 pe batana, viral wala set"); g.keyboard.press("Enter"); g.wait_for_timeout(1500); line=sent()[len(before):]; ok("the doctor's line is cleaned too", "doctor_line" in line and "Yadav" not in line and "9876543210" not in line)
    paste("Patient: PLANDOWN sir dard hai. Doctor: Dolo le lo."); t=g.locator(".pad").inner_text()
    ok("one agent down keeps the rest and says so", "Headache" in t and "Diagnosis and medicines did not come back" in g.locator(".problem").inner_text()); g.screenshot(path=S+"14-partial.png")
    g.get_by_role("button",name="Next patient").first.click(); n0=sent().count("photo")
    g.locator("input[accept*=pdf]").first.set_input_files(ROOT+"public/samples/lab-report.jpg"); expect(g.locator(".cover canvas")).to_be_visible(timeout=8000); g.wait_for_timeout(600)
    ok("a photo waits for the doctor before it is sent", sent().count("photo")==n0)
    g.locator(".cover canvas").scroll_into_view_if_needed(); bx=g.locator(".cover canvas").bounding_box(); g.mouse.move(bx["x"]+20,bx["y"]+40); g.mouse.down(); g.mouse.move(bx["x"]+260,bx["y"]+90,steps=4); g.mouse.up(); g.wait_for_timeout(100); g.screenshot(path=S+"15-cover.png")
    g.get_by_role("button",name="Read it",exact=True).click(); expect(g.locator(".labs").first).to_be_visible(timeout=9000); ok("covered photo is read", True)
    from PIL import Image; im=Image.open(S+"sent-paper.jpg").convert("L"); k=im.width/bx["width"]; ok("what was covered is gone from the picture", im.getpixel((int(100*k),int(65*k)))<8)
    im2=Image.open(ROOT+"public/samples/old-prescription.jpg"); im2.save(S+"two.pdf","PDF"); g.locator("input[accept*=pdf]").first.set_input_files(S+"two.pdf"); expect(g.locator(".cover canvas")).to_be_visible(timeout=12000); ok("a PDF opens on the device", True)
    g.get_by_role("button",name="Start over").click()
    # learning on the doctor's own pad
    g.get_by_role("button",name="Day 1",exact=True).click()
    for i in range(3):
        if i: g.get_by_role("button",name="Next patient").first.click()
        g.get_by_role("button",name="paste a conversation").click(); g.locator("textarea").fill("Doctor: sirf ek test visit hai bas"); g.get_by_role("button",name="Write the prescription").click()
        expect(g.locator(".print")).to_be_enabled(timeout=8000)
        for m in ["dolo 650 tds 3 days","cetzine 10 hs 5 days"]:
            (g.get_by_role("button",name="Another medicine") if g.get_by_role("button",name="Another medicine").count() else g.locator(".rx .hole-rx")).click()
            g.get_by_label("Medicine",exact=True).fill(m); g.keyboard.press("Enter")
        g.locator(".print").click(); g.wait_for_timeout(150)
    ok("offers a set after three", g.get_by_text("together three times").is_visible()); g.get_by_label("Name for this set").fill("Cold"); g.get_by_role("button",name="Save set").click(); g.wait_for_timeout(200); ok("set is saved", g.locator(".rx").get_by_role("button",name="Cold").is_visible())
    # failure keeps the words
    g.get_by_role("button",name="Next patient").first.click(); g.get_by_role("button",name="paste a conversation").click(); g.locator("textarea").fill("Patient: FAILNOW pet dard hai"); g.get_by_role("button",name="Write the prescription").click()
    expect(g.locator(".problem")).to_be_visible(timeout=15000); ok("a failed call keeps the words", "pet dard" in g.locator(".words").inner_text()); g.screenshot(path=S+"8-problem.png")
    r=c.request.post(U+"/api/note", data={"transcript":"hello there doctor"}); ok("calls from outside the page are refused", r.status==403)
    g.goto(U); g.get_by_role("link",name="Assumptions").click(); expect(g.get_by_role("heading",name="Who it is for")).to_be_visible(); ok("assumptions have their own tab", True)
    g.goto(U); g.get_by_role("link",name="Architecture").click(); expect(g.get_by_role("heading",name="Why it is built this way")).to_be_visible(); ok("architecture has its own tab", True)
    g.goto(U+"/tests"); g.get_by_role("button",name="Run all of them").click(); expect(g.locator(".score")).to_contain_text("checks passed", timeout=40000); g.screenshot(path=S+"9-tests.png")
    # live words over the socket, answered the way the speech service documents it
    import json, urllib.request
    urllib.request.urlopen("http://localhost:4010/live"); seen=[]
    def sock(ws):
        seen.append(ws.url); st={"n":0,"i":0}
        ws.send(json.dumps({"message_type":"session_started","session_id":"s","config":{}}))
        say=["Doctor sahab, mummy ko teen din se bukhar hai, badan toot raha hai.","Khansi nahi hai. Bas gala dard karta hai."]
        def tell(t,who):
            k=st["k"]=st.get("k",-1)+1; ws.send(json.dumps({"message_type":"committed_transcript","text":t,"segment_index":k}))
            ws.send(json.dumps({"message_type":"diarized_transcript","segment_index":k,"text":t,"words":[{"text":x+" ","type":"word","speaker_id":who,"logprob":0} for x in t.split()]}))
        def got(msg):
            d=json.loads(msg); st["n"]+=1
            if d.get("commit"): tell("Teen din baad dikhana.","speaker_1"); return
            if st["n"]%8==4 and st["i"]<2: ws.send(json.dumps({"message_type":"partial_transcript","text":say[st["i"]][:20]}))
            if st["n"]%8==0 and st["i"]<2: tell(say[st["i"]],"speaker_0"); st["i"]+=1
        ws.on_message(got)
    w=c.new_page(); w.route_web_socket(lambda u: "speech-to-text/realtime" in u, sock); w.goto(U); w.wait_for_timeout(300)
    w.get_by_role("button",name="Start listening").click(); expect(w.locator(".words")).to_contain_text("Bas gala dard karta hai", timeout=15000)
    expect(w.locator(".pad")).to_contain_text("Fever × 3 days", timeout=12000); ok("note fills while they are still talking", w.get_by_role("button",name="Stop listening").is_visible()); w.screenshot(path=S+"10-listening.png")
    w.get_by_role("button",name="Stop listening").click(); expect(w.locator(".words")).to_contain_text("Teen din baad dikhana", timeout=6000); expect(w.locator(".pad")).to_contain_text("After 3 days", timeout=6000); ok("the last words are not lost on stop", True)
    ok("a change of voice is shown", w.locator(".speaker").all_inner_texts()==["Voice A","Voice A","Voice B"])
    ok("live session asks for the right things", "diarize=true" in seen[0] and "scribe_v3_live" in seen[0] and "keyterms=Dolo" in seen[0] and "commit_strategy=vad" in seen[0])
    for z in ["Pacific/Honolulu","Pacific/Kiritimati"]:  # one of these is always on another day than the build
        d=b.new_context(timezone_id=z).new_page(); d.on("pageerror", lambda e: errs.append("another day: "+str(e)[:80])); d.goto(U); d.wait_for_timeout(300); today=d.evaluate("new Date().toLocaleDateString('en-IN')"); ok("the printed date is today, "+z, "Date: "+today in d.locator(".p-patient").evaluate("e=>e.textContent")); d.close()
    m=b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, is_mobile=True, has_touch=True).new_page(); m.goto(U); m.wait_for_timeout(400); m.screenshot(path=S+"m1.png")
    m.get_by_text("Mummy ko teen din").click(); expect(m.get_by_role("button",name="Use this patient")).to_be_visible(timeout=20000); m.wait_for_timeout(1500); m.screenshot(path=S+"m2.png"); m.get_by_role("button",name="Use this patient").click(); m.get_by_role("button",name="Write it in").click(); expect(m.locator(".pad")).to_contain_text("650 mg",timeout=8000); m.locator(".rx").scroll_into_view_if_needed(); m.evaluate("scrollTo(0,document.querySelector('.row-big').getBoundingClientRect().top+scrollY-20)"); m.wait_for_timeout(200); m.screenshot(path=S+"m3.png")
    f=m.context.new_page(); f.goto(U); f.wait_for_timeout(300); ok("the front page fits a phone with the microphone in reach", f.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.copy-foot .slab').getBoundingClientRect().bottom<=innerHeight"))
    ok("no sideways scroll on a phone", m.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    m2=m.context.new_page(); m2.goto(U); m2.get_by_text("Ghar pe sugar").first.click(); expect(m2.get_by_role("button",name="Use this patient")).to_be_visible(timeout=30000); m2.wait_for_timeout(1500); m2.evaluate("scrollTo(0,document.querySelector('.row-papers').getBoundingClientRect().top+scrollY-140)"); m2.wait_for_timeout(200); m2.screenshot(path=S+"m4.png"); ok("papers fit a phone", m2.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    ok("no page errors", not errs); print(errs[:5])
print(sum(a for a,_ in log),"of",len(log)); sys.exit(0 if all(a for a,_ in log) else 1)
