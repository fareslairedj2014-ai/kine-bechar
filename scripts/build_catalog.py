#!/usr/bin/env python3
"""Builds web/content/catalog.json from the folders in web/cours and web/livres.

Folder rules (so new lessons appear just by uploading files):
  web/cours/<N.. année>/<Semestre N>/<Module>/[<chapitre>/]<NN - Titre>.pdf
  - "NN - Titre (schémas).pdf" and "NN - Titre (2).pdf" join the lesson "NN - Titre".
  - "Programme.jpg" (or .png) in a semester folder is that semester's programme.
  web/livres/<Matière>/<Titre>.pdf   -> the Books tab
"""
import hashlib, json, os, re, sys, time

ROOT = os.path.join(os.path.dirname(__file__), '..', 'web')
COURS, LIVRES = os.path.join(ROOT, 'cours'), os.path.join(ROOT, 'livres')
COLORS = ['cy', 'pk', 'ik']


def h(s, n=10):
    return hashlib.sha1(s.encode('utf-8')).hexdigest()[:n]


def strip_num(s):
    return re.sub(r'^\s*\d+\s*[-.]\s*', '', s).strip()


def sortkey(name):
    m = re.match(r'^\s*(\d+)', name)
    return (int(m.group(1)) if m else 9999, name.lower())


def rel(p):
    return os.path.relpath(p, ROOT).replace(os.sep, '/')


def main():
    mods, cat, prog, books = [], [], {}, []
    for ydir in sorted(os.listdir(COURS), key=sortkey):
        yp = os.path.join(COURS, ydir)
        if not os.path.isdir(yp):
            continue
        y = int(re.match(r'\s*(\d)', ydir).group(1))
        color_i = 0
        for sdir in sorted(os.listdir(yp), key=sortkey):
            sp = os.path.join(yp, sdir)
            if not os.path.isdir(sp):
                continue
            s = 'S' + re.search(r'(\d+)', sdir).group(1)
            for f in os.listdir(sp):
                if re.match(r'(?i)programme\.(jpe?g|png)$', f):
                    prog[f'{y}-{s[1:]}'] = rel(os.path.join(sp, f))
            for mdir in sorted(os.listdir(sp), key=lambda n: n.lower()):
                mp = os.path.join(sp, mdir)
                if not os.path.isdir(mp):
                    continue
                mkey = f'{ydir}/{sdir}/{mdir}'
                mid = 'm' + h(mkey, 8)
                mods.append({'id': mid, 'n': mdir, 'y': y, 's': s, 'c': COLORS[color_i % 3], 'k': mkey})
                color_i += 1
                walk_module(mp, mid, '', cat)
    if os.path.isdir(LIVRES):
        for dirpath, _, files in os.walk(LIVRES):
            for f in sorted(files, key=sortkey):
                if f.lower().endswith('.pdf'):
                    p = os.path.join(dirpath, f)
                    sub = os.path.relpath(dirpath, LIVRES)
                    books.append({'id': 'b' + h(rel(p)), 't': strip_num(f[:-4]), 'm': '' if sub == '.' else sub.replace(os.sep, ' · '),
                                  'p': rel(p), 'z': os.path.getsize(p)})
    sig = h(json.dumps([[c['id'], [x[2] for x in c['p']]] for c in cat] + [[b['id'], b['z']] for b in books]), 12)
    out = {'v': sig, 'built': time.strftime('%Y-%m-%d %H:%M'), 'MODS': mods, 'CAT': cat, 'PROG': prog, 'BOOKS': books}
    os.makedirs(os.path.join(ROOT, 'content'), exist_ok=True)
    with open(os.path.join(ROOT, 'content', 'catalog.json'), 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(mods)} modules, {len(cat)} lessons, {len(books)} books, version {sig}')


def walk_module(path, mid, chapter, cat):
    entries = sorted(os.listdir(path), key=sortkey)
    lessons = {}
    order = []
    for f in entries:
        p = os.path.join(path, f)
        if os.path.isdir(p):
            continue
        if not f.lower().endswith('.pdf'):
            continue
        base = f[:-4]
        kind = 'pdf'
        m = re.match(r'^(.*?)\s*\((sch[ée]mas)\)(\s*\d+)?$', base, re.I)
        if m:
            base, kind = m.group(1), 'schémas'
        else:
            m = re.match(r'^(.*?)\s*\((\d+)\)$', base)
            if m:
                base = m.group(1)
        key = rel(os.path.join(path, base))
        if key not in lessons:
            lessons[key] = {'id': 'l' + h(key), 'm': mid, 'ch': chapter, 't': strip_num(base), 'p': []}
            order.append(key)
        lessons[key]['p'].append([rel(p), kind, os.path.getsize(p)])
    for key in order:
        les = lessons[key]
        les['p'].sort(key=lambda x: (x[1] != 'pdf', x[0]))
        cat.append(les)
    for f in entries:
        p = os.path.join(path, f)
        if os.path.isdir(p):
            walk_module(p, mid, strip_num(f), cat)


if __name__ == '__main__':
    sys.exit(main())
