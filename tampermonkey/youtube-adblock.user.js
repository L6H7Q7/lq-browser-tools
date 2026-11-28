// ==UserScript==
// @name         YouTube 视频去广告（片头贴片 + 中途插播）
// @namespace    https://github.com/L6H7Q7/lq-browser-tools
// @version      1
// @description  清掉 YouTube 播放器数据里的广告条目，并拦截 /youtubei/v1/player 返回的广告；漏网时自动跳过。只管视频广告，不动页面其它内容。
// @author       LQ
// @match        *://*.youtube.com/*
// @match        *://*.youtube-nocookie.com/*
// @run-at       document-start
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // ==================================================================
    // 思路：YouTube 的广告不是画在页面上的，而是"数据里说明要播哪条广告"。
    // 所以不跟广告元素打架，直接把这几个字段从播放器数据里删掉：
    // 1) 页面自带的那份播放器数据（ytInitialPlayerResponse）
    // 2) 每次切视频请求 /youtubei/v1/player 返回的那份
    // 3) 万一还是播起来了，检测到广告就把播放进度拖到结尾
    // ==================================================================

    // YouTube 存放广告信息的字段名，出现即删
    const AD_KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];

    /**
     * 删掉一份播放器数据里的广告字段。
     * @returns {boolean} 是否真的删到了东西
     */
    function stripAds(data) {
        if (!data || typeof data !== 'object') return false;
        let hit = false;
        for (let i = 0; i < AD_KEYS.length; i++) {
            const key = AD_KEYS[i];
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                try {
                    delete data[key];
                    hit = true;
                } catch (e) {
                    // 有些字段可能是只读的，删不掉就跳过，不影响其它
                }
            }
        }
        return hit;
    }

    // ==================================================================
    // 第一道：拦截播放器接口
    // ==================================================================
    const PLAYER_API = '/youtubei/v1/player';
    const nativeFetch = window.fetch;

    if (typeof nativeFetch === 'function') {
        window.fetch = function () {
            const args = arguments;
            let url = '';
            try {
                const input = args[0];
                url = typeof input === 'string' ? input : (input && input.url) || '';
            } catch (e) {
                url = '';
            }

            const promise = nativeFetch.apply(this, args);

            // 不是播放器接口就直接放行，一点开销都不加
            if (url.indexOf(PLAYER_API) === -1) return promise;

            return promise.then(function (response) {
                const contentType = (response.headers.get('content-type') || '');
                if (contentType.indexOf('json') === -1) return response;

                return response.clone().json().then(function (data) {
                    if (!stripAds(data)) return response; // 本来就没广告，原样返回
                    const headers = new Headers(response.headers);
                    // 内容是重新拼的，长度和压缩信息都不对了，必须去掉
                    headers.delete('content-encoding');
                    headers.delete('content-length');
                    return new Response(JSON.stringify(data), {
                        status: response.status,
                        statusText: response.statusText,
                        headers: headers
                    });
                }).catch(function () {
                    return response; // 解析失败就把原始响应还回去，绝不影响播放
                });
            });
        };
    }

    // ==================================================================
    // 第二道：页面自带的那份播放器数据
    // 页面脚本可能在我们的脚本之后才赋这个值，所以先扫一次，再用短定时器追几次
    // ==================================================================
    function sweepInitialData() {
        try {
            if (window.ytInitialPlayerResponse) stripAds(window.ytInitialPlayerResponse);
        } catch (e) { /* 忽略 */ }
        try {
            if (window.ytInitialData) stripAds(window.ytInitialData);
        } catch (e) { /* 忽略 */ }
    }

    sweepInitialData();
    let sweepCount = 0;
    const sweepTimer = setInterval(function () {
        sweepInitialData();
        // 追 5 秒足够覆盖页面加载，之后停掉，不留常驻定时器
        if (++sweepCount > 50) clearInterval(sweepTimer);
    }, 100);

    // ==================================================================
    // 第三道：广告真的播起来了，就把它拖到结尾
    // ==================================================================
    const AD_CLASS = 'ad-showing';

    function skipRunningAd() {
        const player = document.querySelector('.html5-video-player.' + AD_CLASS);
        if (!player) return;
        const video = player.querySelector('video');
        if (!video) return;
        const duration = video.duration;
        if (!isFinite(duration) || duration <= 0) return;
        // 往结尾拖，广告立刻结束；主视频不带 ad-showing，不会被误伤
        if (video.currentTime < duration - 0.3) {
            video.currentTime = duration;
        }
    }

    // 1 秒一次足够灵敏，开销可以忽略
    setInterval(skipRunningAd, 1000);
})();
