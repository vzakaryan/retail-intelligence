"""Small, standard-library OData v3 client for 1C examples."""
from __future__ import annotations

import base64
import json
import os
from urllib.error import HTTPError
from urllib.parse import urlencode, urljoin, urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener

DEFAULT_URL = "http://localhost:8080/retail_test/odata/standard.odata"
DEMO_ENTITIES = {
    "products": "Catalog_Products",
    "manufacturers": "Catalog_Manufacturers",
    "warehouses": "Catalog_Warehouses",
    "sales": "Document_SalesInvoice",
    "purchases": "Document_SupplierInvoice",
    "movements": "AccumulationRegister_ProductsInWarehouses",
}

class OneCError(RuntimeError):
    pass

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class OneCClient:
    def __init__(self, base_url: str = DEFAULT_URL, username=None, password=None, timeout=30):
        self.base_url = base_url.rstrip("/") + "/"
        parsed = urlsplit(self.base_url)
        if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise ValueError("Use a valid HTTP(S) OData base URL without credentials, query or fragment")
        if parsed.scheme != "https" and parsed.hostname not in ("localhost", "127.0.0.1", "::1"):
            raise ValueError("Use HTTPS for non-local 1C connections")
        self.origin = (parsed.scheme, parsed.hostname, parsed.port)
        self.timeout = timeout
        self.opener = build_opener(NoRedirect())
        self.headers = {"Accept": "application/json"}
        if username is not None:
            token = base64.b64encode(f"{username}:{password or ''}".encode()).decode()
            self.headers["Authorization"] = "Basic " + token

    @classmethod
    def from_env(cls):
        return cls(os.getenv("ONEC_URL", DEFAULT_URL), os.getenv("ONEC_USERNAME"), os.getenv("ONEC_PASSWORD"))

    def _url(self, path):
        url = urljoin(self.base_url, path)
        p = urlsplit(url)
        if (p.scheme, p.hostname, p.port) != self.origin or not p.path.startswith(urlsplit(self.base_url).path):
            raise OneCError("Refusing request outside configured OData base URL")
        return url

    def request(self, path, method="GET", params=None, payload=None, accept="application/json"):
        url = self._url(path)
        if params:
            url += ("&" if "?" in url else "?") + urlencode(params)
        headers = {**self.headers, "Accept": accept}
        body = None
        if payload is not None:
            headers["Content-Type"] = "application/json; charset=utf-8"
            body = json.dumps(payload, ensure_ascii=False).encode()
        try:
            with self.opener.open(Request(url, data=body, headers=headers, method=method), timeout=self.timeout) as response:
                raw = response.read()
                if not raw:
                    return None
                if accept == "application/xml":
                    return raw.decode("utf-8")
                return json.loads(raw)
        except HTTPError as exc:
            details = exc.read(4096).decode("utf-8", "replace")
            raise OneCError(f"{method} {urlsplit(url).path}: HTTP {exc.code}\n{details}") from exc

    def metadata(self):
        return self.request("$metadata", accept="application/xml")

    def list(self, entity, *, filters=None, select=None, order_by=None, page_size=500):
        """Explicit pagination; use nextLink if returned.

        Offset fallback targets the demo only. Production sync must use a
        deterministic cursor/ordering and reconcile changes during scans.
        """
        if page_size < 1:
            raise ValueError("page_size must be positive")
        params = {"$format": "json", "$top": page_size}
        if filters:
            params["$filter"] = filters
        if select:
            params["$select"] = select
        if order_by:
            params["$orderby"] = order_by
        path, skip, seen = entity, 0, set()
        previous_page = None
        while True:
            payload = self.request(path, params=params)
            values = payload.get("value", [])
            if values and values == previous_page:
                raise OneCError("Server returned the same page twice")
            previous_page = values
            yield from values
            nxt = payload.get("odata.nextLink") or payload.get("@odata.nextLink") or payload.get("__next")
            if nxt:
                # 1C usually emits an absolute or root-relative URL.
                url = self._url(urljoin(self._url(path), nxt))
                if url in seen:
                    raise OneCError("Repeated pagination link")
                seen.add(url)
                path, params = url, None
                continue
            if path != entity or len(values) < page_size:
                break
            skip += len(values)
            params = dict(params, **{"$skip": skip})

    def get(self, entity, ref):
        return self.request(f"{entity}(guid'{ref}')", params={"$format": "json"})

    def create_demo(self, entity, payload):
        self._require_demo_target()
        return self.request(entity, method="POST", params={"$format": "json"}, payload=payload)

    def post_demo_document(self, entity, ref):
        self._require_demo_target()
        self.request(f"{entity}(guid'{ref}')/Post()", method="POST")
        doc = self.get(entity, ref)
        if not doc["Posted"]:
            raise OneCError(f"{entity} {ref} is not posted")
        return doc

    def _require_demo_target(self):
        if self.base_url != DEFAULT_URL + "/":
            raise OneCError("Example writes are restricted to the local RetailTest publication")
