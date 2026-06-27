# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────────────────────
# Pentest Agent Sandbox
# ─────────────────────────────────────────────────────────────────────────────
# Layer ordering is deliberate: stable / slow layers come first so that
# editing pentesting tool versions (the last few layers) does not bust
# the expensive Java / GUI / Python cache layers above them.
#
# Burp Suite Professional
# -----------------------
# Place your Burp Suite Professional folder at:
#
#   libs/pentest/burpsuite-professional/
#
# It must contain at minimum: loader.jar, burpsuite_pro_v*.jar
# Optional but recommended: project_settings.json, user_settings.json
# ─────────────────────────────────────────────────────────────────────────────

FROM ubuntu:22.04
ENV DEBIAN_FRONTEND=noninteractive

# ── Layer 1: Bootstrap (https transport, apt keys) ────────────────────────────
RUN apt-get update && apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
        gnupg \
        software-properties-common \
        wget \
    && rm -rf /var/lib/apt/lists/*

# ── Layer 2: System utilities (build tools, python, git) ─────────────────────
# These almost never change — high cache value.
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential \
        git \
        unzip \
        jq \
        sqlite3 \
        python3 \
        python3-dev \
        python3-pip \
        python3-venv \
        python3-gi \
        python3-pyatspi \
    && rm -rf /var/lib/apt/lists/*

# ── Layer 3: GUI / display stack (required by Burp Suite) ────────────────────
RUN apt-get update && apt-get install -y --no-install-recommends \
        xvfb \
        openbox \
        xdotool \
        wmctrl \
        scrot \
        x11-utils \
        x11vnc \
        dbus-x11 \
        libglib2.0-bin \
        at-spi2-core \
        libatk-wrapper-java \
        libatk-wrapper-java-jni \
    && rm -rf /var/lib/apt/lists/*

# ── Layer 4: Oracle JDK 21 (required by Burp Suite) ──────────────────────────
RUN ARCH=$(dpkg --print-architecture) && \
    if [ "$ARCH" = "amd64" ]; then \
        wget -q https://download.oracle.com/java/21/latest/jdk-21_linux-x64_bin.deb && \
        dpkg -i jdk-21_linux-x64_bin.deb && \
        rm jdk-21_linux-x64_bin.deb; \
    elif [ "$ARCH" = "arm64" ]; then \
        wget -q https://download.oracle.com/java/21/latest/jdk-21_linux-aarch64_bin.tar.gz && \
        mkdir -p /usr/lib/jvm && \
        tar -xzf jdk-21_linux-aarch64_bin.tar.gz -C /usr/lib/jvm && \
        rm jdk-21_linux-aarch64_bin.tar.gz && \
        JDK_DIR=$(find /usr/lib/jvm -maxdepth 1 -type d -name "jdk-21*") && \
        update-alternatives --install /usr/bin/java java "$JDK_DIR/bin/java" 1 && \
        update-alternatives --install /usr/bin/javac javac "$JDK_DIR/bin/javac" 1; \
    else \
        echo "Unsupported architecture: $ARCH" && exit 1; \
    fi

# Wire up ATK accessibility bridge so the JVM can load it for Burp
RUN JAVA_BIN=$(find /usr/lib/jvm -name "java" -path "*/bin/java" | head -1) && \
    JAVA_HOME_DIR=$(dirname "$(dirname "$JAVA_BIN")") && \
    mkdir -p "$JAVA_HOME_DIR/conf" "$JAVA_HOME_DIR/lib" && \
    echo "assistive_technologies=org.GNOME.Accessibility.AtkWrapper" \
        >> "$JAVA_HOME_DIR/conf/accessibility.properties" && \
    ATK_SO=$(find /usr/lib -name "libatk-wrapper.so" | head -1) && \
    [ -n "$ATK_SO" ] && ln -sf "$ATK_SO" "$JAVA_HOME_DIR/lib/libatk-wrapper.so" || true

# ── Layer 5: Python venv (system site-packages for pygi/pyatspi) ──────────────
RUN python3 -m venv /app/venv --system-site-packages
ENV PATH="/app/venv/bin:$PATH"

RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir pydantic Pillow httpx fastapi "uvicorn[standard]"

# ── Layer 6: Burp Suite Professional ─────────────────────────────────────────
# Copy from host path: libs/pentest/burpsuite-professional/
# Must contain: loader.jar, burpsuite_pro_v*.jar
# Optionally:   project_settings.json, user_settings.json
RUN mkdir -p /app/burp
COPY burpsuite-professional/ /app/burp/

# ── Layer 7: APT-based pentesting tools ───────────────────────────────────────
# At the end so updating tool versions only invalidates from here down.
RUN apt-get update && apt-get install -y --no-install-recommends \
        nmap \
        nikto \
        sqlmap \
        dnsutils \
    && rm -rf /var/lib/apt/lists/*

# ffuf is not in Ubuntu 22.04 repos — install from GitHub
RUN ARCH=$(dpkg --print-architecture) && \
    FFUF_VERSION="2.1.0" && \
    wget -q "https://github.com/ffuf/ffuf/releases/download/v${FFUF_VERSION}/ffuf_${FFUF_VERSION}_linux_${ARCH}.tar.gz" && \
    tar -xzf "ffuf_${FFUF_VERSION}_linux_${ARCH}.tar.gz" ffuf && \
    mv ffuf /usr/bin/ffuf && \
    rm -f "ffuf_${FFUF_VERSION}_linux_${ARCH}.tar.gz"

# ── Layer 8: ProjectDiscovery Go binaries ────────────────────────────────────
# Each tool is a separate layer so bumping one version doesn't re-download all.

# httpx — fast HTTP probe / technology fingerprinting
RUN ARCH=$(dpkg --print-architecture) && \
    HTTPX_VERSION="1.6.8" && \
    wget -q "https://github.com/projectdiscovery/httpx/releases/download/v${HTTPX_VERSION}/httpx_${HTTPX_VERSION}_linux_${ARCH}.zip" && \
    unzip -j "httpx_${HTTPX_VERSION}_linux_${ARCH}.zip" httpx -d /usr/bin/ && \
    rm "httpx_${HTTPX_VERSION}_linux_${ARCH}.zip"

# katana — fast web crawler / endpoint discovery
RUN ARCH=$(dpkg --print-architecture) && \
    KATANA_VERSION="1.1.0" && \
    wget -q "https://github.com/projectdiscovery/katana/releases/download/v${KATANA_VERSION}/katana_${KATANA_VERSION}_linux_${ARCH}.zip" && \
    unzip -j "katana_${KATANA_VERSION}_linux_${ARCH}.zip" katana -d /usr/bin/ && \
    rm "katana_${KATANA_VERSION}_linux_${ARCH}.zip"

# nuclei — template-based vulnerability scanner
RUN ARCH=$(dpkg --print-architecture) && \
    NUCLEI_VERSION="3.3.7" && \
    wget -q "https://github.com/projectdiscovery/nuclei/releases/download/v${NUCLEI_VERSION}/nuclei_${NUCLEI_VERSION}_linux_${ARCH}.zip" && \
    unzip -j "nuclei_${NUCLEI_VERSION}_linux_${ARCH}.zip" nuclei -d /usr/bin/ && \
    rm "nuclei_${NUCLEI_VERSION}_linux_${ARCH}.zip"

# Pre-update nuclei templates (baked in; agents can re-update at runtime)
RUN nuclei -update-templates -silent || true

# ── Layer 9: Stealth browser automation ──────────────────────────────────────
# Lets agents log into modern JS web apps (SPAs, client-side crypto, JS-computed
# CSRF/nonce tokens) behind bot-detection (Akamai / Cloudflare / DataDome),
# capture the authenticated session, and bridge it to the HTTP tools.
#
#   Default engine : Patchright (undetected Playwright) + its patched Chromium.
#                    `--with-deps` pulls the headless-browser OS deps
#                    (libnss3, libgbm, fonts, …) so they stay in sync with the
#                    Chromium build.
#   pyotp          : compute TOTP from a client-supplied TEST 2FA secret.
#
# Heavier escalation engines are OFF by default (image size); enable with:
#   docker build --build-arg INSTALL_CAMOUFOX=1 ...       # anti-detect Firefox
#   docker build --build-arg INSTALL_SELENIUMBASE=1 ...   # UC / CDP mode
ARG INSTALL_CAMOUFOX=0
ARG INSTALL_SELENIUMBASE=0

RUN pip install --no-cache-dir pyotp==2.9.0 patchright==1.55.2 && \
    patchright install --with-deps chromium

# Optional: camoufox (anti-detect Firefox). Only installed when the ARG is set.
RUN if [ "$INSTALL_CAMOUFOX" = "1" ]; then \
        pip install --no-cache-dir "camoufox[geoip]==0.4.11" && \
        python3 -m camoufox fetch; \
    else \
        echo "Skipping camoufox (INSTALL_CAMOUFOX=$INSTALL_CAMOUFOX)"; \
    fi

# Optional: seleniumbase (UC/CDP). Only installed when the ARG is set.
RUN if [ "$INSTALL_SELENIUMBASE" = "1" ]; then \
        pip install --no-cache-dir seleniumbase==4.34.10; \
    else \
        echo "Skipping seleniumbase (INSTALL_SELENIUMBASE=$INSTALL_SELENIUMBASE)"; \
    fi

# ── Layer 10: Extended tooling (apt + pip + git) ─────────────────────────────
# Tools that install cleanly from package managers (small, dependency-managed,
# cache well). The vendored single-binaries arrive via COPY in Layer 11.
RUN apt-get update && apt-get install -y --no-install-recommends \
        hydra \
        john \
        libpcap0.8 \
        ruby \
        ruby-dev \
        php-cli \
    && rm -rf /var/lib/apt/lists/*

# Python tooling (into the existing /app/venv on PATH).
# xnLinkFinder = JS URL/param extraction (jsluice alternative; jsluice ships no
# binary and would need a Go toolchain). clairvoyance = GraphQL schema recovery.
RUN pip install --no-cache-dir \
        arjun \
        git-dumper \
        dnsgen \
        wafw00f \
        clairvoyance \
        xnLinkFinder \
    && true

# WPScan (Ruby gem; needs ruby-dev + build-essential from earlier layers).
RUN gem install --no-document wpscan || echo "wpscan gem install failed (non-fatal)"

# Git-based script tools → /opt, symlinked onto PATH.
RUN set -eux; \
    git clone --depth 1 https://github.com/drwetter/testssl.sh /opt/testssl.sh && \
        ln -sf /opt/testssl.sh/testssl.sh /usr/local/bin/testssl.sh; \
    git clone --depth 1 https://github.com/commixproject/commix /opt/commix && \
        ln -sf /opt/commix/commix.py /usr/local/bin/commix; \
    git clone --depth 1 https://github.com/ticarpi/jwt_tool /opt/jwt_tool && \
        ln -sf /opt/jwt_tool/jwt_tool.py /usr/local/bin/jwt_tool; \
    git clone --depth 1 https://github.com/vladko312/SSTImap /opt/SSTImap && \
        ln -sf /opt/SSTImap/sstimap.py /usr/local/bin/sstimap; \
    git clone --depth 1 https://github.com/initstring/cloud_enum /opt/cloud_enum && \
        ln -sf /opt/cloud_enum/cloud_enum.py /usr/local/bin/cloud_enum; \
    git clone --depth 1 https://github.com/ambionics/phpggc /opt/phpggc && \
        ln -sf /opt/phpggc/phpggc /usr/local/bin/phpggc; \
    git clone --depth 1 https://github.com/dolevf/graphw00f /opt/graphw00f && \
        ln -sf /opt/graphw00f/main.py /usr/local/bin/graphw00f
RUN pip install --no-cache-dir \
        termcolor cprint pycryptodomex requests \
        -r /opt/SSTImap/requirements.txt \
        -r /opt/cloud_enum/requirements.txt 2>/dev/null || true

# Custom nuclei templates dir (the official/community set is already pulled by
# `nuclei -update-templates`; this is for templates YOU author).
RUN mkdir -p /app/nuclei-custom-templates

# Optional: offline Exploit-DB + searchsploit (~2 GB) — for version/service →
# public-exploit lookup (network/red-team). OFF by default; enable with:
#   docker build --build-arg INSTALL_EXPLOITDB=1 ...
ARG INSTALL_EXPLOITDB=0
RUN if [ "$INSTALL_EXPLOITDB" = "1" ]; then \
        git clone --depth 1 https://gitlab.com/exploit-database/exploitdb /opt/exploitdb && \
        ln -sf /opt/exploitdb/searchsploit /usr/local/bin/searchsploit; \
    else \
        echo "Skipping Exploit-DB (INSTALL_EXPLOITDB=$INSTALL_EXPLOITDB)"; \
    fi

# ── Layer 11: Vendored resources (COPY from build context) ───────────────────
# Populated once by resources/fetch.sh|ps1 (gitignored). Mirrors how Burp is
# vendored — no re-download at build time.
#   * SecLists (full)  → /usr/share/seclists
#   * resolvers.txt    → /usr/share/seclists/resolvers.txt
#   * release binaries → /usr/local/bin
COPY resources/seclists.tar.gz /tmp/seclists.tar.gz
RUN mkdir -p /usr/share/seclists && \
    tar -xzf /tmp/seclists.tar.gz -C /usr/share/seclists --strip-components=1 && \
    rm /tmp/seclists.tar.gz && \
    ln -sf /usr/share/seclists /usr/share/wordlists/seclists 2>/dev/null || \
        (mkdir -p /usr/share/wordlists && ln -sf /usr/share/seclists /usr/share/wordlists/seclists)
COPY resources/resolvers.txt /usr/share/seclists/resolvers.txt
COPY resources/bin/ /usr/local/bin/
RUN chmod +x /usr/local/bin/* 2>/dev/null || true

# ysoserial (Java deserialization gadget chains) — vendored uberjar + a wrapper
# so agents call `ysoserial <gadget> <cmd>` (runs on the bundled JDK 21).
COPY resources/ysoserial-all.jar /opt/ysoserial-all.jar
RUN printf '#!/bin/sh\nexec java -jar /opt/ysoserial-all.jar "$@"\n' > /usr/local/bin/ysoserial && \
    chmod +x /usr/local/bin/ysoserial

# ── Workspace directories ─────────────────────────────────────────────────────
# Pre-create per-agent working directories.
# agent_id values: orchestrator, recon, scanner, exploit, burp-poc, reporter
RUN mkdir -p \
        /workspace/memory \
        /workspace/orchestrator \
        /workspace/recon \
        /workspace/scanner \
        /workspace/exploit \
        /workspace/burp-poc \
        /workspace/reporter

# ── Environment ───────────────────────────────────────────────────────────────
ENV DISPLAY=:1
ENV PYTHONUNBUFFERED=1

# ── Container scripts ─────────────────────────────────────────────────────────
# atspi_daemon.py  — persistent AT-SPI IPC daemon (started by entrypoint)
# render_terminal.py — terminal screenshot renderer called by reporter sub-agent
COPY pentest_agent/container/atspi_daemon.py  /app/atspi_daemon.py
COPY pentest_agent/container/render_terminal.py /app/render_terminal.py

# browser_driver.py  — stealth browser engine (Patchright/camoufox/seleniumbase)
COPY pentest_agent/container/browser_driver.py  /app/browser_driver.py

# Progressive-disclosure skills (SkillsMiddleware reads /app/skills/ on demand)
# Each subdirectory is one skill: must contain SKILL.md with YAML frontmatter.
COPY pentest_agent/container_skills/ /app/skills/

# ── Entrypoint ────────────────────────────────────────────────────────────────
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh

# ── Burp TCP relay bridge ───────────────────────────────────────────────────────
# Kept as the LAST COPY layer on purpose: it's a tiny stdlib-only script with no
# dependencies, so placing it here means editing it never invalidates the cache
# of any layer above. Re-exposes Burp's loopback ports (9876/9877/9878) on
# 0.0.0.0 (19876/19877/19878) so they can be published with -p and reached from
# the host / LangChain MCP client.
COPY pentest_agent/container/port_forwarder.py /app/port_forwarder.py

WORKDIR /workspace
ENTRYPOINT ["/app/docker-entrypoint.sh"]
