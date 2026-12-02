#!/usr/bin/env python3
"""Compile the QCM bank: qbank/y<N>/*.txt  ->  web/content/qcm/y<N>.json

Source format (one file per module, UTF-8):

    @ l1234abcd Titre du cours          <- the lesson the next questions belong to (id from catalog.json)
    ? Texte de la question
    + bonne réponse
    - mauvaise réponse
    - mauvaise réponse
    - mauvaise réponse
    = explication courte (optionnelle)

Exactly one "+" line per question, 3 to 5 options. Lines starting with "#" are comments.
Question ids come from the lesson id + the question text, so they stay the same when files are reordered.
"""
import hashlib, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
SRC = os.path.join(ROOT, 'qbank')
OUT = os.path.join(ROOT, 'web', 'content', 'qcm')


def parse(path, lessons):
    qs, errs, lid, cur = [], [], None, None

    def close(q, ln):
        if not q:
            return
        good = [i for i, (ok, _) in enumerate(q['o']) if ok]
        if len(good) != 1 or not 3 <= len(q['o']) <= 5:
            errs.append(f'{path}:{ln}: question needs 1 right answer and 3-5 options: {q["q"][:60]}')
            return
        qs.append({'l': q['l'], 'q': q['q'], 'o': [t for _, t in q['o']], 'a': good[0], 'e': q.get('e', '')})

    with open(path, encoding='utf-8') as fh:
        for n, raw in enumerate(fh, 1):
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            tag, text = line[0], line[1:].strip()
            if tag == '@':
                close(cur, n); cur = None
                lid = text.split()[0]
                if lid not in lessons:
                    errs.append(f'{path}:{n}: unknown lesson id {lid}')
            elif tag == '?':
                close(cur, n)
                cur = {'l': lid, 'q': text, 'o': []}
            elif tag in '+-' and cur:
                cur['o'].append((tag == '+', text))
            elif tag == '=' and cur:
                cur['e'] = text
            else:
                errs.append(f'{path}:{n}: cannot read line: {line[:60]}')
        close(cur, n if 'n' in dir() else 0)
    return qs, errs


def main():
    cat = json.load(open(os.path.join(ROOT, 'web', 'content', 'catalog.json'), encoding='utf-8'))
    year_of = {m['id']: m['y'] for m in cat['MODS']}
    lessons = {c['id']: year_of[c['m']] for c in cat['CAT']}
    os.makedirs(OUT, exist_ok=True)
    errs, total = [], 0
    for y in (1, 2, 3):
        d = os.path.join(SRC, f'y{y}')
        qs = []
        if os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                if f.endswith('.txt'):
                    q, e = parse(os.path.join(d, f), lessons)
                    qs += q; errs += e
        seen, out = set(), []
        for q in qs:
            if lessons.get(q['l']) != y:
                errs.append(f'y{y}: lesson {q["l"]} is not in year {y}')
                continue
            i = 'q' + hashlib.sha1((q['l'] + '|' + q['q']).encode()).hexdigest()[:10]
            if i in seen:
                continue
            seen.add(i)
            out.append(dict(i=i, **q))
        body = json.dumps({'Q': out}, ensure_ascii=False, separators=(',', ':'))
        v = hashlib.sha1(body.encode()).hexdigest()[:10]
        with open(os.path.join(OUT, f'y{y}.json'), 'w', encoding='utf-8') as fh:
            fh.write('{"v":"%s",%s' % (v, body[1:]))
        total += len(out)
        print(f'y{y}: {len(out)} questions')
    for e in errs:
        print('ERROR', e, file=sys.stderr)
    if errs:
        sys.exit(1)
    print('total', total)


if __name__ == '__main__':
    main()
