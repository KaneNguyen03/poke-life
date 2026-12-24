import json, subprocess, sys, pathlib
ROOT = '<checkout>'
T4 = ("an answer whose ingredients the page knows reads nothing more; one that names an ingredient added after the page "
      "loaded reads the ingredients once, during which a press sends nothing, offers that card whole and loads what it "
      "shows, and offers no card that is still unknown; a reload of the builder reads the ingredients once")
T5 = ("a press while the builder still waits for its first read of the ingredients: the panel says it is finding bowls "
      "with no card, then how many it found with every card whole, each once, and the builder shows every row")
R1 = 'https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6482249406'
R2 = 'https://github.com/KaneNguyen03/poke-life/pull/87#pullrequestreview-6485577025'
R3 = 'https://github.com/KaneNguyen03/poke-life/pull/89#pullrequestreview-6487801473'
S1_87 = "S1: refetchOnMount: false and the guard held through the re-read are pinned by no test"
CASES = {
  'M6': ('p87-suggest-ingredients-reread-on-mount', 87, R1, f"{S1_87} (mutant M6, refetchOnMount: false dropped)",
         "the suggestions panel reads the ingredients without refetchOnMount: false, so a reload of the builder reads /ingredients twice", T4),
  'M13': ('p87-suggest-guard-released-before-reread', 87, R1, f"{S1_87} (mutant M13, the guard released before the re-read)",
          "the suggestions panel releases its press guard as the answer arrives, before the re-read of the ingredients, so a press during the re-read sends another request", T4),
  'X1': ('p87-suggest-reread-removed', 87, R2, "the mutant table: X1, the re-read removed (red: test 4)",
         "the suggestions panel no longer re-reads the ingredients when an answer names one the page does not know, so that card is never offered", T4),
  'X2': ('p87-suggest-reread-skipped-before-first-read', 87, R2,
         "S1: the new test checks the end state only (X2, catalog.data !== undefined && added to the re-read's condition)",
         "the suggestions panel skips the re-read while the builder has no list of ingredients, so a press before the first read says that no bowl fits, then the count", T5),
  'S1': ('p89-suggest-count-before-first-read', 89, R3,
         "S1: the early-press test passes a panel that says the count and shows the cards before the builder's first read, with no items on them (madeOf gets ingredients.length === 0 ||)",
         "the suggestions panel counts an empty list of ingredients as knowing every one, so a press before the first read says the count and shows the cards with no items", T5),
}
b = sys.argv[1]
cid, pr, review, finding, defect, title = CASES[b]
check = f'node scripts/dev-env.mjs --sync && npm run build && npx --no-install playwright test e2e/ai-suggest.spec.ts -g "{title}"'
catches = r'^\s+\d+\) \[chromium\] › e2e/ai-suggest\.spec\.ts:\d+:\d+ › AI bowl suggestions in the builder › ' + title
assert not subprocess.run(['git', 'status', '--porcelain'], cwd=ROOT, capture_output=True, text=True).stdout, 'tree not clean'
subprocess.run([sys.executable, '-I', '<scratch>/breaks.py', b, ROOT], check=True)
r = subprocess.run(['node', 'evals/planted/add-case.mjs', '--id', cid, '--pr', str(pr), '--review', review,
                    '--finding', finding, '--defect', defect, '--job', 'e2e', '--check', check,
                    '--catches', catches, '--tier', 'e2e'], cwd=ROOT)
print('add-case exit', r.returncode)
sys.exit(r.returncode)
