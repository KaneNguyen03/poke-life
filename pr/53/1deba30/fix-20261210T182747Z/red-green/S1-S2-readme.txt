S1 and S2 are README text; red is 24f75b5's paragraph, green the head's (docs/quality/README.md)

== 24f75b5
**What `qa.test.sh` prints when a test fails.** `ran` prints the failing file's output. It masks
raw tailnet-range addresses, `.ts.net` host names and report-server links, then runs the log
guard's own rules (`scripts/qa/gitleaks-logs.toml`, with `save-log.sh`'s flags) over the text and
prints `<line held back by the log guard: <rule>>` in place of each line they flag. If gitleaks is
missing, fails or does not finish, it prints one line saying so and none of the output. This holds
back the forms an accident produces: the raw forms, and the percent, base64, hex and `\u`
encodings that `qa.test.sh` pins. It is not a sanitizer: gitleaks' verdict on a text moves with
what surrounds it, so output built around three of its mechanisms can print whole:

- it reads a file in chunks of 100,000 bytes, extended to the next blank line or by at most
  25,000 bytes, and does not see a match across a cut;
- it skips a file whose first chunk carries a binary file signature, some of them at fixed offsets;
- it tries a rule only on a chunk that holds one of that rule's keywords.

`save-log.sh` scans the saved log with the same scanner and rules, so it can miss the same
crafted text: a log built around a signature at a fixed offset can pass it and reach `qa-logs`.
So neither the public CI log of `qa-scripts` nor `qa-logs` is guaranteed to refuse such text. An
IPv6 tailnet address followed by a port shows the port only when the address is written in full
or the port has five digits; otherwise the port is masked with the address.

## Scratch folders and throwaway clones
== head 7f86a55deeb5be0c346a0e49baef621d650b76a6
**What `qa.test.sh` prints when a test fails.** `ran` prints the failing file's output. It masks
the raw forms of tailnet-range addresses, `.ts.net` host names and report-server links that its
checks pin, then runs the log
guard's own rules (`scripts/qa/gitleaks-logs.toml`, with `save-log.sh`'s flags) over the text and
prints `<line held back by the log guard: <rule>>` in place of each line they flag. If gitleaks is
missing, fails or does not finish, it prints one line saying so and none of the output. It holds
back the raw forms and the percent, base64, hex and `\u` encodings that `qa.test.sh` pins, but in
output longer than one of the scanner's chunks (about 125,000 bytes with no blank line) an encoded
form that happens to fall across a cut prints whole, crafted or not. It is not a sanitizer:
gitleaks' verdict on a text moves with what surrounds it, so output built around three of its
mechanisms can print whole:

- it reads a file in chunks of 100,000 bytes, extended to the next blank line or by at most
  25,000 bytes, and does not see a match across a cut;
- it skips a file whose first chunk carries a binary file signature, some of them at fixed offsets;
- it tries a rule only on a chunk that holds one of that rule's keywords.

`save-log.sh` scans the saved log with the same scanner and rules, so it can miss the same
crafted text: a log built around a signature at a fixed offset can pass it and reach `qa-logs`.
So neither the public CI log of `qa-scripts` nor `qa-logs` is guaranteed to refuse such text. A
tailnet IPv6 address is matched as its prefix and every hex digit and colon after it, so a port
directly after it is refused and masked with it, as one placeholder.

## Scratch folders and throwaway clones

S1, red: 'This holds back the forms an accident produces', though an encoded form that falls across a chunk cut by accident prints whole. Green: the sentence says that.
S2, red: the port shows 'only when the address is written in full or the port has five digits', which the review found false and which described the parse B1 removes. Green: a port directly after the address is refused and masked with it, which the forms checks pin (rows 'then a five-digit port' and 'then a four-digit port' in forms.txt).
