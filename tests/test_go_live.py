"""The go-live script against a stand-in for the Vercel and Cloudflare APIs: it moves the domain,
updates the existing record, deletes the old project only after the live domain answers, and
reads its tokens from the environment only."""
import json
import re
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SCRIPT = Path(__file__).parent.parent / "scripts" / "go_live.py"
DOMAIN = "transjakarta.radisa.cc"
SECRETS = {"VERCEL_TOKEN": "vtok-SECRET", "CLOUDFLARE_API_TOKEN": "ctok-SECRET"}


class World:
    """State and request log of the stand-in services."""

    def __init__(self, new_site_up=True, domain_site_up=True, account_has_old=True, extra_record=False, build_state="READY"):
        self.build_state = build_state
        self.new_site_up, self.domain_site_up = new_site_up, domain_site_up
        self.projects = {"radisa-transjakarta", "cheap-eats-bali", "jeopardy-app", "fashion-app"} if account_has_old else {"cheap-eats-bali"}
        self.domains = {"radisa-transjakarta": {DOMAIN}}
        self.records = [{"id": "rec1", "type": "CNAME", "name": DOMAIN, "content": "cname.vercel-dns.com", "proxied": False}]
        if extra_record:
            self.records.append({"id": "rec2", "type": "A", "name": DOMAIN, "content": "1.2.3.4"})
        self.deployed = False
        self.log = []
        self.auth = set()


def make_handler(world):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def reply(self, payload, status=200, raw=None):
            body = raw if raw is not None else json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def handle_any(self):
            method, path = self.command, self.path.split("?")[0]
            length = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(length)) if length else None
            if self.headers.get("Authorization"):
                world.auth.add(self.headers["Authorization"])
            if method == "GET" and path == "/":  # a site check
                host = self.headers["Host"]
                up = world.domain_site_up if host == DOMAIN else world.new_site_up
                return self.reply(None, 200 if up else 502, raw=b"<dd>Unique riders</dd>" if up else b"bad gateway")
            world.log.append((method, path))
            return self.route(method, path, body)

        def route(self, method, path, body):
            if (method, path) == ("GET", "/v2/teams"):
                return self.reply({"teams": []})
            m = re.fullmatch(r"/v9/projects/([^/]+)", path)
            if m and method == "GET":
                return self.reply({"id": m[1], "name": m[1]}) if m[1] in world.projects else self.reply({}, 404)
            if m and method == "DELETE":
                world.projects.discard(m[1])
                return self.reply(None, 204, raw=b"")  # Vercel answers a project delete with no body
            if (method, path) == ("GET", "/v10/projects"):
                return self.reply({"projects": [{"name": n} for n in sorted(world.projects)]})
            if (method, path) == ("POST", "/v11/projects"):
                world.projects.add(body["name"])
                return self.reply({"id": body["name"], "name": body["name"], "link": {"repoId": 7}})
            if (method, path) == ("PATCH", "/v9/projects/transjakarta-datavault"):
                return self.reply({})
            if (method, path) == ("GET", "/v6/deployments"):
                return self.reply({"deployments": [{"uid": "d1", "state": world.build_state}] if world.deployed else []})
            if (method, path) == ("POST", "/v13/deployments"):
                world.deployed = True
                return self.reply({"id": "d1"})
            if (method, path) == ("GET", "/v13/deployments/d1"):
                return self.reply({"alias": ["transjakarta-datavault-git-main.vercel.app", "transjakarta-datavault.vercel.app"]})
            m = re.fullmatch(r"/v9/projects/([^/]+)/domains", path)
            if m:
                return self.reply({"domains": [{"name": d} for d in world.domains.get(m[1], ())]})
            m = re.fullmatch(r"/v9/projects/([^/]+)/domains/(.+)", path)
            if m and method == "DELETE":
                world.domains[m[1]].discard(m[2])
                return self.reply({})
            m = re.fullmatch(r"/v10/projects/([^/]+)/domains", path)
            if m and method == "POST":
                world.domains.setdefault(m[1], set()).add(body["name"])
                return self.reply({})
            if path == f"/v6/domains/{DOMAIN}/config":
                return self.reply({"recommendedCNAME": [{"rank": 2, "value": "old.vercel-dns.com."}, {"rank": 1, "value": "abc123.vercel-dns-017.com."}]})
            if (method, path) == ("GET", "/zones"):
                return self.reply({"result": [{"id": "z1"}]})
            if (method, path) == ("GET", "/zones/z1/dns_records"):
                return self.reply({"result": world.records})
            m = re.fullmatch(r"/zones/z1/dns_records/(.+)", path)
            if m and method == "PATCH":
                next(r for r in world.records if r["id"] == m[1]).update(body)
                return self.reply({})
            if (method, path) == ("POST", "/zones/z1/dns_records"):
                world.records.append({"id": "new", **body})
                return self.reply({})
            return self.reply({}, 404)

        do_GET = do_POST = do_PATCH = do_DELETE = handle_any

    return Handler


def run_script(world):
    server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(world))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    env = {
        **SECRETS, "VERCEL_API": base, "CLOUDFLARE_API": base, "SITE_BASE": base,
        "POLL_SECONDS": "0", "POLL_TRIES": "3", "PATH": "",
    }
    try:
        done = subprocess.run([sys.executable, str(SCRIPT)], env=env, capture_output=True, text=True, timeout=60)
    finally:
        server.shutdown()
    return done


def writes(world):
    return [(m, p) for m, p in world.log if m != "GET"]


def test_happy_path_moves_domain_updates_record_and_deletes_old_project_last():
    world = World()
    done = run_script(world)
    assert done.returncode == 0, done.stderr
    assert world.domains == {"radisa-transjakarta": set(), "transjakarta-datavault": {DOMAIN}}
    assert world.records == [{"id": "rec1", "type": "CNAME", "name": DOMAIN, "content": "abc123.vercel-dns-017.com",
                              "proxied": False, "ttl": 1}]
    assert "radisa-transjakarta" not in world.projects and "transjakarta-datavault" in world.projects
    assert writes(world) == [
        ("POST", "/v11/projects"),
        ("PATCH", "/v9/projects/transjakarta-datavault"),
        ("POST", "/v13/deployments"),
        ("DELETE", f"/v9/projects/radisa-transjakarta/domains/{DOMAIN}"),
        ("POST", "/v10/projects/transjakarta-datavault/domains"),
        ("PATCH", "/zones/z1/dns_records/rec1"),
        ("DELETE", "/v9/projects/radisa-transjakarta"),
    ]
    assert "deleted radisa-transjakarta" in done.stdout
    assert world.auth == {"Bearer vtok-SECRET", "Bearer ctok-SECRET"}
    assert not any(v in done.stdout + done.stderr for v in SECRETS.values())


def test_new_site_not_answering_changes_no_domain_dns_or_old_project():
    world = World(new_site_up=False)
    done = run_script(world)
    assert done.returncode != 0 and "did not happen in time" in done.stderr
    assert world.domains["radisa-transjakarta"] == {DOMAIN}
    assert world.records[0]["content"] == "cname.vercel-dns.com"
    assert "radisa-transjakarta" in world.projects
    assert not [w for w in writes(world) if "domains" in w[1] or "dns_records" in w[1] or w[1] == "/v9/projects/radisa-transjakarta"]


def test_token_that_misses_the_old_project_writes_nothing():
    world = World(account_has_old=False)
    done = run_script(world)
    assert done.returncode != 0 and "reaches no account" in done.stderr
    assert writes(world) == []


def test_unowned_record_on_the_domain_writes_nothing():
    world = World(extra_record=True)
    done = run_script(world)
    assert done.returncode != 0 and "leaving DNS alone" in done.stderr
    assert writes(world) == []


def test_live_domain_not_answering_keeps_the_old_project():
    world = World(domain_site_up=False)
    done = run_script(world)
    assert done.returncode != 0 and "did not happen in time" in done.stderr
    assert "radisa-transjakarta" in world.projects
    assert ("DELETE", "/v9/projects/radisa-transjakarta") not in world.log


def test_missing_token_stops_before_any_request():
    env = {"PATH": "", "VERCEL_API": "http://127.0.0.1:9"}  # nothing listens there
    done = subprocess.run([sys.executable, str(SCRIPT)], env=env, capture_output=True, text=True)
    assert done.returncode != 0 and "KeyError: 'VERCEL_TOKEN'" in done.stderr


def test_canceled_production_build_stops_before_touching_the_domain():
    world = World(build_state="CANCELED")
    done = run_script(world)
    assert done.returncode != 0 and "ended CANCELED" in done.stderr
    assert world.domains["radisa-transjakarta"] == {DOMAIN}
    assert not [w for w in writes(world) if "domains" in w[1] or "dns_records" in w[1] or w[1] == "/v9/projects/radisa-transjakarta"]
