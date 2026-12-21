"""Move transjakarta.radisa.cc from the temporary iframe project to the Next.js site.

Reads VERCEL_TOKEN and CLOUDFLARE_API_TOKEN from the environment only. Every write comes after the
reads that prove it is safe, and the old project is deleted last, after the live domain answers.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

VERCEL = os.environ.get("VERCEL_API", "https://api.vercel.com")
CLOUDFLARE = os.environ.get("CLOUDFLARE_API", "https://api.cloudflare.com/client/v4")
SITE_BASE = os.environ.get("SITE_BASE", "")  # stand-in tests route every site check to one address
WAIT = float(os.environ.get("POLL_SECONDS", "10"))
TRIES = int(os.environ.get("POLL_TRIES", "60"))

DOMAIN = "transjakarta.radisa.cc"
ZONE = "radisa.cc"
OLD_PROJECT = "radisa-transjakarta"
NEW_PROJECT = "transjakarta-datavault"
REPO = "radisahussein/transjakarta_datavault"
SIBLING_APPS = ("cheap-eats", "jeopardy", "fashion-app")
SITE_MARKER = "Unique riders"


class Stop(Exception):
    pass


def call(base, token, method, path, body=None):
    request = urllib.request.Request(
        base + path,
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            raw = response.read()
            return json.loads(raw) if raw else None  # Vercel answers a project delete with 204 and no body
    except urllib.error.HTTPError as error:
        # The body can echo the request; only the status and path are reported
        raise Stop(f"{method} {path.split('?')[0]} answered {error.code}") from None


def site_answers(host):
    request = urllib.request.Request(
        (SITE_BASE or f"https://{host}") + "/", headers={"Host": host} if SITE_BASE else {}
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status == 200 and SITE_MARKER in response.read().decode()
    except (urllib.error.URLError, OSError):
        return False


def wait_for(what, check):
    for _ in range(TRIES):
        result = check()
        if result:
            return result
        time.sleep(WAIT)
    raise Stop(f"{what} did not happen in time")


def find_scope(vercel):
    """The account or team that holds the old project and the other apps."""
    teams = [t["id"] for t in vercel("GET", "/v2/teams").get("teams", [])]
    for team in [None, *teams]:
        scope = f"?teamId={team}" if team else ""
        try:
            vercel("GET", f"/v9/projects/{OLD_PROJECT}{scope}")
        except Stop:
            continue
        names = [p["name"] for p in vercel("GET", f"/v10/projects{scope}")["projects"]]
        missing = [a for a in SIBLING_APPS if not any(a in n for n in names)]
        if missing:
            raise Stop(f"the account with {OLD_PROJECT} holds no project for {', '.join(missing)}")
        return scope
    raise Stop(f"the Vercel token reaches no account that holds {OLD_PROJECT}")


def new_project(vercel, scope):
    try:
        return vercel("GET", f"/v9/projects/{NEW_PROJECT}{scope}")
    except Stop:
        project = vercel("POST", f"/v11/projects{scope}", {
            "name": NEW_PROJECT,
            "framework": "nextjs",
            "rootDirectory": "web",
            "gitRepository": {"type": "github", "repo": REPO},
        })
        # The build reads ../datavault.duckdb, outside the root directory
        vercel("PATCH", f"/v9/projects/{project['id']}{scope}", {"sourceFilesOutsideRootDirectory": True})
        return project


def production_alias(vercel, scope, project):
    query = f"/v6/deployments{scope}{'&' if scope else '?'}projectId={project['id']}&target=production&limit=1"
    if not vercel("GET", query)["deployments"]:
        vercel("POST", f"/v13/deployments{scope}", {
            "name": NEW_PROJECT, "project": project["id"], "target": "production",
            "gitSource": {"type": "github", "repoId": project["link"]["repoId"], "ref": "main"},
        })

    def ready():
        latest = vercel("GET", query)["deployments"]
        if latest and latest[0]["state"] in ("ERROR", "CANCELED"):
            raise Stop(f"the production build ended {latest[0]['state']}")
        if not latest or latest[0]["state"] != "READY":
            return None
        # Vercel picks the project's vercel.app address; it is not always the project name
        aliases = vercel("GET", f"/v13/deployments/{latest[0]['uid']}{scope}")["alias"]
        return min((a for a in aliases if a.endswith(".vercel.app")), key=len, default=None)

    return wait_for("the production deployment", ready)


def cname_record(cloudflare):
    zones = cloudflare("GET", f"/zones?name={ZONE}")["result"]
    if len(zones) != 1:
        raise Stop(f"expected one {ZONE} zone, found {len(zones)}")
    zone = zones[0]["id"]
    records = cloudflare("GET", f"/zones/{zone}/dns_records?name={DOMAIN}")["result"]
    if len(records) > 1 or any(r["type"] != "CNAME" for r in records):
        raise Stop(f"{DOMAIN} has records this script does not own; leaving DNS alone")
    return zone, records


def main():
    vercel_token, cloudflare_token = os.environ["VERCEL_TOKEN"], os.environ["CLOUDFLARE_API_TOKEN"]

    def vercel(method, path, body=None):
        return call(VERCEL, vercel_token, method, path, body)

    def cloudflare(method, path, body=None):
        return call(CLOUDFLARE, cloudflare_token, method, path, body)

    # Reads first: both tokens must reach what the writes touch
    scope = find_scope(vercel)
    zone, existing = cname_record(cloudflare)
    print("tokens reach the account, the old project and the DNS zone")

    project = new_project(vercel, scope)
    alias = production_alias(vercel, scope, project)
    wait_for(f"{alias} to answer", lambda: site_answers(alias))
    print("new site answers on its vercel.app address")

    held = [d["name"] for d in vercel("GET", f"/v9/projects/{OLD_PROJECT}/domains{scope}")["domains"]]
    if DOMAIN in held:
        vercel("DELETE", f"/v9/projects/{OLD_PROJECT}/domains/{DOMAIN}{scope}")
    if DOMAIN not in [d["name"] for d in vercel("GET", f"/v9/projects/{project['id']}/domains{scope}")["domains"]]:
        vercel("POST", f"/v10/projects/{project['id']}/domains{scope}", {"name": DOMAIN})
    target = vercel("GET", f"/v6/domains/{DOMAIN}/config{scope}")["recommendedCNAME"]
    target = min(target, key=lambda c: c["rank"])["value"].rstrip(".")
    record = {"type": "CNAME", "name": DOMAIN, "content": target, "proxied": False, "ttl": 1}
    if existing:
        cloudflare("PATCH", f"/zones/{zone}/dns_records/{existing[0]['id']}", record)
    else:
        cloudflare("POST", f"/zones/{zone}/dns_records", record)
    print(f"{DOMAIN} points at {target}, DNS only")

    wait_for(f"https://{DOMAIN} to answer", lambda: site_answers(DOMAIN))
    print(f"https://{DOMAIN} answers with the new site")

    vercel("DELETE", f"/v9/projects/{OLD_PROJECT}{scope}")
    print(f"deleted {OLD_PROJECT}")


if __name__ == "__main__":
    try:
        main()
    except Stop as stop:
        sys.exit(f"stopped: {stop}")
