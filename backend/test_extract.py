import glob
import os
from ai_extract import extract_notice

for path in sorted(glob.glob("samples/*.txt")):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    print(os.path.basename(path))
    print(extract_notice(text=text))
    print()