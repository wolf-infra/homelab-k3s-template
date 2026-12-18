"""Print the WIFI: payload phone cameras read, from $SSID and $KEY (env, so the key never shows in ps)."""
import os, sys

esc = lambda s: "".join("\\" + c if c in r'\;,:"' else c for c in s)   # the WIFI: format escapes these
sys.stdout.write(f"WIFI:T:WPA;S:{esc(os.environ['SSID'])};P:{esc(os.environ['KEY'])};;")
