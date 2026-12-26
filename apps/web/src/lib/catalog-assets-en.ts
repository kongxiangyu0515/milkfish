// English names and descriptions for every catalog asset, keyed by `<domain>:<id>`.
// Typography, sticker, and recipe copy is authored here because those schemas only
// carry Chinese labels; effects and palettes mirror the English fields already
// enforced by their registry schemas. Keep both languages pure: no Chinese in `en`.
export type AssetEnglishEntry = { name: string; description: string };

export const ASSET_EN: Record<string, AssetEnglishEntry> = {
  "typography:alert-bar": {
    name: "Alert Bar",
    description: "Full-width red alert bar stamping a warning",
  },
  "typography:circle-emphasis": {
    name: "Circle Emphasis",
    description: "Hand-drawn ellipse circling the key sentence",
  },
  "typography:count-up": {
    name: "Count Up",
    description: "Outlined number bouncing in to emphasize growth",
  },
  "typography:countdown-pulse": {
    name: "Countdown Pulse",
    description: "Stamp pulse emphasizing a countdown or term",
  },
  "typography:editorial-quote": {
    name: "Editorial Quote",
    description: "Serif typography with oversized quotation marks for speaker excerpts",
  },
  "typography:emotion-bubble": {
    name: "Emotion Bubble",
    description: "Rounded bubble holding a quip or dialogue",
  },
  "typography:ft10-battery-runtime-number": {
    name: "Battery Runtime Figure",
    description: "Large number reporting the measured battery runtime",
  },
  "typography:ft10-benchmark-run-line": {
    name: "Benchmark Run Line",
    description: "One-line measured benchmark result from the same scene",
  },
  "typography:ft10-city-geo-coordinate": {
    name: "City Coordinate Label",
    description: "Latitude coordinate labeling an establishing city shot",
  },
  "typography:ft10-code-diff-contrast": {
    name: "Code Diff Contrast",
    description: "Places before and after code lines side by side",
  },
  "typography:ft10-compute-metric-params": {
    name: "Compute Metrics Line",
    description: "Pairs compute power with spec numbers for a side-by-side read",
  },
  "typography:ft10-deep-think-quote": {
    name: "Deep Thought Quote",
    description: "Quote from a long conversation worth pausing on",
  },
  "typography:ft10-efficiency-double-emphasis": {
    name: "Efficiency Double Push",
    description: "Bold statement pressing the doubled efficiency result",
  },
  "typography:ft10-jp-minimal-date": {
    name: "Minimal Date Card",
    description: "Quiet minimal date card opening a lifestyle short",
  },
  "typography:ft10-lifestyle-daily-note": {
    name: "Daily Life Note",
    description: "Soft sticky note on an everyday lifestyle moment",
  },
  "typography:ft10-lifestyle-morning-line": {
    name: "Morning Life Caption",
    description: "Gentle caption over a quiet morning shot",
  },
  "typography:ft10-lifestyle-weekend-caption": {
    name: "Weekend Life Voice",
    description: "Narration note closing a weekend lifestyle clip",
  },
  "typography:ft10-noise-cancel-demo": {
    name: "Noise Cancel Compare",
    description: "Caption comparing the scene with noise canceling on",
  },
  "typography:ft10-podcast-chapter-card": {
    name: "Podcast Chapter Card",
    description: "Chapter title card marking a segment of a long podcast",
  },
  "typography:ft10-podcast-guest-intro": {
    name: "Podcast Guest Intro",
    description: "Opening card introducing the guest of this conversation",
  },
  "typography:ft10-podcast-timestamp-line": {
    name: "Podcast Timestamp Line",
    description: "Timestamp marking the start of a replayed podcast clip",
  },
  "typography:ft10-podcast-wave-quote": {
    name: "Podcast Wave Quote",
    description: "Waveform underline lifting a quotable podcast line",
  },
  "typography:ft10-prompt-frame-highlight": {
    name: "Prompt Frame Highlight",
    description: "Highlights the key sentence inside a prompt input frame",
  },
  "typography:ft10-review-score-big": {
    name: "Review Score Display",
    description: "Large score closing a full tech review",
  },
  "typography:ft10-screen-record-label": {
    name: "Screen Record Label",
    description: "Label pointing at the spot to click in a screen recording",
  },
  "typography:ft10-shortcut-cheatsheet-line": {
    name: "Shortcut Cheatsheet Line",
    description: "One line listing the most used key combinations",
  },
  "typography:ft10-spec-table-title": {
    name: "Spec Table Title",
    description: "Title row above a three-product spec table",
  },
  "typography:ft10-step-shortcut-hint": {
    name: "Shortcut Step Hint",
    description: "Prompts the key combination to press beside a step",
  },
  "typography:ft10-system-update-strip": {
    name: "System Update Strip",
    description: "Thin bottom strip announcing a system version update",
  },
  "typography:ft10-tech-verdict-line": {
    name: "Tech Review Verdict",
    description: "Final buy-or-wait verdict closing a tech review",
  },
  "typography:ft10-terminal-command-type": {
    name: "Terminal Command Typing",
    description: "Types a terminal command character by character before it runs",
  },
  "typography:ft10-tested-time-compare": {
    name: "Measured Time Compare",
    description: "Compares two measured durations to show the speed gap",
  },
  "typography:ft10-tool-pick-capsule": {
    name: "Tool Pick Capsule",
    description: "Capsule label holding the single tool pick of this episode",
  },
  "typography:ft10-workflow-before-after": {
    name: "Workflow Before After",
    description: "Compares the old and new duration of the same workflow",
  },
  "typography:ft11-ancient-quote-vertical": {
    name: "Ancient Quote Vertical",
    description: "Classical quotation presented in a vertical column",
  },
  "typography:ft11-archive-dossier-reveal": {
    name: "Suspense Dossier Reveal",
    description: "Stamped dossier caption revealing a suspense story secret",
  },
  "typography:ft11-audience-vote-result": {
    name: "Audience Vote Result",
    description: "Reveal caption announcing an audience vote result",
  },
  "typography:ft11-book-keypoint-numbered": {
    name: "Book Key Point Numbered",
    description: "Numbered key point title for a book breakdown",
  },
  "typography:ft11-book-original-excerpt": {
    name: "Book Original Excerpt",
    description: "Excerpt caption quoting an original line from a book",
  },
  "typography:ft11-book-quote-highlighter": {
    name: "Book Quote Highlighter",
    description: "Fluorescent marker behind a memorable book quote",
  },
  "typography:ft11-case-clue-dossier-strip": {
    name: "Case Clue Dossier Strip",
    description: "Dossier strip marking a key clue in a mystery case",
  },
  "typography:ft11-catchphrase-bounce-pop": {
    name: "Catchphrase Bounce Pop",
    description: "Signature catchphrase popping in like a comment",
  },
  "typography:ft11-chapter-story-transition": {
    name: "Story Chapter Transition",
    description: "Chapter title card bridging story segments",
  },
  "typography:ft11-character-relation-label": {
    name: "Character Relation Label",
    description: "Tag caption explaining how two characters are related",
  },
  "typography:ft11-danmaku-roast-flood": {
    name: "Danmaku Roast Flood",
    description: "Flood of comment captions poking fun at the scene",
  },
  "typography:ft11-duo-dialogue-split": {
    name: "Two Person Dialogue Split",
    description: "Left and right captions framing a two person interview exchange",
  },
  "typography:ft11-dynasty-change-seal": {
    name: "Dynasty Change Seal",
    description: "Seal caption stamping a dynasty change moment",
  },
  "typography:ft11-ending-reflection-blank": {
    name: "Ending Reflection Blank",
    description: "Quiet reflective line floating in the ending white space",
  },
  "typography:ft11-golden-quote-signature": {
    name: "Golden Quote Signature",
    description: "Handwritten signature flourish closing a golden quote",
  },
  "typography:ft11-guest-nameplate-intro": {
    name: "Guest Nameplate Intro",
    description: "Nameplate introducing a variety show guest",
  },
  "typography:ft11-history-era-year": {
    name: "Historical Era Year Title",
    description: "Weighty title marking a historical year and era",
  },
  "typography:ft11-hype-moment-warning": {
    name: "Hype Moment Warning",
    description: "Bold warning caption before a highlight moment",
  },
  "typography:ft11-inner-monologue-brackets": {
    name: "Inner Monologue Brackets",
    description: "Small bracketed caption voicing the inner thought",
  },
  "typography:ft11-interview-answer-key": {
    name: "Interview Answer Key",
    description: "Caption highlighting the key point of an interview answer",
  },
  "typography:ft11-interview-big-question": {
    name: "Interview Big Question",
    description: "Large question caption posed during an interview",
  },
  "typography:ft11-laugh-track-caption": {
    name: "Laugh Track Caption",
    description: "Caption marking a burst of studio laughter",
  },
  "typography:ft11-plot-twist-blackout": {
    name: "Plot Twist Blackout Card",
    description: "Large reveal caption on a blackout frame after a plot twist",
  },
  "typography:ft11-segment-break-card": {
    name: "Segment Break Card",
    description: "Transition card announcing the next variety segment",
  },
  "typography:ft11-story-timeline-narration": {
    name: "Story Timeline Narration",
    description: "Narration caption advancing along a story timeline",
  },
  "typography:ft11-trivia-curious-question": {
    name: "Trivia Curious Question",
    description: "Playful question caption opening a trivia explainer",
  },
  "typography:ft11-variety-corner-bug": {
    name: "Variety Corner Bug",
    description: "Persistent corner caption for a variety show brand",
  },
  "typography:ft11-variety-roast-burst": {
    name: "Variety Roast Explosion",
    description: "Exaggerated burst caption for a variety show roast moment",
  },
  "typography:ft12-anxiety-reframe-note": {
    name: "Anxiety Reframe Note",
    description: "Sticky note that turns an anxious thought into a calmer one",
  },
  "typography:ft12-calm-handwriting": {
    name: "Calming Handwriting",
    description: "Handwritten whisper that slows the pacing down",
  },
  "typography:ft12-career-growth-checklist": {
    name: "Career Growth Checklist",
    description: "Half-year checklist for the three workplace skills to build",
  },
  "typography:ft12-checkup-report-callout": {
    name: "Checkup Report Callout",
    description: "Circled note that explains one arrow on a health report",
  },
  "typography:ft12-child-growth-milestone": {
    name: "Child Growth Milestone",
    description: "Milestone marker for the first three years of a child",
  },
  "typography:ft12-claim-process-step": {
    name: "Claim Process Step",
    description: "Four-step ladder for filing a compensation claim",
  },
  "typography:ft12-contract-redline": {
    name: "Contract Red Line",
    description: "Strike mark on the contract line that has to change",
  },
  "typography:ft12-doctor-key-point": {
    name: "Doctor Key Point Mark",
    description: "Blue highlight box underlining the doctor's three must-know reminders",
  },
  "typography:ft12-empathy-warm-glow": {
    name: "Warm Empathy Headline",
    description: "Soft warm headline that echoes what the viewer feels right now",
  },
  "typography:ft12-health-myth-busting": {
    name: "Health Myth Bust",
    description: "Alert bar that stops a medical rumor before the explanation starts",
  },
  "typography:ft12-ingredient-avoid-cross": {
    name: "Ingredient Avoid Cross",
    description: "Red cross striking out the watch-list ingredients on a label panel",
  },
  "typography:ft12-interview-answer-frame": {
    name: "Interview Answer Frame",
    description: "Answer skeleton that leads with the conclusion",
  },
  "typography:ft12-law-clause-quote": {
    name: "Law Clause Quote",
    description: "Editorial quote strip that reads the clause word for word",
  },
  "typography:ft12-legal-risk-reminder": {
    name: "Legal Risk Reminder",
    description: "Alert bar flagging conduct that may break the law",
  },
  "typography:ft12-life-tip-steps": {
    name: "Life Tip Steps",
    description: "Three-step title for a quick home fix",
  },
  "typography:ft12-medication-timing-note": {
    name: "Medication Timing Note",
    description: "Small tag marking when to take the next dose after a meal",
  },
  "typography:ft12-night-company-line": {
    name: "Late Night Company Line",
    description: "Quiet late-night line that keeps the viewer company",
  },
  "typography:ft12-parent-alert-strip": {
    name: "Parent Alert Strip",
    description: "Warning strip telling parents not to skip this part",
  },
  "typography:ft12-parent-child-dialogue": {
    name: "Parent Child Dialogue",
    description: "Quote tag holding a line between parent and child",
  },
  "typography:ft12-per-capita-price-anchor": {
    name: "Per Capita Price Anchor",
    description: "Price anchor that states the average spend per person",
  },
  "typography:ft12-review-red-black-board": {
    name: "Review Red Black Board",
    description: "Two-tone scoreboard splitting hits from misses",
  },
  "typography:ft12-rights-evidence-list": {
    name: "Rights Evidence List",
    description: "Numbered list of the evidence to keep before a complaint",
  },
  "typography:ft12-salary-anchor-number": {
    name: "Salary Anchor Number",
    description: "Number block that opens salary talk with a range",
  },
  "typography:ft12-shop-signature-dish": {
    name: "Signature Dish Callout",
    description: "Bold callout for the dish to order on a first visit",
  },
  "typography:ft12-study-note-highlight": {
    name: "Study Note Highlighter",
    description: "Highlighter frame around the page that always appears on tests",
  },
  "typography:ft12-symptom-self-check": {
    name: "Symptom Self Check",
    description: "Checklist line for viewers to compare their own symptoms",
  },
  "typography:ft12-warm-closing-wish": {
    name: "Warm Closing Wish",
    description: "Gentle closing line wishing the viewer a calm night",
  },
  "typography:ft12-workplace-boundary-line": {
    name: "Workplace Boundary Line",
    description: "Quiet declaration that draws a line at work",
  },
  "typography:ft13-auto-champion-crown": {
    name: "Review Champion Crown",
    description: "Crown the winner of a multi-device head-to-head review",
  },
  "typography:ft13-auto-charging-speed": {
    name: "Charging Speed Test",
    description: "Present the measured charging speed and top-up result",
  },
  "typography:ft13-auto-range-achieved": {
    name: "Range Achievement Rate",
    description: "Mark the measured versus claimed range achievement rate",
  },
  "typography:ft13-auto-spec-crush": {
    name: "Spec Domination Line",
    description: "Stress a spec advantage with a blunt comparison line",
  },
  "typography:ft13-auto-teardown-detail": {
    name: "Teardown Build Detail",
    description: "Circle build details revealed after a hardware teardown",
  },
  "typography:ft13-auto-worth-verdict": {
    name: "Worth Buying Verdict",
    description: "Deliver the final verdict on whether a product is worth buying",
  },
  "typography:ft13-auto-zero-hundred": {
    name: "Zero to Hundred Sprint",
    description: "Oversized type for the zero to hundred acceleration result",
  },
  "typography:ft13-biz-boss-maxim": {
    name: "Founder Mindset Maxim",
    description: "Serif maxim restating a founder's operating judgment",
  },
  "typography:ft13-biz-cashflow-loop": {
    name: "Cash Flow Flywheel",
    description: "Label the looping nodes of a cash flow flywheel",
  },
  "typography:ft13-biz-customer-cost": {
    name: "Acquisition Cost Compare",
    description: "Compare customer acquisition cost against conversion efficiency",
  },
  "typography:ft13-biz-loss-warning": {
    name: "Loss Warning Marker",
    description: "Flag consecutive losses and operating risk in an earnings report",
  },
  "typography:ft13-biz-margin-highlight": {
    name: "Gross Margin Highlight",
    description: "Highlight block comparing the gross margin gap between two companies",
  },
  "typography:ft13-biz-moat-headline": {
    name: "Business Moat Headline",
    description: "Headline framing a company moat and its competitive barrier",
  },
  "typography:ft13-biz-pricing-power": {
    name: "Pricing Power Verdict",
    description: "Decide whether a company truly holds pricing power",
  },
  "typography:ft13-biz-revenue-growth": {
    name: "Revenue Growth Callout",
    description: "Stress year-over-year revenue growth inside an earnings breakdown",
  },
  "typography:ft13-biz-review-chapter": {
    name: "Business Review Chapter",
    description: "Chapter card splitting a business review into clear stages",
  },
  "typography:ft13-biz-unit-economics": {
    name: "Unit Economics Model",
    description: "List store-level investment and its payback period",
  },
  "typography:ft13-home-avoid-pit": {
    name: "Home Buying Pitfall Alert",
    description: "Warn about three types of property buyers should avoid",
  },
  "typography:ft13-home-commute-time": {
    name: "Commute Time Compare",
    description: "Compare the commute time gap between two properties",
  },
  "typography:ft13-home-downpayment": {
    name: "Down Payment and Mortgage",
    description: "Show the down payment and monthly mortgage estimate side by side",
  },
  "typography:ft13-home-handover-check": {
    name: "Handover Checklist",
    description: "List the must-check items before accepting a new home",
  },
  "typography:ft13-home-loan-clause": {
    name: "Loan Clause Reminder",
    description: "Highlight the key clauses inside a mortgage contract",
  },
  "typography:ft13-home-price-trend": {
    name: "Home Price Trend",
    description: "Label the price trend and shrinking gains of a property market",
  },
  "typography:ft13-home-pros-cons": {
    name: "Property Pros and Cons",
    description: "Two-tone red and black list of a property's pros and cons",
  },
  "typography:ft13-home-rental-yield": {
    name: "Rental Yield Gauge",
    description: "Measure property returns with a rental yield ratio",
  },
  "typography:ft13-home-school-district": {
    name: "School District Tag",
    description: "Tag the school district and location traits of a property",
  },
  "typography:ft13-tech-endurance-test": {
    name: "Device Endurance Review",
    description: "Compare heavy-use battery endurance across devices",
  },
  "typography:ft13-tech-screen-benchmark": {
    name: "Screen Benchmark Score",
    description: "Label measured screen brightness and color benchmark data",
  },
  "typography:ft14-body-compare-split": {
    name: "Body Compare Split",
    description: "Before and after comparison headline for a fat loss recap",
  },
  "typography:ft14-calorie-burn-ticker": {
    name: "Calorie Burn Ticker",
    description: "Bouncing calorie figure counting the burn of one workout set",
  },
  "typography:ft14-checkin-countdown-push": {
    name: "Check-in Countdown Push",
    description: "Countdown nudge that keeps a streak challenge going",
  },
  "typography:ft14-coordinate-pin-label": {
    name: "Coordinate Pin Label",
    description: "Latitude and longitude label marking where a travel shot was filmed",
  },
  "typography:ft14-craft-color-swatch": {
    name: "Craft Color Swatch",
    description: "Caption naming the dye and color palette of a craft",
  },
  "typography:ft14-craft-material-list": {
    name: "Craft Material List",
    description: "Material checklist caption opening a handmade tutorial",
  },
  "typography:ft14-craft-reveal-headline": {
    name: "Craft Reveal Headline",
    description: "Big reveal headline for the finished handmade piece",
  },
  "typography:ft14-craft-ritual-steps": {
    name: "Craft Ritual Steps",
    description: "Step caption walking through the craft process in order",
  },
  "typography:ft14-craft-tool-wall-label": {
    name: "Craft Tool Wall Label",
    description: "Label marking tools on a maker workbench wall",
  },
  "typography:ft14-golden-hour-note": {
    name: "Golden Hour Note",
    description: "Caption calling out sunset and golden hour shooting windows",
  },
  "typography:ft14-heart-rate-zone": {
    name: "Heart Rate Zone",
    description: "Caption marking the heart rate zone of a cardio session",
  },
  "typography:ft14-heritage-artisan-quote": {
    name: "Artisan Quote",
    description: "Pull quote from an artisan interview on taking time",
  },
  "typography:ft14-heritage-seal-vertical": {
    name: "Heritage Seal Vertical",
    description: "Vertical seal style title for an intangible heritage craft",
  },
  "typography:ft14-itinerary-days-route": {
    name: "Itinerary Day Route",
    description: "Day by day route label for a travel guide chapter",
  },
  "typography:ft14-packing-list-title": {
    name: "Packing List Title",
    description: "Pre departure checklist title for gear to bring along",
  },
  "typography:ft14-pet-adoption-card": {
    name: "Pet Adoption Card",
    description: "Info card for an adoption listing and rescue story",
  },
  "typography:ft14-pet-candy-cute-title": {
    name: "Pet Candy Title",
    description: "Candy soft cute headline for a pet close up moment",
  },
  "typography:ft14-pet-daily-routine": {
    name: "Pet Daily Routine",
    description: "List caption recapping a pet sleep and meal routine",
  },
  "typography:ft14-pet-inner-voice-bubble": {
    name: "Pet Inner Voice",
    description: "Thought bubble voicing what the pet is thinking",
  },
  "typography:ft14-pet-parent-rant": {
    name: "Pet Parent Rant",
    description: "Rant bubble for an owner losing patience with the pet",
  },
  "typography:ft14-pet-treat-reward": {
    name: "Pet Treat Reward",
    description: "Reward cue marking a treat for positive training",
  },
  "typography:ft14-pet-vet-record": {
    name: "Pet Vet Record",
    description: "Health record caption noting weight and checkup results",
  },
  "typography:ft14-rest-timer-cue": {
    name: "Rest Timer Cue",
    description: "Rest interval countdown cue between training sets",
  },
  "typography:ft14-set-rep-counter": {
    name: "Set Rep Counter",
    description: "Bold counter showing the current set and rep count",
  },
  "typography:ft14-spot-pitfall-tip": {
    name: "Spot Pitfall Tip",
    description: "Warning strip flagging queues and traps at a tourist spot",
  },
  "typography:ft14-travel-budget-receipt": {
    name: "Travel Budget Receipt",
    description: "Receipt style breakdown of trip spending and budget",
  },
  "typography:ft14-travel-city-postcard": {
    name: "Travel City Postcard",
    description: "Postcard headline naming the city in a travel opener",
  },
  "typography:ft14-workout-form-cue": {
    name: "Workout Form Cue",
    description: "Form reminder highlighting the key points of a training move",
  },
  "typography:ft15-authenticity-compare-table": {
    name: "Authenticity Compare Stamp",
    description: "Stamped comparison marking real versus fake details on packaging and labels",
  },
  "typography:ft15-before-after-flip": {
    name: "Before After Flip",
    description: "Before and after frames that flip onto a single comparison verdict",
  },
  "typography:ft15-blind-buy-recommend-banner": {
    name: "Blind Buy Recommend Banner",
    description: "Banner pushing a safe-to-buy recommendation as the closing purchase cue",
  },
  "typography:ft15-brand-idea-minimal-type": {
    name: "Brand Idea Minimal Type",
    description: "One brand statement in minimal oversized type for a launch event main stage",
  },
  "typography:ft15-brand-origin-story-tag": {
    name: "Brand Origin Story Tag",
    description: "Origin and batch tag that gives the brand story a verifiable footnote",
  },
  "typography:ft15-brand-slogan-outro": {
    name: "Brand Slogan Outro",
    description: "Slogan and follow cue fused into one closing block for a product video",
  },
  "typography:ft15-comment-link-guide": {
    name: "Comment Link Guide",
    description: "End card line that tells viewers exactly where the link sits in the comments",
  },
  "typography:ft15-core-selling-point-burst": {
    name: "Core Selling Point Burst",
    description: "Slam one decisive selling point into the center of the frame to open a product story",
  },
  "typography:ft15-function-feature-tick": {
    name: "Function Feature Tick",
    description: "Feature list ticked one by one while the demo proves which points actually matter",
  },
  "typography:ft15-gift-bundle-list": {
    name: "Gift Bundle List",
    description: "Unpacks every gift in a bundle because a gift list persuades better than one discount claim",
  },
  "typography:ft15-ingredient-safety-highlight": {
    name: "Ingredient Safety Highlight",
    description: "Ingredient and test result callout highlighted in a reassuring success color",
  },
  "typography:ft15-kind-avoid-tip": {
    name: "Kind Avoid Tip",
    description: "Friendly warning strip that names the purchase traps before viewers fall in",
  },
  "typography:ft15-live-price-slam": {
    name: "Live Price Slam",
    description: "Impact price type landing the moment a live host announces the final price",
  },
  "typography:ft15-material-craft-zoom-note": {
    name: "Material Craft Zoom Note",
    description: "Callout beside a fabric or craft close-up that names the technique behind the texture",
  },
  "typography:ft15-new-arrival-countdown-banner": {
    name: "New Arrival Countdown Banner",
    description: "Launch banner with a countdown that turns the opening into release day pacing",
  },
  "typography:ft15-price-anatomy-split": {
    name: "Price Anatomy Split",
    description: "Breaks the final price into list discount and coupon steps so the math is visible",
  },
  "typography:ft15-repurchase-list-number": {
    name: "Repurchase List Number",
    description: "Numbered repurchase list with tick marks that shows returning buyer trust",
  },
  "typography:ft15-size-fit-tip": {
    name: "Size Fit Tip",
    description: "Fit advice pairing height and weight ranges with the right size choice",
  },
  "typography:ft15-spec-size-checklist": {
    name: "Spec Size Checklist",
    description: "Lists width height and weight row by row for viewers who read the spec sheet",
  },
  "typography:ft15-stock-urgency-strip": {
    name: "Stock Urgency Strip",
    description: "Low stock strip that pushes urgency to its peak right before the order cue",
  },
  "typography:ft15-test-compare-winner-line": {
    name: "Tested Compare Winner Line",
    description: "Marks the winning item after a multi-product test so viewers get one clear verdict",
  },
  "typography:ft15-unbox-first-impression": {
    name: "Unbox First Impression",
    description: "First reaction typed into a bubble the moment the box opens",
  },
  "typography:ft15-upgrade-highlight-neon-strip": {
    name: "Upgrade Highlight Neon Strip",
    description: "Neon strip under an upgrade point so the improvement stands out in a version comparison",
  },
  "typography:ft15-usage-instruction-step": {
    name: "Usage Instruction Step",
    description: "Numbered usage steps that make a complex setup easy to follow",
  },
  "typography:ft15-usage-scene-switch-tag": {
    name: "Usage Scene Switch Tag",
    description: "Scene tags that string commute home and travel segments together without a jump cut",
  },
  "typography:ft15-user-review-quote": {
    name: "User Review Quote",
    description: "Serif pull quote lifted from a real buyer review to keep the original voice",
  },
  "typography:ft15-value-summary-big-title": {
    name: "Value Summary Big Title",
    description: "Big headline adding up specs and price into one value verdict",
  },
  "typography:ft15-warranty-service-point": {
    name: "Warranty Service Point",
    description: "After-sales points spelling out coverage years and replacement terms",
  },
  "typography:ft16-boss-question-response": {
    name: "Boss Question Reply",
    description: "Catch the question first, then offer the plan",
  },
  "typography:ft16-civil-policy-term": {
    name: "Policy Term Note",
    description: "Quote a policy term and explain it in plain words",
  },
  "typography:ft16-cognition-breakthrough-big": {
    name: "Cognition Breakthrough",
    description: "Big type that cracks the old ceiling of belief",
  },
  "typography:ft16-essay-framework-outline": {
    name: "Essay Outline Frame",
    description: "Outline problem, cause and remedy in order",
  },
  "typography:ft16-exam-countdown-sprint": {
    name: "Sprint Countdown",
    description: "Count the days left before the final exam",
  },
  "typography:ft16-exam-highlight-glow": {
    name: "Exam Point Highlighter",
    description: "Marker glow over the point that appears every year",
  },
  "typography:ft16-first-principle-breakdown": {
    name: "First Principle Breakdown",
    description: "Keep splitting until the basic fact cannot break",
  },
  "typography:ft16-habit-streak-progress": {
    name: "Habit Streak Progress",
    description: "Show how many days the streak has held",
  },
  "typography:ft16-interview-answer-structure": {
    name: "Answer Structure",
    description: "Break an answer into situation, task, action, result",
  },
  "typography:ft16-interview-must-ask-question": {
    name: "Interview Must-Ask Question",
    description: "Flag the question every interviewer asks",
  },
  "typography:ft16-inversion-thinking-line": {
    name: "Inversion Thought Line",
    description: "Flip the question to expose the hidden premise",
  },
  "typography:ft16-listening-signal-word": {
    name: "Listening Signal Word",
    description: "Catch the turn word and write it down at once",
  },
  "typography:ft16-mental-model-frame": {
    name: "Mental Model Frame",
    description: "Build the frame before filling in the content",
  },
  "typography:ft16-promotion-case-line": {
    name: "Promotion Case Line",
    description: "Prove your value with one concrete case",
  },
  "typography:ft16-quick-note-takeaway": {
    name: "Quick Note Takeaway",
    description: "Hold a whole segment in three short lines",
  },
  "typography:ft16-report-conclusion-first": {
    name: "Conclusion First Headline",
    description: "Lead the report with the answer, then the story",
  },
  "typography:ft16-resume-keyword-hit": {
    name: "Resume Keyword Match",
    description: "Highlight keywords pulled from the job post",
  },
  "typography:ft16-resume-red-line-mark": {
    name: "Resume Red Line",
    description: "Mark the resume wording that sinks applications",
  },
  "typography:ft16-review-three-questions": {
    name: "Review Three Questions",
    description: "Ask what worked, what failed and what changes",
  },
  "typography:ft16-salary-anchor-quote": {
    name: "Salary Anchor Range",
    description: "Open the pay talk with a range before details",
  },
  "typography:ft16-shadowing-sentence": {
    name: "Shadowing Line",
    description: "Read the subtitle three times to fix the rhythm",
  },
  "typography:ft16-speaking-output-check": {
    name: "Speaking Output Check",
    description: "Retell first, then swap words to test output",
  },
  "typography:ft16-system-loop-note": {
    name: "System Loop Note",
    description: "Draw cause and effect into one visible loop",
  },
  "typography:ft16-time-four-quadrant": {
    name: "Time Four Quadrants",
    description: "Sort tasks by urgent and important before acting",
  },
  "typography:ft16-upward-quote-gold": {
    name: "Upward Management Quote",
    description: "Say the credit and progress out loud to your boss",
  },
  "typography:ft16-weekly-report-template": {
    name: "Weekly Report Template",
    description: "Fill progress, risk and next step in three beats",
  },
  "typography:ft16-words-root-split": {
    name: "Root and Affix Split",
    description: "Split a long word into root and affix pieces",
  },
  "typography:ft16-wrong-answer-review": {
    name: "Wrong Answer Note",
    description: "Annotate the exact step where the answer broke",
  },
  "typography:ft2-alert-ticker": {
    name: "Alert Ticker",
    description: "Ticker-style alert prompt",
  },
  "typography:ft2-annual-rate-badge": {
    name: "Annual Rate Badge",
    description: "Badge-style presentation of annualized yield",
  },
  "typography:ft2-billion-impact": {
    name: "Billion Impact",
    description: "Oversized digits to dramatize billion-scale figures",
  },
  "typography:ft2-bottom-line-bar": {
    name: "Bottom Line Bar",
    description: "Bottom underline to seal the takeaway",
  },
  "typography:ft2-chapter-ribbon": {
    name: "Chapter Ribbon",
    description: "Ribbon-style chapter label",
  },
  "typography:ft2-checklist-tick": {
    name: "Checklist Tick",
    description: "Check-off list for step-by-step confirmation",
  },
  "typography:ft2-cliffhanger-pause": {
    name: "Cliffhanger Pause",
    description: "Whitespace suspense to keep viewers watching",
  },
  "typography:ft2-disclaimer-pill": {
    name: "Disclaimer Pill",
    description: "Pill-shaped disclaimer note",
  },
  "typography:ft2-editorial-subtitle": {
    name: "Editorial Subtitle",
    description: "Subtitle-level editorial layout",
  },
  "typography:ft2-fee-slash": {
    name: "Fee Slash",
    description: "Strike through the old fee to spotlight the cut",
  },
  "typography:ft2-golden-quote": {
    name: "Golden Quote",
    description: "Serif golden quotation in large type",
  },
  "typography:ft2-hook-question": {
    name: "Soul Question",
    description: "Bold question with a highlighted panel to open with a hook",
  },
  "typography:ft2-kicker-label": {
    name: "Kicker Label",
    description: "Small kicker label above a headline",
  },
  "typography:ft2-magazine-pullquote": {
    name: "Magazine Pullquote",
    description: "Magazine-scale pullquote typography",
  },
  "typography:ft2-margin-footnote": {
    name: "Margin Footnote",
    description: "Small page-margin note for supplementary detail",
  },
  "typography:ft2-myth-buster": {
    name: "Myth Buster",
    description: "Verdict typography that debunks a myth",
  },
  "typography:ft2-newspaper-masthead": {
    name: "Newspaper Masthead",
    description: "Newspaper masthead banner headline",
  },
  "typography:ft2-ratio-callout": {
    name: "Ratio Callout",
    description: "Circle a key ratio figure",
  },
  "typography:ft2-red-pen-circle": {
    name: "Red Pen Circle",
    description: "Hand-drawn red pen circling a key note",
  },
  "typography:ft2-reverse-verdict": {
    name: "Reverse Verdict",
    description: "Build up then overturn for a reversal conclusion",
  },
  "typography:ft2-sarcasm-bubble": {
    name: "Sarcasm Bubble",
    description: "Sarcastic tone bubble caption",
  },
  "typography:ft2-sticky-memo": {
    name: "Sticky Memo",
    description: "Sticky-note handwritten annotation feel",
  },
  "typography:ft2-taboo-stamp": {
    name: "Taboo Stamp",
    description: "Stamp-style red frame warning against taboos",
  },
  "typography:ft2-truth-bomb": {
    name: "Truth Bomb",
    description: "Heavy impact type revealing a counterintuitive truth",
  },
  "typography:ft2-yellow-highlighter": {
    name: "Yellow Highlighter",
    description: "Fluorescent yellow block marking core words",
  },
  "typography:ft2-yield-warning": {
    name: "Yield Warning",
    description: "Highlighted yield with a risk warning",
  },
  "typography:ft3-case-hook": {
    name: "Case Opener Hook",
    description: "Open with a counterintuitive claim that seizes attention",
  },
  "typography:ft3-case-quote": {
    name: "Founder Quote",
    description: "Pull a line from the founder or another key figure",
  },
  "typography:ft3-case-takeaway": {
    name: "Case Takeaway",
    description: "Distill the reusable lesson from the case",
  },
  "typography:ft3-chapter-index": {
    name: "Chapter Index",
    description: "List every chapter of this episode at a glance",
  },
  "typography:ft3-chapter-now": {
    name: "Current Chapter",
    description: "Mark which part is being explained right now",
  },
  "typography:ft3-chapter-title": {
    name: "Chapter Title",
    description: "Label the theme of the current chapter",
  },
  "typography:ft3-disclaimer": {
    name: "Disclaimer Note",
    description: "Add a compact not-advice disclaimer",
  },
  "typography:ft3-macro-note": {
    name: "Term Footnote",
    description: "Plain-language gloss for a technical term",
  },
  "typography:ft3-macro-number": {
    name: "Key Metric Emphasis",
    description: "Highlight year-over-year growth and core indicators",
  },
  "typography:ft3-macro-thesis": {
    name: "Macro Thesis Headline",
    description: "One line naming the signal behind the data",
  },
  "typography:ft3-macro-verdict": {
    name: "Macro Verdict",
    description: "Land on a single quotable conclusion",
  },
  "typography:ft3-macro-warning": {
    name: "Investment Risk Note",
    description: "Flag investment risk together with the disclaimer",
  },
  "typography:ft3-policy-alert": {
    name: "Policy Exclusion Alert",
    description: "Call out exclusions and non-covered items",
  },
  "typography:ft3-policy-clause": {
    name: "Clause Excerpt",
    description: "Quote the exact clause from the policy",
  },
  "typography:ft3-policy-term": {
    name: "Insurance Term Gloss",
    description: "Explain an insurance term in everyday words",
  },
  "typography:ft3-source-author": {
    name: "Author Credit",
    description: "Credit the author or institution behind the episode",
  },
  "typography:ft3-source-line": {
    name: "Source Line",
    description: "Cite where the data and facts come from",
  },
  "typography:ft3-step-num": {
    name: "Step Count",
    description: "Show how many steps there are and where the viewer is",
  },
  "typography:ft3-step-tip": {
    name: "Practical Tip",
    description: "Add one memorable hands-on tip",
  },
  "typography:ft3-step-title": {
    name: "Step Title",
    description: "Name the core action of each step",
  },
  "typography:ft3-tech-benchmark-caption": {
    name: "Benchmark Compare Caption",
    description: "Annotate the item-by-item comparison with the previous generation",
  },
  "typography:ft3-tech-cons": {
    name: "Weakness Callout",
    description: "Point out the price and ecosystem drawbacks",
  },
  "typography:ft3-tech-feature": {
    name: "Feature Highlight",
    description: "Spotlight the upgrade that matters most",
  },
  "typography:ft3-tech-score-callout": {
    name: "Benchmark Score Callout",
    description: "Stress the headline score and how much it gained",
  },
  "typography:ft3-tech-source-cite": {
    name: "Benchmark Source Cite",
    description: "Cite the official source of the test data",
  },
  "typography:ft3-tech-verdict": {
    name: "Tech Review Verdict",
    description: "Open with a one-line review verdict",
  },
  "typography:ft4-avoid-trap": {
    name: "Trap Alert",
    description: "Call out the obvious trap before viewers fall for it",
  },
  "typography:ft4-but-truth": {
    name: "But Truth",
    description: "Pivot from expectation to the contrary fact",
  },
  "typography:ft4-count-big": {
    name: "Big Number Impact",
    description: "Oversized figure slamming into frame",
  },
  "typography:ft4-crash-down": {
    name: "Crash Impact",
    description: "Heavy figure dramatizing a sharp drop",
  },
  "typography:ft4-dont-buy": {
    name: "Do Not Buy",
    description: "Talk viewers out of an impulsive purchase",
  },
  "typography:ft4-emotion-flip": {
    name: "Emotion Flip",
    description: "Shift the tone from praise to doubt in one beat",
  },
  "typography:ft4-follow-me": {
    name: "Follow Prompt",
    description: "Ask viewers to follow at the outro",
  },
  "typography:ft4-look-out": {
    name: "Attention Watch",
    description: "Direct attention to the critical detail",
  },
  "typography:ft4-minus-number": {
    name: "Minus Number",
    description: "Negative-change figure marking a decline",
  },
  "typography:ft4-next-episode": {
    name: "Next Episode Tease",
    description: "Leave a hook for the next episode",
  },
  "typography:ft4-pitfall-alert": {
    name: "Pitfall Alert",
    description: "Warn viewers away from common mistakes",
  },
  "typography:ft4-plus-number": {
    name: "Plus Number",
    description: "Positive-change figure marking a rise",
  },
  "typography:ft4-quote-punch": {
    name: "Quote Punch",
    description: "Serif line pressing a memorable quote",
  },
  "typography:ft4-quote-slow": {
    name: "Slow Quote",
    description: "Slow, lingering reading of a key line",
  },
  "typography:ft4-rank-drop": {
    name: "Rank Drop",
    description: "Show a rank sliding downward",
  },
  "typography:ft4-rank-first": {
    name: "Rank First",
    description: "Put the number one slot front and center",
  },
  "typography:ft4-rank-list": {
    name: "Rank Reveal",
    description: "Tease the ranking before the reveal",
  },
  "typography:ft4-rank-rise": {
    name: "Rank Rise",
    description: "Show a rank climbing upward",
  },
  "typography:ft4-rank-top-three": {
    name: "Top Three Rank",
    description: "Name the top three positions",
  },
  "typography:ft4-risk-warning": {
    name: "Risk Warning",
    description: "Flag the hidden risk viewers should watch",
  },
  "typography:ft4-shock-tag": {
    name: "Shock Reversal",
    description: "High-impact word for an unexpected result",
  },
  "typography:ft4-step-guide": {
    name: "Step Overview",
    description: "Summarize the whole process in one line",
  },
  "typography:ft4-step-one": {
    name: "Step One",
    description: "First step of a tutorial breakdown",
  },
  "typography:ft4-step-three": {
    name: "Step Three",
    description: "Third step of a tutorial breakdown",
  },
  "typography:ft4-step-two": {
    name: "Step Two",
    description: "Second step of a tutorial breakdown",
  },
  "typography:ft4-surge-up": {
    name: "Surge Impact",
    description: "Heavy figure dramatizing a strong rally",
  },
  "typography:ft4-turns-out": {
    name: "Turns Out",
    description: "Reveal the detail everyone overlooked",
  },
  "typography:ft4-wait-what": {
    name: "Wait What",
    description: "Pause, then flip the beat for suspense",
  },
  "typography:ft5-boundary-line": {
    name: "Boundary Line",
    description: "Quote for setting work boundaries firmly",
  },
  "typography:ft5-case-fact-title": {
    name: "Case Core Verdict",
    description: "Headline verdict from a business case breakdown",
  },
  "typography:ft5-clause-warning": {
    name: "Clause Warning",
    description: "Warn about a risky contract clause",
  },
  "typography:ft5-compliance-must": {
    name: "Compliance Must",
    description: "Stress the action compliance demands",
  },
  "typography:ft5-cost-anatomy": {
    name: "Cost Anatomy",
    description: "Break down cost structure and margin",
  },
  "typography:ft5-cost-per-use": {
    name: "Cost Per Use",
    description: "Convert the price into cost per use",
  },
  "typography:ft5-feedback-formula": {
    name: "Feedback Formula",
    description: "Sandwich feedback laid out as a formula",
  },
  "typography:ft5-growth-checkin": {
    name: "Growth Check-in",
    description: "Daily progress check-in headline",
  },
  "typography:ft5-growth-review": {
    name: "Growth Review Quote",
    description: "Quote from a personal growth review",
  },
  "typography:ft5-habit-streak": {
    name: "Habit Streak",
    description: "Mark consecutive days and milestones",
  },
  "typography:ft5-interview-hook": {
    name: "Interview Hook",
    description: "Opening line for a self-introduction",
  },
  "typography:ft5-intro-signature": {
    name: "Intro Signature",
    description: "Opening theme with an author credit",
  },
  "typography:ft5-legal-redline": {
    name: "Legal Redline",
    description: "Warn where the legal red line sits",
  },
  "typography:ft5-liability-caveat": {
    name: "Liability Caveat",
    description: "Carve out liability and state the disclaimer",
  },
  "typography:ft5-model-one-line": {
    name: "One-Line Model",
    description: "Compress the business model into one sentence",
  },
  "typography:ft5-negotiation-line": {
    name: "Negotiation Line",
    description: "Quote a key negotiation move",
  },
  "typography:ft5-outro-cta": {
    name: "Outro Call To Action",
    description: "Close with a call to action and next-episode note",
  },
  "typography:ft5-policy-keypoint": {
    name: "Policy Key Point",
    description: "Highlight the core housing policy point",
  },
  "typography:ft5-pros-cons": {
    name: "Pros And Cons",
    description: "Set strengths against drawbacks at a glance",
  },
  "typography:ft5-quota-threshold": {
    name: "Eligibility Threshold",
    description: "Mark the purchase eligibility requirements",
  },
  "typography:ft5-rate-change": {
    name: "Rate Change",
    description: "Annotate a mortgage rate move",
  },
  "typography:ft5-revenue-pillar": {
    name: "Revenue Pillar",
    description: "Spotlight the biggest revenue stream",
  },
  "typography:ft5-statute-cite": {
    name: "Statute Citation",
    description: "Quote the statute number and its basis",
  },
  "typography:ft5-tax-relief": {
    name: "Tax Relief",
    description: "Mark tax cuts and incentives",
  },
  "typography:ft5-turnaround-punch": {
    name: "Turnaround Punch",
    description: "Assert the business turning point",
  },
  "typography:ft5-value-price": {
    name: "Value Versus Price",
    description: "Set price against perceived value",
  },
  "typography:ft5-workplace-quote": {
    name: "Workplace Quote",
    description: "Quote a sharp workplace line",
  },
  "typography:ft5-worth-verdict": {
    name: "Worth It Verdict",
    description: "Deliver the buy-or-skip verdict",
  },
  "typography:ft6-caption-echo-line": {
    name: "Callback Line",
    description: "Echo a conclusion stated earlier",
  },
  "typography:ft6-caption-emotion-warm": {
    name: "Warm Resonance",
    description: "Gentle line closing the emotional beat",
  },
  "typography:ft6-caption-emphasis-punch": {
    name: "Caption Underline",
    description: "Underline the key phrase in a caption",
  },
  "typography:ft6-disclaimer-risk-strip": {
    name: "Risk Strip",
    description: "Compress the investment risk note into small type",
  },
  "typography:ft6-disclaimer-small-strip": {
    name: "Disclaimer Strip",
    description: "Small bottom-of-frame disclaimer",
  },
  "typography:ft6-disclaimer-source-strip": {
    name: "Source Strip",
    description: "Small strip crediting the data source",
  },
  "typography:ft6-dry-numbered-title": {
    name: "Numbered Takeaways",
    description: "Numbered headline listing each takeaway",
  },
  "typography:ft6-dry-points-title": {
    name: "Point Count Title",
    description: "State how many points and the payoff first",
  },
  "typography:ft6-dry-steps-title": {
    name: "Steps Title",
    description: "Title that signals the follow-along order",
  },
  "typography:ft6-duo-contrast-line": {
    name: "Two-Tone Contrast",
    description: "Split-color halves clashing for contrast",
  },
  "typography:ft6-duo-highlight-keyword": {
    name: "Highlighted Keyword",
    description: "Recolor the keyword and underline it",
  },
  "typography:ft6-duo-keyword-split": {
    name: "Keyword Split",
    description: "Two colors separating primary and secondary words",
  },
  "typography:ft6-flip-reveal-banner": {
    name: "Flip Reveal Banner",
    description: "Subtitled banner that builds then flips",
  },
  "typography:ft6-flip-second-thought": {
    name: "Second Thought",
    description: "Barrage-style follow-up jab",
  },
  "typography:ft6-flip-slap-line": {
    name: "Slap Line",
    description: "Reversal line struck in heavy type",
  },
  "typography:ft6-hook-cold-open": {
    name: "Cold Open Hook",
    description: "One line dropping straight into the conflict",
  },
  "typography:ft6-hook-question-big": {
    name: "Big Question Hook",
    description: "Opening question that sparks curiosity",
  },
  "typography:ft6-hook-suspense-big": {
    name: "Suspense Hook",
    description: "Giant suspense line keeping viewers in",
  },
  "typography:ft6-hook-teaser-line": {
    name: "Teaser Line",
    description: "Hint at the payoff of the next segment",
  },
  "typography:ft6-inner-monologue-quiet": {
    name: "Quiet Inner Monologue",
    description: "Small inner voice that stays out of the way",
  },
  "typography:ft6-inner-thought-tag": {
    name: "Inner Thought Tag",
    description: "Tag pinned beside a reaction shot",
  },
  "typography:ft6-inner-whisper-notes": {
    name: "Whisper Notes",
    description: "Hushed narration set in small type",
  },
  "typography:ft6-outro-follow-guide": {
    name: "Follow Guide Outro",
    description: "Guide viewers to tap follow at the end",
  },
  "typography:ft6-outro-subscribe-reminder": {
    name: "Subscribe Reminder",
    description: "Remind viewers to subscribe and ring the bell",
  },
  "typography:ft6-outro-triple-ask": {
    name: "Triple Ask Outro",
    description: "Ask for like, save, and follow in one beat",
  },
  "typography:ft6-outro-watch-next": {
    name: "Watch Next Outro",
    description: "Point viewers to the next video",
  },
  "typography:ft6-subtitle-bold-punch": {
    name: "Bold Subtitle Punch",
    description: "Bold the subtitle to stress the key sentence",
  },
  "typography:ft6-subtitle-key-punch": {
    name: "Keyword Reread",
    description: "Enlarge a keyword so it is read twice",
  },
  "typography:ft7-avoid-pit-red-cross-strike": {
    name: "Pitfall Red Cross Strike",
    description: "Red cross strike through a wrong move to warn viewers",
  },
  "typography:ft7-countdown-suspense-digits": {
    name: "Countdown Suspense Type",
    description: "Countdown headline holding viewers in suspense",
  },
  "typography:ft7-counter-intuition-question": {
    name: "Counterintuitive Question Hook",
    description: "Ask a surprising question that stops viewers mid-scroll",
  },
  "typography:ft7-desk-slam-warning-tag": {
    name: "Table-Slam Warning Tag",
    description: "Red warning label that flags common pitfalls with urgency",
  },
  "typography:ft7-double-highlighter-swipe": {
    name: "Double Highlighter Swipe",
    description: "Layer two marker strokes over the key line from source text",
  },
  "typography:ft7-double-twist-caption": {
    name: "Double Twist Caption",
    description: "Caption carrying two twists in a row toward an unexpected ending",
  },
  "typography:ft7-dry-summary-big-title": {
    name: "Dry Summary Big Title",
    description: "Big closing title that gathers practical takeaways for saves",
  },
  "typography:ft7-emotion-break-comment": {
    name: "Emotion Break Barrage",
    description: "Barrage-style caption for the moment emotions spill over",
  },
  "typography:ft7-ending-twist-line": {
    name: "Ending Twist Line",
    description: "Final twist caption that lifts the mood to its peak",
  },
  "typography:ft7-evidence-screenshot-callout": {
    name: "Screenshot Evidence Note",
    description: "Add an annotation beside a screenshot to lock on the proof",
  },
  "typography:ft7-golden-quote-spotlight": {
    name: "Golden Quote Spotlight",
    description: "Highlighted quote with quotation marks for a memorable line",
  },
  "typography:ft7-growth-fall-contrast": {
    name: "Rise And Fall Contrast",
    description: "Two-tone type contrasting rising and falling market moves",
  },
  "typography:ft7-hand-circled-keyword": {
    name: "Hand-Circled Keyword",
    description: "Circle and annotate a keyword to make it stick",
  },
  "typography:ft7-infographic-step-ribbon": {
    name: "Infographic Step Title",
    description: "Title for a step flow infographic that shows structure at a glance",
  },
  "typography:ft7-limited-time-reminder": {
    name: "Limited Time Reminder",
    description: "Urgent reminder tag nudging viewers to act before time runs out",
  },
  "typography:ft7-midnight-resonance-quote": {
    name: "Midnight Resonance Quote",
    description: "Soft late-night quote that lands gently on tender feelings",
  },
  "typography:ft7-news-source-credit": {
    name: "News Source Credit",
    description: "Credit the news source and origin so the claim feels grounded",
  },
  "typography:ft7-next-episode-teaser": {
    name: "Next Episode Teaser",
    description: "Teaser line that leaves suspense and guides viewers to the next episode",
  },
  "typography:ft7-number-impact-headline": {
    name: "Number Impact Headline",
    description: "Oversized headline built around one striking figure",
  },
  "typography:ft7-opening-blast-big": {
    name: "Opening Blast Headline",
    description: "Oversized opening type that explodes into the first three seconds",
  },
  "typography:ft7-opening-claim-hammer": {
    name: "Opening Claim Hammer",
    description: "Bold opening assertion that hammers home one clear stance",
  },
  "typography:ft7-original-text-highlight-quote": {
    name: "Original Text Highlight",
    description: "Quote source text and highlight the key sentence for credibility",
  },
  "typography:ft7-pain-point-contrast-line": {
    name: "Pain Point Contrast Line",
    description: "Split line contrasting a painful truth with a sharp turn",
  },
  "typography:ft7-pinned-comment-golden-line": {
    name: "Pinned Comment Quote",
    description: "Pinned comment style line that echoes viewer sentiment",
  },
  "typography:ft7-price-anchor-contrast": {
    name: "Price Anchor Contrast",
    description: "Compare original and final prices side by side to stress the gap",
  },
  "typography:ft7-red-black-alert-ticker": {
    name: "Red Black Alert Bar",
    description: "Full-width red and black alert bar for urgent notices",
  },
  "typography:ft7-true-fragrance-twist-tear": {
    name: "Twist Tear Headline",
    description: "Torn type for a playful turnaround and change of heart",
  },
  "typography:ft7-variety-spring-pop": {
    name: "Variety Spring Pop",
    description: "Bouncy variety-show type popping with playful energy",
  },
  "typography:ft8-academic-footnote": {
    name: "Academic Paper Footnote",
    description: "Small academic footnote caption for citations and page notes",
  },
  "typography:ft8-archival-film-reel": {
    name: "Archival Film Reel Mark",
    description: "Archival film reel mark for restored footage and tape labels",
  },
  "typography:ft8-auction-lot-caption": {
    name: "Auction Lot Caption",
    description: "Auction catalogue lot caption with title and estimate cues",
  },
  "typography:ft8-black-gold-figure": {
    name: "Black Gold Luxury Figure",
    description: "Dark ground with gold oversized figures for luxury data",
  },
  "typography:ft8-broadsheet-byline": {
    name: "Broadsheet Byline Bar",
    description: "Broadsheet byline bar with reporter name and dispatch location",
  },
  "typography:ft8-couture-monogram-title": {
    name: "Couture Monogram Title",
    description: "Couture monogram title with an outlined luxury initial",
  },
  "typography:ft8-cover-story-deck": {
    name: "Cover Story Deck Line",
    description: "Cover story deck line set under a magazine feature headline",
  },
  "typography:ft8-darkroom-timecode": {
    name: "Darkroom Film Timecode",
    description: "Vintage darkroom timecode caption with an outlined film look",
  },
  "typography:ft8-deadline-stamp-title": {
    name: "Deadline Stamp Title",
    description: "Newsroom deadline stamp with a pressroom urgency cue",
  },
  "typography:ft8-documentary-chapter-opening": {
    name: "Documentary Chapter Opener",
    description: "Wide-tracked serif opener introducing a documentary chapter",
  },
  "typography:ft8-editor-pick-note": {
    name: "Editorial Pick Annotation",
    description: "Editorial recommendation note styled as a handwritten pick",
  },
  "typography:ft8-essay-drop-cap": {
    name: "Essay Drop Cap Opener",
    description: "Column opener dominated by an enlarged drop-cap accent",
  },
  "typography:ft8-foreword-quote-pair": {
    name: "Foreword Double Quote Epigraph",
    description: "Large double quotation marks framing a foreword epigraph",
  },
  "typography:ft8-frosted-glass-title": {
    name: "Frosted Glass Floating Title",
    description: "Floating title over a soft frosted glass tint panel",
  },
  "typography:ft8-gallery-label-caption": {
    name: "Gallery Label Caption",
    description: "Gallery label caption pairing artwork title with medium notes",
  },
  "typography:ft8-gold-foil-anniversary": {
    name: "Gold Foil Anniversary Mark",
    description: "Gold foil anniversary mark for milestones and celebrations",
  },
  "typography:ft8-hairline-divider-headline": {
    name: "Hairline Divider Headline",
    description: "Minimal oversized headline underlined by a single hairline",
  },
  "typography:ft8-lecture-hall-quote": {
    name: "Lecture Hall Projection Quote",
    description: "Lecture hall projection quote for talks and master classes",
  },
  "typography:ft8-magazine-cover-serif": {
    name: "Magazine Cover Serif Headline",
    description: "Oversized serif cover headline with a bold accent stripe",
  },
  "typography:ft8-marginal-manuscript-note": {
    name: "Book Margin Manuscript Note",
    description: "Marginal manuscript note for reading remarks and asides",
  },
  "typography:ft8-masthead-serif-statement": {
    name: "Masthead Serif Manifesto",
    description: "Heavy masthead serif statement with reversed-out contrast",
  },
  "typography:ft8-museum-wall-plaque": {
    name: "Museum Wall Plaque Title",
    description: "Museum wall plaque style heading with a quiet secondary note",
  },
  "typography:ft8-newspaper-column-kicker": {
    name: "Newspaper Column Kicker Bar",
    description: "Slim newspaper column kicker bar for section and issue labels",
  },
  "typography:ft8-noir-title-card": {
    name: "Noir Title Card",
    description: "Hard-edged noir film title card with a stark outline",
  },
  "typography:ft8-paperback-epigraph": {
    name: "Paperback Epigraph",
    description: "Paperback epigraph for intimate opening dedications",
  },
  "typography:ft8-runway-look-number": {
    name: "Runway Look Number",
    description: "Thin oversized runway look number for fashion rundowns",
  },
  "typography:ft8-vertical-song-title": {
    name: "Vertical Song Type Title",
    description: "Vertical Song-style serif title with a classic literary feel",
  },
  "typography:ft8-watchmakers-calibre-note": {
    name: "Watch Calibre Note",
    description: "Fine watchmaking calibre annotation with technical figures",
  },
  "typography:ft9-apr-fee-strip": {
    name: "Annual Fee Strip",
    description: "Annualized fee rate strip with a clear accent",
  },
  "typography:ft9-big-number-jump": {
    name: "Big Number Jump Headline",
    description: "Bouncing large digits anchor the main headline",
  },
  "typography:ft9-cash-value-columns": {
    name: "Cash Value Columns",
    description: "Present cash value projections in three columns",
  },
  "typography:ft9-checklist-tick-number": {
    name: "Checklist Tick Number",
    description: "Numbered checklist with tick marks for each item",
  },
  "typography:ft9-claim-material-list": {
    name: "Claim Material List",
    description: "List the documents needed for an insurance claim",
  },
  "typography:ft9-claim-ratio-number": {
    name: "Claim Ratio Number",
    description: "Large percentage highlighting the payout ratio",
  },
  "typography:ft9-clause-gray-note": {
    name: "Clause Gray Note",
    description: "Gray note strip quoting key clause details",
  },
  "typography:ft9-comment-question-call": {
    name: "Comment Question Call",
    description: "Invite viewers to leave questions in the comments",
  },
  "typography:ft9-deductible-threshold": {
    name: "Deductible Threshold",
    description: "Mark the deductible threshold before a claim",
  },
  "typography:ft9-dual-rate-split": {
    name: "Dual Rate Split",
    description: "Compare simple and compound rates side by side",
  },
  "typography:ft9-formula-equation": {
    name: "Core Formula Equation",
    description: "Lay out the full equation of a key formula",
  },
  "typography:ft9-formula-result-box": {
    name: "Formula Result Box",
    description: "Box the final result after plugging in values",
  },
  "typography:ft9-formula-variable-hint": {
    name: "Formula Variable Hint",
    description: "Annotate each variable inside a formula",
  },
  "typography:ft9-knowledge-flashcard": {
    name: "Knowledge Flashcard",
    description: "Card-style shortcut note for quick takeaways",
  },
  "typography:ft9-next-episode-teaser": {
    name: "Next Episode Teaser",
    description: "Ending teaser for the next episode topic",
  },
  "typography:ft9-onepage-top-banner": {
    name: "One Page Top Banner",
    description: "Top banner announcing a one-page visual guide",
  },
  "typography:ft9-percent-point-arrow": {
    name: "Percent Point Arrow",
    description: "Percentage point move paired with an arrow accent",
  },
  "typography:ft9-policy-exclusion-strip": {
    name: "Policy Exclusion Strip",
    description: "Highlight key limits inside exclusion clauses",
  },
  "typography:ft9-premium-breakdown": {
    name: "Premium Breakdown",
    description: "Break an insurance premium into three parts",
  },
  "typography:ft9-pros-cons-arrow-tag": {
    name: "Pros Cons Arrow Tag",
    description: "Arrow tag pointing to strengths and weaknesses",
  },
  "typography:ft9-red-green-compare-line": {
    name: "Red Green Contrast Line",
    description: "Side-by-side red and green pros and cons contrast",
  },
  "typography:ft9-risk-compliance-footer": {
    name: "Risk Compliance Footer",
    description: "Footer strip for risk disclosure and compliance copy",
  },
  "typography:ft9-risk-warning-tag": {
    name: "Risk Warning Tag",
    description: "Tag flagging product risk level and suitability",
  },
  "typography:ft9-save-share-guide": {
    name: "Save And Share Guide",
    description: "Prompt viewers to save and share the video",
  },
  "typography:ft9-tax-bracket-jump": {
    name: "Tax Bracket Jump",
    description: "Flag the moment income crosses a tax bracket",
  },
  "typography:ft9-three-step-pitfall-list": {
    name: "Three Step Pitfall List",
    description: "Numbered three-step checklist to avoid traps",
  },
  "typography:ft9-waiting-period-note": {
    name: "Waiting Period Note",
    description: "Mark when the waiting period starts and ends",
  },
  "typography:ft9-year-span-compare": {
    name: "Year Span Compare",
    description: "Contrast two years across a wide time span",
  },
  "typography:gain-loss-duo": {
    name: "Gain Loss Duo",
    description: "Two-tone block marking gains and losses",
  },
  "typography:impact-burst": {
    name: "Impact Burst",
    description: "Tilted double seal stamping a heavy conclusion",
  },
  "typography:impact-stripe": {
    name: "Impact Stripe",
    description: "Accent stripe with heavy display type for opening hooks",
  },
  "typography:label-tag": {
    name: "Label Tag",
    description: "Corner tag classifying content at a glance",
  },
  "typography:marker-flash": {
    name: "Marker Flash",
    description: "Fluorescent marker brush behind a keyword",
  },
  "typography:maxim-plate": {
    name: "Maxim Plate",
    description: "Two-tone plate framing a memorable quote",
  },
  "typography:metric-duo": {
    name: "Metric Duo",
    description: "Two-tone block emphasizing a money comparison",
  },
  "typography:money-count": {
    name: "Money Count",
    description: "Stamp emphasizing a headline amount",
  },
  "typography:neon-sign": {
    name: "Neon Sign",
    description: "Outlined sign type lighting up a teaser",
  },
  "typography:percent-scale": {
    name: "Percent Scale",
    description: "Outlined giant numeral enlarging a key percentage",
  },
  "typography:price-compare": {
    name: "Price Compare",
    description: "Strikethrough bar comparing old and new prices",
  },
  "typography:price-slam": {
    name: "Price Slam",
    description: "Strikethrough price with a stamp for the final cost",
  },
  "typography:punch-line": {
    name: "Punch Line",
    description: "Highlight bar with an elastic bounce for a key line",
  },
  "typography:rate-tag": {
    name: "Rate Tag",
    description: "Corner tag marking a key percentage",
  },
  "typography:shock-outline": {
    name: "Shock Outline",
    description: "Bold outlined type shaking into view for impact",
  },
  "typography:signal-line": {
    name: "Signal Underline",
    description: "Highlighted underline to emphasize key conclusions",
  },
  "typography:slam-headline": {
    name: "Slam Headline",
    description: "Stamp slam planting an opening claim",
  },
  "typography:stencil-giant": {
    name: "Stencil Giant",
    description: "Stencil-style outlined giant type for scale",
  },
  "typography:torn-note": {
    name: "Torn Note",
    description: "Torn-edge sticky note for a quick memo",
  },
  "typography:typewriter": {
    name: "Typewriter",
    description: "Character-by-character reveal for narration",
  },
  "stickers:corner-pin": {
    name: "Corner Pin",
    description: "Corner brackets and reticle framing evidence",
  },
  "stickers:flag-marker": {
    name: "Flag Marker",
    description: "Pole and pennant flag pointing at a key spot",
  },
  "stickers:focus-brackets": {
    name: "Focus Brackets",
    description: "Corner brackets and center reticle to frame focal points",
  },
  "stickers:frame-lasso": {
    name: "Frame Lasso",
    description: "Rounded frame with bold edges locking a subject",
  },
  "stickers:ink-ring": {
    name: "Double Ink Ring",
    description: "Two offset hand-drawn ovals circling key evidence",
  },
  "stickers:spotlight-frame": {
    name: "Spotlight Frame",
    description: "Slightly tilted frame spotlighting a screen area",
  },
  "stickers:st10-desk-favorite-tag": {
    name: "Desk Favorite Tag",
    description: "Tag marking a favorite object on the desk",
  },
  "stickers:st10-efficiency-rocket-corner": {
    name: "Efficiency Rocket Corner",
    description: "Rising arrow marking an efficiency boost in the corner",
  },
  "stickers:st10-geo-location-pin": {
    name: "Geo Location Pin",
    description: "Pin marking a real location inside the frame",
  },
  "stickers:st10-headphone-podcast-badge": {
    name: "Headphone Podcast Badge",
    description: "Headphone outline badge marking a podcast segment",
  },
  "stickers:st10-keyboard-shortcut-cap": {
    name: "Keycap Shortcut Cap",
    description: "Keycap shape emphasizing the key to press",
  },
  "stickers:st10-mic-recording-mark": {
    name: "Mic Recording Mark",
    description: "Microphone mark showing that audio is being recorded",
  },
  "stickers:st10-prompt-inspiration-card": {
    name: "Prompt Spark Card",
    description: "Card framing a single reusable prompt idea",
  },
  "stickers:st10-star-review-mark": {
    name: "Star Review Mark",
    description: "Star ring around a measured review score",
  },
  "stickers:st10-terminal-cursor-badge": {
    name: "Terminal Cursor Badge",
    description: "Cursor block showing that a command is being typed",
  },
  "stickers:st10-time-scale-sticker": {
    name: "Time Scale Sticker",
    description: "Tick marks showing clip time progress",
  },
  "stickers:st10-toolbox-label": {
    name: "Toolbox Label",
    description: "Frame labeling the tool pick of this episode",
  },
  "stickers:st10-version-update-corner": {
    name: "Version Update Corner",
    description: "Corner brackets announcing a version update",
  },
  "stickers:st11-behind-scenes-note": {
    name: "Behind Scenes Note",
    description: "Behind the scenes note sticker for bonus footage",
  },
  "stickers:st11-bookmark-tassel": {
    name: "Bookmark Tassel",
    description: "Tassel bookmark sticker marking a page",
  },
  "stickers:st11-bulb-inspiration": {
    name: "Inspiration Bulb",
    description: "Bulb sticker lighting up an idea moment",
  },
  "stickers:st11-chapter-scroll-corner": {
    name: "Chapter Scroll Corner",
    description: "Scroll corner mark opening a story chapter",
  },
  "stickers:st11-dialogue-speech-bubble": {
    name: "Dialogue Speech Bubble",
    description: "Speech bubble pointing toward a speaking character",
  },
  "stickers:st11-era-postage-stamp": {
    name: "Era Postage Stamp",
    description: "Postage stamp marking a historical era",
  },
  "stickers:st11-high-energy-red-card": {
    name: "High Energy Red Card",
    description: "Red card warning before a high energy moment",
  },
  "stickers:st11-key-point-red-star": {
    name: "Key Point Red Star",
    description: "Red star sticker marking the key point",
  },
  "stickers:st11-loupe-clue-mark": {
    name: "Loupe Clue Mark",
    description: "Magnifier ring marking a key clue",
  },
  "stickers:st11-melon-watch-tag": {
    name: "Melon Watch Tag",
    description: "Bystander tag for watching a dramatic scene",
  },
  "stickers:st11-question-exclaim-badge": {
    name: "Question Exclaim Badge",
    description: "Question badge underlining a curious moment",
  },
  "stickers:st11-twist-lightning-mark": {
    name: "Twist Lightning Mark",
    description: "Lightning mark striking at a plot twist",
  },
  "stickers:st12-avoid-warning-pin": {
    name: "Avoid Warning Pin",
    description: "Arrow pin pointing at the item to skip in a list",
  },
  "stickers:st12-evidence-keep-stamp": {
    name: "Evidence Keep Stamp",
    description: "Frame stamp reminding viewers to keep the evidence",
  },
  "stickers:st12-food-star-medal": {
    name: "Food Star Medal",
    description: "Round medal rating a restaurant visit on a five-point scale",
  },
  "stickers:st12-gavel-authority-badge": {
    name: "Gavel Authority Badge",
    description: "Ring badge that lends authority to a legal verdict",
  },
  "stickers:st12-ingredient-safe-shield": {
    name: "Ingredient Safe Shield",
    description: "Shield flag marking an ingredient that passes the safety check",
  },
  "stickers:st12-medical-red-cross-badge": {
    name: "Medical Red Cross Badge",
    description: "Corner frame stamping a health science note",
  },
  "stickers:st12-practical-save-clip": {
    name: "Practical Save Clip",
    description: "Bookmark flag inviting viewers to save the clip",
  },
  "stickers:st12-red-black-review-board": {
    name: "Red Black Review Board",
    description: "Split board comparing praise and complaints side by side",
  },
  "stickers:st12-signature-dish-signboard": {
    name: "Signature Dish Signboard",
    description: "Glowing signboard flagging the must-order dish",
  },
  "stickers:st12-study-note-clip": {
    name: "Study Note Clip",
    description: "Paper clip bracket holding a study note in place",
  },
  "stickers:st12-tip-pouch-corner": {
    name: "Tip Pouch Corner",
    description: "Corner bracket holding a small practical tip",
  },
  "stickers:st12-warm-healing-star": {
    name: "Warm Healing Star",
    description: "Soft star flag marking a comforting moment",
  },
  "stickers:st13-audit-loupe": {
    name: "Finance Audit Loupe",
    description: "Loupe ring zooming into key audit lines in financial reports",
  },
  "stickers:st13-avoid-warning": {
    name: "Pitfall Warning Stamp",
    description: "Red stamp flagging options shoppers should avoid",
  },
  "stickers:st13-award-trophy": {
    name: "Champion Trophy Marker",
    description: "Trophy mark crowning the winner of a head-to-head review",
  },
  "stickers:st13-battery-full": {
    name: "Battery Full Marker",
    description: "Full battery marker highlighting endurance results",
  },
  "stickers:st13-business-flywheel": {
    name: "Business Flywheel Icon",
    description: "Flywheel icon illustrating a self-reinforcing business loop",
  },
  "stickers:st13-decision-badge": {
    name: "Decision Reference Badge",
    description: "Small badge highlighting a decision reference point",
  },
  "stickers:st13-deep-review-corner": {
    name: "Deep Review Corner Mark",
    description: "Corner brackets marking a deep review chapter",
  },
  "stickers:st13-location-pin": {
    name: "Property Location Pin",
    description: "Map pin marking a property location on screen",
  },
  "stickers:st13-speed-gauge": {
    name: "Speed Gauge Badge",
    description: "Gauge badge showing speed and acceleration readings",
  },
  "stickers:st13-teardown-screwdriver": {
    name: "Teardown Screwdriver Sticker",
    description: "Screwdriver sticker announcing a hardware teardown",
  },
  "stickers:st13-test-seal": {
    name: "Verified Test Seal",
    description: "Round seal certifying that measured results passed verification",
  },
  "stickers:st13-value-pick": {
    name: "Value Pick Tag",
    description: "Price tag marking the best value pick in a comparison",
  },
  "stickers:st14-artisan-craft-seal": {
    name: "Artisan Craft Seal",
    description: "Seal stamp certifying handmade craft work",
  },
  "stickers:st14-boarding-pass-stamp": {
    name: "Boarding Pass Stamp",
    description: "Boarding pass style stamp marking a travel check in",
  },
  "stickers:st14-bone-heart-mark": {
    name: "Bone Heart Mark",
    description: "Bone and heart corner mark circling a pet favorite",
  },
  "stickers:st14-camera-viewfinder": {
    name: "Camera Viewfinder",
    description: "Viewfinder brackets framing the camera subject",
  },
  "stickers:st14-cat-paw-cute": {
    name: "Cat Paw Mark",
    description: "Cute paw ring underlining a pet moment",
  },
  "stickers:st14-checkin-done-seal": {
    name: "Check-in Done Seal",
    description: "Double line seal confirming a completed daily check in",
  },
  "stickers:st14-compass-coordinate": {
    name: "Compass Coordinate",
    description: "Compass arrow pinning a coordinate on screen",
  },
  "stickers:st14-dumbbell-strength-badge": {
    name: "Dumbbell Strength Badge",
    description: "Dumbbell badge circling a strength training highlight",
  },
  "stickers:st14-fat-burn-flame": {
    name: "Fat Burn Flame",
    description: "Flame corner mark tagging a fat burning segment",
  },
  "stickers:st14-heritage-cloud-corner": {
    name: "Heritage Cloud Corner",
    description: "Cloud corner ornament pointing at heritage patterns",
  },
  "stickers:st14-pet-inner-bubble": {
    name: "Pet Thought Bubble",
    description: "Bubble arrow holding a pet inner thought",
  },
  "stickers:st14-travel-postcard-stamp": {
    name: "Travel Postcard Stamp",
    description: "Postage stamp frame holding a travel postcard shot",
  },
  "stickers:st15-checklist-tick-badge": {
    name: "Checklist Tick Badge",
    description: "Badge at the start of each checklist row for a steady ticking rhythm",
  },
  "stickers:st15-compare-winner-crown": {
    name: "Compare Winner Crown",
    description: "Crown hovering over the winning column so the verdict needs no extra narration",
  },
  "stickers:st15-detail-closeup-crosshair": {
    name: "Detail Closeup Crosshair",
    description: "Crosshair aimed at a craft detail to give the close-up a clear visual anchor",
  },
  "stickers:st15-favorite-collect-tag": {
    name: "Favorite Collect Tag",
    description: "Tag pointing at the save button because a good find deserves a bookmark",
  },
  "stickers:st15-hot-sale-flame": {
    name: "Hot Sale Flame",
    description: "Flame beside the sales figure that lights up the best-seller mood",
  },
  "stickers:st15-limited-time-hourglass": {
    name: "Limited Time Hourglass",
    description: "Hourglass next to a countdown that reinforces the limited time window",
  },
  "stickers:st15-material-zoom-lens-mark": {
    name: "Material Zoom Lens Mark",
    description: "Ring that circles a material texture while the zoom note explains the fabric",
  },
  "stickers:st15-quality-cert-green-seal": {
    name: "Quality Cert Green Seal",
    description: "Green certification seal stamped beside a quality report to lock the pass result",
  },
  "stickers:st15-repurchase-wish-star": {
    name: "Repurchase Wish Star",
    description: "Star marking a repurchase wish so a returning buyer recommendation feels warm",
  },
  "stickers:st15-tested-recommend-red-mark": {
    name: "Tested Recommend Red Mark",
    description: "Red mark pinned beside the winning item in a multi-product test conclusion",
  },
  "stickers:st15-unbox-gift-box-sticker": {
    name: "Unbox Gift Box Sticker",
    description: "Gift box sticker that adds a festive beat to the unboxing shot",
  },
  "stickers:st15-upgraded-new-version-corner": {
    name: "Upgraded New Version Corner",
    description: "Corner marker that separates the new version from the old one in the same frame",
  },
  "stickers:st16-career-ladder-mark": {
    name: "Career Ladder Arrow",
    description: "Stepped arrow pointing up the promotion path",
  },
  "stickers:st16-checkin-full-badge": {
    name: "Check-In Full Badge",
    description: "Medal ring for a perfect daily check-in",
  },
  "stickers:st16-cognition-break-bolt": {
    name: "Cognition Break Bolt",
    description: "Bolt arrow cutting through an old belief ring",
  },
  "stickers:st16-interview-pass-stamp": {
    name: "Interview Pass Stamp",
    description: "Stamp sealing the offer with a pass mark",
  },
  "stickers:st16-keypoint-red-star": {
    name: "Key Point Red Star",
    description: "Red ring starring the point that always appears",
  },
  "stickers:st16-knowledge-pouch-label": {
    name: "Knowledge Pouch Label",
    description: "Label tagging a small knowledge card",
  },
  "stickers:st16-mindmap-node-mark": {
    name: "Mind Map Node Mark",
    description: "Ring circling the core node of a mind map",
  },
  "stickers:st16-notebook-clip-mark": {
    name: "Notebook Clip Frame",
    description: "Frame like a paper clip holding a key page",
  },
  "stickers:st16-recite-highlight-tab": {
    name: "Recite Highlight Tab",
    description: "Fluorescent tab pinned over a passage to memorize",
  },
  "stickers:st16-review-check-badge": {
    name: "Review Check Badge",
    description: "Check badge for finished review items",
  },
  "stickers:st16-timer-tomato-sticker": {
    name: "Focus Timer Ring",
    description: "Ring marking the dial of a focus timer",
  },
  "stickers:st16-wrongbook-sticky": {
    name: "Wrong Book Sticky",
    description: "Corner sticker marking a page in the error notebook",
  },
  "stickers:st2-bracket-callout": {
    name: "Bracket Callout",
    description: "Square brackets framing an annotation area",
  },
  "stickers:st2-check-seal": {
    name: "Check Seal",
    description: "Check-mark certification seal stamp",
  },
  "stickers:st2-corner-focus": {
    name: "Corner Focus",
    description: "Four corner strokes focusing on a target",
  },
  "stickers:st2-curved-arrow": {
    name: "Curved Arrow",
    description: "Curved arrow pointing at key evidence",
  },
  "stickers:st2-double-ring": {
    name: "Double Ring",
    description: "Double circles emphasizing the core",
  },
  "stickers:st2-pin-badge": {
    name: "Pin Badge",
    description: "Pushpin-style badge pinning a location",
  },
  "stickers:st2-red-stamp-box": {
    name: "Red Stamp Box",
    description: "Red stamp-style frame boxing a region",
  },
  "stickers:st2-spark-burst": {
    name: "Spark Burst",
    description: "Radiating sparks emphasizing the center",
  },
  "stickers:st2-underline-swoosh": {
    name: "Underline Swoosh",
    description: "Hand-drawn underline sweeping over emphasis",
  },
  "stickers:st2-warning-triangle": {
    name: "Warning Triangle",
    description: "Warning frame marking a risk zone",
  },
  "stickers:st4-dir-down": {
    name: "Arrow Down",
    description: "Downward arrow marking a decline or lower slot",
  },
  "stickers:st4-dir-up": {
    name: "Arrow Up",
    description: "Upward arrow marking a rise or higher slot",
  },
  "stickers:st4-emo-spotlight": {
    name: "Emotion Spotlight",
    description: "Circle spotlighting an emotional keyword",
  },
  "stickers:st4-emo-surprise": {
    name: "Surprise Mark",
    description: "Exclamation badge stressing a surprise",
  },
  "stickers:st4-hand-arrow": {
    name: "Hand Arrow",
    description: "Hand-drawn arrow pointing at on-screen proof",
  },
  "stickers:st4-hand-circle": {
    name: "Hand Circle",
    description: "Hand-drawn circle around the key area",
  },
  "stickers:st4-hand-scribble": {
    name: "Hand Scribble",
    description: "Scribbled corner lines framing a detail",
  },
  "stickers:st4-note-bracket": {
    name: "Note Bracket",
    description: "Annotation brackets framing key information",
  },
  "stickers:st4-note-highlight": {
    name: "Note Highlight",
    description: "Annotation-style ring stressing a detail",
  },
  "stickers:st4-note-pointer": {
    name: "Note Pointer",
    description: "Annotation arrow calling out the point",
  },
  "stickers:st4-stamp-seal": {
    name: "Round Seal",
    description: "Round seal frame driving a conclusion home",
  },
  "stickers:st4-stamp-verified": {
    name: "Verified Stamp",
    description: "Verification stamp ringing trusted information",
  },
  "stickers:st5-bookmark-pin": {
    name: "Bookmark Pin",
    description: "Angled arrow marking a save-worthy moment",
  },
  "stickers:st5-bulb-hint": {
    name: "Idea Hint",
    description: "Corner marker sparking a new idea",
  },
  "stickers:st5-calendar-node": {
    name: "Calendar Node",
    description: "Diamond marker circling a key date",
  },
  "stickers:st5-coordinate-pin": {
    name: "Coordinate Pin",
    description: "Arrow pointing at an exact spot on screen",
  },
  "stickers:st5-gavel-seal": {
    name: "Gavel Seal",
    description: "Ring stamping a legal ruling or ban",
  },
  "stickers:st5-loupe-ring": {
    name: "Loupe Ring",
    description: "Ring circling a detail that needs checking",
  },
  "stickers:st5-money-tag": {
    name: "Money Tag",
    description: "Corner brackets framing an amount or return",
  },
  "stickers:st5-official-mark": {
    name: "Official Mark",
    description: "Ring mark stressing an authoritative source",
  },
  "stickers:st5-progress-badge": {
    name: "Progress Badge",
    description: "Ring gauge marking completion",
  },
  "stickers:st5-quote-bracket": {
    name: "Quote Bracket",
    description: "Corner brackets framing a quoted line",
  },
  "stickers:st5-red-flag": {
    name: "Red Flag",
    description: "Heavy corner mark for a hard stop or risk",
  },
  "stickers:st5-trophy-badge": {
    name: "Trophy Badge",
    description: "Ring medal marking an achievement",
  },
  "stickers:st6-comment-bubble-mark": {
    name: "Comment Bubble",
    description: "Bubble badge mimicking a barrage comment",
  },
  "stickers:st6-emotion-burst-ring": {
    name: "Emotion Burst Ring",
    description: "Bursting ring around a reaction",
  },
  "stickers:st6-follow-arrow-guide": {
    name: "Follow Arrow",
    description: "Arrow pointing at the follow entry",
  },
  "stickers:st6-hand-arrow-turn": {
    name: "Turn Arrow",
    description: "Hand-drawn arrow marking a twist",
  },
  "stickers:st6-hand-double-circle": {
    name: "Double Hand Ring",
    description: "Two hand-drawn rings stacking emphasis",
  },
  "stickers:st6-hand-underline-mark": {
    name: "Hand Underline",
    description: "Hand-drawn underline pressing the key word",
  },
  "stickers:st6-keyword-box": {
    name: "Keyword Box",
    description: "Box framing a keyword or figure",
  },
  "stickers:st6-like-heart-ring": {
    name: "Like Heart Ring",
    description: "Heart ring prompting a like",
  },
  "stickers:st6-price-tag-corner": {
    name: "Price Corner Tag",
    description: "Corner tag locking price and discount",
  },
  "stickers:st6-tap-hint-ring": {
    name: "Tap Hint Ring",
    description: "Ring hinting at a tappable control",
  },
  "stickers:st6-timestamp-corner": {
    name: "Timestamp Corner",
    description: "Corner brackets marking time and progress",
  },
  "stickers:st6-warning-frame": {
    name: "Warning Frame",
    description: "Warning frame enclosing risk information",
  },
  "stickers:st7-bookmark-corner-mark": {
    name: "Bookmark Corner Mark",
    description: "Corner mark reminding viewers to save the clip for later",
  },
  "stickers:st7-danmaku-shield-tag": {
    name: "Barrage Shield Tag",
    description: "Barrage tag shielding key visuals from snark and noise",
  },
  "stickers:st7-desk-slam-exclamation": {
    name: "Table Slam Exclamation",
    description: "Exclamation mark paired with a desk slam for shock",
  },
  "stickers:st7-hand-red-circle-note": {
    name: "Hand Red Circle Note",
    description: "Hand-drawn red circle annotating screenshot evidence",
  },
  "stickers:st7-hot-comment-frame": {
    name: "Hot Comment Frame",
    description: "Frame a top comment to amplify a viewer resonance moment",
  },
  "stickers:st7-hot-search-top-badge": {
    name: "Top Search Badge",
    description: "Badge marking the trending top spot with viral energy",
  },
  "stickers:st7-like-burst-sticker": {
    name: "Like Burst Sticker",
    description: "Sticker lighting up the like moment to spark interaction",
  },
  "stickers:st7-pitfall-mine-warning-sign": {
    name: "Pitfall Warning Sign",
    description: "Warning sign marking a danger zone to keep viewers safe from traps",
  },
  "stickers:st7-soul-question-bubble": {
    name: "Soul Question Bubble",
    description: "Bubble sticker posing a piercing question straight to the heart",
  },
  "stickers:st7-torn-paper-note-strip": {
    name: "Torn Paper Note Strip",
    description: "Torn paper note strip for a casual emotional quote",
  },
  "stickers:st7-twist-double-arrow": {
    name: "Twist Double Arrow",
    description: "Double-headed arrow signaling the switch before and after a twist",
  },
  "stickers:st7-viral-flame-mark": {
    name: "Viral Flame Mark",
    description: "Flame marker carrying the heat and momentum of a hit",
  },
  "stickers:st8-bookmark-ribbon-tag": {
    name: "Bookmark Ribbon Tag",
    description: "Hanging ribbon marker for books and reading notes",
  },
  "stickers:st8-citation-corner-mark": {
    name: "Citation Corner Mark",
    description: "Corner citation mark flagging a reference source",
  },
  "stickers:st8-clipping-fold-corner": {
    name: "Clipping Fold Corner",
    description: "Folded newspaper clipping corner framing a quote",
  },
  "stickers:st8-columnist-seal-stamp": {
    name: "Columnist Seal Stamp",
    description: "Square signature stamp for a special columnist",
  },
  "stickers:st8-film-sprocket-corner": {
    name: "Film Sprocket Corner",
    description: "Sprocket style corner brackets for film framing",
  },
  "stickers:st8-gallery-number-plaque": {
    name: "Gallery Number Plaque",
    description: "Compact framed plaque showing a gallery work number",
  },
  "stickers:st8-masthead-editorial-badge": {
    name: "Masthead Editorial Badge",
    description: "Double-ring editorial badge for magazine picks",
  },
  "stickers:st8-minimal-crosshair-mark": {
    name: "Minimal Crosshair Mark",
    description: "Ultra thin crosshair corners centering on detail",
  },
  "stickers:st8-museum-exhibit-tag": {
    name: "Museum Exhibit Tag",
    description: "Hanging museum tag pointing to an exhibit",
  },
  "stickers:st8-red-blue-proof-mark": {
    name: "Red Blue Proof Mark",
    description: "Red and blue proofreading ring for copy edits",
  },
  "stickers:st8-timeline-node-badge": {
    name: "Timeline Node Badge",
    description: "Circular node badge pinned to a timeline point",
  },
  "stickers:st8-warm-paper-wax-seal": {
    name: "Warm Paper Wax Seal",
    description: "Round wax seal in warm paper tones marking a pick",
  },
  "stickers:st9-calculator-quick-corner": {
    name: "Quick Calc Corner Bracket",
    description: "Corner brackets framing a quick calculation",
  },
  "stickers:st9-contrast-red-green-badge": {
    name: "Contrast Red Green Badge",
    description: "Dual-color badge separating pros from cons",
  },
  "stickers:st9-disclaimer-mini-badge": {
    name: "Disclaimer Mini Badge",
    description: "Small badge reminding viewers to read the full disclaimer",
  },
  "stickers:st9-follow-subscribe-capsule": {
    name: "Follow Subscribe Capsule",
    description: "Capsule badge guiding follow and subscribe taps",
  },
  "stickers:st9-formula-magnifier": {
    name: "Core Formula Magnifier",
    description: "Magnifier ring framing the core formula on screen",
  },
  "stickers:st9-hardcore-certified-seal": {
    name: "Hardcore Certified Seal",
    description: "Round seal certifying hardcore practical knowledge",
  },
  "stickers:st9-must-see-highlighter-tag": {
    name: "Must See Highlighter Tag",
    description: "Highlighter tag marking must-see key points",
  },
  "stickers:st9-resource-claim-guide": {
    name: "Resource Claim Guide Arrow",
    description: "Arrow guiding viewers to claim bonus resources",
  },
  "stickers:st9-risk-warning-triangle": {
    name: "Risk Warning Triangle",
    description: "Angular mark calling out risk warnings",
  },
  "stickers:st9-series-episode-number": {
    name: "Series Episode Number Flag",
    description: "Flag marker for the episode number in a series",
  },
  "stickers:st9-table-check-cross-stamp": {
    name: "Table Check Cross Stamp",
    description: "Frame stamp marking check and cross items in a table",
  },
  "stickers:st9-three-step-circles": {
    name: "Three Step Circle Mark",
    description: "Circled markers numbering three sequential steps",
  },
  "stickers:swoop-arrow": {
    name: "Swoop Arrow",
    description: "Curved arrow guiding attention toward upper-right proof",
  },
  "effects:agent-join-trace": {
    name: "Agent Fork and Join",
    description: "Follow parallel tasks and unlock delivery only after every task succeeds.",
  },
  "effects:alert-stamp-slam": {
    name: "Alert Stamp Slam",
    description: "A red alert stamp slams down with impact and holds.",
  },
  "effects:analogy-columns": {
    name: "Analogy Columns",
    description: "Reveal concepts paired with everyday metaphors and risk labels.",
  },
  "effects:area-range-highlight": {
    name: "Area Range Highlight",
    description: "An area chart draws a band and dims everything outside a highlighted interval.",
  },
  "effects:article-highlight": {
    name: "Article Highlight",
    description: "Staggered article lines settle before a marker sweep underlines the target sentence.",
  },
  "effects:audio-waveform-bar": {
    name: "Audio Waveform Bar",
    description: "Loop a synthetic equalizer beneath the active speaker while tracking overall playback.",
  },
  "effects:badge-count-bump": {
    name: "Badge Count Bump",
    description: "A notification badge bumps its count with an elastic pop.",
  },
  "effects:bar-compare-chart": {
    name: "Bar Compare Chart",
    description: "Staggered columns rise against a dashed grid with moving value labels.",
  },
  "effects:bilingual-subtitle-bar": {
    name: "Bilingual Subtitle Bar",
    description: "Follow Chinese phrases with a moving highlight above a fixed English translation and optional speaker badge.",
  },
  "effects:blur-whip-transition": {
    name: "Blur Whip Transition",
    description: "The scene whips sideways through directional motion blur and settles on the next.",
  },
  "effects:breadcrumb-trail": {
    name: "Breadcrumb Trail",
    description: "Path crumbs reveal left to right with separators, ending on a highlighted current step.",
  },
  "effects:browser-address-load": {
    name: "Browser Address Loading",
    description: "Types a URL into a browser address bar and completes the load.",
  },
  "effects:browser-focus-window": {
    name: "Browser Focus Window",
    description: "Point to a page control while keeping the address bar visible.",
  },
  "effects:budget-score-frontier": {
    name: "Budget Score Frontier",
    description: "Identify all top scores within a price ceiling.",
  },
  "effects:butterfly-divergence": {
    name: "Butterfly Divergence",
    description: "Positive and negative bars grow in opposite directions from a central axis.",
  },
  "effects:cause-chain-vertical": {
    name: "Cause Chain Vertical",
    description: "A vertical causal chain links causes to effects with downward arrows.",
  },
  "effects:chapter-agenda-rail": {
    name: "Chapter Agenda Rail",
    description: "Track one active chapter on a numbered outline beside the presenter.",
  },
  "effects:chapter-nav": {
    name: "Chapter Nav",
    description: "Section tabs settle in a row, then a sliding underline marks the active chapter.",
  },
  "effects:chapter-progress-bar": {
    name: "Chapter Progress Bar",
    description: "An edge HUD fills equal chapter tracks continuously and marks the active label.",
  },
  "effects:chat-bubble-burst": {
    name: "Chat Bubble Burst",
    description: "Chat bubbles pop in from alternating sides like a conversation.",
  },
  "effects:checklist-reveal": {
    name: "Checklist Reveal",
    description: "Stacked cards settle in sequence before success checks draw down the list.",
  },
  "effects:clause-spotlight-loupe": {
    name: "Clause Spotlight Loupe",
    description: "A contract clause is framed in red and inspected under a magnifying glass.",
  },
  "effects:code-diff-spotlight": {
    name: "Code Diff Spotlight",
    description: "Sweep a focus bar from a removed line to its replacement in a numbered editor.",
  },
  "effects:color-block-wipe": {
    name: "Color Block Wipe",
    description: "Staggered palette strips cover the outgoing shot and uncover the incoming one.",
  },
  "effects:corner-note-flag": {
    name: "Corner Note Flag",
    description: "A folded corner annotation with a leader line points to a margin note.",
  },
  "effects:cursor-drag-click": {
    name: "Cursor Drag Click",
    description: "A cursor glides to a target and clicks with a ripple.",
  },
  "effects:cycle-loop": {
    name: "Cycle Loop",
    description: "Stages sit around a ring and light up in sequence to show a repeating loop.",
  },
  "effects:danmaku-dash": {
    name: "Danmaku Dash",
    description: "A bullet comment pill slides horizontally across a chosen lane.",
  },
  "effects:device-anchor-handoff": {
    name: "Cross-device Anchor Match",
    description: "Carry one project between phone and browser through a centered match cut.",
  },
  "effects:diagonal-ribbon-wipe": {
    name: "Diagonal Ribbon Wipe",
    description: "Hide a scene cut beneath three moving diagonal bands.",
  },
  "effects:donut-composition-ring": {
    name: "Donut Composition Ring",
    description: "A multi-segment donut ring reveals each proportion with a center total and legend.",
  },
  "effects:donut-metric-ring": {
    name: "Donut Metric Ring",
    description: "A calibrated ring fills clockwise with a synchronized percentage and two-part legend.",
  },
  "effects:dual-color-swipe": {
    name: "Dual Color Swipe",
    description: "Two highlighter colors sweep across a paragraph sentence by sentence.",
  },
  "effects:film-flash-cut": {
    name: "Film Flash Cut",
    description: "Cut through a 35 mm film gate at the peak of a single light leak.",
  },
  "effects:five-node-timeline": {
    name: "Five Node Timeline",
    description: "Five circular nodes connect along a horizontal spine, lighting one at a time.",
  },
  "effects:foreground-pass": {
    name: "Foreground Pass",
    description: "A tilted foreground panel conceals a source cut over gently drifting scenery.",
  },
  "effects:funnel-dropoff-bars": {
    name: "Funnel Dropoff Bars",
    description: "Compare stage losses with overall conversion.",
  },
  "effects:fx10-age-profile-columns": {
    name: "Age Profile Columns",
    description: "Grow five audience age columns in turn and spotlight the largest share.",
  },
  "effects:fx10-blinds-louver-wipe": {
    name: "Blinds Louver Wipe",
    description: "Close staggered louver slats over the frame, then open them onto the next scene.",
  },
  "effects:fx10-camera-shutter-flash": {
    name: "Camera Shutter Flash",
    description: "Close rotating aperture blades into a bright shutter flash before the next scene opens.",
  },
  "effects:fx10-danmaku-waterfall": {
    name: "Danmaku Waterfall",
    description: "Stream stacked comment pills across staggered lanes in a lively waterfall.",
  },
  "effects:fx10-goodlist-check-card": {
    name: "Good List Check Card",
    description: "Slide checklist rows in one by one, draw each check mark and fill the completion bar.",
  },
  "effects:fx10-livestream-heat-badge": {
    name: "Livestream Heat Badge",
    description: "Blink a signal ring around the live badge while the heat number climbs with flame bars.",
  },
  "effects:fx10-magazine-curl-page": {
    name: "Magazine Curl Page",
    description: "Curl the magazine page from its bottom-right corner and reveal the next spread beneath.",
  },
  "effects:fx10-map-checkin-route": {
    name: "Map Check-in Route",
    description: "Draw a dashed check-in route across a simplified map and pop a badge at every stop.",
  },
  "effects:fx10-moments-like-flow": {
    name: "Moments Like Flow",
    description: "Settle a feed card in place, then drop like hearts and comment bubbles down its right side.",
  },
  "effects:fx10-phone-swipe-up": {
    name: "Phone Swipe Up",
    description: "Swipe the current phone screen upward and bring the next screen in from the bottom.",
  },
  "effects:fx10-phone-top-notification": {
    name: "Phone Top Notification",
    description: "Slide a phone status bar down and drop an app notification banner into place.",
  },
  "effects:fx10-price-anchor-strike": {
    name: "Price Anchor Strike",
    description: "Strike the anchor price through, then drop the deal price and pop a saving badge.",
  },
  "effects:fx10-radar-capability-hex": {
    name: "Radar Capability Hex",
    description: "Plot six capability scores on a hexagonal radar web and expand the filled polygon with vertex callouts.",
  },
  "effects:fx10-rating-distribution-bars": {
    name: "Rating Distribution Bars",
    description: "Unroll five star-level bars, label each share and settle an average rating stamp.",
  },
  "effects:fx10-rednote-gallery-card": {
    name: "Rednote Gallery Card",
    description: "Pop a rounded gallery card in with a cover block, then reveal title, caption and like count.",
  },
  "effects:fx10-retention-funnel-decay": {
    name: "Retention Funnel Decay",
    description: "Stack four retention stages into a narrowing funnel, marking each drop and the decay curve.",
  },
  "effects:fx10-sales-growth-curve": {
    name: "Sales Growth Curve",
    description: "Draw a rising sales curve period by period and pin the peak with a summit tag.",
  },
  "effects:fx10-shortvideo-pinned-comment": {
    name: "Short Video Pinned Comment",
    description: "Pin a comment card to the bottom of a short video and wake its avatar, likes and reply dots.",
  },
  "effects:fx10-spec-compare-card": {
    name: "Spec Compare Card",
    description: "Line up two products row by row, highlight the stronger value and strike a verdict divider.",
  },
  "effects:fx10-store-rating-stars": {
    name: "Store Rating Stars",
    description: "Pop a store rating plate, light five stars in sequence and count the review total.",
  },
  "effects:fx10-trending-hot-list": {
    name: "Trending Hot List",
    description: "Stack ranked trending rows, then pulse their heat bars and bump the rising arrows.",
  },
  "effects:fx10-unboxing-feature-tags": {
    name: "Unboxing Feature Tags",
    description: "Open a product box and float its selling-point tags out on connector dots.",
  },
  "effects:fx10-value-quadrant-scatter": {
    name: "Value Quadrant Scatter",
    description: "Place product dots across a value quadrant and ring the best pick.",
  },
  "effects:fx10-voice-to-text-bubble": {
    name: "Voice to Text Bubble",
    description: "Pulse a microphone waveform, type the speech into a bubble and tag the recognition confidence.",
  },
  "effects:fx11-allocation-ring-matrix": {
    name: "Allocation Ring Matrix",
    description: "A segmented ring pairs with a legend matrix of share bars.",
  },
  "effects:fx11-authority-citation-bar": {
    name: "Authority Citation Bar",
    description: "A bottom bar pairs a claim with a sealed source and date.",
  },
  "effects:fx11-blackboard-proof": {
    name: "Blackboard Proof Card",
    description: "Chalk lines build a derivation step by step on a dark board.",
  },
  "effects:fx11-book-excerpt-page": {
    name: "Book Excerpt Page",
    description: "An open book spread reveals a key quote with its source line.",
  },
  "effects:fx11-business-flywheel": {
    name: "Business Flywheel Loop",
    description: "Four linked stages spin a flywheel with a traveling highlight.",
  },
  "effects:fx11-classified-dossier": {
    name: "Classified Dossier Reveal",
    description: "A manila dossier opens, stamps itself classified and uncovers redacted lines.",
  },
  "effects:fx11-debate-versus-card": {
    name: "Debate Versus Card",
    description: "Two opposing argument columns face off around a versus medallion.",
  },
  "effects:fx11-earnings-line-scan": {
    name: "Earnings Line Highlighter",
    description: "A highlighter band sweeps a report table and locks onto one key row.",
  },
  "effects:fx11-film-burn-cut": {
    name: "Film Burn Cut",
    description: "A scorched film gate burns through the frame and cuts to the next scene.",
  },
  "effects:fx11-front-page-zoom": {
    name: "Front Page Zoom",
    description: "A newspaper front page zooms a magnifier onto its lead headline.",
  },
  "effects:fx11-fx-band-envelope": {
    name: "FX Volatility Band",
    description: "Upper and lower bounds wrap a currency pair in a soft volatility band.",
  },
  "effects:fx11-geo-ripple-pin": {
    name: "Geo Ripple Pin",
    description: "A coordinate pin drops onto a map plate and sends out ripple rings.",
  },
  "effects:fx11-global-capital-flow": {
    name: "Global Capital Flow Map",
    description: "Capital ribbons arc between region nodes with traveling pulses.",
  },
  "effects:fx11-grid-zoom-focus": {
    name: "Grid Zoom Focus",
    description: "A technical grid stretches and punches through a focus cell.",
  },
  "effects:fx11-history-river-timeline": {
    name: "History River Timeline",
    description: "A winding river carries milestone pins and their event cards.",
  },
  "effects:fx11-ink-wash-dissolve": {
    name: "Ink Wash Dissolve",
    description: "Ink blooms bleed across paper and dissolve into the next scene.",
  },
  "effects:fx11-macro-cycle-wave": {
    name: "Macro Cycle Wave Chart",
    description: "A macro cycle wave rolls across four phases while a marker reads the current stage.",
  },
  "effects:fx11-milestone-flag-card": {
    name: "Milestone Flag Card",
    description: "Ascending steps carry flags for each milestone and its note.",
  },
  "effects:fx11-news-page-turn": {
    name: "News Page Turn",
    description: "A yellowed newspaper page peels over to reveal the next scene.",
  },
  "effects:fx11-profile-name-card": {
    name: "Profile Name Card",
    description: "A portrait frame and credential list introduce a person on a name card.",
  },
  "effects:fx11-purchasing-power-bars": {
    name: "Purchasing Power Bars",
    description: "Paired bars contrast buying power between two periods row by row.",
  },
  "effects:fx11-rate-scissors-spread": {
    name: "Rate Scissors Spread",
    description: "Two rate lines pivot apart like scissors to expose the widening spread.",
  },
  "effects:fx11-supply-chain-breakdown": {
    name: "Supply Chain Breakdown",
    description: "Upstream, midstream and downstream tiers stack into an exploded chain.",
  },
  "effects:fx11-supply-demand-cross": {
    name: "Supply Demand Cross",
    description: "Demand and supply lines meet at a highlighted equilibrium point.",
  },
  "effects:fx12-agent-collaboration-graph": {
    name: "Agent Collaboration Graph",
    description: "Agents orbit a shared task while a pulse hands work around the ring.",
  },
  "effects:fx12-aperture-zoom-depth": {
    name: "Aperture Zoom Depth",
    description: "A bladed aperture closes then opens and pulls focus from soft to sharp on the next shot.",
  },
  "effects:fx12-benchmark-score-bars": {
    name: "Model Benchmark Score Bars",
    description: "Score columns rise side by side, crown the leader, and print each value above the bar.",
  },
  "effects:fx12-book-toc-locator": {
    name: "Book Table Locator",
    description: "Chapter rows stack along a vertical spine while a bookmark slides to the active chapter and its page.",
  },
  "effects:fx12-card-shuffle-flip": {
    name: "Card Shuffle Flip",
    description: "Stacked cards flip and shuffle in sequence, and the last flip reveals the next shot.",
  },
  "effects:fx12-classic-quote-card": {
    name: "Classic Quote Card",
    description: "A quote card floats up, reveals the line word by word, and seals itself with a stamp.",
  },
  "effects:fx12-code-diff-compare-card": {
    name: "Code Diff Compare Card",
    description: "Removed and added lines pair up in one card, each row lighting up with a change counter.",
  },
  "effects:fx12-command-line-output-box": {
    name: "Command Line Output Box",
    description: "A terminal box types the command, prints output lines in order, and stamps a completion mark.",
  },
  "effects:fx12-context-window-meter": {
    name: "Context Window Meter",
    description: "A capacity gauge fills to the current usage and tints the overflow past the threshold.",
  },
  "effects:fx12-cost-latency-scatter": {
    name: "Cost And Latency Scatter",
    description: "Each option lands as a dot on latency and cost axes while the best zone is framed.",
  },
  "effects:fx12-digital-scanline-wipe": {
    name: "Digital Scanline Wipe",
    description: "Stacked scanlines sweep down the frame and reveal the next shot band by band.",
  },
  "effects:fx12-duo-interview-nameplate": {
    name: "Duo Interview Nameplates",
    description: "Split panels each lift a nameplate from the outer edge while a center divider holds the frame.",
  },
  "effects:fx12-input-output-compare-flow": {
    name: "Input Output Compare Flow",
    description: "Input rows flow through a center processor into matched output rows with lights following each arrow.",
  },
  "effects:fx12-knowledge-graph-pulse": {
    name: "Knowledge Graph Pulse",
    description: "A hub concept rings its related ideas while pulses travel along the edges and light each node.",
  },
  "effects:fx12-page-focus-highlight": {
    name: "Page Focus Highlight",
    description: "Corner brackets close in on the key region, dim the rest of the page, and float a short note.",
  },
  "effects:fx12-podcast-wave-caption": {
    name: "Podcast Wave Caption",
    description: "A lower-third caption bar carries looping wave bars on both sides and the current spoken line in the middle.",
  },
  "effects:fx12-practice-steps-checklist": {
    name: "Practice Steps Checklist",
    description: "Practice steps tick off one by one while a progress ring on the right tracks completion.",
  },
  "effects:fx12-reasoning-fold-card": {
    name: "Reasoning Fold Card",
    description: "Thinking steps type in one by one, then fold upward and leave only the conclusion in front.",
  },
  "effects:fx12-shortcut-keys-float": {
    name: "Shortcut Keys Float",
    description: "A floating cluster of keycaps lifts in from the corner and presses in sequence with an action hint.",
  },
  "effects:fx12-skill-tree-unfold": {
    name: "Skill Tree Unfold",
    description: "A root skill branches into sub skills that unfold their own key points one level at a time.",
  },
  "effects:fx12-terminal-clear-flash": {
    name: "Terminal Clear Flash",
    description: "A terminal prints a clear command, the frame flashes, then the next shot appears.",
  },
  "effects:fx12-time-saving-float": {
    name: "Time Saving Float",
    description: "Two floating bars compare hands-on time with automated time and float the saved hours between them.",
  },
  "effects:fx12-tool-ecosystem-matrix": {
    name: "Tool Ecosystem Matrix",
    description: "Tools land on a capability grid, group into rows, and light up tile by tile.",
  },
  "effects:fx12-workflow-pipeline-status": {
    name: "Workflow Pipeline Status",
    description: "Pipeline stages color-code their status while a progress rail advances to the active step.",
  },
  "effects:fx13-bottom-ticker-marquee": {
    name: "Bottom Ticker Marquee",
    description: "Run a slim bottom bar whose messages keep scrolling sideways on a seamless loop.",
  },
  "effects:fx13-breathing-quote-frame": {
    name: "Breathing Quote Frame",
    description: "Hold a centered quotation inside a frame that breathes slowly in and out.",
  },
  "effects:fx13-chapter-numeral-poster": {
    name: "Chapter Numeral Poster",
    description: "Raise an oversized outlined numeral behind a chapter label like a printed poster.",
  },
  "effects:fx13-cinemascope-title-bar": {
    name: "Cinematic Letterbox Title",
    description: "Slide letterbox bars in from above and below and settle a widescreen title between them.",
  },
  "effects:fx13-corner-watermark-plate": {
    name: "Corner Identity Plate",
    description: "Tuck a small identity plate into the lower corner with an avatar initial and a role line.",
  },
  "effects:fx13-countdown-pulse-opener": {
    name: "Countdown Pulse Opener",
    description: "Pulse a countdown ring once per beat before the opening label lands.",
  },
  "effects:fx13-curtain-double-open": {
    name: "Curtain Double Open",
    description: "Close two folded curtains over the shot, then pull them apart to reveal the next one.",
  },
  "effects:fx13-diamond-radial-mask": {
    name: "Diamond Radial Mask",
    description: "Grow a radial field of diamonds from one point until they cut the next shot in.",
  },
  "effects:fx13-direction-blur-whip": {
    name: "Directional Blur Whip",
    description: "Whip both shots past the frame in one direction with a motion blur ramp at the peak.",
  },
  "effects:fx13-dual-metric-balance": {
    name: "Dual Metric Balance Scale",
    description: "Tilt a balance beam by the gap between two metrics and hang each value in a pan.",
  },
  "effects:fx13-elastic-tracking-headline": {
    name: "Elastic Tracking Headline",
    description: "Open the letter spacing with an elastic overshoot so the headline stretches into place.",
  },
  "effects:fx13-filmstrip-vertical-roll": {
    name: "Filmstrip Vertical Roll",
    description: "Roll a perforated film strip upward to swap the outgoing frame for the next one.",
  },
  "effects:fx13-glitch-split-title": {
    name: "Glitch Split Title",
    description: "Slice the headline into bands and offset them in a deterministic glitch burst that settles clean.",
  },
  "effects:fx13-goal-thermometer": {
    name: "Goal Thermometer",
    description: "Fill a thermometer up to the achieved level and mark the goal line on the scale.",
  },
  "effects:fx13-highlighter-streak": {
    name: "Highlighter Streak",
    description: "Sweep a translucent marker stroke behind the key phrase one line at a time.",
  },
  "effects:fx13-keyword-carousel-flip": {
    name: "Keyword Carousel Flip",
    description: "Flip three keywords through a slim band one after another on a continuous loop.",
  },
  "effects:fx13-live-pulse-line": {
    name: "Live Pulse Waveform",
    description: "Trace a repeating pulse waveform with a sweeping playhead and a live dot.",
  },
  "effects:fx13-minimal-ring-progress": {
    name: "Minimal Ring Progress",
    description: "Draw a slim ring up to a percentage and count the number inside it.",
  },
  "effects:fx13-neon-tube-flicker-title": {
    name: "Neon Tube Flicker Title",
    description: "Light a hollow neon headline that flickers on, buzzes, and settles into a steady glow.",
  },
  "effects:fx13-offset-dual-line-title": {
    name: "Offset Dual Line Title",
    description: "Slide two headline lines in from opposite sides and lock them off-center with a color block.",
  },
  "effects:fx13-pixel-grid-dissolve": {
    name: "Pixel Grid Dissolve",
    description: "Switch the frame cell by cell in a scattered dissolve until the next shot is whole.",
  },
  "effects:fx13-seal-slam-subtitle": {
    name: "Seal Slam Subtitle",
    description: "Drop a stamped seal onto the frame with an impact ring, then slide the byline in beneath it.",
  },
  "effects:fx13-spotlight-iris-close": {
    name: "Spotlight Iris Pull",
    description: "Pull a spotlight iris open from one point and let its beam hand off to the next shot.",
  },
  "effects:fx13-subscribe-cta-card": {
    name: "Subscribe Call To Action Card",
    description: "Land an end card with a bell badge, a pulsing halo and a clear subscribe prompt.",
  },
  "effects:fx6-before-after-slider": {
    name: "Before After Slider",
    description: "Wipe between muted before and vivid after states with a draggable slider handle.",
  },
  "effects:fx6-blinds-flip-wipe": {
    name: "Blinds Flip Wipe",
    description: "Close horizontal venetian slats one by one then flip them open on the new scene.",
  },
  "effects:fx6-clock-sweep-wipe": {
    name: "Clock Sweep Wipe",
    description: "Sweep a clock hand around a radial dial to wipe the scene with a growing wedge.",
  },
  "effects:fx6-color-block-slice": {
    name: "Color Block Slice",
    description: "Drive staggered slanted color blocks across the frame to slice from one scene to the next.",
  },
  "effects:fx6-depth-focus-frame": {
    name: "Depth of Field Focus Frame",
    description: "Pull focus from a blurred backdrop onto a sharp bracket frame with depth ticks.",
  },
  "effects:fx6-dynamic-pointer-arc": {
    name: "Dynamic Pointer Arc",
    description: "Draw a curved arrow from a speaker anchor to a pulsing target card.",
  },
  "effects:fx6-film-burn-flash": {
    name: "Film Burn Flash",
    description: "Bloom a warm film burn from the corner and cut through a bright flash at the peak.",
  },
  "effects:fx6-freeze-frame-badge": {
    name: "Freeze Frame Badge",
    description: "Snap a cinematic freeze frame with crop marks, flash and a stamped key moment badge.",
  },
  "effects:fx6-hand-circle-sweep": {
    name: "Hand-drawn Circle Sweep",
    description: "Draw a rough hand-drawn red circle around a key figure with a moving pen nib.",
  },
  "effects:fx6-laser-row-scan": {
    name: "Laser Row Scan",
    description: "Sweep a laser line down a data table and lock the active row in highlight.",
  },
  "effects:fx6-loupe-track-zoom": {
    name: "Loupe Track Zoom",
    description: "Track a handheld magnifier across a document and enlarge the detail beneath it.",
  },
  "effects:fx6-magazine-page-turn": {
    name: "Magazine Page Turn",
    description: "Turn a glossy magazine page around the spine to reveal the next spread.",
  },
  "effects:fx6-marker-double-swipe": {
    name: "Double Marker Swipe",
    description: "Swipe two overlapping highlighter strokes across a phrase with a marker tip.",
  },
  "effects:fx6-newspaper-backdrop": {
    name: "Vintage Newspaper Backdrop",
    description: "Lay out a vintage newspaper spread with masthead rules, columns and halftone photo.",
  },
  "effects:fx6-paper-tear-wipe": {
    name: "Paper Tear Wipe",
    description: "Sweep a rough-edged torn paper sheet across the frame to reveal the next scene.",
  },
  "effects:fx6-pip-editorial-card": {
    name: "Editorial Square Picture-in-Picture",
    description: "Drop a tilted square speaker card with a hard offset shadow onto an editorial layout.",
  },
  "effects:fx6-pip-speaker-circle": {
    name: "Circular Speaker Picture-in-Picture",
    description: "Float a circular speaker window over the main slide with a pulsing on-air ring.",
  },
  "effects:fx6-signal-glitch-cut": {
    name: "Signal Glitch Cut",
    description: "Tear the frame into shifted signal slices with scan noise and colored blocks at the cut.",
  },
  "effects:fx6-split-dual-frame": {
    name: "Split Dual Frame",
    description: "Slide two framed speakers into a balanced split with a center versus badge.",
  },
  "effects:fx6-spotlight-vignette": {
    name: "Spotlight Vignette",
    description: "Dim the stage with a vignette and open a breathing spotlight on the chosen point.",
  },
  "effects:fx6-terminal-scan-grid": {
    name: "Finance Terminal Scan Grid",
    description: "Scan a matrix of market tiles with a glowing beam that highlights each cell.",
  },
  "effects:fx6-three-column-grid": {
    name: "Three-Column Storyboard Grid",
    description: "Raise three magazine storyboard columns in sequence and spotlight one panel.",
  },
  "effects:fx6-warm-paper-grid": {
    name: "Warm Paper Coordinate Grid",
    description: "Unfold a warm paper sheet ruled with precision coordinate grid lines and a traveling marker.",
  },
  "effects:fx6-zoom-punch-cut": {
    name: "Zoom Punch Cut",
    description: "Punch into the outgoing shot and snap out of a beat flash on the incoming shot.",
  },
  "effects:fx7-asset-allocation-bar": {
    name: "Asset Allocation Bar",
    description: "A segmented allocation bar fills each asset class in order and prints its share.",
  },
  "effects:fx7-breakeven-horizon": {
    name: "Breakeven Horizon",
    description: "A horizontal timeline climbs to the breakeven point and flags where the outlay is recovered.",
  },
  "effects:fx7-cashflow-in-out": {
    name: "Cashflow In Out Streams",
    description: "Diverging bars chart monthly income above the axis and expenses below it with a running net label.",
  },
  "effects:fx7-chapter-progress-dots": {
    name: "Chapter Progress Dots",
    description: "A row of chapter dots fills as the clip advances and highlights the active label.",
  },
  "effects:fx7-checklist-progress-card": {
    name: "Checklist Progress Card",
    description: "A checklist card ticks each item in order and counts progress.",
  },
  "effects:fx7-compound-snowball": {
    name: "Compound Snowball Curve",
    description: "A growth curve compounds a starting amount year by year against an optional simple-interest baseline.",
  },
  "effects:fx7-countdown-reveal-box": {
    name: "Countdown Reveal Box",
    description: "A suspense box counts down and then reveals a result.",
  },
  "effects:fx7-definition-glossary-card": {
    name: "Definition Glossary Card",
    description: "A glossary card pairs a jargon term with a plain-language definition.",
  },
  "effects:fx7-dividend-guarantee-split": {
    name: "Dividend Guarantee Split",
    description: "An exploded two-layer bar separates the guaranteed portion from the non-guaranteed demonstration.",
  },
  "effects:fx7-fee-drag-compare": {
    name: "Fee Drag Compare",
    description: "Two growth curves separate a no-fee path from a fee-dragged path and shade the long-term cost.",
  },
  "effects:fx7-inflation-erosion": {
    name: "Inflation Erosion Compare",
    description: "Two bars contrast a nominal amount against its inflation-shrunk purchasing power after several years.",
  },
  "effects:fx7-irr-milestone-ladder": {
    name: "Internal Return Milestone Ladder",
    description: "An ascending ladder plots the accumulated value at key years and flags the doubling milestone.",
  },
  "effects:fx7-key-date-stamp-card": {
    name: "Key Date Stamp Card",
    description: "A postmark-style card stamps a key year with its event and a note.",
  },
  "effects:fx7-market-cycle-wave": {
    name: "Market Cycle Wave",
    description: "A wave is split into four economic phases and a marker drops on the current one.",
  },
  "effects:fx7-myth-vs-fact-card": {
    name: "Myth Fact Card",
    description: "A two-column card contrasts a myth with the corrected fact.",
  },
  "effects:fx7-policy-term-matrix": {
    name: "Policy Term Matrix",
    description: "A row matrix lists each policy dimension with its content and a rating badge.",
  },
  "effects:fx7-quote-portrait-strip": {
    name: "Quote Portrait Strip",
    description: "A long quote strip presents a famous line with its author and role.",
  },
  "effects:fx7-risk-reward-meter": {
    name: "Risk Reward Meter",
    description: "Two horizontal gauges place risk and expected return on the same scale.",
  },
  "effects:fx7-social-metric-counter": {
    name: "Social Metric Counter",
    description: "A metric card counts a number up with a label and a unit suffix.",
  },
  "effects:fx7-source-citation-bar": {
    name: "Source Citation Bar",
    description: "A bottom bar shows a data quote with its source and date.",
  },
  "effects:fx7-speaker-lower-third": {
    name: "Speaker Lower Third",
    description: "A lower-third card introduces a speaker with name, role and organization.",
  },
  "effects:fx7-summary-verdict-banner": {
    name: "Summary Verdict Banner",
    description: "A closing banner carries a one-line verdict with a tag.",
  },
  "effects:fx7-tax-bracket-steps": {
    name: "Tax Bracket Steps",
    description: "A step-function staircase plots marginal rates against income brackets and marks the current position.",
  },
  "effects:fx7-three-takeaway-stack": {
    name: "Three Takeaway Stack",
    description: "Three conclusion cards pop in one by one to close out a segment.",
  },
  "effects:fx9-analogy-bridge-card": {
    name: "Analogy Bridge Card",
    description: "Bridge an abstract term to an everyday scene with a drawn connecting span.",
  },
  "effects:fx9-api-request-flow": {
    name: "Request Flow Diagram",
    description: "Show a request pulse travel between two nodes and its reply returning.",
  },
  "effects:fx9-architecture-layer-stack": {
    name: "Architecture Layer Stack",
    description: "Stack system layers from foundation to surface, each sliding in below.",
  },
  "effects:fx9-benchmark-bar-race": {
    name: "Benchmark Bar Race",
    description: "Race horizontal bars to length and crown the top performer.",
  },
  "effects:fx9-code-diff-highlight": {
    name: "Config Diff Highlight",
    description: "Side-by-side configuration panels mark removed and added lines.",
  },
  "effects:fx9-device-callout-pin": {
    name: "Device Callout Pin",
    description: "Pin numbered callouts around a handset outline with leader lines to short labels.",
  },
  "effects:fx9-feature-matrix-check": {
    name: "Feature Matrix Check",
    description: "Check which features each plan supports on a grid of ticks and dashes.",
  },
  "effects:fx9-feedback-loop-ring": {
    name: "Feedback Loop Ring",
    description: "Trace a looping arrow through stages and tag the loop as reinforcing or balancing.",
  },
  "effects:fx9-grid-tile-mosaic": {
    name: "Grid Tile Flip Mosaic",
    description: "Flip a full-frame grid of tiles away in a ripple until the next shot takes over.",
  },
  "effects:fx9-iceberg-surface-deep": {
    name: "Iceberg Surface And Depth",
    description: "Float a small tip above the waterline and stack hidden causes beneath it.",
  },
  "effects:fx9-iris-circle-reveal": {
    name: "Circle Iris Reveal",
    description: "Open a clean circular iris from a chosen point and land on the next shot.",
  },
  "effects:fx9-latency-speedometer": {
    name: "Latency Speedometer",
    description: "Sweep two dial needles to compare response times against a shared ceiling.",
  },
  "effects:fx9-pricing-tier-cards": {
    name: "Pricing Tier Cards",
    description: "Lift three priced plans in sequence and ring the recommended tier.",
  },
  "effects:fx9-pro-con-verdict-split": {
    name: "Pros Cons Verdict Split",
    description: "Set pros and cons in opposing columns, then settle the debate with a verdict bar.",
  },
  "effects:fx9-quote-tweet-card": {
    name: "Quote Source Card",
    description: "Float a quotation onto a card and sign it with its source and role.",
  },
  "effects:fx9-ranking-podium-top3": {
    name: "Top Three Podium",
    description: "Sort three entries by score and raise the podium blocks from third place to first.",
  },
  "effects:fx9-ribbon-banner-sweep": {
    name: "Ribbon Banner Sweep",
    description: "Sweep stacked color ribbons sideways in a staggered wave and reveal the next shot.",
  },
  "effects:fx9-spec-sheet-table": {
    name: "Spec Sheet Table",
    description: "Reveal a tidy spec sheet row by row and scan it with a moving highlight.",
  },
  "effects:fx9-split-wipe-vertical": {
    name: "Split Door Wipe",
    description: "Part two vertical doors from the seam and hand over to the next shot.",
  },
  "effects:fx9-terminal-command-line": {
    name: "Terminal Command Line",
    description: "Type a command into a terminal and stream its result lines below.",
  },
  "effects:fx9-timeline-era-scroll": {
    name: "Timeline Era Scroll",
    description: "Pan a ruler of eras sideways as each milestone card slides into focus.",
  },
  "effects:fx9-venn-overlap-diagram": {
    name: "Venn Overlap Diagram",
    description: "Slide two labeled rings together and bloom their shared middle.",
  },
  "effects:fx9-version-changelog-card": {
    name: "Version Changelog Card",
    description: "Stack release notes on a rail and tick each shipped item in order.",
  },
  "effects:fx9-workflow-pipeline-nodes": {
    name: "Workflow Pipeline Nodes",
    description: "Advance a pulse through connected pipeline nodes and tick each stage.",
  },
  "effects:gauge-needle-dial": {
    name: "Gauge Needle Dial",
    description: "A semicircular gauge with tick marks swings a needle to the target value.",
  },
  "effects:grid-mosaic-wipe": {
    name: "Grid Mosaic Wipe",
    description: "Sweep twelve tiles diagonally across a hidden scene cut.",
  },
  "effects:grouped-bar-growth": {
    name: "Grouped Bar Growth",
    description: "Paired columns grow side by side per category against a dashed grid, with a two-color legend.",
  },
  "effects:guaranteed-split-bar": {
    name: "Guaranteed Split Bar",
    description: "Stack guaranteed benefits, reversionary and terminal bonuses with a risk label.",
  },
  "effects:handset-gesture-stage": {
    name: "Handset Gesture Stage",
    description: "Tap, scroll and zoom inside a stationary phone shell.",
  },
  "effects:headline-clip-zoom": {
    name: "Headline Clip Zoom",
    description: "A newspaper headline clip crops and zooms toward the lead phrase.",
  },
  "effects:hierarchy-tree": {
    name: "Hierarchy Tree",
    description: "A root node settles first, then child branches fan out beneath it along connector lines.",
  },
  "effects:hook-title-card": {
    name: "Hook Title Card",
    description: "A kicker introduces two rising lines of type and a sweeping underline.",
  },
  "effects:host-evidence-dock": {
    name: "Evidence Dock",
    description: "Make space beside the speaker for a screenshot without losing eye contact.",
  },
  "effects:insurance-metrics": {
    name: "Insurance Metrics",
    description: "Reveal labeled insurance metrics one by one, retaining units.",
  },
  "effects:ios-banner-alert": {
    name: "iOS Banner Alert",
    description: "A banner notification slides down from the top edge and retracts.",
  },
  "effects:iris-focus-wipe": {
    name: "Iris Focus Wipe",
    description: "Close a rounded aperture on a chosen point and reopen on the next shot.",
  },
  "effects:keyboard-shortcut-hud": {
    name: "Keyboard Shortcut HUD",
    description: "Press a chord of two or three beveled keys above an action caption.",
  },
  "effects:keyword-callout": {
    name: "Keyword Callout",
    description: "A slanted marker sweeps behind a bouncing keyword and a bent pointer connects a note.",
  },
  "effects:kpi-counter-card": {
    name: "KPI Counter Card",
    description: "Fixed digit slots with a tilted double-frame stamp for supplied positive changes.",
  },
  "effects:kpi-quad-grid": {
    name: "KPI Quad Grid",
    description: "Four metric cards stage into a two-by-two grid, each with a delta badge.",
  },
  "effects:ledger-row-scan": {
    name: "Ledger Row Scan",
    description: "A financial table reveals rows one at a time while a focus bar scans downward.",
  },
  "effects:lower-third-badge": {
    name: "Lower Third Badge",
    description: "A vertical spine leads two staggered name plates and a breathing status light.",
  },
  "effects:macos-frosted-popover": {
    name: "macOS Frosted Popover",
    description: "A frosted glass popover springs up from its anchor and retracts.",
  },
  "effects:macro-contribution-bridge": {
    name: "Macro Contribution Bridge",
    description: "Trace additive contributions from a baseline to a final total.",
  },
  "effects:macro-transmission-fork": {
    name: "Policy Transmission Fork",
    description: "Trace two conditional outcomes through a shared economic driver.",
  },
  "effects:metric-threshold-ruling": {
    name: "Metric Verdict",
    description: "Compare fixed readings and stamp the signed difference against a tolerance.",
  },
  "effects:metro-line-progress": {
    name: "Metro Line Progress",
    description: "A metro track fills station by station as a train dot rides the line.",
  },
  "effects:mindmap-branch-expand": {
    name: "Mindmap Branch Expand",
    description: "A central idea expands into radiating branches with child labels.",
  },
  "effects:model-benchmark-card": {
    name: "Model Benchmark Card",
    description: "Compare throughput, token cost and accuracy with a declared winner.",
  },
  "effects:model-benchmark-podium": {
    name: "Model Benchmark Podium",
    description: "Reveal task scores and rank models by arithmetic mean.",
  },
  "effects:myth-vs-fact-flip": {
    name: "Myth vs Fact Flip",
    description: "Strike the misconception and flip the card to a verified correction.",
  },
  "effects:news-pull-quote": {
    name: "News Pull Quote",
    description: "An oversized quote mark settles before a marker underline draws beneath a cited line.",
  },
  "effects:news-tear-reveal": {
    name: "News Tear Reveal",
    description: "A screenshot tears into the frame with a jagged rip edge and a paper shadow.",
  },
  "effects:ohlc-session-replay": {
    name: "OHLC Session Replay",
    description: "Replay candlesticks and inspect a selected trading period.",
  },
  "effects:page-flip-chapter": {
    name: "Page Flip Chapter",
    description: "A book page rises in and turns a corner to reveal the chapter number.",
  },
  "effects:payback-milestones": {
    name: "Payback Milestones",
    description: "Trace payment, payback and cumulative milestones in order.",
  },
  "effects:phone-notification-card": {
    name: "Phone Notification Card",
    description: "Notification cards slide into a phone frame one after another.",
  },
  "effects:phrase-tracker": {
    name: "Phrase Tracker",
    description: "Move a single backing pill beneath a fixed sentence in sync with speech.",
  },
  "effects:pip-zoom-transition": {
    name: "PiP Zoom Transition",
    description: "The scene shrinks into a rounded picture-in-picture card and the next zooms out from it.",
  },
  "effects:portrait-type-sandwich": {
    name: "Behind the Host",
    description: "Reveal a title between a portrait panel and the isolated speaker.",
  },
  "effects:prompt-output-console": {
    name: "Prompt to Output",
    description: "Type a prompt and reveal its text or image result alongside it.",
  },
  "effects:proof-loupe": {
    name: "Proof Loupe",
    description: "Connect a precise source location to a circular magnified copy.",
  },
  "effects:pros-cons-pk": {
    name: "Pros and Cons PK",
    description: "Two side-by-side panels stack pros and cons rows with check and cross marks.",
  },
  "effects:pyramid-tier-breakdown": {
    name: "Pyramid Tier Breakdown",
    description: "A stacked pyramid reveals tiers from base to apex with side labels.",
  },
  "effects:quadrant-scatter-plot": {
    name: "Quadrant Scatter Plot",
    description: "Points land in a four-quadrant grid defined by a horizontal and vertical midline.",
  },
  "effects:question-mark-bounce": {
    name: "Question Mark Bounce",
    description: "A hand-drawn question or exclamation mark bounces in with a wobble.",
  },
  "effects:quote-spotlight-card": {
    name: "Quote Spotlight Card",
    description: "An oversized quotation mark frames a masked line reveal above a ruled attribution.",
  },
  "effects:radar-capability-web": {
    name: "Radar Capability Web",
    description: "Compare two five-axis score profiles with a rotating focus card.",
  },
  "effects:report-scroll-freeze": {
    name: "Report Scroll Freeze",
    description: "A research report scrolls to a key chart, freezes, and spotlights the figure.",
  },
  "effects:scale-balance-compare": {
    name: "Scale Balance Compare",
    description: "A balance scale tips toward the heavier weighted side as pans fill.",
  },
  "effects:search-box-typing": {
    name: "Search Box Typing",
    description: "Types a query into a search field, then highlights it on enter.",
  },
  "effects:sector-pullout": {
    name: "Sector Pullout",
    description: "A solid pie sweeps clockwise and separates the selected share along its bisector.",
  },
  "effects:segment-chapter-nav": {
    name: "Segment Chapter Nav",
    description: "A top segmented bar staggers its chapter pills in and highlights the active one.",
  },
  "effects:shutter-blade-cut": {
    name: "Shutter Blade Cut",
    description: "Camera shutter blades rotate shut over the scene and reopen on the next.",
  },
  "effects:smooth-line-compound": {
    name: "Smooth Compound Curve",
    description: "A smooth compound curve draws through points with an area fill and endpoint markers.",
  },
  "effects:social-comment-pin": {
    name: "Social Comment Pin",
    description: "Pin a viewer question with an avatar, optional verification and a reply tail.",
  },
  "effects:speaker-split-quote": {
    name: "Speaker Split Quote",
    description: "Pair a speaker monogram and byline with a line-by-line quotation highlight.",
  },
  "effects:spec-row-duel": {
    name: "Spec Row Duel",
    description: "Compare two products using a separate winning direction per metric.",
  },
  "effects:split-shutter-reveal": {
    name: "Split Shutter Reveal",
    description: "Close opposing blades and part them over the next scene.",
  },
  "effects:stack-push-transition": {
    name: "Stack Push Transition",
    description: "A new scene slides up from the bottom and pushes the current one off frame.",
  },
  "effects:stacked-percent-bar": {
    name: "Stacked Percent Bar",
    description: "A single horizontal bar splits into stacked percentage segments with a value legend.",
  },
  "effects:step-flow-cards": {
    name: "Step Flow Cards",
    description: "Numbered nodes appear in sequence as arrows connect the steps.",
  },
  "effects:sticky-note-peel": {
    name: "Sticky Note Peel",
    description: "A sticky note drops in, sticks, then peels away from one corner.",
  },
  "effects:talking-points-rail": {
    name: "Talking Points Rail",
    description: "Check off speaking points along the side or top of the frame.",
  },
  "effects:thermal-receipt-print": {
    name: "Thermal Receipt Print",
    description: "A thermal receipt rolls out while each line prints in order.",
  },
  "effects:three-point-takeaway": {
    name: "Three-Point Takeaway",
    description: "Reveal three numbered takeaways beside the presenter and track the current point.",
  },
  "effects:three-step-funnel": {
    name: "Three Step Funnel",
    description: "A three-stage funnel narrows top to bottom with conversion labels between stages.",
  },
  "effects:tier-pricing-matrix": {
    name: "Tier Pricing Matrix",
    description: "Compare three plans and spotlight the recommended price.",
  },
  "effects:timeline-milestone-track": {
    name: "Timeline Milestone Track",
    description: "Follow dated releases along a progress line.",
  },
  "effects:toggle-switch-flip": {
    name: "Toggle Switch Flip",
    description: "A toggle knob slides across and the state color flips.",
  },
  "effects:trend-knee-pin": {
    name: "Inflection Pin",
    description: "An x-axis reveal pins a dated event while keeping the latest observation visible.",
  },
  "effects:velocity-match-cut": {
    name: "Velocity Match",
    description: "One moving subject crosses a hard scene change on a fixed horizontal track.",
  },
  "effects:verified-stamp": {
    name: "Verified Stamp",
    description: "A green verified stamp lands and a checkmark draws in.",
  },
  "effects:viewpoint-label-duel": {
    name: "Viewpoint Label Duel",
    description: "Opposing red and blue stance labels slam in from both sides around a versus badge.",
  },
  "effects:vinyl-chapter-cut": {
    name: "Vinyl Chapter Cut",
    description: "A spinning vinyl record with a chapter number sweeps in and out between scenes.",
  },
  "effects:waterfall-step-cascade": {
    name: "Waterfall Step Cascade",
    description: "Stepped waterfall bars show cumulative increments from a starting value.",
  },
  "effects:withdrawal-summary-table": {
    name: "Withdrawal Summary Table",
    description: "Compare withdrawal start, annual amount and term with a highlighted row.",
  },
  "effects:workflow-pipeline-card": {
    name: "Workflow Pipeline Card",
    description: "Connect automation stages with arrows and advance the active step.",
  },
  "effects:zoom-slide-cut": {
    name: "Zoom Slide Cut",
    description: "A camera push sends the first frame away and snaps a second into the reticle.",
  },
  "palettes:ai-monochrome": {
    name: "AI Monochrome",
    description: "Graphite type on light technical sheets with indigo accents.",
  },
  "palettes:blueprint-cobalt": {
    name: "Blueprint Cobalt",
    description: "Cyan drafting lines and amber annotations on a deep navy grid.",
  },
  "palettes:creator-pop": {
    name: "Creator Pop",
    description: "Royal violet titles and canary marker on bright cream.",
  },
  "palettes:cyber-graphite": {
    name: "Cyber Graphite",
    description: "Electric cyan lines and coral highlights stand out against graphite panels.",
  },
  "palettes:editorial-cream": {
    name: "Editorial Cream",
    description: "Warm stock, ink and vermilion with a sage counterpoint.",
  },
  "palettes:editorial-mark-studio": {
    name: "Editorial Mark Studio",
    description: "Warm paper gallery with deep ink, Klein blue and amber highlighter accents for 3D evidence windows and macro explainers.",
  },
  "palettes:finance-terminal": {
    name: "Finance Terminal",
    description: "Slate charts with emerald signals and gold highlights.",
  },
  "palettes:freeform-wealth-canvas": {
    name: "Freeform Wealth Canvas",
    description: "Warm dotted whiteboard with deep ink lettering, professional blue and muted gold accents for policy breakdowns.",
  },
  "palettes:matcha-editorial": {
    name: "Matcha Editorial",
    description: "Matcha green headings and ochre details on warm oat paper.",
  },
  "palettes:mint-console": {
    name: "Mint Console",
    description: "White dashboard cards on pale mint with teal trend lines.",
  },
  "palettes:noir-amber": {
    name: "Noir Amber",
    description: "Bone lettering and amber light against studio black.",
  },
  "palettes:obsidian-kpi-pro": {
    name: "Obsidian KPI Pro",
    description: "Obsidian dark stage with champagne gold accents and coral warnings for metallic display type and frosted dual-pane KPI boards.",
  },
  "palettes:pal2-cream-knowledge": {
    name: "Cream Knowledge",
    description: "Soft cream surfaces with warm orange and muted teal accents.",
  },
  "palettes:pal2-crisp-blue-white": {
    name: "Crisp Blue White",
    description: "Clean blue and white with a teal counterpoint and warm highlight.",
  },
  "palettes:pal2-economist-red-white": {
    name: "Economist Red White",
    description: "Bright Economist red on white stock with warm ink.",
  },
  "palettes:pal2-geek-terminal-green": {
    name: "Geek Terminal Green",
    description: "Black terminal surfaces with phosphor green and cyan accents.",
  },
  "palettes:pal2-hard-science-orange": {
    name: "Hard Science Gray Orange",
    description: "Dark neutral gray with a hard orange accent and cool teal.",
  },
  "palettes:pal2-hk-insurance-navy": {
    name: "HK Insurance Navy Gold",
    description: "Deep navy surfaces with gold signals and cool blue counters.",
  },
  "palettes:pal2-night-amber-cinema": {
    name: "Night Amber Cinema",
    description: "Cool near-black studio with amber light and warm bone lettering.",
  },
  "palettes:pal2-retro-magazine": {
    name: "Retro Magazine",
    description: "Aged newsprint with press red and a muted retro blue.",
  },
  "palettes:pal2-sage-desk": {
    name: "Sage Desk",
    description: "Muted sage green light with a warm terracotta counterpoint.",
  },
  "palettes:pal2-wallstreet-green-cream": {
    name: "Wall Street Green Cream",
    description: "Deep Wall Street green with cream lettering and gold counters.",
  },
  "palettes:pal2-warm-paper-finance": {
    name: "Warm Paper Finance",
    description: "Warm cream stock and ink with vermilion and deep-green counters.",
  },
  "palettes:pal3-bauhinia-gold-paper": {
    name: "Bauhinia Warm Gold Paper",
    description: "Bauhinia rose and burnished gold on warm ivory paper for cultural storytelling.",
  },
  "palettes:pal3-champagne-gray-estate": {
    name: "Champagne Gray Estate",
    description: "Warm greige stone, champagne gold trim, and espresso ink for refined property tours.",
  },
  "palettes:pal3-cyber-cyan-neon": {
    name: "Cyber Cyan Neon",
    description: "Obsidian grids lit by electric cyan and magenta neon for futuristic tech demos.",
  },
  "palettes:pal3-deep-navy-calm-finance": {
    name: "Deep Navy Calm Finance",
    description: "Steady navy panels with ice blue signals and restrained gold for market analysis.",
  },
  "palettes:pal3-documentary-film-amber": {
    name: "Documentary Film Amber",
    description: "Smoky charcoal frames with amber tungsten light and faded teal shadows for documentary cuts.",
  },
  "palettes:pal3-esports-purple-lightning": {
    name: "Esports Purple Lightning",
    description: "Arena black violet with electric violet, lightning cyan, and trophy gold for match recaps.",
  },
  "palettes:pal3-fresh-education-mint": {
    name: "Fresh Education Mint",
    description: "Airy mint paper with deep teal type and sunny yellow markers for friendly lessons.",
  },
  "palettes:pal3-geek-terminal-emerald": {
    name: "Geek Terminal Emerald",
    description: "Deep carbon terminal with emerald glow, jade highlights, and muted mint logs.",
  },
  "palettes:pal3-kraft-paper-history": {
    name: "History Classics Kraft Paper",
    description: "Aged kraft stock with sepia ink, cinnabar chapter marks, and faded indigo notes.",
  },
  "palettes:pal3-legal-authority-navy": {
    name: "Legal Authority Deep Navy",
    description: "Authoritative midnight navy with ivory columns, antique gold rules, and formal burgundy.",
  },
  "palettes:pal3-medical-clean-blue": {
    name: "Medical Clean Blue",
    description: "Clinical white and pale azure with trustworthy cobalt and fresh teal for health explainers.",
  },
  "palettes:pal3-midnight-podcast-indigo": {
    name: "Midnight Podcast Deep Indigo",
    description: "Deep indigo studio tones with warm coral waves and soft gold marks for late night talk.",
  },
  "palettes:pal3-minimal-bw-film": {
    name: "Minimal Black White Film",
    description: "Monochrome film frames with warm silver whites, graphite blacks, and a single amber cue.",
  },
  "palettes:pal3-polar-night-black-gold": {
    name: "Polar Night Black Gold",
    description: "Pitch black glass, moonlight silver type, and champagne gold highlights for premium keynotes.",
  },
  "palettes:pal3-soft-warm-peach-baby": {
    name: "Soft Warm Peach Baby",
    description: "Gentle peach cream, cocoa text, and powder teal accents for warm parenting stories.",
  },
  "palettes:pal3-swiss-minimal-red-white": {
    name: "Swiss Minimal Red White",
    description: "Strict white grids, black grotesque type, and one signal red for crisp editorial clarity.",
  },
  "palettes:pal3-wallstreet-newsprint-beige": {
    name: "Wall Street Newsprint Beige",
    description: "Newsprint beige stock with charcoal columns, ink blue links, and ledger green.",
  },
  "palettes:pal3-warm-study-coffee-brown": {
    name: "Warm Study Coffee Brown",
    description: "Sunlit cream pages, roasted coffee brown ink, and caramel accents for slow reading.",
  },
  "palettes:pal3-xiaohongshu-cream-apricot": {
    name: "Xiaohongshu Cream Apricot",
    description: "Creamy apricot surfaces with berry red accents and soft peach highlights for lifestyle notes.",
  },
  "palettes:pal3-xuan-paper-ink-green": {
    name: "New Chinese Rice Paper Ink Green",
    description: "Warm rice paper with pine ink green, cinnabar seal red, and quiet gold accents.",
  },
  "palettes:pal4-cafe-caramel-brown": {
    name: "Cafe Caramel Brown",
    description: "Caramel browns and milky cream for cozy cafe storytelling.",
  },
  "palettes:pal4-docu-warm-sand": {
    name: "Documentary Warm Sand",
    description: "Warm sand and umber ink for human documentary narration.",
  },
  "palettes:pal4-dunhuang-azurite-ochre": {
    name: "Dunhuang Azurite Ochre",
    description: "Mural azurite blues grounded by ochre earth and faded cave-paper warmth.",
  },
  "palettes:pal4-early-winter-cedar-grey": {
    name: "Early Winter Cedar Grey",
    description: "Cedar green and snow grey for calm seasonal product stories.",
  },
  "palettes:pal4-forbidden-city-vermilion": {
    name: "Forbidden City Vermilion Gold",
    description: "Palace paper, vermilion seals and gilded accents for heritage storytelling.",
  },
  "palettes:pal4-fresh-fitness-avocado": {
    name: "Fresh Fitness Avocado",
    description: "Avocado green and oat cream for healthy food and training logs.",
  },
  "palettes:pal4-fruit-tea-lemon": {
    name: "Fruit Tea Lemon",
    description: "Lemon yellow and leafy green over a fresh light base.",
  },
  "palettes:pal4-future-titanium-silver": {
    name: "Future Titanium Silver",
    description: "Cold titanium silver with pale steel highlights for future tech.",
  },
  "palettes:pal4-jewel-emerald": {
    name: "Jewel Emerald",
    description: "Deep emerald velvet with gold lettering for luxury jewelry.",
  },
  "palettes:pal4-jiangnan-mist-teal": {
    name: "Jiangnan Mist Teal",
    description: "Rain-washed teal on rice paper for quiet literati moods.",
  },
  "palettes:pal4-late-autumn-maple-orange": {
    name: "Late Autumn Maple Orange",
    description: "Maple orange over dry parchment with warm brown ink.",
  },
  "palettes:pal4-legal-slate-teal": {
    name: "Legal Slate Teal",
    description: "Slate grey and deep teal for impartial legal explainers.",
  },
  "palettes:pal4-mid-autumn-moon-indigo": {
    name: "Mid Autumn Moon Indigo",
    description: "Deep night indigo with moon gold lettering for reunion themes.",
  },
  "palettes:pal4-midnight-finance-obsidian": {
    name: "Midnight Finance Obsidian",
    description: "Obsidian trading desk with teal indicators and amber counters.",
  },
  "palettes:pal4-midsummer-sea-salt-blue": {
    name: "Midsummer Sea Salt Blue",
    description: "Salt-washed blues and bright sky highlights for summer travel cuts.",
  },
  "palettes:pal4-nordic-oak-minimal": {
    name: "Nordic Oak Minimal",
    description: "Oak tones and quiet linen whites for minimal home styling.",
  },
  "palettes:pal4-parenting-cream-yellow": {
    name: "Parenting Cream Yellow",
    description: "Milky cream yellow with soft amber accents for family content.",
  },
  "palettes:pal4-racing-carbon-red": {
    name: "Racing Carbon Red",
    description: "Carbon black with racing red and amber telemetry marks.",
  },
  "palettes:pal4-spring-festival-gilt": {
    name: "Spring Festival Gilt",
    description: "Festive red lanterns with gilt trim on a warm festive backdrop.",
  },
  "palettes:pal4-vinyl-retro-crimson": {
    name: "Vinyl Retro Crimson",
    description: "Ink-black sleeve with retro crimson labels and amber grooves.",
  },
  "palettes:rose-studio": {
    name: "Rose Studio",
    description: "Blush and ivory frame portraits with a deep rose title.",
  },
  "palettes:signal-lemon": {
    name: "Signal Lemon",
    description: "Lemon cues and warm white captions on black with red correction marks.",
  },
  "palettes:studio-sage": {
    name: "Studio Sage",
    description: "Botanical neutrals with forest ink and fired clay.",
  },
  "palettes:tech-obsidian": {
    name: "Tech Obsidian",
    description: "Electric blue traces and cyan signals on charcoal.",
  },
  "palettes:terracotta-warm": {
    name: "Terracotta Warm",
    description: "Terracotta and teal accents pair with espresso ink on warm parchment.",
  },
  "palettes:violet-dusk": {
    name: "Violet Dusk",
    description: "Lavender and cyan distinguish two speakers against midnight blue.",
  },
  "palettes:wireframe-neutral": {
    name: "Wireframe Neutral",
    description: "Cool gray planes and blueprint blue outlines for motion studies.",
  },
  "recipes:editorial-mark-studio": {
    name: "Editorial Mark Studio",
    description: "Evidence-window master for warm paper boards, loupe close-ups, and editorial annotation",
  },
  "recipes:evidence-first": {
    name: "Claim & Evidence",
    description: "Four-beat structure: hook, explain, highlight proof, and recap",
  },
  "recipes:freeform-wealth-canvas": {
    name: "Freeform Wealth Canvas",
    description: "Borderless finance whiteboard master for dotted canvases and hand-pull transitions",
  },
  "recipes:insurance-talk": {
    name: "Insurance Explainer",
    description: "Opening hook, key metric, return overview, and dividend analogy",
  },
  "recipes:obsidian-kpi-pro": {
    name: "Obsidian KPI Board",
    description: "Black-gold KPI dashboard master for dark stages, metallic giants, and frosted dual panes",
  },
  "recipes:rcp2-ai-review": {
    name: "AI Product Review",
    description: "Verdict opener, spec compare, benchmark proof, focus ring, three takeaways, and source credit",
  },
  "recipes:rcp2-case-study": {
    name: "Business Case Breakdown",
    description: "Hook opener, process explainer, milestone proof, section focus, verdict, and founder quote",
  },
  "recipes:rcp2-chapter-guide": {
    name: "Chapter Guide",
    description: "Chapter opener, agenda list, progress explainer, transition, recap, and focus",
  },
  "recipes:rcp2-knowledge-steps": {
    name: "Knowledge Steps",
    description: "Step opener, process explainer, checklist tips, share evidence, recap, and transition",
  },
  "recipes:rcp2-macro-lecture": {
    name: "Macro Finance Lecture",
    description: "Thesis opener, contribution evidence, trend explainer, data compare, verdict, and source credit",
  },
  "recipes:rcp2-policy-read": {
    name: "Policy Clause Read",
    description: "Risk opener, clause explainer, guaranteed vs. non-guaranteed split demo, payout checklist, recap, and disclaimer quote",
  },
  "recipes:rcp2-product-duel": {
    name: "Product Spec Duel",
    description: "Benchmark opener, spec duel, price evidence, score explainer, recap, and focus",
  },
  "recipes:rcp2-source-evidence": {
    name: "Source And Evidence",
    description: "Opener, focus ring, author credit, data compare, source recap, and checklist",
  },
  "recipes:rcp2-terminal-walkthrough": {
    name: "Terminal Walkthrough",
    description: "Opener, window focus, loupe zoom, code diff, recap, and device handoff",
  },
  "recipes:rcp3-ai-tool-pick": {
    name: "AI Tool Discovery Guide",
    description: "Tool hook, pipeline explainer, request flow evidence, feature matrix compare, tap focus, checklist, and takeaway recap",
  },
  "recipes:rcp3-annual-report-read": {
    name: "Industry Annual Report Read",
    description: "Thesis hook, pyramid explainer, donut evidence, grouped bar compare, loupe focus, source quote, verdict recap, and grid transition",
  },
  "recipes:rcp3-book-review-quotes": {
    name: "Deep Book Review Quotes",
    description: "Quote hook, idea chain explainer, article highlight evidence, balance compare, quote bracket focus, excerpt, and recap",
  },
  "recipes:rcp3-business-case-review": {
    name: "Business Case Retrospective",
    description: "Case hook, model explainer, milestone evidence, bar compare, bracket focus, founder quote, takeaway, and page transition",
  },
  "recipes:rcp3-food-explore-list": {
    name: "Local Food Crawl Checklist",
    description: "Cold open hook, metro route explainer, pricing tier evidence, pros and cons compare, hand circle focus, checklist, ranking recap, and punch cut",
  },
  "recipes:rcp3-goods-ecommerce-review": {
    name: "Ecommerce Goods Lab Review",
    description: "Unboxing hook, spec duel explainer, pricing tier evidence, pros and cons compare, price tag focus, verdict, source credit, and wipe",
  },
  "recipes:rcp3-growth-mindset-model": {
    name: "Personal Growth Thinking Models",
    description: "Mindset hook, mindmap explainer, checklist steps, cycle evidence, pros and cons compare, keyword focus, quote, and recap",
  },
  "recipes:rcp3-history-biography": {
    name: "Historical Figure Biography",
    description: "Figure hook, five node timeline explainer, era scroll evidence, balance compare, loupe focus, author quote, and chapter recap",
  },
  "recipes:rcp3-home-buying-guide": {
    name: "Home Buying Decision Guide",
    description: "Value hook, cashflow explainer, budget frontier evidence, risk reward meter compare, coordinate focus, checklist, and recap",
  },
  "recipes:rcp3-hot-news-comment": {
    name: "Hot News Quick Commentary",
    description: "Breaking hook, timeline explainer, article highlight evidence, viewpoint duel compare, bracket focus, pull quote, recap, and glitch cut",
  },
  "recipes:rcp3-insurance-clause-guard": {
    name: "Insurance Clause Pitfall Guide",
    description: "Risk hook, clause explainer, exclusions evidence, trap compare, bracket focus, checklist, recap, and policy quote",
  },
  "recipes:rcp3-legal-rights-guide": {
    name: "Legal Rights Protection Guide",
    description: "Rights hook, clause loupe explainer, article evidence, pros and cons compare, gavel focus, compliance checklist, recap, and statute quote",
  },
  "recipes:rcp3-macro-deep-dive": {
    name: "Macro Finance Deep Dive",
    description: "Thesis hook, transmission explainer, contribution evidence, cycle compare, focus, recap, source quote, and transition",
  },
  "recipes:rcp3-podcast-highlight": {
    name: "Podcast Highlight Clip",
    description: "Interview hook, waveform explainer, split speaker quote, quote bracket focus, viewpoint duel, takeaway quote, and clock wipe",
  },
  "recipes:rcp3-tech-software-review": {
    name: "Tech Software Hands-On Review",
    description: "Test hook, benchmark explainer, race evidence, spec compare, window focus, glitch transition, verdict, and source credit",
  },
  "recipes:rcp3-workplace-three-steps": {
    name: "Workplace Three-Step Efficiency",
    description: "Pain point hook, three step flow explainer, checklist, workflow evidence, keyword focus, pros and cons compare, and recap",
  },
  "recipes:rcp4-annual-review": {
    name: "Annual Review Recap",
    description: "Year hook, quadrant metrics, progress checklist, year over year walkthrough, mosaic transition and three point recap.",
  },
  "recipes:rcp4-auto-hardcore-review": {
    name: "Hardcore Car Comparison Review",
    description: "Verdict hook, spec duel, benchmark evidence, parameter walkthrough, detail focus and buying advice.",
  },
  "recipes:rcp4-book-deep-notes": {
    name: "Deep Book Notes Breakdown",
    description: "Book title hook, layered breakdown, source highlight, pull quote, checklist recap and a one page conclusion.",
  },
  "recipes:rcp4-finance-deep-review": {
    name: "Three Minute Finance Deep Review",
    description: "Thesis hook, attribution breakdown, metric evidence, market comparison, cited quote and a three point review.",
  },
  "recipes:rcp4-food-exploration-review": {
    name: "Food Exploration Review",
    description: "Suspense hook, taste comparison, before and after proof, signature dish walkthrough, detail focus and recommendation summary.",
  },
  "recipes:rcp4-founder-biography": {
    name: "Business Founder Biography",
    description: "Character hook, spoken quote, growth timeline, key date evidence, turning point line and biography summary.",
  },
  "recipes:rcp4-healing-monologue": {
    name: "Healing Inner Monologue",
    description: "Whispered hook, quote spotlight, psychology reading, gentle analogy, soft transition and warm closing.",
  },
  "recipes:rcp4-history-timeline": {
    name: "Historical Event Timeline",
    description: "Era hook, event checklist, era scroll timeline, key date evidence, page turn transition and thread summary.",
  },
  "recipes:rcp4-home-buying-pitfalls": {
    name: "Home Buying Pitfall Checklist",
    description: "Pitfall hook, item by item checklist, process walkthrough, cost breakdown, red flag focus and takeaway summary.",
  },
  "recipes:rcp4-ingredient-science": {
    name: "Medical Ingredient Science Explainer",
    description: "Question hook, mechanism chain, ingredient ratio, usage checklist, cited source and risk note.",
  },
  "recipes:rcp4-legal-rights-guide": {
    name: "Legal Rights Protection Guide",
    description: "Red line hook, process walkthrough, clause evidence, rights checklist, clause quote and action summary.",
  },
  "recipes:rcp4-news-hot-take": {
    name: "News Hot Take Commentary",
    description: "Headline hook, on scene evidence, myth versus fact card, quoted source and a clear stance summary.",
  },
  "recipes:rcp4-parenting-howto": {
    name: "Parenting Education How To",
    description: "Question hook, step walkthrough, method checklist, growth evidence, progress recap and encouraging summary.",
  },
  "recipes:rcp4-podcast-highlight-slice": {
    name: "Podcast Highlight Quote Slice",
    description: "Quote hook, original audio citation, speaker focus, rhythmic transitions and a three point highlight recap.",
  },
  "recipes:rcp4-productivity-tool-test": {
    name: "Productivity Tool Hands On Test",
    description: "Scenario hook, interface walkthrough, feature matrix, latency evidence, interaction focus and test summary.",
  },
  "recipes:rcp4-viral-hook-cut": {
    name: "Viral Three Second Hook Cut",
    description: "Cold open hook, punchy flash cuts, circled focus and a verdict card inside the first three seconds.",
  },
  "recipes:screen-walk": {
    name: "Screen Walkthrough",
    description: "Four-beat flow for UI demos: intro, steps, spotlight, and recap",
  },
};
