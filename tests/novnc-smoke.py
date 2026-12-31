"""Run inside the Kapan image with --network none. Only synthetic clipboard data."""
import ctypes as c
import os
import subprocess
import time
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

received = threading.Event()

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/result':
            received.set()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        if self.path == '/viewer':
            self.wfile.write(b"""<input style="width:95vw;height:100px" value="kapan-test">
                <iframe style="width:95vw;height:600px"
                src="http://127.0.0.1:6080/vnc.html?autoconnect=1&resize=scale"></iframe>""")
            return
        self.wfile.write(b"""<textarea style="width:95vw;height:95vh"
            oninput="if(this.value==='kapan-test') fetch('/result')"></textarea>""")

threading.Thread(target=HTTPServer(('127.0.0.1', 8080), Handler).serve_forever, daemon=True).start()

def launch(display, *args):
    subprocess.Popen(args, env=dict(os.environ, DISPLAY=display), stderr=subprocess.DEVNULL)

for display in [':98', ':99']:
    launch(display, 'Xvfb', display, '-screen', '0', '1200x900x24')
    os.mkdir('/tmp/profile' + display)
time.sleep(1)
for display in [':98', ':99']:
    launch(display, 'openbox', '--sm-disable')
launch(':99', 'x11vnc', '-display', ':99', '-localhost', '-forever', '-nopw', '-quiet')
launch(':99', 'websockify', '--web', '/usr/share/novnc', '6080', '127.0.0.1:5900')
time.sleep(1)
for display, url in [(':99', '8080/'), (':98', '8080/viewer')]:
    launch(display, 'firefox-esr', '--no-remote', '--profile', '/tmp/profile' + display, 'http://127.0.0.1:' + url)
time.sleep(9)

x = c.CDLL('libX11.so.6')
xt = c.CDLL('libXtst.so.6')
x.XOpenDisplay.restype = c.c_void_p
d = c.c_void_p(x.XOpenDisplay(b':98'))

def shortcut(letter):
    ctrl = x.XKeysymToKeycode(d, 0xffe3)
    key = x.XKeysymToKeycode(d, ord(letter))
    for k, down in [(ctrl, 1), (key, 1), (key, 0), (ctrl, 0)]:
        xt.XTestFakeKeyEvent(d, k, down, 0)
    x.XFlush(d)
    time.sleep(.3)

xt.XTestFakeMotionEvent(d, 0, 400, 180, 0)
for down in (1, 0):
    xt.XTestFakeButtonEvent(d, 1, down, 0)
x.XFlush(d)
time.sleep(.4)
shortcut('a')
shortcut('c')
xt.XTestFakeMotionEvent(d, 0, 550, 550, 0)
for down in (1, 0):
    xt.XTestFakeButtonEvent(d, 1, down, 0)
x.XFlush(d)
time.sleep(.6)
shortcut('v')
assert received.wait(10), 'Remote textarea did not receive the local text'
print('Firefox to Firefox paste passed')
