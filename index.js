import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const selector = fileURLToPath(new URL('./native_capture.py', import.meta.url));
export const inject = ['connection'];

export function pythonExecutable() {
  const candidates = [
    join(homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'python.exe'),
    join(homedir(), 'AppData', 'Local', 'Programs', 'DeepSeek Harness', 'resources', 'runtime', 'primary-runtime', 'dependencies', 'python', 'python.exe'),
    join(homedir(), 'miniconda3', 'python.exe'),
  ];
  return candidates.find(existsSync) || 'python';
}

export function apply(ctx) {
  let active = false, disposed = false, activeChild;
  ctx.on?.('dispose', () => {
    disposed = true;
    if (activeChild && !activeChild.killed) activeChild.kill();
  });
  ctx.connection.fetch.register({
    path: '/api/composer-screenshot/capture',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const headers = { 'cache-control': 'no-store' };
      if (disposed) return new Response(null, { status: 503, headers });
      if (request.signal?.aborted) return new Response(null, { status: 204, headers });
      if (active) return new Response('截图窗口已打开，请先完成或取消。', { status: 409, headers });
      active = true;
      try {
        const pending = run(pythonExecutable(), [selector, '--owner-pid', String(process.pid)], {
          windowsHide: true,
          timeout: 180000,
          maxBuffer: 48 * 1024 * 1024,
          encoding: 'utf8',
          signal: request.signal,
        });
        activeChild = pending.child;
        const { stdout } = await pending;
        const result = JSON.parse(stdout.trim());
        if (result.cancelled) return new Response(null, { status: 204, headers });
        if (result.error) throw new Error(result.error);
        const prefix = 'data:image/png;base64,';
        if (typeof result.dataUrl !== 'string' || !result.dataUrl.startsWith(prefix)) throw new Error('截图工具没有返回有效图片');
        const png = Buffer.from(result.dataUrl.slice(prefix.length), 'base64');
        if (!png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error('截图图片格式无效');
        return new Response(png, { headers: { ...headers, 'content-type': 'image/png' } });
      } catch (error) {
        if (disposed || error.name === 'AbortError') return new Response(null, { status: 204, headers });
        return new Response(error.killed ? '截图已超时，请重试。' : `截图失败：${error.message}`, { status: 500, headers });
      } finally {
        active = false;
        activeChild = undefined;
      }
    },
  });
}
