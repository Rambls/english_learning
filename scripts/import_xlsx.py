#!/usr/bin/env python3
"""
Rebuilds supabase/seed/words.json from an Excel vocabulary file (standard library only).

    python3 scripts/import_xlsx.py "English Vocabulary.xlsx"

Expected header row (first sheet):
    English | <translation column> [| <another translation column> ...] | Learning | Learned
A translation column is recognised by its header name (see LANGS below). To support another
language, add its header to LANGS and its code to src/locales if it should also be an
interface language. To change the words in the app, add a database migration.
The dictionary data (supabase/seed/dict.json) is not touched.
"""
import html
import json
import re
import sys
import zipfile

# header text (lower case) -> language code
LANGS = {
    "український переклад": "uk",
    "ukrainian": "uk",
    "polish": "pl",
    "polski": "pl",
    "russian": "ru",
    "русский": "ru",
}


def col_index(ref):
    n = 0
    for ch in ref:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_rows(path):
    z = zipfile.ZipFile(path)
    shared = [
        html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", si, re.S)))
        for si in re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode(), re.S)
    ]
    sheet = z.read("xl/worksheets/sheet1.xml").decode()
    rows = []
    for row in re.findall(r"<row [^>]*>(.*?)</row>", sheet, re.S):
        cells = {}
        for ref, attrs, body in re.findall(r'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)', row, re.S):
            v = re.search(r"<v>(.*?)</v>", body or "")
            if v:
                cells[col_index(ref)] = shared[int(v.group(1))] if 't="s"' in attrs else v.group(1)
        rows.append(cells)
    return rows


def main(path):
    rows = read_rows(path)
    header = {i: str(v).strip().lower() for i, v in rows[0].items()}
    en_col = next(i for i, h in header.items() if h == "english")
    langs = {i: LANGS[h] for i, h in header.items() if h in LANGS}
    learned_col = next((i for i, h in header.items() if h == "learned"), None)
    if not langs:
        sys.exit("No known translation column in the header: %s" % list(header.values()))

    words = []
    for r in rows[1:]:
        en = str(r.get(en_col, "")).strip()
        tr = {code: str(r[i]).strip() for i, code in langs.items() if str(r.get(i, "")).strip()}
        if en and tr:
            words.append({"en": en, "tr": tr, "learned": learned_col is not None and r.get(learned_col) == "1"})

    with open("supabase/seed/words.json", "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("Wrote %d words, languages: %s" % (len(words), ", ".join(sorted(set(langs.values())))))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
