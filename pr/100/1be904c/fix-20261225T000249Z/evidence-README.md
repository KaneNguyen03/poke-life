# Language flash: evidence

Not committed. Branch `KaneNguyen03/fix-lang-flash`, PR #100. All frames come from headless
Chromium 1255 (Playwright 1.65.1) on codebox, against this checkout's own build, API and database.

## Which commit each file comes from

`apps/web/src/shared/i18n/i18n.tsx` is blob `55d7fad8` (the fix) at 7b190e98, 2e4983b5, 04b65e5c,
d2b6315e and 1be904c0, and blob `800fe19f` on `main` 824329c1 (the bug).

- `before-use-this-bowl.png`, `before-cold-build-340px-vi.png`: a build of `main` 824329c1.
- `after-use-this-bowl.png`, `after-cold-build-340px-vi.png`: a build of 2e4983b5, a local commit
  that was never pushed (the first form of the planted-case commit, with the case named `p99`). Its
  `i18n.tsx` is the head's (`55d7fad8`), and the web build has no other change from 04b65e5c.
- `first-content-frame-by-route.txt`, `narrow-header-frames.txt`: `main` 824329c1 and 2e4983b5.
- `new-test-red-main.txt`, `new-test-green-head.txt`: the first version of the new test (title
  "the first three frames a cold load of the builder paints…"), at 7b190e98 with `main`'s
  `i18n.tsx` put back, then with the fix.
- `add-case.txt`: 2e4983b5, case `p99`. Replaced by `round2/add-case-recheck.txt` at 1be904c0.
- `round2/`: the review round (S1). `repro-old-test-*` at d2b6315e (04b65e5c's test) with the
  case's `defect.patch` applied by hand; every other file at 1be904c0, the commit after d2b6315e.

## The reported frames are the test's own language switch

`e2e/ai-suggest.spec.ts` lines 158-172 (the clicks at 162-165), right after "Use this bowl" and its kcal check, click the
header's `vi` button, wait for the card's items in Vietnamese, then click `en`. The Vietnamese
frames in the recordings are those clicks. No language read draws them.

## Files

| File | Bytes | sha256 |
| --- | ---: | --- |
| `add-case.txt` | 766 | `7fcc229e4ec14c0dc3a4572b443d12799a69127eeb56f542f2c7b069e733201e` |
| `after-cold-build-340px-vi.png` | 116371 | `befc89cca0d8dce13a04280c7dc9a0dbd8b2838c077ce05409c4700ce667bffb` |
| `after-use-this-bowl.png` | 797829 | `0fe2b95287f22658b6262bc53a0de4bd22c2d000381ab94521bd1c153427b121` |
| `before-cold-build-340px-vi.png` | 135505 | `d951531758e93652c808ca49aacbacc51a7fe9f420fce8256c852b76022a7f35` |
| `before-use-this-bowl.png` | 563960 | `e646c86e985006a94d54b3e8bb2c37260fa22e5fe34faeafd022a466df49c595` |
| `first-content-frame-by-route.txt` | 5500 | `4428864903a99a646cb326b883b7110bc8fa6e94aa3d2dca7e5dc84b43cdb2b9` |
| `narrow-header-frames.txt` | 2589 | `653f5e3f780d376548781f3ff5b5201260e4a24d45c92fa010f592c1f70afca7` |
| `new-test-green-head.txt` | 1361 | `c01d7e9ac2808f873fa40a02a3c2ef78732235b35031e6e9c93da8d37295012b` |
| `new-test-red-main.txt` | 11710 | `9f469733a73e0c83ed100066f195c0fa04f85870cc09bd5f55b75568b0ca4468` |
| `round2/add-case-recheck.load.txt` | 152 | `9b5b4519a5c4d8f77a128a9b1c4f32c991e153bd19667baced1f850e52b262ef` |
| `round2/add-case-recheck.txt` | 868 | `cce6ada4b5d4a6a77e53cb79753f891a516688f70cea0a2469b80531ce1a756c` |
| `round2/head-both-cases-repeat20.load.txt` | 618 | `14e77f3087d6f4847cd66951082cf5f38f4860bd87d585442475eb50344a9de6` |
| `round2/head-both-cases-repeat20.txt` | 9806 | `9968ea5db5abb6d6b4fe4aa0fc8037559c38ec7f576b22cc8a9359b4b1ad9ce4` |
| `round2/head-busy-repeat20.load.txt` | 255 | `086ce5bd25c388b34f686f9093d30ed7e785a8b265757c1a277ecc26249e216c` |
| `round2/head-busy-repeat20.txt` | 5012 | `9edd1d3358955f757bc5704533a60a014249ba8a8096a3cbed7fd3fcf2f68663` |
| `round2/head-fresh12-ci.load.txt` | 266 | `2984f6fe9befef5d6fe0a583fb61b844e43cb35206820aacc03d92fe2fe0920c` |
| `round2/head-fresh12-ci.txt` | 870 | `c098e3d46f9658b8799d13bff10f3491203f46156ce4a9280482ad17ba38d0c2` |
| `round2/head-quiet-repeat20.load.txt` | 133 | `99712d161fa7d7c8c1184abe8fcf8cc8cfddcd9896c9d86010d1c3ba456b0035` |
| `round2/head-quiet-repeat20.txt` | 4982 | `d1e2ba22ab7e3b61cf2be2a88a9219dfbed19b1c3f530f0df8d524a7a28d2072` |
| `round2/patched-busy-repeat20.load.txt` | 209 | `faba7af68204088b20161548b1eabd2cfa7c1df8a0b222b3bd2b110f1012555d` |
| `round2/patched-busy-repeat20.txt` | 78580 | `fa6dcf1d3eaaeeaa5d1a21734051e8ab77eef78948790663894cf3144913459a` |
| `round2/patched-fresh12-ci.load.txt` | 266 | `8bbd146a49ba6fac2c978c2e426b204c6950e276e59f0601fc25a6d63c475308` |
| `round2/patched-fresh12-ci.txt` | 783 | `42c7f8e0ce3d52aa1a880a6d5c0c80afb157057b3edf7b2253cbeb5a2672a50d` |
| `round2/patched-quiet-repeat20.load.txt` | 171 | `84796d6633c724a2d49002016a9c55b708880cc64e65a474b8d41d681408b79b` |
| `round2/patched-quiet-repeat20.txt` | 79280 | `c3d675cff1e346c84dd1bdc623704b917f3f8b55c36078da748683170249b5f2` |
| `round2/repro-old-test-patched-busy.load.txt` | 656 | `04248fc6a989986c1246eb19ada997482001e374ed4bc1c74bbff752cbafaae0` |
| `round2/repro-old-test-patched-busy.txt` | 70336 | `ce0a1c54c1c6bd531228ee59bfd9dbe674749ab1af1dacb59104a36b38a029ac` |
| `round2/repro-old-test-patched-quiet.load.txt` | 233 | `ede39aacce55b385c940c64e5a0010146fbb5b3a22fb44574f6e826ee001ccca` |
| `round2/repro-old-test-patched-quiet.txt` | 67006 | `d890d0d0a45a217f65aca13738d74bad1f9dc83b58b15914fe71a6a0c605a170` |
| `round2/runner-x5.load.txt` | 843 | `273908e04b9ed56a3f4658d91b759114443f5489537cf9ea29dea200347a12e5` |
| `round2/runner-x5.txt` | 3420 | `545b581b8a3e22560483b0a32447488cc746853a013b5346ea3d94b08bfd3ed8` |

## What each file shows (I looked at every one)

- `before-use-this-bowl.png`: 20 screencast frames from the trace of the real test on `main`,
  labelled in ms after the Enter on "Use this bowl". From -54 to +97 ms: the cards and the
  bowl being loaded, in English. +363 ms: the page has scrolled to the header for the click,
  still English with EN pressed. From +492 to +976 ms: everything is in Vietnamese ("Tự làm bát
  poke của bạn", "Tự làm bát poke · Đơn hàng · Giỏ hàng", "Bát theo mức calo của bạn"), and
  `aria-pressed` is on VI; in the first ~200 ms after the click the pixels still show EN's fill
  fading (the 200 ms `motion-press` background transition). From +1269 ms: English again, EN pressed. The test's
  clicks start at +254 ms (`vi`) and +749 ms (`en`).
- `after-use-this-bowl.png`: the same test on the head, 28 frames. The same pattern: English
  until +283 ms, Vietnamese with VI pressed from +401 to +595 ms (about 0.2 s, as reported),
  English from +665 ms. Unchanged by the fix, because it is the test's switch.
- `before-cold-build-340px-vi.png`: a cold load of `/build` at 340 px with Vietnamese stored, on
  `main`. +0 and +81 ms: blank page in the canvas colour. +348 ms, the first frame with text: all
  Vietnamese, but the header is laid out as for English: the "Giỏ hàng" pill sits at the top
  right and covers "Giao diện khách hàng". +381 ms: the pill has dropped to the second row. The
  page's `lang` is `en` in the +348 ms frame (see `narrow-header-frames.txt`).
- `after-cold-build-340px-vi.png`: the same load on the head. The first frame with text
  (+1443 ms, a slower run) already has the pill on the second row, and every later frame matches.
- `first-content-frame-by-route.txt`: for 17 routes loaded cold, once each, the first frame with text: its
  `lang`, the count of Vietnamese letters in the header and the `h1`, and later `lang` changes.
  `main`, English stored in a vi-VN browser: every route English, `lang=en`. `main`, Vietnamese
  stored in an en-US browser: every route's text Vietnamese, `lang=en` for that one frame, then
  `vi` on the next frame, in this one pass; it is a race, and the review's runs on `main` saw
  `lang=vi` on the first text frame in 5 of 24 Vietnamese loads. Head: `lang` matches the stored choice on the first frame, both ways.
  The `/admin (the tab "Open admin view" opens)` row reads "no content frame" because the
  frame recorder does not run in a `window.open` tab; that tab was read from its pixels instead
  (English stored: English from the first frame; Vietnamese stored: Vietnamese from the first frame).
- `narrow-header-frames.txt`: each frame of the 340 px loads of `/build`, `/` and `/cart`: `lang`,
  the `h1`, and the header Cart link's `position` and box. `main`: one frame with `lang=en`,
  `absolute`, y=23, then `vi`, `static`, y=88. Head: `vi`, `static`, y=88 from the first frame.
- `new-test-red-main.txt`: the new test run 3 times with `main`'s `i18n.tsx`: the Vietnamese
  case fails 3 of 3 (first frame `lang: "en"` under "Tự làm bát poke của bạn"), the English case passes.
- `new-test-green-head.txt`: the same 6 runs on the head: 6 passed.
- `add-case.txt`: `evals/planted/add-case.mjs` saving `p99-lang-set-after-first-paint`: baseline
  passes, the case is CAUGHT.
- `round2/repro-old-test-patched-{quiet,busy}.txt`: the first version of the test with the case's
  `defect.patch` applied by hand, `--repeat-each 20`: quiet 2 passed, 18 failed; under two busy
  loops 1 passed, 19 failed. The S1 race, reproduced.
- `round2/patched-{quiet,busy}-repeat20.txt`, `round2/patched-fresh12-ci.txt`: the new test with the
  patch: 20/20, 20/20 and 12/12 red. In 4 busy runs and 2 fresh attempts every painted frame
  already read `vi` and only the commit-time read failed (`- Expected  - 1`).
- `round2/head-{quiet,busy}-repeat20.txt`, `round2/head-fresh12-ci.txt`: without the patch: 20/20,
  20/20, 12/12 green. `round2/head-both-cases-repeat20.txt`: both cases ×20, 40 passed.
- `round2/runner-x5.txt`: `node evals/planted/run.mjs --tier e2e --only p100-…` five times: baseline
  pass and CAUGHT each time. `round2/add-case-recheck.txt`: `add-case.mjs` under a throwaway id
  (the real id exists and is never overwritten), same defect, check and catches: CAUGHT; its
  `defect.patch` was byte-identical to the committed one, and the throwaway case was deleted.
- `round2/*.load.txt`: the 1-minute load every 10 s during each run.
