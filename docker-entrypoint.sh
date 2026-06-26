#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# Pentest Agent Sandbox — entrypoint
#
# Starts the GUI stack (Xvfb + openbox + AT-SPI) that Burp Suite needs,
# launches Burp in the background, then keeps the container alive so that
# DockerExecBackend can dispatch arbitrary commands via `docker exec`.
#
# There is no FastAPI tool server — agents talk to the sandbox entirely
# through `docker exec` calls orchestrated by DockerExecBackend.
# ─────────────────────────────────────────────────────────────────────────────
set -e

# ── D-Bus ─────────────────────────────────────────────────────────────────────
echo "=== Starting D-Bus ==="
mkdir -p /var/run/dbus /run/dbus
rm -f /run/dbus/pid /var/run/dbus/pid
dbus-uuidgen --ensure || true
dbus-daemon --system --fork || true
DBUS_LAUNCH_OUT=$(dbus-launch --sh-syntax 2>/dev/null) && eval "$DBUS_LAUNCH_OUT" || true
echo "D-Bus session: ${DBUS_SESSION_BUS_ADDRESS:-not set}"

# ── Xvfb ─────────────────────────────────────────────────────────────────────
echo "=== Starting Xvfb ==="
# Clean up stale X11 lock/socket files that persist when the container is
# stopped and restarted (docker start) instead of removed and recreated.
rm -f /tmp/.X1-lock 2>/dev/null || true
rm -f /tmp/.X11-unix/X1 2>/dev/null || true
mkdir -p /tmp/.X11-unix
chmod 1777 /tmp/.X11-unix
Xvfb :1 -screen 0 1920x1080x24 -ac &
XVFB_PID=$!
export DISPLAY=:1
echo "Xvfb PID: $XVFB_PID"
# Poll until display :1 is accepting connections (up to 5 s)
XVFB_READY=false
for i in $(seq 1 10); do
    if xdpyinfo -display :1 >/dev/null 2>&1; then
        echo "Xvfb ready (attempt $i)."
        XVFB_READY=true
        break
    fi
    sleep 0.5
done
if [ "$XVFB_READY" = false ]; then
    echo "ERROR: Xvfb failed to start — aborting container."
    exit 1
fi

# ── Window manager ────────────────────────────────────────────────────────────
echo "=== Starting Openbox ==="
openbox-session &
sleep 1

# ── VNC server ───────────────────────────────────────────────────────────────
# Shares the Xvfb display so you can watch/interact via any VNC client.
# Connect to localhost:5900 (map port 5900 in docker run / compose).
echo "=== Starting x11vnc ==="
x11vnc -display :1 -rfbport 5900 -nopw -listen 0.0.0.0 -xkb -forever &
echo "VNC PID: $!"

# ── AT-SPI accessibility bus (required by Burp / ATK bridge) ─────────────────
echo "=== Starting AT-SPI ==="
export NO_AT_BRIDGE=0
export GNOME_ACCESSIBILITY=1
# Find at-spi-bus-launcher regardless of distro install path
ATSPI_LAUNCHER=$(find /usr/libexec /usr/lib/at-spi2-core -name "at-spi-bus-launcher" 2>/dev/null | head -1)
if [ -n "$ATSPI_LAUNCHER" ]; then
    echo "AT-SPI launcher: $ATSPI_LAUNCHER"
    "$ATSPI_LAUNCHER" --launch-immediately &
else
    echo "WARNING: at-spi-bus-launcher not found — skipping"
fi
sleep 2

# ── Burp Suite Professional ───────────────────────────────────────────────────
echo "=== Starting Burp Suite Professional ==="

# Fresh project file — Burp creates it silently, bypassing the project wizard
rm -f /tmp/project.burp

# Locate the Burp jar dynamically (handles any version filename)
BURP_JAR=$(find /app/burp -maxdepth 1 -name "burpsuite_pro_v*.jar" | sort -V | tail -1)
if [ -z "$BURP_JAR" ]; then
    echo "WARNING: No burpsuite_pro_v*.jar found in /app/burp — Burp will not start."
    echo "         Place your Burp Suite Professional folder at: libs/pentest/burpsuite-professional/"
    echo "         Sandbox continues without Burp; recon/scanner/reporter sub-agents still work."
    BURP_PID=0
    BURP_READY=skipped
fi
if [ -n "$BURP_JAR" ]; then
    echo "Using Burp jar: $BURP_JAR"

    cd /app/burp

    # Resolve ATK JNI paths for the JVM
    ATK_JAR=$(find /usr/share/java -name "*atk-wrapper*.jar" 2>/dev/null | head -1)
    echo "[Entrypoint] ATK_JAR=$ATK_JAR"
    ATK_LIB_PATH=$(find /usr/lib -name "libatk-wrapper.so" 2>/dev/null | head -1)
    ATK_FLAG=""
    ATK_LIB_FLAG=""

    if [ -n "$ATK_LIB_PATH" ]; then
        ATK_LIB_DIR=$(dirname "$ATK_LIB_PATH")
        export LD_LIBRARY_PATH="$ATK_LIB_DIR:${LD_LIBRARY_PATH:-}"
        ATK_LIB_FLAG="-Djava.library.path=$ATK_LIB_DIR"
        echo "[Entrypoint] Added JNI library directory $ATK_LIB_DIR to LD_LIBRARY_PATH and java.library.path"
        JAVA_BIN=$(find /usr/lib/jvm -name "java" -path "*/bin/java" | head -1)
        if [ -n "$JAVA_BIN" ]; then
            JAVA_HOME_DIR=$(dirname "$(dirname "$JAVA_BIN")")
            mkdir -p "$JAVA_HOME_DIR/lib"
            ln -sf "$ATK_LIB_PATH" "$JAVA_HOME_DIR/lib/libatk-wrapper.so"
            echo "[Entrypoint] Created symlink from $ATK_LIB_PATH to $JAVA_HOME_DIR/lib/libatk-wrapper.so"
        fi
    fi
    [ -n "$ATK_JAR" ] && ATK_FLAG="-Xbootclasspath/a:$ATK_JAR"

    java \
        -Djava.util.prefs.userRoot=/workspace/.java \
        --add-opens=java.desktop/javax.swing=ALL-UNNAMED \
        --add-opens=java.base/java.lang=ALL-UNNAMED \
        --add-opens=java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED \
        --add-opens=java.base/jdk.internal.org.objectweb.asm.tree=ALL-UNNAMED \
        --add-opens=java.base/jdk.internal.org.objectweb.asm.Opcodes=ALL-UNNAMED \
        $ATK_FLAG \
        $ATK_LIB_FLAG \
        -javaagent:/app/burp/loader.jar -noverify \
        -jar "$BURP_JAR" \
        --project-file=/tmp/project.burp \
        --config-file=/app/burp/project_settings.json \
        --user-config-file=/app/burp/user_settings.json &

    BURP_PID=$!
    echo "Burp Suite PID: $BURP_PID"

    # ── Wait for Burp window ──────────────────────────────────────────────────
    echo "=== Waiting for Burp Suite GUI ==="
    mkdir -p /workspace/output
    BURP_READY=false
    for i in $(seq 1 60); do
        # Check Xvfb and Burp are still alive each iteration
        if ! kill -0 "$XVFB_PID" 2>/dev/null; then
            echo "ERROR: Xvfb (PID $XVFB_PID) died at attempt $i — X display lost."
            BURP_READY=xvfb_died
            break
        fi
        if ! kill -0 "$BURP_PID" 2>/dev/null; then
            echo "ERROR: Burp (PID $BURP_PID) died at attempt $i — check Java output above."
            BURP_READY=burp_died
            break
        fi
        WINDOWS=$(wmctrl -l 2>/dev/null || true)
        if [ -n "$WINDOWS" ]; then
            echo "Active X11 windows (attempt $i):"
            echo "$WINDOWS"
        fi
        scrot -o /workspace/output/startup_debug.png 2>/dev/null || true
        if echo "$WINDOWS" | grep -qi "Burp Suite"; then
            echo "Burp Suite GUI ready (attempt $i)."
            BURP_READY=true
            break
        fi
        echo "  Waiting... ($i/60)"
        sleep 1
    done

    if [ "$BURP_READY" = false ]; then
        echo "WARNING: Burp Suite window not detected after 60 s — continuing anyway."
    fi

    cd /workspace
fi

# Extra settling delay for Burp's UI threads (matches poc-agent behaviour)
echo "Sleeping 15 seconds for Burp workspace initialization..."
sleep 15

# ── AT-SPI daemon ─────────────────────────────────────────────────────────────
# Starts AFTER Burp is ready so the pre-warm traversal sees Burp's components.
# The daemon keeps pyatspi warm and handles click requests via named pipes.
echo "=== Starting AT-SPI daemon ==="
python3 /app/atspi_daemon.py &
ATSPI_DAEMON_PID=$!
echo "AT-SPI daemon PID: $ATSPI_DAEMON_PID"
# Give the daemon a moment to create its pipes and do the initial tree pre-warm
sleep 3

# ── Burp TCP relay bridge ──────────────────────────────────────────────────────
# Burp/BurpMCP-Ultra bind to 127.0.0.1 inside the container, which Docker port
# publishing cannot reach. This relay re-exposes those loopback ports on
# 0.0.0.0 (19876->9876, 19877->9877, 19878->9878) so they can be published and
# reached from the host / LangChain MCP client. Override with BURP_RELAY_MAP.
echo "=== Starting Burp TCP relay bridge ==="
python3 /app/port_forwarder.py &
BURP_RELAY_PID=$!
echo "Burp relay PID: $BURP_RELAY_PID"

# ── Container ready ───────────────────────────────────────────────────────────
echo ""
echo "=== Pentest sandbox ready ==="
echo "    Burp Suite PID      : $BURP_PID"
echo "    AT-SPI daemon       : $ATSPI_DAEMON_PID"
echo "    Burp relay bridge   : $BURP_RELAY_PID  (0.0.0.0:19876/19877/19878)"
echo "    VNC                 : localhost:5900 (no password)"
echo "    Workspace root : /workspace/"
echo "    Agent dirs     : orchestrator/ recon/ scanner/ exploit/ reporter/"
echo "    Commands arrive via: docker exec <container> bash -c '<cmd>'"
echo ""

# Keep the container alive.
# DockerExecBackend dispatches all agent commands via docker exec — there is
# no internal server to start here.  If Burp exits, the sandbox is still
# usable for the other pentest tools; restart Burp with another docker exec.
exec sleep infinity
