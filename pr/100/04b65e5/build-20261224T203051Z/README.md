# Language flash: evidence

Not committed. `main` is 824329c1; the head is 2e4983b5 (branch `KaneNguyen03/fix-lang-flash`).
All frames come from headless Chromium 1255 (Playwright 1.65.1) on codebox, against this
checkout's own build, API and database.

## The reported frames are the test's own language switch

`e2e/ai-suggest.spec.ts` lines 163-176, right after "Use this bowl" and its kcal check, click the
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

## What each file shows (I looked at every one)

- `before-use-this-bowl.png`: 20 screencast frames from the trace of the real test on `main`,
  labelled in ms after the Enter on "Use this bowl". From -54 to +97 ms: the cards and the
  bowl being loaded, in English. +363 ms: the page has scrolled to the header for the click,
  still English with EN pressed. From +492 to +976 ms: everything is in Vietnamese ("Tự làm bát
  poke của bạn", "Tự làm bát poke · Đơn hàng · Giỏ hàng", "Bát theo mức calo của bạn"), and the
  header's VI button is the pressed one. From +1269 ms: English again, EN pressed. The test's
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
- `first-content-frame-by-route.txt`: for 17 routes loaded cold, the first frame with text: its
  `lang`, the count of Vietnamese letters in the header and the `h1`, and later `lang` changes.
  `main`, English stored in a vi-VN browser: every route English, `lang=en`. `main`, Vietnamese
  stored in an en-US browser: every route's text Vietnamese, `lang=en` for that one frame, then
  `vi` on the next frame. Head: `lang` matches the stored choice on the first frame, both ways.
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
