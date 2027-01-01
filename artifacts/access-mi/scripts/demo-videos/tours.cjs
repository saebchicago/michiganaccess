// Captions describe only what is on screen.
const brand = (bg, accent, card = "#f7f5f0", ink = "#1b1b1b") => ({ bg, fg: "#fff", ring: accent, accent, card, ink, sub: "#555" });

// Scroll position that puts an element just under the sticky header.
const under = (t, sel, gap) =>
  t.page.locator(sel).first().evaluate((n, g) => {
    const chrome = n.ownerDocument.querySelector("#crisis-bar").parentElement.getBoundingClientRect().height;
    return n.getBoundingClientRect().top + window.scrollY - chrome - g;
  }, gap);

module.exports = {
  "find-care": {
    name: "Access Michigan",
    url: "https://accessmi.org/find-care",
    brand: brand("#0e4a34", "#0e5a3e", "#f4f1e6"),
    title: "Find help near you in Michigan",
    sub: "Care, food, housing and mental health. Free, private, no account.",
    end: ["accessmi.org/find-care", "Independent. No government or health system affiliation."],
    async run(t) {
      await t.caption("Choose the kind of help you need.");
      await t.jump(await under(t, "#help-category", t.mobile ? 120 : 110));
      await t.poster();
      await t.hold(1.8);
      await t.click("#help-category", { after: 1.6 });
      await t.click('[role="option"]:has-text("Community Health Center")', { after: 1.0, noScroll: true });
      await t.caption("Enter a city, ZIP code or county.");
      await t.type('input[placeholder*="City, ZIP"]', "Dearborn");
      await t.hold(0.6);
      await t.click('button:has-text("Find Help")', { after: 0, settle: 3500 });
      await t.caption("");
      await t.scrollTo(await under(t, "text=/Providers near Dearborn/i", 12));
      await t.caption("Results list providers near that place, with filters.");
      // Rest the pointer clear of the result cards before the page moves.
      if (!t.mobile) await t.moveTo("text=Narrow Your Results", { noScroll: true });
      await t.hold(3.2);
      await t.scrollBy(t.mobile ? 330 : 200);
      await t.hold(3.0);
      await t.caption("Crisis help stays at the top of the page.");
      await t.hold(3.0);
    },
  },
  "opportunity-atlas": {
    crf: 27,
    name: "Access Michigan",
    url: "https://accessmi.org/opportunity",
    brand: brand("#0e4a34", "#0e5a3e", "#f4f1e6"),
    title: "What stands out in your community?",
    sub: "A short local brief with a label on each finding.",
    end: ["accessmi.org/opportunity", "Independent. No government or health system affiliation."],
    async run(t) {
      const box = 'input[placeholder*="Detroit, Wayne"]';
      await t.caption("Start with a Michigan place. This example uses Wayne County.");
      await t.jump(await under(t, box, t.mobile ? 150 : 120));
      await t.hold(1.2);
      await t.type(box, "Wayne County");
      await t.click('button:has-text("Explore")', { after: 0, settle: 4000 });
      // Go straight to the unemployment finding, whose value is published by BLS.
      const card = '[id="metric-unemployment-rate"]';
      await t.jump(await under(t, card, t.mobile ? 8 : 16));
      await t.caption("Each finding has a label, such as VERIFIED or MODELED.");
      const chip = `${card} button[aria-label^="Provenance"]`;
      await t.moveTo(chip, { noScroll: true });
      await t.hold(2.8);
      await t.caption("Open a label to see the source and its date.");
      await t.click(chip, { after: 3.6, noScroll: true, waitFor: 'text="View source ledger"' });
      await t.poster();
      await t.page.keyboard.press("Escape");
      await t.caption("Open Why this matters to read how the comparison is made.");
      await t.click(`${card} summary`, { after: 0.4 });
      await t.scrollTo(await under(t, card, t.mobile ? -90 : -60));
      await t.hold(3.4);
      await t.caption("");
      // Cut straight there, so no other figure passes by without its label.
      await t.jump(await under(t, 'h2:has-text("Neighborhood-resolution lenses")', 40));
      await t.caption("These neighborhood lenses are labeled PENDING.");
      await t.hold(2.6);
      await t.scrollBy(t.mobile ? 300 : 190);
      await t.caption("They show no figure yet. A primary source is linked.");
      await t.moveTo('a:has-text("Primary source") >> nth=0', { noScroll: true });
      await t.hold(3.0);
    },
  },
};
