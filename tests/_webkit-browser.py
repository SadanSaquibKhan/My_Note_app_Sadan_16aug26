#!/usr/bin/python3
"""A window with Safari's engine that keeps what is stored in it, for tests/_webkit.mjs (b259).

The small browser that comes with WebKit opens a private window when a test drives it, and a private window of Safari keeps no pictures, no PDF and no
recording. This one is an ordinary window. MARGIN_WK_DIR: the folder in which it keeps things."""
import os, sys
import gi
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import GLib, Gtk, WebKit2
home = os.environ.get("MARGIN_WK_DIR") or "/tmp/margin-webkit"
manager = WebKit2.WebsiteDataManager(base_data_directory=home + "/data", base_cache_directory=home + "/cache")
context = WebKit2.WebContext.new_with_website_data_manager(manager)
context.set_automation_allowed(True)
window = Gtk.Window()
window.set_default_size(900, 1300)

def yes(view, request):
    request.allow()
    return True

def begun(_context, session):
    info = WebKit2.ApplicationInfo()
    info.set_name("margin-webkit")
    info.set_version(1, 0, 0)
    session.set_application_info(info)
    def view_for(_session, *_rest):
        view = WebKit2.WebView(web_context=context, is_controlled_by_automation=True)
        s = view.get_settings()
        s.set_property("enable-media-stream", True)
        s.set_property("enable-mock-capture-devices", True)
        view.connect("permission-request", yes)
        for child in window.get_children():
            window.remove(child)
        window.add(view)
        window.show_all()
        return view
    session.connect("create-web-view", view_for)

context.connect("automation-started", begun)
window.connect("destroy", Gtk.main_quit)
# it goes with the program that started it: a window nobody sees would stay for ever
parent = os.getppid()
GLib.timeout_add(500, lambda: True if os.getppid() == parent else (Gtk.main_quit(), False)[1])
Gtk.main()
