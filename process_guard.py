"""Windows capture ownership. A kernel job reaps the UI if its host disappears."""
import ctypes
from ctypes import wintypes as w
import os
import threading

k=ctypes.WinDLL('kernel32',use_last_error=True)
for name,args,result in [
 ('CreateJobObjectW',[w.LPVOID,w.LPCWSTR],w.HANDLE),
 ('SetInformationJobObject',[w.HANDLE,ctypes.c_int,w.LPVOID,w.DWORD],w.BOOL),
 ('AssignProcessToJobObject',[w.HANDLE,w.HANDLE],w.BOOL),
 ('GetCurrentProcess',[],w.HANDLE),
 ('OpenProcess',[w.DWORD,w.BOOL,w.DWORD],w.HANDLE),
 ('WaitForSingleObject',[w.HANDLE,w.DWORD],w.DWORD),
 ('CreateMutexW',[w.LPVOID,w.BOOL,w.LPCWSTR],w.HANDLE),
]:
 f=getattr(k,name);f.argtypes=args;f.restype=result
class _Basic(ctypes.Structure):
 _fields_=[('ProcessTime',ctypes.c_longlong),('JobTime',ctypes.c_longlong),('Flags',w.DWORD),('MinWorking',ctypes.c_size_t),('MaxWorking',ctypes.c_size_t),('Active',w.DWORD),('Affinity',ctypes.c_size_t),('Priority',w.DWORD),('Scheduling',w.DWORD)]
class _Io(ctypes.Structure):
 _fields_=[('v',ctypes.c_ulonglong*6)]
class _Limits(ctypes.Structure):
 _fields_=[('Basic',_Basic),('Io',_Io),('ProcessMemory',ctypes.c_size_t),('JobMemory',ctypes.c_size_t),('PeakProcess',ctypes.c_size_t),('PeakJob',ctypes.c_size_t)]
_handles=[]
def install_guard(parent_pid):
 owner=k.OpenProcess(0x100000,False,int(parent_pid))
 if not owner or k.WaitForSingleObject(owner,0)!=258:raise RuntimeError('截图宿主已退出')
 job=k.CreateJobObjectW(None,None);info=_Limits();info.Basic.Flags=0x2000
 if not job or not k.SetInformationJobObject(job,9,ctypes.byref(info),ctypes.sizeof(info)) or not k.AssignProcessToJobObject(job,k.GetCurrentProcess()):raise ctypes.WinError(ctypes.get_last_error())
 mutex=k.CreateMutexW(None,False,'Local\\CodexScreenshotCapture.v2')
 if not mutex:raise ctypes.WinError(ctypes.get_last_error())
 acquired=k.WaitForSingleObject(mutex,0) in (0,128)
 _handles.extend((owner,job,mutex))
 def watch():
  if k.WaitForSingleObject(owner,0xffffffff)==0:os._exit(0)
 threading.Thread(target=watch,daemon=True,name='capture-owner').start()
 return acquired
