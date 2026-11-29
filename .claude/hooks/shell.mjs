// A small POSIX/bash lexer for the agent guard (guard.mjs). It turns a command line into the
// simple commands the shell would run, so that each can be judged, and reports what it cannot
// follow instead of guessing. No dependencies: the hook runs in a fresh clone before `npm ci`.
//
// parseShell(text) -> { commands, unfollowable }
//   commands: [{ words, raw, redirects, inputs, heredocs, pipeInto }]
//     words      the words with quotes removed (substitutions left as their text)
//     raw        the source text of the command
//     redirects  targets of > >> >| &> (files written)
//     inputs     targets of < <> (files read)
//     heredocs   [{ quoted, body }] for << and <<- on this command
//     pipeInto   the command its stdout is piped into, or null
//   Commands inside $(...), `...`, <(...), >(...), ( ... ) and { ...; } are listed too, as separate
//   commands, because the shell runs them.
//   unfollowable: null, or a sentence naming what could not be read (an unterminated quote or
//   substitution, a here-document without its end line).
//
// Here-document bodies are returned as text; guard.mjs decides whether the body is a program
// (fed to a shell or an interpreter) or data. Substitutions inside an unquoted body are run by the
// shell, so they are listed as commands here.

const SEPARATORS = new Set([';', '&', '|', '\n']);

export function parseShell(text, depth = 0) {
  const commands = [];
  let unfollowable = null;
  if (depth > 20) return { commands, unfollowable: 'commands nested more than 20 levels deep' };
  const fail = (why) => {
    if (!unfollowable) unfollowable = why;
  };
  // Run a nested piece of shell text and take its commands.
  const nested = (inner) => {
    const r = parseShell(inner, depth + 1);
    commands.push(...r.commands);
    if (r.unfollowable) fail(r.unfollowable);
  };

  let cur = null;
  const start = (at) => {
    cur = {
      words: [],
      raw: '',
      redirects: [],
      inputs: [],
      heredocs: [],
      pipeInto: null,
      _start: at,
    };
  };
  const pendingHeredocs = []; // [{ cmd, delim, quoted, strip }]
  let prevPiped = null;
  const finish = (at, sep) => {
    if (
      cur &&
      (cur.words.length || cur.redirects.length || cur.inputs.length || cur.heredocs.length)
    ) {
      cur.raw = text.slice(cur._start, at).trim();
      delete cur._start;
      commands.push(cur);
      if (prevPiped) prevPiped.pipeInto = cur;
      prevPiped = sep === '|' ? cur : null;
    } else if (sep !== '|') prevPiped = null;
    cur = null;
  };

  // Reads from i to the matching close of an opening paren at i-1 (or of `${`), honouring quotes,
  // escapes and nesting. Returns [innerText, indexOfClose] or null when unterminated.
  const balanced = (i, open, close) => {
    let d = 1;
    let j = i;
    while (j < text.length) {
      const c = text[j];
      if (c === '\\') {
        j += 2;
        continue;
      }
      if (c === "'") {
        const k = text.indexOf("'", j + 1);
        if (k < 0) return null;
        j = k + 1;
        continue;
      }
      if (c === '"') {
        let k = j + 1;
        while (k < text.length && text[k] !== '"') k += text[k] === '\\' ? 2 : 1;
        if (k >= text.length) return null;
        j = k + 1;
        continue;
      }
      if (c === '`') {
        let k = j + 1;
        while (k < text.length && text[k] !== '`') k += text[k] === '\\' ? 2 : 1;
        if (k >= text.length) return null;
        j = k + 1;
        continue;
      }
      if (c === open) d++;
      if (c === close && --d === 0) return [text.slice(i, j), j];
      j++;
    }
    return null;
  };

  // Reads one word starting at i. Returns [value, nextIndex]; substitutions are followed.
  const readWord = (i) => {
    let value = '';
    while (i < text.length) {
      const c = text[i];
      if (
        /\s/.test(c) ||
        SEPARATORS.has(c) ||
        c === '<' ||
        c === '>' ||
        c === ')' ||
        (c === '(' && value === '')
      )
        break;
      if (c === '\\') {
        if (text[i + 1] === '\n') {
          i += 2;
          continue;
        }
        value += text[i + 1] ?? '';
        i += 2;
        continue;
      }
      if (c === "'") {
        const k = text.indexOf("'", i + 1);
        if (k < 0) {
          fail('an unterminated single quote');
          return [value + text.slice(i + 1), text.length];
        }
        value += text.slice(i + 1, k);
        i = k + 1;
        continue;
      }
      if (c === '$' && text[i + 1] === "'") {
        // ANSI-C quoting: escapes are interpreted; read it literally enough for judging.
        let k = i + 2;
        let s = '';
        while (k < text.length && text[k] !== "'") {
          if (text[k] === '\\' && k + 1 < text.length) {
            const e = text[k + 1];
            s += { n: '\n', t: '\t', "'": "'", '\\': '\\' }[e] ?? e;
            k += 2;
          } else s += text[k++];
        }
        if (k >= text.length) fail("an unterminated $'...' quote");
        value += s;
        i = k + 1;
        continue;
      }
      if (c === '"') {
        let k = i + 1;
        let s = '';
        while (k < text.length && text[k] !== '"') {
          if (text[k] === '\\' && k + 1 < text.length) {
            const e = text[k + 1];
            s += '$`"\\\n'.includes(e) ? (e === '\n' ? '' : e) : `\\${e}`;
            k += 2;
            continue;
          }
          if (text[k] === '$' && text[k + 1] === '(' && text[k + 2] !== '(') {
            const b = balanced(k + 2, '(', ')');
            if (!b) {
              fail('an unterminated $( inside double quotes');
              return [value + s, text.length];
            }
            nested(b[0]);
            s += text.slice(k, b[1] + 1);
            k = b[1] + 1;
            continue;
          }
          if (text[k] === '`') {
            let m = k + 1;
            while (m < text.length && text[m] !== '`') m += text[m] === '\\' ? 2 : 1;
            if (m >= text.length) {
              fail('an unterminated backtick inside double quotes');
              return [value + s, text.length];
            }
            nested(text.slice(k + 1, m).replace(/\\(.)/g, '$1'));
            s += text.slice(k, m + 1);
            k = m + 1;
            continue;
          }
          s += text[k++];
        }
        if (k >= text.length) {
          fail('an unterminated double quote');
          return [value + s, text.length];
        }
        value += s;
        i = k + 1;
        continue;
      }
      if (c === '$' && text[i + 1] === '(' && text[i + 2] === '(') {
        const b = balanced(i + 3, '(', ')');
        if (!b || text[b[1] + 1] !== ')') {
          fail('an unterminated $(( arithmetic');
          return [value, text.length];
        }
        value += text.slice(i, b[1] + 2);
        i = b[1] + 2;
        continue;
      }
      if (c === '$' && text[i + 1] === '(') {
        const b = balanced(i + 2, '(', ')');
        if (!b) {
          fail('an unterminated $(');
          return [value, text.length];
        }
        nested(b[0]);
        value += text.slice(i, b[1] + 1);
        i = b[1] + 1;
        continue;
      }
      if (c === '$' && text[i + 1] === '{') {
        const b = balanced(i + 2, '{', '}');
        if (!b) {
          fail('an unterminated ${');
          return [value, text.length];
        }
        value += text.slice(i, b[1] + 1);
        i = b[1] + 1;
        continue;
      }
      if (c === '`') {
        let m = i + 1;
        while (m < text.length && text[m] !== '`') m += text[m] === '\\' ? 2 : 1;
        if (m >= text.length) {
          fail('an unterminated backtick');
          return [value, text.length];
        }
        nested(text.slice(i + 1, m).replace(/\\(.)/g, '$1'));
        value += text.slice(i, m + 1);
        i = m + 1;
        continue;
      }
      value += c;
      i++;
    }
    return [value, i];
  };

  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '\n') {
      finish(i, '\n');
      i++;
      // Here-document bodies start on the line after their operator.
      while (pendingHeredocs.length) {
        const h = pendingHeredocs.shift();
        const lines = [];
        let found = false;
        while (i <= text.length) {
          const end = text.indexOf('\n', i);
          const line = text.slice(i, end < 0 ? text.length : end);
          i = end < 0 ? text.length + 1 : end + 1;
          if ((h.strip ? line.replace(/^\t+/, '') : line) === h.delim) {
            found = true;
            break;
          }
          lines.push(line);
          if (end < 0) break;
        }
        if (!found) fail(`a here-document without its end line ${h.delim}`);
        const body = lines.join('\n');
        h.cmd.heredocs.push({ quoted: h.quoted, body });
        // The shell expands $(...) and `...` in an unquoted body.
        if (!h.quoted) {
          const r = parseShell(
            `: ${body.replace(/[\\"]/g, '\\$&').replace(/^/, '"').concat('"')}`,
            depth + 1,
          );
          commands.push(...r.commands.filter((x) => x.words[0] !== ':'));
          if (r.unfollowable) fail(r.unfollowable);
        }
      }
      if (i > text.length) i = text.length;
      continue;
    }
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === '#' && (!cur || cur.raw === '') && (i === 0 || /\s|[;&|(]/.test(text[i - 1]))) {
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }
    if (c === ';' || c === '&' || c === '|') {
      let sep = c;
      if ((c === '&' && text[i + 1] === '&') || (c === '|' && text[i + 1] === '|')) {
        sep = c + c;
        i += 2;
      } else if (c === '|' && text[i + 1] === '&') {
        sep = '|';
        i += 2;
      } else if (c === '&' && text[i + 1] === '>') {
        // &> file: a redirect, not a separator
        if (!cur) start(i);
        i += text[i + 2] === '>' ? 3 : 2;
        while (/[ \t]/.test(text[i] ?? '')) i++;
        const [w, n] = readWord(i);
        cur.redirects.push(w);
        i = n;
        continue;
      } else i++;
      finish(i - sep.length, sep === '|' ? '|' : sep);
      continue;
    }
    if ((c === '<' || c === '>') && text[i + 1] === '(') {
      const b = balanced(i + 2, '(', ')');
      if (!b) {
        fail(`an unterminated ${c}(`);
        break;
      }
      nested(b[0]);
      if (!cur) start(i);
      cur.words.push(`${c}(...)`);
      i = b[1] + 1;
      continue;
    }
    if (c === '(' || c === '{' || c === '}' || c === ')') {
      if (c === '(') {
        const b = balanced(i + 1, '(', ')');
        if (!b) {
          fail('an unterminated (');
          break;
        }
        finish(i, ';');
        nested(b[0]);
        i = b[1] + 1;
        continue;
      }
      // { and } as group delimiters, ) closing what we did not open: separators.
      if (
        (c === '{' || c === '}') &&
        cur &&
        cur.words.length &&
        !/\s/.test(text[i + 1] ?? ' ') &&
        c === '{'
      ) {
        const [w, n] = readWord(i);
        cur.words.push(w);
        i = n;
        continue;
      }
      finish(i, ';');
      i++;
      continue;
    }
    if (c === '<' || c === '>' || (/\d/.test(c) && /^\d+[<>]/.test(text.slice(i, i + 4)))) {
      if (!cur) start(i);
      let j = i;
      while (/\d/.test(text[j])) j++;
      let op = text[j];
      j++;
      while ('<>&|-'.includes(text[j] ?? '') && op.length < 3) op += text[j++];
      if (op.startsWith('<<<')) {
        while (/[ \t]/.test(text[j] ?? '')) j++;
        const [, n] = readWord(j); // here-string: data, but its substitutions were followed
        i = n;
        continue;
      }
      if (op.startsWith('<<')) {
        const strip = op.endsWith('-');
        while (/[ \t]/.test(text[j] ?? '')) j++;
        const quoted =
          /['"\\]/.test(text.slice(j, j + 1)) || /^[^\s;&|]*['"\\]/.test(text.slice(j));
        const [delim, n] = readWord(j);
        pendingHeredocs.push({ cmd: cur, delim, quoted, strip });
        i = n;
        continue;
      }
      if (/&\d*-?$/.test(op)) {
        // >&2, 2>&1, <&0: duplicates a descriptor, names no file
        while (/[\d-]/.test(text[j] ?? '')) j++;
        i = j;
        continue;
      }
      while (/[ \t]/.test(text[j] ?? '')) j++;
      const [w, n] = readWord(j);
      if (op[0] === '>' || op === '&>') cur.redirects.push(w);
      else cur.inputs.push(w);
      i = n;
      continue;
    }
    if (!cur) start(i);
    const [w, n] = readWord(i);
    if (n === i) {
      i++;
      continue;
    }
    cur.words.push(w);
    i = n;
  }
  finish(text.length, ';');
  if (pendingHeredocs.length)
    fail(`a here-document without its end line ${pendingHeredocs[0].delim}`);
  return { commands, unfollowable };
}
