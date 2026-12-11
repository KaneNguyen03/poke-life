# ProductPhoto derived from design 7.4.7 BEFORE reading code
Seeded URL /images/products/<slug>-1024.webp:
- wrapper border-radius 50%, overflow hidden, --bowl=<ratio from table by slug>, shadow-photo under circle (dark: +1px line ring)
- img src (any of the files, e.g. -1024), srcset <slug>-192.webp 192w, -384 384w, -768 768w, -1024 1024w
- sizes = diameter*1.03/ratio CSS px; per place: phone diameter / >=1024px diameter -> "(min-width:1024px) Dpx, Ppx"
- object-fit: cover; transform: scale(calc(1.03/var(--bowl))) OUTSIDE the reduced-motion guard
- width=1024 height=1024 decoding=async
- loading: hero eager + fetchpriority=high; bowl/side/cart lazy; start-from eager
- alt: bowl "{name} poke bowl, from above" / vi "Bát {name}, nhìn từ trên xuống"; side "{name}, from above" / vi "{name}, nhìn từ trên xuống"; decorative (inside a control / named line) alt=""
Other https URL: single source (no srcset), --bowl 1 (scale 1.03), same width/height/decoding, alt as above.
None: surface-muted circle + bowl mark (mark-bowl), alt="" (plan: "the empty circle with alt=''").
Expected sizes (ceil): bowl card phone 232, desktop 240; side phone 104, desktop 132
 classic-salmon .73: 232->327.34(328) 240->338.6(339)
 spicy-tuna .66: 232->362.06(363) 240->374.5(375)
 tropical-shrimp .68: 351.4(352) 363.5(364)
 garden-tofu .68: same
 teriyaki-chicken .59: 405.0(406? 232*1.03=238.96/0.59=405.02 ->406) 240*1.03=247.2/.59=418.98(419)
 salmon-tuna-duo .58: 238.96/.58=412.0(412.0 exact? 412.0) 247.2/.58=426.2(427)
 miso .50: 104*1.03=107.12/.5=214.24(215) 132*1.03=135.96/.5=271.92(272)
 edamame .70: 153.03(154) 194.2(195)
 gyoza .64: 167.4(168) 212.4(213)
 mochi .55: 194.8(195) 247.2(248)
Expected fetch (smallest >= sizes*dpr): bowl salmon DPR1 384, DPR2 768, DPR3 1024 ...
Width breakpoint: "From 1024 px"
