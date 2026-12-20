"""Menerbitkan Atlas Struktur ke Vercel (dan GitHub Pages).

Vercel memantau repo reinhardtmm/Simple-Structure dan membangun ulang situs setiap kali cabang main berubah.

Isi folder atlas-tulangan pada commit sumber (bawaan: master) dijadikan satu commit baru di atas commit terbitan
terakhir (remote 'pages', cabang main), lalu didorong sebagai fast-forward. Riwayat yang sudah terbit tidak pernah
ditimpa: bila hasilnya bukan fast-forward, skrip berhenti.

Berkas di KECUALI tidak ikut terbit, misalnya catatan pengembang yang tidak boleh tampil di web.

Pemakaian, dari folder mana pun di dalam repo:
    python tools/terbitkan.py --coba     # tampilkan perubahan tanpa mendorong
    python tools/terbitkan.py            # terbitkan
    python tools/terbitkan.py --pesan "Judul rilis"
"""
import argparse
import os
import subprocess
import sys
import tempfile

PREFIX = 'atlas-tulangan'
REMOTE, CABANG, LOKAL = 'pages', 'main', 'publikasi'
KECUALI = ['CLAUDE.md']   # catatan pengembang: memuat asal-usul rujukan luar negeri, jadi tidak diterbitkan
SITUS = 'https://atlas-struktur.vercel.app/'
SITUS_LAMA = 'https://reinhardtmm.github.io/Simple-Structure/'   # GitHub Pages, masih aktif selama masa peralihan


def git(*args, env=None, input=None):
    r = subprocess.run(['git', *args], capture_output=True, text=True, encoding='utf-8', env=env, input=input)
    if r.returncode:
        sys.exit(f'git {" ".join(args)} gagal:\n{r.stderr.strip()}')
    return r.stdout.strip()


def main():
    ap = argparse.ArgumentParser(description='Terbitkan Atlas Struktur ke Vercel.')
    ap.add_argument('--dari', default='master', help='commit atau cabang sumber (bawaan: master)')
    ap.add_argument('--pesan', help='pesan commit terbitan (bawaan: pesan commit sumber)')
    ap.add_argument('--coba', action='store_true', help='tampilkan saja, jangan mendorong')
    a = ap.parse_args()

    os.chdir(git('rev-parse', '--show-toplevel'))
    if subprocess.run(['git', 'diff', '--quiet', 'HEAD', '--', PREFIX]).returncode:
        print(f'Peringatan: ada perubahan di {PREFIX} yang belum di-commit. Yang terbit hanya isi {a.dari}.')
    git('fetch', REMOTE)
    induk = git('rev-parse', f'{REMOTE}/{CABANG}')

    # pohon berkas folder proyek, tanpa berkas yang dikecualikan (indeks sementara, indeks kerja tidak tersentuh)
    fd, idx = tempfile.mkstemp(prefix='terbit-index-')
    os.close(fd)
    os.remove(idx)
    env = {**os.environ, 'GIT_INDEX_FILE': idx}
    try:
        git('read-tree', f'{a.dari}:{PREFIX}', env=env)
        for k in KECUALI:
            git('rm', '--cached', '--ignore-unmatch', '-q', '--', k, env=env)
        pohon = git('write-tree', env=env)
    finally:
        if os.path.exists(idx):
            os.remove(idx)

    if pohon == git('rev-parse', f'{induk}^{{tree}}'):
        print('Tidak ada yang perlu diterbitkan: situs sudah sama dengan', a.dari)
        return
    pesan = a.pesan or git('log', '-1', '--format=%B', a.dari)
    penulis = {k: git('log', '-1', f'--format={f}', a.dari) for k, f in
               [('GIT_AUTHOR_NAME', '%an'), ('GIT_AUTHOR_EMAIL', '%ae'), ('GIT_AUTHOR_DATE', '%aI')]}
    baru = git('commit-tree', pohon, '-p', induk, env={**os.environ, **penulis}, input=pesan)
    if subprocess.run(['git', 'merge-base', '--is-ancestor', induk, baru]).returncode:
        sys.exit('Berhenti: hasilnya bukan fast-forward.')

    print(f'Terbitan baru {baru[:7]} di atas {induk[:7]}: {pesan.splitlines()[0]}')
    print(git('diff', '--stat', induk, baru))
    terbawa = [k for k in KECUALI if git('ls-tree', '--name-only', baru, '--', k)]
    if terbawa:
        sys.exit(f'Berhenti: berkas yang dikecualikan masih ada: {terbawa}')
    if a.coba:
        print('Mode coba: tidak ada yang didorong.')
        return
    git('branch', '-f', LOKAL, baru)
    git('push', REMOTE, f'{LOKAL}:{CABANG}')
    print(f'Terbit. Vercel biasanya diperbarui dalam satu menit: {SITUS}')


if __name__ == '__main__':
    main()
