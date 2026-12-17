import os, ssl, sys
from http.server import CGIHTTPRequestHandler, ThreadingHTTPServer

root, cert, key, portfile, failflag = sys.argv[1:6]
backend = os.popen('git --exec-path').read().strip() + '/git-http-backend'


class H(CGIHTTPRequestHandler):
    have_fork = False

    def is_cgi(self):
        self.cgi_info = ('', self.path.lstrip('/'))
        return True

    def run_cgi(self):
        path, _, query = self.path.partition('?')
        if os.path.exists(failflag + '.armed') and ('upload-pack' in path or 'upload-pack' in query):
            self.send_error(503, 'unavailable')
            return
        os.environ['GIT_PROJECT_ROOT'] = root
        os.environ['GIT_HTTP_EXPORT_ALL'] = '1'
        self.cgi_info = ('', 'backend' + path + ('?' + query if query else ''))
        super().run_cgi()
        if 'git-receive-pack' in path and self.command == 'POST' and os.path.exists(failflag):
            open(failflag + '.armed', 'w').close()

    def translate_path(self, p):
        return backend

    def finish(self):
        super().finish()
        try:
            self.connection.unwrap()
        except Exception:
            pass

    def log_message(self, *a):
        pass


class S(ThreadingHTTPServer):
    pass


ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(cert, key)
srv = S(('127.0.0.1', 0), H)
srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
open(portfile, 'w').write(str(srv.server_address[1]))
srv.serve_forever()
