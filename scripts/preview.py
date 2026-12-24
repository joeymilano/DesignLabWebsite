"""Local static preview with production-style extensionless HTML routes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os
ROOT = Path(__file__).resolve().parent.parent
REDIRECTS = {}
for raw_line in (ROOT / '_redirects').read_text().splitlines():
    parts = raw_line.partition('#')[0].split()
    if len(parts) == 3 and parts[2] in ('301', '302'):
        REDIRECTS[parts[0]] = (parts[1], int(parts[2]))


class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        path, query = urlsplit(self.path).path, urlsplit(self.path).query
        if path in REDIRECTS:
            dest, status = REDIRECTS[path]
            self.send_response(status)
            self.send_header('Location', dest + ('?' + query if query else ''))
            self.end_headers()
            return None
        candidate = Path(self.translate_path(path))
        if not candidate.exists() and not candidate.suffix and candidate.with_suffix('.html').is_file():
            self.path = path + '.html'
        return super().send_head()


os.chdir(ROOT)
print('Preview: http://localhost:4173', flush=True)
ThreadingHTTPServer(('127.0.0.1', 4173), Handler).serve_forever()
