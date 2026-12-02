#!/usr/bin/env python3
"""Prepares the site (web/) and the Android app files (www/).

  python3 scripts/build_site.py --site https://USER.github.io/REPO/

- rebuilds web/content/catalog.json from the lesson folders
- stamps the app version and the site address into config.js and sw.js
- copies the app (without the lessons) to www/ for the Android build
- publishes that same app as web/app/bundle-<version>.zip + web/app/update.json,
  which installed Android apps download as a live update
"""
import argparse, hashlib, json, os, shutil, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
WEB = os.path.join(ROOT, 'web')
SHELL_DIRS = ['lib', 'fonts', 'icons']
SHELL_FILES = ['index.html', 'styles.css', 'app.js', 'i18n.js', 'config.js', 'sw.js', 'manifest.webmanifest']
SKIP = {'cours', 'livres', 'app'}


def shell_hash():
    h = hashlib.sha1()
    paths = [os.path.join(WEB, f) for f in SHELL_FILES]
    for d in SHELL_DIRS:
        for dp, _, fs in os.walk(os.path.join(WEB, d)):
            paths += [os.path.join(dp, f) for f in fs]
    for p in sorted(paths):
        h.update(os.path.relpath(p, WEB).encode())
        with open(p, 'rb') as fh:
            h.update(fh.read())
    return h.hexdigest()[:10]


def stamp(path, version, site):
    with open(path, encoding='utf-8') as fh:
        s = fh.read()
    s = s.replace('__APP_VERSION__', version).replace('__SITE__', site)
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', required=True)
    ap.add_argument('--www', default=os.path.join(ROOT, 'www'))
    a = ap.parse_args()
    site = a.site if a.site.endswith('/') else a.site + '/'
    sys.path.insert(0, HERE)
    import build_catalog, build_qcm
    build_catalog.main()
    build_qcm.main()
    version = shell_hash()
    for f in ('config.js', 'sw.js'):
        stamp(os.path.join(WEB, f), version, site)
    if os.path.exists(a.www):
        shutil.rmtree(a.www)
    shutil.copytree(WEB, a.www, ignore=lambda d, names: [n for n in names if d == WEB and n in SKIP])
    appdir = os.path.join(WEB, 'app')
    os.makedirs(appdir, exist_ok=True)
    for f in os.listdir(appdir):
        if f.startswith('bundle-'):
            os.remove(os.path.join(appdir, f))
    bundle = f'bundle-{version}.zip'
    with zipfile.ZipFile(os.path.join(appdir, bundle), 'w', zipfile.ZIP_DEFLATED) as z:
        for dp, _, fs in os.walk(a.www):
            for f in fs:
                p = os.path.join(dp, f)
                z.write(p, os.path.relpath(p, a.www))
    # the Android updater refuses a bundle without its SHA-256 checksum
    with open(os.path.join(appdir, bundle), 'rb') as fh:
        checksum = hashlib.sha256(fh.read()).hexdigest()
    with open(os.path.join(appdir, 'update.json'), 'w') as fh:
        json.dump({'version': version, 'url': 'app/' + bundle, 'checksum': checksum}, fh)
    print('version', version)
    gh = os.environ.get('GITHUB_OUTPUT')
    if gh:
        with open(gh, 'a') as fh:
            fh.write(f'version={version}\n')


if __name__ == '__main__':
    main()
