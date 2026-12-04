#!/usr/bin/env python3
# AB:LEARN.GATE-DATA:START
"""gate.md -> src/data/learn/gates/PYG-n.json  (Packet F1, DECISIONS_LEARN.md 19w)

Reads the learner-visible parts of a gate source and writes ONE JSON document per gate.
  - Shipped:     "What the learner sees" and "Answer (hidden until opened)".
  - Never shipped: "Notes for Hari". The text of that part, and the words "Not taught" / "Not checked", never reach a JSON file (a test checks it).
  - Deterministic: the same sources always give the same bytes (UTF-8, LF, compact separators, fixed key order).

Usage:
  python tools/gate_md_to_json.py                 write all gates (sources: tools/gate_src/python_*/gate.md, out: src/data/learn/gates)
  python tools/gate_md_to_json.py --check         write nothing; exit 1 when a committed JSON differs from what the sources give
  python tools/gate_md_to_json.py --src DIR --out DIR

The shape (GateDoc) is described in src/data/learn/gates/gateDoc.ts. A markdown subset is read: paragraphs, bullet and numbered lists
(nested, with code blocks inside an item), fenced code, tables, **bold**, *italic*, `code` and the small $math$ of the sources
(\\times \\cdot \\bmod \\text{} \\frac{}{}), which becomes plain text. Anything else stops the run with a message that names the file and line.
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = ROOT / "tools" / "gate_src"
DEFAULT_OUT = ROOT / "src" / "data" / "learn" / "gates"


class GateError(Exception):
    pass


# ---------------------------------------------------------------- inline
def math_text(s: str) -> str:
    """The few LaTeX words of the sources, as plain text."""
    def frac(m):
        a, b = m.group(1).strip(), m.group(2).strip()
        wrap = lambda x: f"({x})" if " " in x else x
        return f"{wrap(a)} / {wrap(b)}"
    s = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", frac, s)
    s = re.sub(r"\\text\{([^{}]*)\}", r"\1", s)
    s = s.replace("\\times", "\u00d7").replace("\\cdot", "\u00b7").replace("\\bmod", "mod")
    s = re.sub(r"\s+", " ", s).strip()
    if re.search(r"[\\{}^_]", s):
        raise GateError(f"math not understood: ${s}$")
    return s


def merge(parts):
    out = []
    for p in parts:
        if isinstance(p, str):
            if p == "":
                continue
            if out and isinstance(out[-1], str):
                out[-1] += p
                continue
        out.append(p)
    return out


def inline(text: str):
    """Inline = list of: str | {"c": code} | {"b": Inline} | {"i": Inline}"""
    parts = []
    i, n = 0, len(text)
    buf = []

    def flush():
        if buf:
            parts.append("".join(buf))
            buf.clear()

    while i < n:
        ch = text[i]
        if ch == "`":
            j = i
            while j < n and text[j] == "`":
                j += 1
            fence = text[i:j]
            k = text.find(fence, j)
            if k < 0:
                raise GateError(f"open backtick in: {text[:80]}")
            flush()
            code = text[j:k]
            if len(fence) > 1 and code.startswith(" ") and code.endswith(" "):
                code = code[1:-1]
            parts.append({"c": code})
            i = k + len(fence)
        elif text.startswith("**", i):
            k = find_close(text, i + 2, "**")
            if k < 0:
                raise GateError(f"open ** in: {text[:80]}")
            flush()
            parts.append({"b": inline(text[i + 2:k])})
            i = k + 2
        elif ch == "*" and i + 1 < n and not text[i + 1].isspace() and (i == 0 or not text[i - 1].isalnum()):
            k = find_close(text, i + 1, "*")
            if k > 0 and not text[k - 1].isspace():
                flush()
                parts.append({"i": inline(text[i + 1:k])})
                i = k + 1
            else:
                buf.append(ch)
                i += 1
        elif ch == "$":
            k = text.find("$", i + 1)
            if k < 0:
                raise GateError(f"open $ in: {text[:80]}")
            buf.append(math_text(text[i + 1:k]))
            i = k + 1
        elif ch == "\\" and i + 1 < n and text[i + 1] in "*`$\\|_":
            buf.append(text[i + 1])
            i += 2
        else:
            buf.append(ch)
            i += 1
    flush()
    return merge(parts)


def find_close(text, start, mark):
    """The next `mark` at or after start that is not inside a code span."""
    i = start
    while i < len(text):
        if text[i] == "`":
            j = i
            while j < len(text) and text[j] == "`":
                j += 1
            k = text.find(text[i:j], j)
            if k < 0:
                return -1
            i = k + (j - i)
            continue
        if text.startswith(mark, i):
            if mark == "*" and text.startswith("**", i):
                i += 2
                continue
            return i
        i += 1
    return -1


def plain(inl) -> str:
    out = []
    for p in inl:
        if isinstance(p, str):
            out.append(p)
        elif "c" in p:
            out.append(p["c"])
        else:
            out.append(plain(p.get("b", p.get("i", []))))
    return "".join(out)


# ---------------------------------------------------------------- blocks
FENCE = re.compile(r"^(\s*)```([A-Za-z]*)\s*$")
ULI = re.compile(r"^(\s*)([-*])\s+(.*)$")
OLI = re.compile(r"^(\s*)(\d+)\.\s+(.*)$")
HEAD = re.compile(r"^(#{3,4})\s+(.*)$")
LANGS = {"python": "python", "py": "python", "text": "text", "": "text", "sh": "sh", "bash": "sh", "console": "sh"}


def indent_of(line):
    return len(line) - len(line.lstrip(" "))


def parse_table(rows, where):
    def cells(line):
        s = line.strip()
        if s.startswith("|"):
            s = s[1:]
        if s.endswith("|") and not s.endswith("\\|"):
            s = s[:-1]
        out, cur, code = [], "", False
        i = 0
        while i < len(s):
            c = s[i]
            if c == "`":
                code = not code
            if c == "\\" and i + 1 < len(s) and s[i + 1] == "|":
                cur += "|"
                i += 2
                continue
            if c == "|" and not code:
                out.append(cur.strip())
                cur = ""
            else:
                cur += c
            i += 1
        out.append(cur.strip())
        return out
    if len(rows) < 2 or not re.match(r"^\s*\|?\s*:?-{3,}", rows[1]):
        raise GateError(f"{where}: a table needs a header and a separator line")
    head = cells(rows[0])
    body = [cells(r) for r in rows[2:]]
    for r in body:
        if len(r) != len(head):
            raise GateError(f"{where}: a table row has {len(r)} cells, the header has {len(head)}: {rows[0][:60]}")
    return {"t": "table", "head": [inline(h) for h in head], "rows": [[inline(c) for c in r] for r in body]}


def is_block_start(line):
    return bool(FENCE.match(line) or ULI.match(line) or OLI.match(line) or HEAD.match(line) or line.lstrip().startswith("|"))


def parse_blocks(lines, where, top=False):
    """lines: list[str] (already dedented to this level). Returns a list of Block."""
    blocks = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        if line.strip() == "":
            i += 1
            continue
        m = FENCE.match(line)
        if m:
            pad = len(m.group(1))
            lang = m.group(2)
            if lang not in LANGS:
                raise GateError(f"{where}: code language {lang!r} is not known")
            j = i + 1
            code = []
            while j < n and not FENCE.match(lines[j]):
                code.append(lines[j][pad:] if lines[j][:pad].strip() == "" else lines[j])
                j += 1
            if j >= n:
                raise GateError(f"{where}: a code block is not closed")
            blocks.append({"t": "code", "lang": LANGS[lang], "x": "\n".join(code)})
            i = j + 1
            continue
        m = HEAD.match(line)
        if m:
            blocks.append({"t": "h", "lvl": len(m.group(1)), "x": inline(m.group(2).strip())})
            i += 1
            continue
        if line.lstrip().startswith("|"):
            j = i
            while j < n and lines[j].lstrip().startswith("|"):
                j += 1
            blocks.append(parse_table(lines[i:j], where))
            i = j
            continue
        m_ul, m_ol = ULI.match(line), OLI.match(line)
        if m_ul or m_ol:
            ordered = m_ol is not None
            base = indent_of(line)
            items = []
            start = int(m_ol.group(2)) if ordered else None
            j = i
            while j < n:
                cur = lines[j]
                mm = (OLI if ordered else ULI).match(cur)
                if not mm or indent_of(cur) != base:
                    break
                marker_w = (len(mm.group(2)) + 1) if ordered else 1
                content_indent = base + marker_w + 1
                first = mm.group(3)
                body = [first]
                j += 1
                while j < n:
                    nxt = lines[j]
                    if nxt.strip() == "":
                        # blank: the item goes on only when the next non-blank line is indented more than the marker
                        k = j
                        while k < n and lines[k].strip() == "":
                            k += 1
                        if k < n and indent_of(lines[k]) > base:
                            body.extend([""] * (k - j))
                            j = k
                            continue
                        break
                    if indent_of(nxt) > base:
                        body.append(nxt[content_indent:] if indent_of(nxt) >= content_indent else nxt.lstrip(" "))
                        j += 1
                        continue
                    break
                # the first paragraph of the item = its lines up to a blank line or a nested block
                k = 1
                para = [body[0]]
                while k < len(body) and body[k].strip() != "" and not is_block_start(body[k]):
                    para.append(body[k].strip())
                    k += 1
                rest = parse_blocks(body[k:], where)
                item = {"x": inline(" ".join(s.strip() for s in para))}
                if rest:
                    item["more"] = rest
                items.append(item)
                # skip blank lines between items of one list
                while j < n and lines[j].strip() == "":
                    k2 = j
                    while k2 < n and lines[k2].strip() == "":
                        k2 += 1
                    if k2 < n and (OLI if ordered else ULI).match(lines[k2]) and indent_of(lines[k2]) == base:
                        j = k2
                    break
            blk = {"t": "ol" if ordered else "ul", "li": items}
            if ordered and start != 1:
                blk["start"] = start
            blocks.append(blk)
            i = j
            continue
        # paragraph
        j = i
        para = []
        while j < n and lines[j].strip() != "" and not (j > i and is_block_start(lines[j])):
            para.append(lines[j].strip())
            j += 1
        x = inline(" ".join(para))
        blocks.append(paragraph_block(x))
        i = j
    return blocks


def paragraph_block(x):
    """A paragraph that is only a bold label (with at most a short bracket after it) is a small heading; one that opens with a bold label is a lead."""
    if x and isinstance(x[0], dict) and "b" in x[0]:
        tail = x[1:]
        tail_text = plain(tail).strip() if tail else ""
        if not tail or (len(tail) == 1 and isinstance(tail[0], str) and re.fullmatch(r"\s*\([^)]{0,40}\)\s*", tail[0])):
            return {"t": "h", "lvl": 4, "x": x}
        return {"t": "lead", "x": x}
    return {"t": "p", "x": x}


# ---------------------------------------------------------------- the gate
def split_fenced(lines, marker_re):
    """Indexes of the lines that match marker_re and are not inside a fenced code block."""
    hits, fenced = [], False
    for i, l in enumerate(lines):
        if FENCE.match(l):
            fenced = not fenced
            continue
        if not fenced and marker_re.match(l):
            hits.append(i)
    return hits


def parse_gate(path: Path):
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    lines = text.split("\n")
    where = path.parent.name
    h1 = re.match(r"^# `([a-z]+/[A-Z])` .*\((PYG-\d+)\)\s*$", lines[0])
    if not h1:
        raise GateError(f"{where}: the first line is not '# `python/A` ... (PYG-n)'")
    region, tag = h1.group(1), h1.group(2)

    h2 = split_fenced(lines, re.compile(r"^## "))
    names = {lines[i]: i for i in h2}
    try:
        a_learn = names["## What the learner sees"]
        a_answer = names["## Answer (hidden until opened)"]
        a_notes = next(i for i in h2 if lines[i].startswith("## Notes for Hari"))
    except (KeyError, StopIteration):
        raise GateError(f"{where}: the three parts (learner, answer, notes) were not found")
    if not (a_learn < a_answer < a_notes):
        raise GateError(f"{where}: the parts are not in the order learner, answer, notes")

    def strip_rule(seg):
        seg = list(seg)
        while seg and seg[-1].strip() in ("", "---"):
            seg.pop()
        while seg and seg[0].strip() in ("", "---"):
            seg.pop(0)
        return seg

    learn = strip_rule(lines[a_learn + 1:a_answer])
    answer = strip_rule(lines[a_answer + 1:a_notes])

    # the title line
    li = 0
    while learn[li].strip() == "":
        li += 1
    tl = re.match(r"^\*\*(.+?)\*\* \(hard version\) \u00b7 region `([a-z]+/[A-Z])` \u00b7 tag `(PYG-\d+)` \u00b7 time seed (\d+) minutes \(estimate\)\s*$", learn[li])
    if not tl:
        raise GateError(f"{where}: the title line is not '**Title** (hard version) \u00b7 region `x/A` \u00b7 tag `PYG-n` \u00b7 time seed N minutes (estimate)'")
    title, region2, tag2, seed = tl.group(1), tl.group(2), tl.group(3), int(tl.group(4))
    if (region2, tag2) != (region, tag):
        raise GateError(f"{where}: the title line and the first line name different gates")
    rest = learn[li + 1:]

    # Uses / Pulls in / Needs next, then the two steps
    steps = split_fenced(rest, re.compile(r"^### Step [12]: "))
    if len(steps) != 2:
        raise GateError(f"{where}: expected Step 1 and Step 2, found {len(steps)} step headings")
    pre = rest[:steps[0]]
    s1 = rest[steps[0] + 1:steps[1]]
    s2_head = rest[steps[1]]
    s2 = rest[steps[1] + 1:]
    if not rest[steps[0]].startswith("### Step 1: the small task"):
        raise GateError(f"{where}: Step 1 heading changed")
    m2 = re.match(r"^### Step 2: the gate\. (.+?)\s*$", s2_head)
    if not m2:
        raise GateError(f"{where}: Step 2 heading is not '### Step 2: the gate. <title>'")

    uses = None
    pulls = []
    newlock = None
    k = 0
    while k < len(pre):
        l = pre[k]
        if l.startswith("Uses: "):
            uses = [u.strip() for u in l[len("Uses: "):].split(",")]
            if not all(re.fullmatch(r"[A-Z]{2}-\d+", u) for u in uses):
                raise GateError(f"{where}: the Uses line holds something that is not an item id: {uses}")
        elif l.startswith("Pulls in"):
            j = k + 1
            while j < len(pre) and pre[j].strip() == "":
                j += 1
            if j < len(pre) and pre[j].lstrip().startswith("|"):
                e = j
                while e < len(pre) and pre[e].lstrip().startswith("|"):
                    e += 1
                tb = parse_table(pre[j:e], where)
                if [plain(h) for h in tb["head"]] != ["From", "Items", "Used for"]:
                    raise GateError(f"{where}: the Pulls in table has other columns than From, Items, Used for")
                for row in tb["rows"]:
                    items = [s.strip() for s in plain(row[1]).split(",")]
                    if not all(re.fullmatch(r"[A-Z]{2}-\d+", s) for s in items):
                        raise GateError(f"{where}: a Pulls in row names something that is not an item id: {items}")
                    pulls.append({"from": plain(row[0]), "items": items, "usedFor": row[2]})
                k = e - 1
        elif l.startswith("Needs next:"):
            lock = re.search(r"\*\*a new lock\.\*\*|\*\*one new lock", l)
            newlock = re.findall(r"`([a-z]+/[A-Z])`", l) if lock else []
        k += 1
    if uses is None:
        raise GateError(f"{where}: no Uses line")

    doc = {
        "tag": tag,
        "region": region,
        "title": title,
        "seedMinutes": seed,
        "uses": uses,
        "pulls": pulls,
        "step1": parse_blocks(s1, where + " step 1"),
        "step2": {"title": m2.group(1), "blocks": parse_blocks(s2, where + " step 2")},
        "answer": parse_blocks(answer, where + " answer"),
    }
    return doc, newlock


def dump(doc) -> str:
    return json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", type=Path, default=DEFAULT_SRC)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--check", action="store_true", help="write nothing; exit 1 when a committed file differs")
    a = ap.parse_args(argv)
    files = sorted(a.src.glob("python_*/gate.md"))
    if not files:
        print(f"no gate.md under {a.src}", file=sys.stderr)
        return 2
    bad = 0
    seen = set()
    for f in files:
        try:
            doc, _ = parse_gate(f)
        except GateError as e:
            print(f"STOP {e}", file=sys.stderr)
            return 1
        seen.add(doc["tag"])
        text = dump(doc)
        target = a.out / f"{doc['tag']}.json"
        if a.check:
            # a Windows checkout (git autocrlf) turns the committed JSON into CRLF; the file is the same file, so the line ends are not compared
            if not target.exists() or target.read_bytes().replace(b"\r\n", b"\n") != text.encode("utf-8"):
                print(f"DIFFERS {target}", file=sys.stderr)
                bad += 1
        else:
            a.out.mkdir(parents=True, exist_ok=True)
            with open(target, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(text)
            print(f"wrote {target.relative_to(ROOT) if target.is_relative_to(ROOT) else target} ({len(text)} bytes)")
    print(f"{len(seen)} gates: {', '.join(sorted(seen, key=lambda t: int(t.split('-')[1])))}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
# AB:LEARN.GATE-DATA:END
