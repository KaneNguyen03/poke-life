# Re-review of #57 at 230b888ffcec36ada2b68236b472425c9cb779ba
Scratch <scratch> (clone = head; merge with main b613d9f is a no-op).
- 0033325 is an ancestor; 4 commits 4d1a2de 1b554d1 aeda2ff 230b888; +36 -22 over 4 files; vs main: 7 files, 674+74=748.
- Code diff read: S1-S3 prose removed (type tags kept); N1 `&& !INFRA.includes(target.module)` at the reexport branch, message reworded; N2 two invalid cases; pure PURE one-line @type.
- Docs diff read: layer row + enforced row "another product module"; three Does-not-see routes; N5 sentences. True per first-round probes.
- Possible note: the new reexport message says "a module exports only its own code" while infra re-exports are now allowed.
- Baseline 01-16 all EXIT 0 on 230b888 (int 27/267, guards 75/75, module-table 9/9 + OK 15 rows, scope fix 7 files, title ok, gitleaks 12 commits no leaks, audit 1 low). Config tests 97 (89 rule/config). DB destroyed (logs/17).
- Privacy: 4 commits, body, answer comment, author logs: clean (hunter2/db.internal is main's http-foundation.test.ts fixture).
- Body: 40 lines incl attribution (line 40); 6 headings; size line present (748 vs 600, history). CI on 230b888 all green; CodeRabbit skipping.
- S1-S3 fixed, no other comment added.
- N1 probes (logs/20): H01-H11 refused, V01-V04 pass. Page examples (21) all refused; legit (22-24) all pass incl L15/L16, L14 by design; bypass (25) same as round 1.
- Mutations (26): 40, 38 killed; K05/K07 killed by exactly their new case; survivors K24, K34 (harmless). 
- New cases red (28): on 0033325's rule exactly the 2 N1 valid cases fail (87/89); on main's rule 59/89 fail incl the 2 N2 cases. Module-table one-side (27): 0 / 1 / 1.
