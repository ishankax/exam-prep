#!/usr/bin/env python3
"""Upload the Eudora Exam Prep Android app bundle to Google Play (Play Developer API v3).

Usage:
  python3 exams/android/play_upload.py                 # dry run: upload into a temporary edit, then discard it
  python3 exams/android/play_upload.py --yes           # upload and commit a DRAFT release on the internal track
  python3 exams/android/play_upload.py --track production --yes
Options: --aab PATH (default exams/android/app/build/outputs/bundle/release/app-release.aab), --notes "text" (en-US release notes).

Needs (one-time, done by the owner):
  1. A Play Console developer account with the app lk.eudora.exams created in it.
  2. The Google Play Android Developer API enabled in the service account's Google Cloud project.
  3. The service account (kiro/.secrets/google-service-account.json) invited in Play Console >
     Users and permissions, with "Release to testing tracks" (and production if wanted) for Exam Prep.
The release is created as a draft; roll it out in Play Console. Prints no secrets.
"""
import argparse, base64, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SOLO = HERE  # exams/android/
KEY = os.path.join(os.path.dirname(os.path.dirname(SOLO)), '.secrets', 'google-service-account.json')
PKG = 'lk.eudora.exams'
API = f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}'
UPLOAD = f'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PKG}'


def token():
    d = json.load(open(KEY))
    b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=')
    now = int(time.time())
    head = b64(json.dumps({'alg': 'RS256', 'typ': 'JWT'}).encode())
    claim = b64(json.dumps({'iss': d['client_email'], 'scope': 'https://www.googleapis.com/auth/androidpublisher',
                            'aud': d['token_uri'], 'iat': now, 'exp': now + 3600}).encode())
    fd, kp = tempfile.mkstemp()
    try:
        os.write(fd, d['private_key'].encode()); os.close(fd)
        sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', kp], input=head + b'.' + claim,
                             capture_output=True, check=True).stdout
    finally:
        os.unlink(kp)
    body = urllib.parse.urlencode({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                                   'assertion': (head + b'.' + claim + b'.' + b64(sig)).decode()}).encode()
    return json.load(urllib.request.urlopen(d['token_uri'], body))['access_token']


def call(tok, method, url, data=None, ctype='application/json'):
    if isinstance(data, (dict, list)):
        data = json.dumps(data).encode()
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': ctype})
    try:
        raw = urllib.request.urlopen(req, timeout=600).read()
        return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()
        try:
            msg = json.loads(msg)['error']['message']
        except Exception:
            pass
        sys.exit(f'{method} {url.split(PKG)[-1] or "/"} failed: HTTP {e.code}: {msg}')


def version_name():
    gradle = open(os.path.join(SOLO, 'app', 'build.gradle.kts')).read()
    return re.search(r'versionName = "([^"]+)"', gradle).group(1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--aab')
    ap.add_argument('--track', default='internal')
    ap.add_argument('--notes', default='')
    ap.add_argument('--status', default='draft', choices=['draft', 'completed'], help='completed = roll out now')
    ap.add_argument('--promote', type=int, help='reuse an already uploaded versionCode (no upload), e.g. to move it to production')
    ap.add_argument('--yes', action='store_true', help='commit the edit (otherwise dry run)')
    a = ap.parse_args()
    vn = version_name()
    aab = a.aab or os.path.join(SOLO, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab')
    if not a.promote and not os.path.exists(aab):
        sys.exit(f'missing {aab}; build it first (see android/README.md)')

    tok = token()
    edit = call(tok, 'POST', f'{API}/edits', {})['id']
    if a.promote:
        vc = a.promote
        print(f'edit opened; promoting versionCode {vc} (no upload)')
    else:
        print(f'edit opened; uploading {os.path.basename(aab)} ({os.path.getsize(aab):,} bytes)')
        b = call(tok, 'POST', f'{UPLOAD}/edits/{edit}/bundles?uploadType=media', open(aab, 'rb').read(),
                 'application/octet-stream')
        vc = b['versionCode']
        print(f'bundle accepted: versionCode {vc}')
    release = {'name': f'{vn} ({vc})', 'versionCodes': [str(vc)], 'status': a.status}
    if a.notes:
        release['releaseNotes'] = [{'language': 'en-US', 'text': a.notes}]
    call(tok, 'PUT', f'{API}/edits/{edit}/tracks/{a.track}', {'track': a.track, 'releases': [release]})
    print(f'{a.status} release {release["name"]} set on track "{a.track}"')
    if not a.yes:
        call(tok, 'DELETE', f'{API}/edits/{edit}')
        print('dry run: edit discarded. Re-run with --yes to commit.')
        return
    call(tok, 'POST', f'{API}/edits/{edit}:commit')
    print('committed.' + (' Rolled out to testers.' if a.status == 'completed' else ' Review and roll out in Play Console > Test and release.'))


if __name__ == '__main__':
    main()
