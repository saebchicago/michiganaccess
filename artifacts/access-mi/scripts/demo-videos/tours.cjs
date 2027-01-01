// Captions describe only what is on screen.
const brand = (bg, accent, card = "#f7f5f0", ink = "#1b1b1b") => ({ bg, fg: "#fff", ring: accent, accent, card, ink, sub: "#555" });

module.exports = {
  "find-care": {
    name: "Access Michigan",
    url: "https://accessmi.org/find-care",
    brand: brand("rgba(14,74,52,.97)", "#0e5a3e", "#f4f1e6"),
    title: "Find help near you in Michigan",
    sub: "Care, food, housing and mental health. Free, private, no account.",
    end: ["accessmi.org/find-care", "Independent. No government or health system affiliation."],
    async run(t) {
      await t.caption("Choose the kind of help you need.");
      await t.hold(2.0);
      await t.click("#help-category", { after: 1.6 });
      await t.click('[role="option"]:has-text("Community Health Center")', { after: 0.8 });
      await t.caption("Enter a city, ZIP code or county.");
      await t.type('input[placeholder*="City, ZIP"]', "Dearborn");
      await t.click('button:has-text("Find Help")', { after: 0.3, settle: 3500 });
      await t.caption("Results list providers near you, with filters to narrow them.");
      await t.moveTo('text=/Providers near Dearborn/i', { at: 0.2 });
      await t.hold(3.4);
      await t.scrollBy(t.mobile ? 320 : 150);
      await t.hold(3.2);
      await t.caption(t.mobile ? "Crisis help stays at the top of the page." : "Crisis lines stay one tap away: 988 and 211.");
      await t.hold(3.0);
    },
  },
  "opportunity-atlas": {
    crf: 27,
    name: "Access Michigan",
    url: "https://accessmi.org/opportunity",
    brand: brand("rgba(14,74,52,.97)", "#0e5a3e", "#f4f1e6"),
    title: "What stands out in your community?",
    sub: "A short local brief with a label on each finding.",
    end: ["accessmi.org/opportunity", "Independent. No government or health system affiliation."],
    async run(t) {
      await t.caption("Start with a Michigan place. This example uses Wayne County.");
      await t.hold(1.4);
      await t.type('input[placeholder*="Detroit, Wayne"]', "Wayne County");
      await t.click('button:has-text("Explore")', { after: 0.4, settle: 4000 });
      await t.caption("The brief lists local signals for that place.");
      await t.scrollTo(await t.page.evaluate(() => {
        const h = [...document.querySelectorAll("h2")].find((e) => /Source-backed local signals/i.test(e.textContent));
        return h.getBoundingClientRect().top + window.scrollY - (window.innerWidth < 600 ? 150 : 185);
      }));
      await t.hold(3.0);
      await t.caption("Each finding carries a label, such as VERIFIED or MODELED.");
      await t.moveTo('text="VERIFIED" >> nth=0', { noScroll: true });
      await t.hold(3.0);
      await t.caption("Open Why this matters to read how the comparison is made.");
      await t.click('summary:has-text("Why this matters")', { after: 0.6, at: 0.4 });
      await t.scrollBy(t.mobile ? 220 : 180);
      await t.moveTo('summary:has-text("Why this matters") >> nth=0', { noScroll: true });
      await t.hold(3.8);
      await t.caption("PENDING items show no figure yet. A primary source is linked.");
      await t.scrollTo(await t.page.evaluate(() => {
        const h = [...document.querySelectorAll("h2")].find((e) => /Neighborhood-resolution lenses/i.test(e.textContent));
        return h.getBoundingClientRect().top + window.scrollY - 150;
      }));
      await t.scrollBy(t.mobile ? 190 : 150);
      await t.moveTo('a:has-text("Primary source") >> nth=0', { noScroll: true });
      await t.hold(3.4);
    },
  },

  "data-sources": {
    name: "Access Michigan",
    url: "https://accessmi.org/data-sources",
    brand: brand("rgba(14,74,52,.97)", "#0e5a3e", "#f4f1e6"),
    title: "Where the data comes from",
    sub: "See the publishers, update schedules and known limits.",
    end: ["accessmi.org/data-sources", "Independent. No government or health system affiliation."],
    async run(t) {
      await t.caption("The site lists the public data feeds it draws on.");
      await t.hold(3.2);
      await t.caption("Start with the known limits: open What is still pending.");
      await t.click('a[href="#pending-items"]', { after: 0.2, noScroll: true });
      await t.scrollTo(await t.page.evaluate(() =>
        document.getElementById("pending-items-title").getBoundingClientRect().top + window.scrollY - (window.innerWidth < 600 ? 160 : 150)));
      await t.hold(3.6);
      await t.caption("Each feed shows its publisher and how often it updates.");
      await t.scrollTo(await t.page.evaluate(() => {
        const h = [...document.querySelectorAll("h2")].find((e) => /Federal Agencies/.test(e.textContent));
        return h.getBoundingClientRect().top + window.scrollY - (window.innerWidth < 600 ? 160 : 190);
      }));
      await t.hold(3.0);
      await t.caption("Open a feed to read the details.");
      await t.click('summary:has-text("HRSA Data Warehouse")', { after: 1.2, at: 0.35 });
      await t.scrollBy(t.mobile ? 160 : 120);
      await t.hold(3.6);
    },
  },
};
