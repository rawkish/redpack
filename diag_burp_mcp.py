#!/usr/bin/env python3
"""Standalone Burp MCP connection diagnostic.

Run from the pentest env:  python diag_burp_mcp.py
Connects to the published relay port (default 19876) and prints the REAL error
(unwrapping ExceptionGroup/TaskGroup) plus exactly which handshake step fails.
"""
import asyncio
import os
import sys
import traceback

URL = os.environ.get("BURP_MCP_URL", "http://127.0.0.1:19876/")


def flatten(exc):
    nested = getattr(exc, "exceptions", None)
    if nested:
        out = []
        for s in nested:
            out.extend(flatten(s))
        return out
    return [exc]


def show(exc):
    for leaf in flatten(exc):
        print(f"   -> {type(leaf).__module__}.{type(leaf).__name__}: {leaf}")


def versions():
    for mod in ("mcp", "langchain_mcp_adapters", "httpx", "anyio"):
        try:
            m = __import__(mod)
            print(f"   {mod}: {getattr(m, '__version__', '?')}")
        except Exception as e:
            print(f"   {mod}: NOT IMPORTABLE ({e})")


async def via_low_level():
    """Drive the raw MCP SDK so we see which step breaks."""
    from mcp.client.sse import sse_client
    from mcp.client.session import ClientSession

    print(f"[low-level] opening sse_client({URL}) ...")
    async with sse_client(URL) as (read, write):
        print("[low-level] SSE streams open; creating ClientSession ...")
        async with ClientSession(read, write) as session:
            print("[low-level] initialize() ...")
            init = await asyncio.wait_for(session.initialize(), timeout=20)
            print(f"[low-level] initialized: server={init.serverInfo}")
            print("[low-level] list_tools() ...")
            tools = await asyncio.wait_for(session.list_tools(), timeout=20)
            print(f"[low-level] OK — {len(tools.tools)} tools")
            for t in tools.tools[:10]:
                print(f"      - {t.name}")
            if len(tools.tools) > 10:
                print(f"      ... (+{len(tools.tools) - 10} more)")


async def via_adapter():
    from langchain_mcp_adapters.client import MultiServerMCPClient
    print(f"[adapter] MultiServerMCPClient sse -> {URL}")
    client = MultiServerMCPClient({"burp": {"transport": "sse", "url": URL}})
    tools = await client.get_tools()
    print(f"[adapter] OK — {len(tools)} tools: {[t.name for t in tools][:10]}")


async def main():
    print("=== versions ===")
    versions()
    print(f"\n=== target URL: {URL} ===\n")

    print("=== low-level MCP SDK ===")
    try:
        await via_low_level()
    except BaseException as e:  # noqa: BLE001
        print("[low-level] FAILED. Root cause(s):")
        show(e)
        traceback.print_exc()

    print("\n=== high-level langchain adapter ===")
    try:
        await via_adapter()
    except BaseException as e:  # noqa: BLE001
        print("[adapter] FAILED. Root cause(s):")
        show(e)
        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(main())
