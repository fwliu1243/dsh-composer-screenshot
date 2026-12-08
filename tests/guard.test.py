"""Fault injection: host death must close the native UI and its descendants."""
from pathlib import Path
import ctypes
import json
import os
import subprocess
import sys
import time
root=Path(__file__).resolve().parents[1]
env={**os.environ,'PYTHONPATH':str(root)}
owner=subprocess.Popen([sys.executable,'-c','import time;time.sleep(30)'],creationflags=subprocess.CREATE_NO_WINDOW)
code="""from process_guard import install_guard
import sys,subprocess,time,json
assert install_guard(int(sys.argv[1]))
c=subprocess.Popen([sys.executable,'-c','import time;time.sleep(30)'])
print(json.dumps({'child':c.pid}),flush=True)
time.sleep(30)
"""
p=subprocess.Popen([sys.executable,'-u','-c',code,str(owner.pid)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,env=env,creationflags=subprocess.CREATE_NO_WINDOW)
k=ctypes.WinDLL('kernel32');k.OpenProcess.restype=ctypes.c_void_p;k.CloseHandle.argtypes=[ctypes.c_void_p];k.WaitForSingleObject.argtypes=[ctypes.c_void_p,ctypes.c_uint32]
handle=None
try:
 info=json.loads(p.stdout.readline());handle=k.OpenProcess(0x100000,False,info['child']);assert handle
 owner.kill();owner.wait(timeout=5)
 p.communicate(timeout=5)
 assert k.WaitForSingleObject(handle,3000)==0,'descendant was not reaped'
 assert p.returncode==0
 print('PASS: DSH host death automatically reaps capture process and descendant')
finally:
 for proc in (owner,p):
  if proc.poll() is None:proc.kill();proc.wait(timeout=5)
 if handle:k.CloseHandle(handle)
