"""Builds the plates of docs/plance: python tools/plance/build.py [numbers]. Needs Pillow, Node and Chrome."""
import glob
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
AT_ONCE = 3


def build(script):
    return subprocess.run([sys.executable, '-B', script], env={**os.environ, 'PLANCE_TMP': TEMPORARY}, capture_output=True, encoding='utf-8')


wanted = sys.argv[1:] or ['[0-9]']
scripts = sorted(path for number in wanted for path in glob.glob(os.path.join(HERE, f'{number}-*.py')))

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as TEMPORARY:
    with ThreadPoolExecutor(AT_ONCE) as pool:
        results = list(pool.map(build, scripts))

for result in results:
    print((result.stdout + result.stderr).strip())

sys.exit(any(result.returncode for result in results))
