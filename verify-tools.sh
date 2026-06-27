#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# verify-tools.sh — assert the pentest sandbox has every selected tool + resource.
#
# Run INSIDE the container:
#     docker exec pentest-sandbox verify-tools          (baked in via Dockerfile)
#   or pipe it in:
#     docker exec -i pentest-sandbox bash < verify-tools.sh
#
# Exit 0 if everything is present; 1 if anything is missing.
# ─────────────────────────────────────────────────────────────────────────────
set -u

pass=0; fail=0
G='\033[1;32m'; R='\033[1;31m'; N='\033[0m'
ok() { printf "  ${G}OK${N}   %s\n" "$1"; pass=$((pass + 1)); }
no() { printf "  ${R}MISS${N} %s\n" "$1"; fail=$((fail + 1)); }
have() { if command -v "$1" >/dev/null 2>&1; then ok "$1"; else no "$1"; fi; }
file() { if [ -e "$1" ]; then ok "$2"; else no "$2"; fi; }
dir_ne() { if [ -d "$1" ] && [ -n "$(ls -A "$1" 2>/dev/null)" ]; then ok "$2"; else no "$2"; fi; }

echo "== Recon =="
for t in nmap naabu dnsx subfinder dnsgen httpx katana gau arjun gowitness interactsh-client; do have "$t"; done

echo "== Scan / discovery =="
for t in ffuf feroxbuster nuclei nikto wafw00f testssl.sh; do have "$t"; done

echo "== Exploit =="
for t in sqlmap dalfox commix sstimap jwt_tool git-dumper ysoserial phpggc graphw00f clairvoyance xnLinkFinder; do have "$t"; done

echo "== Secrets / cloud =="
for t in trufflehog cloud_enum; do have "$t"; done

echo "== Brute / crack =="
for t in hydra john; do have "$t"; done

echo "== Web platform / WordPress =="
have wpscan
have java
if python3 -c "import patchright" >/dev/null 2>&1; then ok "patchright (python)"; else no "patchright (python)"; fi
bjar="$(ls /app/burp/burpsuite_pro_v*.jar 2>/dev/null | head -1)"
if [ -n "$bjar" ]; then ok "Burp jar"; else no "Burp jar"; fi

echo "== Resources =="
dir_ne /usr/share/seclists "SecLists (/usr/share/seclists)"
file /usr/share/seclists/resolvers.txt "resolvers.txt"
ntpl="$(find /root "$HOME" -maxdepth 2 -type d -name 'nuclei-templates' 2>/dev/null | head -1)"
if [ -n "$ntpl" ]; then ok "nuclei templates ($ntpl)"; else no "nuclei templates"; fi
file /app/nuclei-custom-templates "nuclei custom-templates dir"
file /opt/ysoserial-all.jar "ysoserial uberjar"
for p in sqli xss ssrf ssti lfi; do
    f="$(ls /app/skills/web/*/references/payloads/${p}.txt 2>/dev/null | head -1)"
    if [ -n "$f" ]; then ok "payloads/${p}.txt"; else no "payloads/${p}.txt"; fi
done

echo
printf "Summary: ${G}%d present${N}, ${R}%d missing${N}\n" "$pass" "$fail"
if [ "$fail" -eq 0 ]; then
    echo "ALL GOOD."
    exit 0
else
    echo "Some tools/resources are missing — see MISS lines above."
    exit 1
fi
