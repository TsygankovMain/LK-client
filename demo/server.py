# -*- coding: utf-8 -*-
import os
import http.server
import socketserver

DIR = "/Users/tsygankovegor/Documents/Приложения для Битрикс24/Личный кабинет Агента/demo"
os.chdir(DIR)

PORT = 4599
Handler = http.server.SimpleHTTPRequestHandler

with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
    httpd.serve_forever()
