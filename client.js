window.__ModuleLoader__.load({
  id: '@local/composer-screenshot',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;

    let createPortal = null;
    try {
      createPortal = require('react-dom').createPortal;
    } catch {
      createPortal = null;
    }

    const isZh = (navigator.language || '').toLowerCase().startsWith('zh');
    const copy = isZh
      ? {
        button: '截图并插入',
        restart: '截图接口尚未加载，请从“应用”菜单完整退出并重新打开 DSH。',
        buttonHint: '截图并插入（右键：粘贴剪贴板图片）',
        unsupported: '当前环境无法读取剪贴板图片。',
        failed: '截图失败：',
        busy: '输入框正忙，稍后再试。',
        inserted: '截图已插入输入框',
        readFailed: '截图读取失败，请重试。',
        noClipboard: '剪贴板里没有图片。',
        noSession: '当前没有可用的会话。',
      }
      : {
        button: 'Screenshot',
        restart: 'The capture service is not loaded. Fully quit and reopen DSH.',
        buttonHint: 'Screenshot (right-click: paste clipboard image)',
        unsupported: 'Clipboard image access is unavailable here.',
        failed: 'Screenshot failed: ',
        busy: 'The composer is busy. Try again in a moment.',
        inserted: 'Screenshot inserted into the composer',
        readFailed: 'Could not read the screenshot. Try again.',
        noClipboard: 'The clipboard does not contain an image.',
        noSession: 'No active conversation.',
      };

    const CSS = `
.cs-shot-trigger {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; margin: 0 2px;
  border: 0; border-radius: var(--dsw-radius-md, 8px);
  background: transparent; color: var(--dsw-alias-label-secondary, #5f6368);
  cursor: pointer; transition: background-color .15s ease, color .15s ease, opacity .15s ease;
}
.cs-shot-trigger:hover {
  color: var(--dsw-alias-label-primary, #1f1f1f);
  background: var(--dsw-alias-bg-layer-2, rgba(0,0,0,.06));
}
.cs-shot-trigger:active { transform: translateY(.5px); }
.cs-shot-trigger:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #2f6fed);
  outline-offset: 1px;
}
.cs-shot-trigger[disabled] { opacity: .45; cursor: default; }

.cs-shot-toast {
  position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%);
  z-index: 2147483003; padding: 8px 14px; border-radius: 8px;
  background: rgba(20,21,24,.92); color: #fff;
  font: 500 12px/1.45 var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  box-shadow: 0 8px 28px rgba(0,0,0,.30); pointer-events: none;
  max-width: min(560px, calc(100vw - 32px));
}
`;

    function ensureStyles() {
      if (typeof document === 'undefined') return () => {};
      const id = 'composer-screenshot/styles';
      let el = document.querySelector('style[data-plugin-css="' + id + '"]');
      let created = false;
      if (el === null) {
        el = document.createElement('style');
        el.dataset.plugin = 'composer-screenshot';
        el.dataset.pluginCss = id;
        el.textContent = CSS;
        document.head.appendChild(el);
        created = true;
      }
      return () => {
        if (created) el.remove();
      };
    }

    function Toast({ text }) {
      if (!text) return null;
      return h('div', { className: 'cs-shot-toast', role: 'status', 'aria-live': 'polite' }, text);
    }

    async function readClipboardImage() {
      if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
        throw new Error(copy.unsupported);
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((value) => value.startsWith('image/'));
        if (type) return item.getType(type);
      }
      return null;
    }

    function ComposerScreenshot(props) {
      const { sessionId, inputActions } = props;
      const subagent = props.useSession((snapshot) => snapshot.subagent);
      const phase = props.useInput((snapshot) => snapshot.phase);
      const [capturing, setCapturing] = useState(false);
      const [toast, setToast] = useState('');
      const toastTimer = useRef(null);
      const ctx = props.__ctx;

      const showToast = useCallback((message) => {
        setToast(message);
        if (toastTimer.current !== null) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(''), 3000);
      }, []);

      useEffect(() => () => {
        if (toastTimer.current !== null) clearTimeout(toastTimer.current);
      }, []);

      const addScreenshot = useCallback(async (blob) => {
        if (!sessionId || !inputActions) {
          showToast(copy.noSession);
          return;
        }
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const file = new File([blob], `screenshot-${stamp}.png`, { type: 'image/png' });
        try {
          let conversation = null;
          try {
            conversation = typeof ctx.get === 'function' ? ctx.get('conversation') : ctx.conversation;
          } catch {
            conversation = ctx.conversation;
          }
          if (conversation && typeof conversation.createDrafts === 'function') {
            const uploadImages = subagent === null;
            const drafts = conversation.createDrafts(sessionId, [file], uploadImages);
            const ok = inputActions.addAttachments(drafts.map((draft) => draft.id));
            if (!ok) {
              if (typeof conversation.releaseDraftAttachments === 'function') {
                conversation.releaseDraftAttachments(drafts);
              }
              showToast(copy.busy);
              return;
            }
            showToast(copy.inserted);
            return;
          }
          // Fallback for a host without the public conversation service:
          // route the file through the composer's own paste intake.
          const transfer = new DataTransfer();
          transfer.items.add(file);
          const paste = new Event('paste', { bubbles: true, cancelable: true });
          Object.defineProperty(paste, 'clipboardData', { value: transfer });
          document.dispatchEvent(paste);
          showToast(copy.inserted);
        } catch (error) {
          showToast(copy.failed + (error && error.message ? error.message : String(error)));
        }
      }, [ctx, inputActions, sessionId, subagent, showToast]);

      const start = useCallback(async () => {
        if (capturing) return;
        setCapturing(true);
        try {
          const response = await fetch('api/composer-screenshot/capture', { method: 'POST' });
          if (response.status === 204) return;
          if (response.status === 404) throw new Error(copy.restart);
          if (!response.ok) throw new Error(await response.text());
          await addScreenshot(await response.blob());
        } catch (error) {
          showToast(error && error.message ? error.message : copy.readFailed);
        } finally {
          setCapturing(false);
        }
      }, [capturing, addScreenshot, showToast]);

      const pasteClipboard = useCallback(async () => {
        try {
          const blob = await readClipboardImage();
          if (!blob) {
            showToast(copy.noClipboard);
            return;
          }
          await addScreenshot(blob);
        } catch (error) {
          showToast(error && error.message ? error.message : copy.readFailed);
        }
      }, [addScreenshot, showToast]);

      if (!sessionId) return null;
      const busy = capturing || (inputActions === undefined) || phase !== 'plain';

      const button = h('button', {
        type: 'button',
        className: 'cs-shot-trigger',
        title: copy.buttonHint,
        'aria-label': copy.buttonHint,
        disabled: busy,
        onClick: start,
        onContextMenu: (event) => {
          event.preventDefault();
          void pasteClipboard();
        },
      },
        h('svg', {
          width: 18,
          height: 18,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
          h('path', { d: 'M4 9V6a2 2 0 0 1 2-2h3' }),
          h('path', { d: 'M15 4h3a2 2 0 0 1 2 2v3' }),
          h('path', { d: 'M20 15v3a2 2 0 0 1-2 2h-3' }),
          h('path', { d: 'M9 20H6a2 2 0 0 1-2-2v-3' }),
          h('circle', { cx: 12, cy: 12, r: 3.2 }),
        ),
      );

      const nodes = [button];
      if (toast) {
        const toastNode = h(Toast, { text: toast });
        nodes.push(createPortal ? createPortal(toastNode, document.body) : toastNode);
      }
      return h(React.Fragment, null, ...nodes);
    }

    return {
      inject: ['slots', 'conversation'],
      apply(ctx) {
        ensureStyles();
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'composer-screenshot',
          order: 8,
        }, (props) => h(ComposerScreenshot, { ...props, __ctx: ctx })));
      },
    };
  },
});
