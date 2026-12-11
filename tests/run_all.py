"""Reproduce every number quoted in README / CLAIMS: python tests/run_all.py"""
import subprocess, sys, os
here = os.path.dirname(os.path.abspath(__file__))
for t in ("prove1.py", "proofs2.py", "stkstress.py"):
    print("=" * 20, t); subprocess.run([sys.executable, os.path.join(here, t)], check=False, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
