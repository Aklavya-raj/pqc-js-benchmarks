"""Print the README's platform section from the archived P1 record."""
import json
from extract_env import ROOT, markdown

print(markdown(json.loads((ROOT / 'environment/P1.json').read_bytes())))
