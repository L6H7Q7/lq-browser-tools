// ==UserScript==
// @name         Keep Playing When Unfocused (missav)
// @namespace    local.dsh
// @version      1.1.2
// @description  失去焦点仍保持播放；拦截 /pop 广告弹窗与跳往非 missav 域名的链接/表单/刷新
// @author       LQ
// @match        *://missav.ws/*
// @match        *://*.missav.ws/*
// @match        *://missav.ai/*
// @match        *://*.missav.ai/*
// @match        *://missav.com/*
// @match        *://*.missav.com/*
// @match        *://missav.live/*
// @match        *://*.missav.live/*
// @match        *://missav.org/*
// @match        *://*.missav.org/*
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/missav-keep-playing.user.js
// @downloadURL  https://raw.githubusercontent.com/L6H7Q7/lq-browser-tools/main/tampermonkey/missav-keep-playing.user.js
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  // ============================================================
  //  Part A：失焦/后台仍保持播放
  // ============================================================

  // 保存原生读取方法，用来知道"真实"的页面可见性与焦点状态
  var hiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  var stateDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  var origHidden = hiddenDesc && hiddenDesc.get;
  var origState = stateDesc && stateDesc.get;
  var origHasFocus = Document.prototype.hasFocus;

  function realHidden() {
    try { return origHidden ? !!origHidden.call(document) : false; } catch (e) { return false; }
  }
  function realHasFocus() {
    try { return origHasFocus ? !!origHasFocus.call(document) : true; } catch (e) { return true; }
  }
  function shouldPlay() {
    return realHidden() || !realHasFocus();
  }

  // 1) 欺骗页面：始终视为"可见 + 有焦点"
  try {
    Object.defineProperty(Document.prototype, 'hidden', {
      configurable: true,
      enumerable: true,
      get: function () { return false; }
    });
  } catch (e) {}
  try {
    Object.defineProperty(Document.prototype, 'visibilityState', {
      configurable: true,
      enumerable: true,
      get: function () { return 'visible'; }
    });
  } catch (e) {}
  try {
    Document.prototype.hasFocus = function () { return true; };
  } catch (e) {}

  // 2) 拦截页面通过 onXxx 属性挂的处理器
  function blockProp(obj, prop) {
    try {
      Object.defineProperty(obj, prop, {
        configurable: true,
        get: function () { return null; },
        set: function () {}
      });
    } catch (e) {}
  }
  blockProp(window, 'onblur');
  blockProp(window, 'onfocus');
  blockProp(window, 'onpagehide');
  blockProp(document, 'onvisibilitychange');
  blockProp(document, 'onwebkitvisibilitychange');

  // 3) 捕获阶段截停事件，阻止页面用 addEventListener 挂的暂停逻辑
  function swallow(e) {
    // blur/focusout 只截窗口/文档级，不干扰输入框等元素的普通失焦
    if (e.type === 'blur' || e.type === 'focusout') {
      if (e.target !== window && e.target !== document) return;
    }
    e.stopImmediatePropagation();
  }
  ['visibilitychange', 'webkitvisibilitychange', 'pagehide', 'freeze'].forEach(function (t) {
    document.addEventListener(t, swallow, true);
    document.addEventListener(t, swallow, false);
  });
  ['blur', 'focusout', 'pagehide'].forEach(function (t) {
    window.addEventListener(t, swallow, true);
    window.addEventListener(t, swallow, false);
  });

  // 4) 兜底续播：只针对主播放器，忽略页面上的广告/预览视频
  //    仅当用户在主动开始播放、且未手动暂停时生效
  var userWantsPlay = false;      // 用户已点过播放/开始，且没有手动暂停
  var lastGestureAt = 0;          // 最近一次用户手势时间
  var selfPlayVideo = null;       // 脚本兜底调用 play() 的目标
  var selfPlayAt = 0;             // 脚本兜底调用 play() 的时间

  // 主播放器：站点用的是 video.player，挂在 window.player 上
  function isMainVideo(v) {
    if (!v || v.tagName !== 'VIDEO') return false;
    if (v.classList && v.classList.contains('player')) return true;
    try {
      if (window.player && window.player.media === v) return true;
    } catch (e) {}
    return false;
  }
  function getMainVideo() {
    var v = null;
    try {
      if (window.player && window.player.media && window.player.media.tagName === 'VIDEO') {
        v = window.player.media;
      }
    } catch (e) {}
    if (!v) v = document.querySelector('video.player');
    return v;
  }

  function markGesture() {
    lastGestureAt = Date.now();
  }
  ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (t) {
    window.addEventListener(t, markGesture, true);
  });

  // 主视频非脚本触发的 play 事件 = 用户主动开始播放（点播放键、按空格等）
  document.addEventListener('play', function (e) {
    var v = e.target;
    if (!isMainVideo(v)) return;
    if (v === selfPlayVideo && Date.now() - selfPlayAt < 1000) return;
    userWantsPlay = true;
  }, true);

  function tryPlay(v) {
    selfPlayVideo = v;
    selfPlayAt = Date.now();
    try {
      var p = v.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  }

  function resumeAll() {
    if (!userWantsPlay || !shouldPlay()) return;
    var v = getMainVideo();
    if (v && v.paused && !v.ended && v.readyState > 0) {
      tryPlay(v);
    }
  }

  // pause 事件不冒泡，但在捕获阶段能拿到
  document.addEventListener('pause', function (e) {
    var v = e.target;
    if (!isMainVideo(v) || v.ended) return;
    // 窗口有焦点，或刚刚发生过用户手势：这是手动暂停，撤销续播许可
    var manualPause = realHasFocus() || (Date.now() - lastGestureAt < 600);
    if (manualPause) {
      userWantsPlay = false;
      return;
    }
    // 失焦状态下页面自己暂停：只有用户已开始播放才续播
    if (!userWantsPlay || !shouldPlay()) return;
    setTimeout(function () {
      if (v.paused && !v.ended && userWantsPlay && shouldPlay()) {
        tryPlay(v);
      }
    }, 0);
  }, true);

  // 低频轮询兜底（后台标签计时器会被节流，但不会完全停）
  setInterval(resumeAll, 1500);

  // ============================================================
  //  Part B：禁止跳往非 missav 域名（含首播 /pop 广告弹窗）
  // ============================================================

  var MISSAV_HOST_RE = /(^|\.)missav\.(ws|ai|com|live|org)$/i;

  function isMissavHost(hostname) {
    return MISSAV_HOST_RE.test(hostname || '');
  }

  // 解析成绝对 URL；失败返回 null
  function parseUrl(raw) {
    try { return new URL(String(raw), location.href); } catch (e) { return null; }
  }

  // 本站 /pop?url=外部地址 的广告包装页
  function isPopWrapper(u) {
    if (!u || !isMissavHost(u.hostname)) return false;
    if (/^\/pop\/?$/i.test(u.pathname)) return true;
    try {
      var target = u.searchParams.get('url');
      if (target) {
        var t = parseUrl(target);
        if (t && /^https?:$/i.test(t.protocol) && !isMissavHost(t.hostname)) return true;
      }
    } catch (e) {}
    return false;
  }

  // 是否允许作为"页面地址"打开/跳转
  function isAllowedTarget(raw) {
    var u = parseUrl(raw);
    if (!u) return false;
    if (!/^https?:$/i.test(u.protocol)) return false;
    if (!isMissavHost(u.hostname)) return false;
    if (isPopWrapper(u)) return false;
    return true;
  }

  // 1) window.open：拦掉 /pop 广告弹窗、空窗口、非 missav 地址
  var nativeOpen = window.open;
  try {
    window.open = function (url, name, features) {
      try {
        if (url === undefined || url === null) return null;
        var raw = String(url).trim();
        if (raw === '' || /^about:blank/i.test(raw)) return null;
        if (/^javascript:/i.test(raw)) return null;
        if (!isAllowedTarget(raw)) {
          console.warn('[missav-guard] blocked window.open:', raw.slice(0, 160));
          return null;
        }
        return nativeOpen.apply(window, arguments);
      } catch (e) { return null; }
    };
  } catch (e) {}

  // 2) 点击外链拦截（click / auxclick 捕获阶段）
  function findAnchor(e) {
    var path = e.composedPath ? e.composedPath() : null;
    var i, el;
    if (path && path.length) {
      for (i = 0; i < path.length; i++) {
        el = path[i];
        if (el && el.tagName === 'A') return el;
        if (el === document || el === window) break;
      }
      return null;
    }
    el = e.target;
    while (el && el !== document) {
      if (el.tagName === 'A') return el;
      el = el.parentNode;
    }
    return null;
  }

  function onAnchorClick(e) {
    var a = findAnchor(e);
    if (!a) return;
    var hrefAttr = a.getAttribute && a.getAttribute('href');
    if (!hrefAttr || hrefAttr.charAt(0) === '#') return;
    if (/^\s*javascript:/i.test(hrefAttr)) return;
    var abs = a.href || '';
    if (!isAllowedTarget(abs)) {
      console.warn('[missav-guard] blocked link:', abs.slice(0, 160));
      e.preventDefault();
      e.stopImmediatePropagation();
      e.stopPropagation();
    }
  }
  document.addEventListener('click', onAnchorClick, true);
  document.addEventListener('auxclick', onAnchorClick, true);

  // 3) 外部表单提交拦截
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM') return;
    var action = f.getAttribute('action');
    if (!action) return; // 缺省 action 提交回本站
    if (!isAllowedTarget(action)) {
      console.warn('[missav-guard] blocked form:', action.slice(0, 160));
      e.preventDefault();
      e.stopImmediatePropagation();
      e.stopPropagation();
    }
  }, true);

  // 4) 外部 meta refresh 清理（含动态注入）
  function cleanMeta(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName !== 'META') return;
    if (!/refresh/i.test(node.getAttribute('http-equiv') || '')) return;
    var content = node.getAttribute('content') || '';
    var m = content.match(/url\s*=\s*['"]?([^'";]+)/i);
    if (!m) return;
    if (!isAllowedTarget(m[1].trim())) {
      console.warn('[missav-guard] removed meta refresh:', m[1].slice(0, 160));
      if (node.parentNode) node.parentNode.removeChild(node);
    }
  }
  function scanMeta(root) {
    if (!root || !root.querySelectorAll) return;
    var metas = root.querySelectorAll('meta[http-equiv]');
    for (var i = 0; i < metas.length; i++) cleanMeta(metas[i]);
  }
  scanMeta(document.documentElement);
  document.addEventListener('DOMContentLoaded', function () {
    scanMeta(document.documentElement);
    try {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes || [];
          for (var j = 0; j < added.length; j++) {
            cleanMeta(added[j]);
            if (added[j] && added[j].querySelectorAll) scanMeta(added[j]);
          }
        }
      });
      mo.observe(document.documentElement || document, { childList: true, subtree: true });
    } catch (e) {}
  }, true);
})();
