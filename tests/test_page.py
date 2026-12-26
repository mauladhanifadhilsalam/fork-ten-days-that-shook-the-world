"""The page's script is one scope: a second top-level `var` or `function` of a name already declared there
silently replaces the first. That has broken the page twice (the Faction Map's SIDE labels replaced the
fight's map of blocs to sides; a speed table named VEH replaced the moves' vehicles), with every other
check green. This finds any name declared twice at the top level of src/app.html.

It also looks up in Reed's text every quotation the page's own tables rest on: which buildings were lit and
which streets dark, the snow, the smoke in the hall, what a barricade was made of."""
import json, os, re, sys, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = os.path.join(ROOT, 'src', 'app.html')
BOOK = os.path.join(ROOT, 'cache', 'sections.json')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import storylib as L

# the tables of the page that give Reed's words, and how many quotations each has
QUOTED = {'LIT': 7, 'UNLIT': 2, 'FLICKER': 1, 'SNOWS': 2, 'SNOWFALL': 2, 'HAZE': 3, 'FIREWOOD': 2, 'MANNER': 32, 'AIR': 19, 'QUIET': 1}


def table_quotes(text, name):
    """the quotations in `var NAME = [...]` or `{...}`: every string of three words or more"""
    m = re.search(r'^var ' + name + r' = (.*?)[\]}];', text, re.S | re.M)
    return [q for q in re.findall(r"'([^'\n]*)'", re.sub(r'\s//[^\n]*', '', m.group(1))) if q.count(' ') > 1] if m else []


def script(text):
    """the inline script's lines (the one without src=)"""
    m = re.search(r'<script>\n(.*?)</script>', text, re.S)
    return (m.group(1) if m else text).split('\n')


def top_level_names(lines):
    names = {}

    def declare(part, at):
        m = re.match(r'\s*([A-Za-z_$][\w$]*)', part)
        if m:
            names.setdefault(m.group(1), []).append(at)

    def split(body):
        depth, cur, parts, ended = 0, '', [], False
        for ch in body:
            if ch in '([{':
                depth += 1
            elif ch in ')]}':
                depth -= 1
            if ch == ',' and depth == 0:
                parts.append(cur); cur = ''
            elif ch == ';' and depth == 0:
                parts.append(cur); ended = True; break
            else:
                cur += ch
        if not ended and cur.strip():
            parts.append(cur)
        return parts, ended

    i = 0
    while i < len(lines):
        line = lines[i]
        m = re.match(r'function ([A-Za-z_$][\w$]*)\s*\(', line)
        if m:
            names.setdefault(m.group(1), []).append(i + 1)
        elif line.startswith('var '):
            parts, ended = split(line[4:])
            for p in parts:
                declare(p, i + 1)
            # a declaration that runs on over indented lines: `var A = 1,\n  B = 2;`
            while not ended and i + 1 < len(lines) and lines[i + 1].startswith('  ') and not lines[i + 1].startswith('   '):
                i += 1
                parts, ended = split(lines[i])
                for p in parts:
                    if re.match(r'\s*[A-Za-z_$][\w$]*\s*=', p):
                        declare(p, i + 1)
        i += 1
    return names


class TopLevelNames(unittest.TestCase):
    def test_no_name_is_declared_twice(self):
        with open(PAGE, encoding='utf-8') as fh:
            names = top_level_names(script(fh.read()))
        twice = {k: v for k, v in names.items() if len(v) > 1}
        self.assertFalse(twice, f'declared more than once at the top level of src/app.html (line numbers in the script): {twice}')

    def test_the_check_sees_a_continued_declaration(self):
        names = top_level_names(['var A = 1,', '  VEH = { a: 1 };', 'var VEH = 2;', 'function f() {', '  var VEH = 3;', '}'])
        self.assertEqual(names.get('VEH'), [2, 3], 'a name on the continuation line of a var counts; one inside a function does not')


class ReedsWords(unittest.TestCase):
    def test_every_table_has_its_quotations(self):
        with open(PAGE, encoding='utf-8') as fh:
            text = fh.read()
        self.assertEqual({k: len(table_quotes(text, k)) for k in QUOTED}, QUOTED)

    @unittest.skipUnless(os.path.exists(BOOK), 'no cache/sections.json: run python3 -I tools/text.py cache')
    def test_each_quotation_is_in_the_book(self):
        with open(PAGE, encoding='utf-8') as fh:
            text = fh.read()
        with open(BOOK, encoding='utf-8') as fh:
            book = L.Book(json.load(fh))
        missing = [(k, q) for k in QUOTED for q in table_quotes(text, k) if L.norm(q) not in book.all]
        self.assertFalse(missing, f'not in Reed\'s text: {missing}')


if __name__ == '__main__':
    unittest.main()
