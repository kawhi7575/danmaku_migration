// ==UserScript==
// @name         Bilibili Danmaku Migrator for Yinhuadm(B站弹幕迁移工具)
// @namespace    http://tam.ermonkey.net/(
// @version      0.1
// @description  迁移b站番剧弹幕,并显示到Yinhuadm
// @author       Kawhi
// @match        https://player.mcue.cc/yinhua/*
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// @connect      api.bilibili.com
// @connect      comment.bilibili.com
// @license      MIT
// ==/UserScript==

(function() {
    'use strict';

    // UI Constants
    const UI_ID = 'bili-danmaku-overlay';
    
    // Inject Styles
    GM_addStyle(`
        #${UI_ID} {
            position: fixed;
            bottom: 60px; /* Adjusted from 20px to avoid blocking progress bar */
            right: 20px;
            z-index: 2147483647; /* Increased z-index to be on top of everything including fullscreen video controls */
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 10px;
            border-radius: 8px;
            font-family: Arial, sans-serif;
            font-size: 14px;
            max-width: 300px;
            transition: width 0.3s, height 0.3s, padding 0.3s, opacity 0.3s, bottom 0.3s;
            overflow: hidden;
        }
        #${UI_ID}.minimized {
            width: 40px;
            height: 40px;
            padding: 0;
            border-radius: 50%;
            cursor: pointer;
            background: rgba(0, 161, 214, 0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            /* bottom is inherited, but we might want it slightly higher or same */
        }
        #${UI_ID}.minimized .content-wrapper {
            display: none;
        }
        #${UI_ID} .restore-btn {
            display: none;
            font-size: 20px;
            font-weight: bold;
        }
        #${UI_ID}.minimized .restore-btn {
            display: block;
        }
        #${UI_ID} .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 10px;
            font-weight: bold;
            cursor: move;
        }
        #${UI_ID} .tab-header {
            display: flex;
            border-bottom: 1px solid #555;
            margin-bottom: 10px;
        }
        #${UI_ID} .tab-btn {
            padding: 5px 10px;
            cursor: pointer;
            opacity: 0.7;
            border-bottom: 2px solid transparent;
        }
        #${UI_ID} .tab-btn.active {
            opacity: 1;
            border-bottom-color: #00a1d6;
            font-weight: bold;
        }
        #${UI_ID} .tab-content {
            display: none;
        }
        #${UI_ID} .tab-content.active {
            display: block;
        }
        #${UI_ID} .setting-item {
            margin-bottom: 8px;
        }
        #${UI_ID} .setting-label {
            display: flex;
            justify-content: space-between;
            font-size: 12px;
            margin-bottom: 3px;
        }
        #${UI_ID} input[type="range"] {
            width: 100%;
            height: 4px;
            background: #555;
            border-radius: 2px;
            appearance: none;
            outline: none;
        }
        #${UI_ID} input[type="range"]::-webkit-slider-thumb {
            appearance: none;
            width: 12px;
            height: 12px;
            background: #00a1d6;
            border-radius: 50%;
            cursor: pointer;
        }
        #${UI_ID} input[type="text"], #${UI_ID} input[type="number"] {
            width: 100%;
            padding: 5px;
            margin-bottom: 5px;
            background: #333;
            border: 1px solid #555;
            color: white;
            border-radius: 4px;
            box-sizing: border-box;
        }
        #${UI_ID} button {
            background: #00a1d6;
            color: white;
            border: none;
            padding: 5px 10px;
            border-radius: 4px;
            cursor: pointer;
            width: 100%;
            margin-top: 5px;
        }
        #${UI_ID} button:hover {
            background: #00b5e5;
        }
        #${UI_ID} .status {
            font-size: 12px;
            color: #aaa;
            margin-top: 5px;
        }
        #${UI_ID} .result-list {
            max-height: 150px;
            overflow-y: auto;
            margin-top: 5px;
            border-top: 1px solid #555;
        }
        #${UI_ID} .result-item {
            padding: 5px;
            border-bottom: 1px solid #444;
            cursor: pointer;
            font-size: 12px;
        }
        #${UI_ID} .result-item:hover {
            background: #444;
        }
        #${UI_ID} .offset-controls {
            display: flex;
            gap: 5px;
            margin-top: 5px;
        }
        .danmaku-container {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 2147483647;
            overflow: hidden;
        }
        .danmaku-item {
            position: absolute;
            white-space: nowrap;
            color: white;
            text-shadow: 1px 1px 2px black, 0 0 1px black;
            font-weight: bold;
            font-size: 24px;
            font-family: SimHei, "Microsoft YaHei", Arial, sans-serif;
            transform: translateX(0);
            will-change: transform;
        }
    `);

    // Create UI
    /**
     * 创建并注入控制面板 UI
     * 包含搜索框、结果列表和时间偏移控制按钮
     */
    function createUI() {
        const container = document.createElement('div');
        container.id = UI_ID;
        container.innerHTML = `
            <div class="restore-btn">弹</div>
            <div class="content-wrapper">
                <div class="header">
                    <span>B站弹幕助手</span>
                    <span id="minimize-btn" style="cursor:pointer" title="最小化">[-]</span>
                </div>
                
                <div class="tab-header">
                    <div class="tab-btn active" data-tab="search">搜索</div>
                    <div class="tab-btn" data-tab="settings">设置</div>
                </div>

                <div id="tab-search" class="tab-content active">
                    <div>
                        <input type="text" id="bili-search-input" placeholder="输入番剧名或BVID...">
                        <button id="bili-search-btn">搜索 B站</button>
                    </div>
                    <div id="bili-search-results" class="result-list"></div>
                    <div class="offset-controls">
                        <button id="offset-minus">-1s</button>
                        <input type="number" id="offset-val" value="0" style="width: 50px; text-align: center;">
                        <button id="offset-plus">+1s</button>
                    </div>
                    <div class="status" id="bili-status">等待操作...</div>
                </div>

                <div id="tab-settings" class="tab-content">
                    <div class="setting-item">
                        <div class="setting-label"><span>不透明度</span><span id="val-opacity">100%</span></div>
                        <input type="range" id="set-opacity" min="0.1" max="1" step="0.1" value="1">
                    </div>
                    <div class="setting-item">
                        <div class="setting-label"><span>字体大小</span><span id="val-fontsize">28px</span></div>
                        <input type="range" id="set-fontsize" min="12" max="48" step="1" value="28">
                    </div>
                    <div class="setting-item">
                        <div class="setting-label"><span>弹幕速度</span><span id="val-speed">1.0x</span></div>
                        <input type="range" id="set-speed" min="0.5" max="2.0" step="0.1" value="1.0"> // Changed default to 1.0 for UI, internal will map
                    </div>
                    <div class="setting-item">
                        <div class="setting-label"><span>显示区域</span><span id="val-area">50%</span></div>
                        <input type="range" id="set-area" min="0.25" max="1" step="0.25" value="0.5">
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(container);

        // Fullscreen Handling
        // Function to move UI to the fullscreen element if available
        function handleFullscreenChange() {
            const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
            if (fullscreenElement) {
                // If entering fullscreen, move container to fullscreen element
                // But typically, elements inside body are not visible in fullscreen unless they are children of the fullscreen element
                // OR if the fullscreen element is the body/html.
                // If video container is fullscreened, we need to append UI to it.
                if (fullscreenElement !== document.body && fullscreenElement !== document.documentElement) {
                    fullscreenElement.appendChild(container);
                }
            } else {
                // If exiting fullscreen, move back to body
                if (container.parentElement !== document.body) {
                    document.body.appendChild(container);
                }
            }
        }

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
        document.addEventListener('mozfullscreenchange', handleFullscreenChange);
        document.addEventListener('MSFullscreenChange', handleFullscreenChange);


        // Minimize/Restore Logic
        const minimizeBtn = document.getElementById('minimize-btn');
        const restoreBtn = container.querySelector('.restore-btn');
        
        minimizeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            container.classList.add('minimized');
        });
        
        container.addEventListener('click', (e) => {
            if (container.classList.contains('minimized')) {
                container.classList.remove('minimized');
            }
        });
        
        // Prevent clicking inside content from restoring (if we want that behavior, but current click listener on container handles restore)
        // Actually, we want clicking the content when NOT minimized to NOT trigger restore logic (which is fine since we check for class)
        // But we need to make sure clicking content doesn't propagate if we had a toggle on container. 
        // Here, the restore action is only valid when minimized.
        // When NOT minimized, clicks on content work as expected.
        // However, we should stop propagation on content wrapper to avoid any potential issues if we added more click handlers.
        container.querySelector('.content-wrapper').addEventListener('click', (e) => {
            e.stopPropagation();
        });


        // Tab Switching
        const tabs = container.querySelectorAll('.tab-btn');
        tabs.forEach(btn => {
            btn.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                container.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                
                btn.classList.add('active');
                document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
            });
        });

        // Basic Event Listeners
        document.getElementById('bili-search-btn').addEventListener('click', handleSearch);
        document.getElementById('offset-minus').addEventListener('click', () => adjustOffset(-1));
        document.getElementById('offset-plus').addEventListener('click', () => adjustOffset(1));

        // Settings Listeners
        const engine = () => window.danmakuEngine;
        
        document.getElementById('set-opacity').addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            document.getElementById('val-opacity').innerText = Math.round(val * 100) + '%';
            if (engine()) engine().setConfig('opacity', val);
        });

        document.getElementById('set-fontsize').addEventListener('input', (e) => {
            const val = parseInt(e.target.value);
            document.getElementById('val-fontsize').innerText = val + 'px';
            if (engine()) engine().setConfig('fontSize', val);
        });

        document.getElementById('set-speed').addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            document.getElementById('val-speed').innerText = val.toFixed(1) + 'x';
            // Invert logic: higher value means faster, so lower speedScale (if we use duration) or higher if velocity.
            // Current engine uses: speed = (width + measure.width) / 500 * this.config.speedScale
            // So higher speedScale = faster. 
            // Default internal is 0.5. Let's map 1.0 UI -> 0.7 internal (standard), range 0.5-2.0 UI
            // Simple mapping: internal = val * 0.7
            if (engine()) engine().setConfig('speedScale', val);
        });

        document.getElementById('set-area').addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            document.getElementById('val-area').innerText = Math.round(val * 100) + '%';
            if (engine()) engine().setConfig('displayArea', val);
        });

        // Auto-Fill and Search Logic
        setTimeout(autoInit, 1000);
    }

    /**
     * 自动初始化：尝试从页面标题获取信息并自动搜索
     */
    async function autoInit() {
        // Try to get title from window.config or document.title
        // Expected format: 'JOJO的奇妙冒险石之海 第03集在线播放 - 樱花动漫'
        let fullTitle = '';
        if (window.config && window.config.title) {
            fullTitle = window.config.title;
        } else {
            fullTitle = document.title;
        }

        if (!fullTitle) return;

        console.log("[Danmaku] Auto-init with title:", fullTitle);

        // Regex to extract Title and Episode Number
        // Matches "Title 第xx集" pattern
        // (.*?) matches title non-greedily
        // \s* matches optional spaces
        // 第(\d+)集 matches episode number
        const regex = /^(.*?)\s*第(\d+)集/;
        const match = fullTitle.match(regex);

        if (match) {
            const animeTitle = match[1].trim();
            // Remove leading zeros by converting to number then back to string, or using regex replacement
            // Example: "03" -> "3", "12" -> "12"
            const episodeNum = match[2].replace(/^0+/, ''); 

            console.log(`[Danmaku] Parsed: Title="${animeTitle}", Episode=${episodeNum} (Original: ${match[2]})`);

            // Fill inputs
            const searchInput = document.getElementById('bili-search-input');
            if (searchInput) {
                searchInput.value = animeTitle;
                
                updateStatus(`自动识别: ${animeTitle} 第${episodeNum}集`);
                
                // Auto Search
                try {
                    updateStatus(`自动搜索: ${animeTitle}...`);
                    const results = await BiliApi.search(animeTitle);
                    
                    if (results && results.length > 0) {
                        // Select first result automatically
                        const firstResult = results[0];
                        updateStatus(`自动选择第一个结果: ${firstResult.title}`);
                        
                        // We need to render the list first to follow flow, or just call select directly
                        // Let's call select directly but also update UI
                        const listContainer = document.getElementById('bili-search-results');
                        listContainer.innerHTML = ''; // Clear previous
                        
                        // Mimic selection
                        selectBangumi(firstResult);
                        
                        // Fill episode and trigger fetch
                        const epInput = document.getElementById('bili-ep-input');
                        const epBtn = document.getElementById('bili-ep-btn');
                        
                        if (epInput && epBtn) {
                            epInput.value = episodeNum;
                            // Trigger click to fetch cid and danmaku
                            epBtn.click();
                        }
                    } else {
                        updateStatus('自动搜索未找到结果');
                    }
                } catch (e) {
                    console.error("[Danmaku] Auto-init failed:", e);
                    updateStatus('自动初始化失败: ' + e.message);
                }
            }
        }
    }

    /**
     * 调整弹幕时间偏移量
     * @param {number} delta - 偏移增量（秒），正数表示弹幕延后，负数表示提前
     */
    function adjustOffset(delta) {
        const input = document.getElementById('offset-val');
        const newVal = parseFloat(input.value) + delta;
        input.value = newVal;
        
        if (window.danmakuEngine) {
            window.danmakuEngine.setOffset(newVal);
            updateStatus(`时间偏移已更新: ${newVal}s`);
            // Force re-seek to apply immediate effect
            window.danmakuEngine.seek();
        }
    }

    /**
     * 更新 UI 面板底部的状态文字
     * @param {string} msg - 要显示的消息
     */
    function updateStatus(msg) {
        document.getElementById('bili-status').textContent = msg;
    }

    // --- Danmaku Parser & Loader ---
    const DanmakuParser = {
        /**
         * 解析 Bilibili XML 弹幕格式
         * @param {string} xmlText - 原始 XML 字符串
         * @returns {Array} 解析后的弹幕对象数组，按时间排序
         */
        parseXML: function(xmlText) {
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(xmlText, "text/xml");
            const dNodes = xmlDoc.getElementsByTagName('d');
            const danmakuList = [];

            for (let i = 0; i < dNodes.length; i++) {
                const node = dNodes[i];
                const pAttr = node.getAttribute('p');
                if (!pAttr) continue;

                const attrs = pAttr.split(',');
                // Format: time, type, size, color, date, pool, senderId, rowId
                // Example: 25.12345,1,25,16777215,13123123,0,abcde,12345
                
                danmakuList.push({
                    time: parseFloat(attrs[0]),
                    type: parseInt(attrs[1]),
                    size: parseInt(attrs[2]),
                    color: parseInt(attrs[3]),
                    text: node.textContent,
                    date: parseInt(attrs[4])
                });
            }

            // Sort by time
            danmakuList.sort((a, b) => a.time - b.time);
            return danmakuList;
        }
    };

    const BiliApi = {
        search: function(keyword) {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    // search_type=media_bangumi 是番剧搜索
                    url: `https://api.bilibili.com/x/web-interface/search/type?keyword=${encodeURIComponent(keyword)}&search_type=media_bangumi`,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText);
                            if (data.code === 0) {
                                // 番剧搜索返回的结构可能不同，通常在 data.data.result 或 data.data
                                // media_bangumi 类型通常返回 result 数组
                                resolve(data.data.result);
                            } else {
                                reject('API Error: ' + data.message);
                            }
                        } catch (e) {
                            reject('Parse Error');
                        }
                    },
                    onerror: reject
                });
            });
        },

        getVideoDetails: function(bvid) {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url: `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText);
                            if (data.code === 0) {
                                resolve(data.data);
                            } else {
                                reject('API Error: ' + data.message);
                            }
                        } catch (e) {
                            reject('Parse Error');
                        }
                    },
                    onerror: reject
                });
            });
        },

        getEpisodesDetails: function(ep_id) {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    // 使用 ep_id 获取番剧详情，其中包含所有分集的信息
                    url: `https://api.bilibili.com/pgc/view/web/season?ep_id=${ep_id}`,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText);
                            if (data.code === 0) {
                                resolve(data.result);
                            } else {
                                reject('API Error: ' + data.message);
                            }
                        } catch (e) {
                            reject('Parse Error');
                        }
                    },
                    onerror: reject
                });
            });
        },

        // 从episodes中提取单集episode的信息
        extractEpisodeInfo: function(episodes, ep_number) {
            const episode = episodes.find(e => e.title == ep_number);
            if (episode) {
                return {
                    title: episode.title,
                    bid: episode.bid,
                    cid: episode.cid,
                    long_title: episode.long_title,
                };
            }
            return null;
        },

        getEpisodeDetails: function(ep_id, ep_number) {
            return new Promise((resolve, reject) => {
                this.getEpisodesDetails(ep_id).then(episodes_data => {
                    const episode = this.extractEpisodeInfo(episodes_data.episodes, ep_number);
                    if (episode) {
                        resolve(episode);
                    } else {
                        reject('Episode not found');
                    }
                }).catch(reject);
            });
        },

        getDanmaku: function(cid) {
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url: `https://api.bilibili.com/x/v1/dm/list.so?oid=${cid}`,
                    overrideMimeType: "text/xml; charset=utf-8", 
                    headers: {
                        "Referer": "https://www.bilibili.com/", // 模拟从B站页面发出的请求
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.4896.88 Safari/537.36" // 模拟浏览器User-Agent
                    },
                    onload: (res) => {
                        try {
                            // 简单的 XML 检查
                            if (res.responseText && (res.responseText.includes('<d p=') || res.responseText.includes('<?xml'))) {
                                // 注意：这里返回原始 XML 字符串，由 Parser 模块处理
                                resolve(res.responseText);
                            } else {
                                console.log(`Invalid XML response, Raw XML Response: ${res.responseText}`);
                                reject('Invalid XML response');
                            }
                        } catch (e) {
                            reject('Parse Error: ' + e);
                        }
                    },
                    onerror: reject
                });
            });
        }
    };

    /**
     * 更新 UI 面板底部的状态文字
     * @param {string} msg - 要显示的消息
     */
    function updateStatus(msg) {
        document.getElementById('bili-status').textContent = msg;
    }

    // --- UI Interaction Logic ---
    /**
     * 处理搜索按钮点击事件
     */
    async function handleSearch() {
        const query = document.getElementById('bili-search-input').value;
        if (!query) return;
        
        updateStatus(`正在搜索番剧: ${query}...`);
        const listContainer = document.getElementById('bili-search-results');
        listContainer.innerHTML = '';

        try {
            const results = await BiliApi.search(query);
            if (!results || results.length === 0) {
                updateStatus('未找到番剧结果');
                return;
            }

            updateStatus(`找到 ${results.length} 个番剧`);
            
            results.slice(0, 10).forEach(item => { // Limit to 10
                const div = document.createElement('div');
                div.className = 'result-item';
                // Remove HTML tags from title
                const title = item.title.replace(/<[^>]*>/g, '');
                // 修正：番剧搜索结果通常没有 bvid，而是有 season_id 或 url
                // 我们使用 season_id 作为唯一标识，或存储整个 item
                // 显示标题和 season_type_name
                div.textContent = `[${item.season_type_name}] ${title}`;
                // 传递整个 item 对象给 selectVideo
                div.onclick = () => selectBangumi(item);
                listContainer.appendChild(div);
            });

        } catch (e) {
            updateStatus('搜索失败: ' + e);
            console.error(e);
        }
    }

    /**
     * 处理番剧选择事件，显示分集列表
     * @param {Object} bangumiItem - 选中的番剧对象
     */
    function selectBangumi(bangumiItem) {
        const title = bangumiItem.title.replace(/<[^>]*>/g, '');
        updateStatus(`已选择: ${title}`);
        
        const listContainer = document.getElementById('bili-search-results');
        listContainer.innerHTML = `<div style="padding:5px;background:#222;font-weight:bold">${title}</div>`;
        
        // 创建分集选择器
        const epInputContainer = document.createElement('div');
        epInputContainer.style.marginTop = '10px';
        epInputContainer.innerHTML = `
            <input type="text" id="bili-ep-input" placeholder="输入集数 (如 1)" style="width: 80px; padding: 5px; background: #333; color: #fff; border: 1px solid #555; border-radius: 3px;">
            <button id="bili-ep-btn" style="padding: 5px 10px; cursor: pointer; background: #00a1d6; color: white; border: none; border-radius: 3px;">获取弹幕</button>
        `;
        listContainer.appendChild(epInputContainer);
        
        // 如果有第一集的信息，保存 ep_id 用于后续查询整个季度的信息
        let epId = null;
        if (bangumiItem.eps && bangumiItem.eps.length > 0) {
            // 通常使用第一集的 ep_id 来获取整个季度的信息
             epId = bangumiItem.eps[0].id;
             updateStatus(`准备就绪，请输入集数。参考 ID: ${epId}`);
        } else {
             updateStatus('警告：搜索结果中未包含 EP 信息，可能无法获取详情');
        }

        document.getElementById('bili-ep-btn').onclick = async () => {
            const epNum = document.getElementById('bili-ep-input').value;
            if (!epNum) {
                updateStatus('请输入集数');
                return;
            }
            if (!epId) {
                updateStatus('无法获取 EP ID，无法查询详情');
                return;
            }
            
            await fetchBangumiEpCid(epId, epNum);
        };
    }

    /**
     * 弹幕渲染引擎
     * 负责在 Video 上方创建 Canvas 并绘制滚动弹幕
     */
    class DanmakuEngine {
        constructor(videoElement) {
            this.video = videoElement || document.querySelector('video');
            this.container = null;
            this.canvas = null;
            this.ctx = null;
            this.danmakuList = []; // Full list sorted by time
            this.activeDanmaku = []; // Currently visible
            this.cursor = 0; // Index in danmakuList
            this.rafId = null;
            this.isPlaying = false;
            this.offset = 0; // Time offset in seconds
            this.stageWidth = 0; // Logic width (CSS pixels)
            this.stageHeight = 0; // Logic height (CSS pixels)
            
            // Track System
            this.tracks = []; // Array to store last danmaku on each track
            this.trackHeight = 0;
            this.maxTracks = 0;

            // Configuration
            // Load from storage or use defaults
            const savedConfig = GM_getValue('danmaku_config', {});
            
            this.config = Object.assign({
                fontSize: 28,
                fontFamily: 'SimHei, Arial, sans-serif',
                opacity: 1.0,
                speedScale: 1.0, // Default speed
                displayArea: 0.5 // 1.0 = Full screen, 0.5 = Top half
            }, savedConfig);
            
            // Sync UI inputs with loaded config (if UI exists)
            // Note: UI might be created after engine, or engine created after UI.
            // But in this script, createUI calls window.danmakuEngine = new DanmakuEngine().
            // So we need a way to update UI values after initialization.
            // We can dispatch an event or just check in createUI?
            // Actually, better to update UI elements if they exist.
            this.updateUIValues();

            if (this.video) {
                this.init();
            } else {
                console.warn("[DanmakuEngine] No video element found during initialization.");
            }
        }
        
        updateUIValues() {
            const opacityInput = document.getElementById('set-opacity');
            if (opacityInput) {
                opacityInput.value = this.config.opacity;
                document.getElementById('val-opacity').innerText = Math.round(this.config.opacity * 100) + '%';
            }
            
            const fontSizeInput = document.getElementById('set-fontsize');
            if (fontSizeInput) {
                fontSizeInput.value = this.config.fontSize;
                document.getElementById('val-fontsize').innerText = this.config.fontSize + 'px';
            }
            
            const speedInput = document.getElementById('set-speed');
            if (speedInput) {
                speedInput.value = this.config.speedScale;
                document.getElementById('val-speed').innerText = this.config.speedScale.toFixed(1) + 'x';
            }
            
            const areaInput = document.getElementById('set-area');
            if (areaInput) {
                areaInput.value = this.config.displayArea;
                document.getElementById('val-area').innerText = Math.round(this.config.displayArea * 100) + '%';
            }
        }

        setConfig(key, value) {
            if (this.config.hasOwnProperty(key)) {
                this.config[key] = value;
                
                // Save to storage
                GM_setValue('danmaku_config', this.config);

                // Immediate effect for opacity
                if (key === 'opacity' && this.canvas) {
                    this.canvas.style.opacity = value;
                }
                
                // If font size or display area changes, we need to recalculate tracks
                if (key === 'fontSize' || key === 'displayArea') {
                    // Trigger a resize-like logic to update track info
                    // We can reuse logic from resize() but maybe abstract it
                    // For now, let's just manually update what's needed if resize is complex
                    // Actually, calling resize() is safe if video/container exists
                    this.resize();
                }
            }
        }

        /**
         * 初始化引擎：创建 DOM 结构并绑定事件
         */
        init() {
            if (!this.video) return;

            console.log("[DanmakuEngine] Initializing for video:", this.video);

            // Ensure video parent is positioned so we can absolute position the container
            const videoStyle = window.getComputedStyle(this.video);
            const parentStyle = window.getComputedStyle(this.video.parentElement);
            
            if (parentStyle.position === 'static') {
                this.video.parentElement.style.position = 'relative';
            }

            // Create Canvas Overlay
            this.container = document.createElement('div');
            this.container.className = 'danmaku-container';
            this.container.style.position = 'absolute';
            this.container.style.pointerEvents = 'none'; // Let clicks pass through
            this.container.style.zIndex = '100000'; // High z-index
            this.container.style.overflow = 'hidden';
            
            this.canvas = document.createElement('canvas');
            this.canvas.style.width = '100%';
            this.canvas.style.height = '100%';
            this.canvas.style.display = 'block';
            
            this.container.appendChild(this.canvas);
            
            // Insert after video (as a sibling) to overlay it
            // Ideally, we want the container to cover the video exactly.
            // If the video is just one element in a flow, wrapping it might be better, 
            // but that breaks site layout often.
            // Here we append to parent and use absolute positioning matching the video.
            this.video.parentElement.appendChild(this.container);

            this.ctx = this.canvas.getContext('2d');
            this.resize();

            // Resize observer
            window.addEventListener('resize', () => this.resize());
            // Also observe video resize
            if (window.ResizeObserver) {
                const ro = new ResizeObserver(() => this.resize());
                ro.observe(this.video);
            }
            
            // Bind video events
            this.video.addEventListener('play', () => this.start());
            this.video.addEventListener('pause', () => this.stop());
            this.video.addEventListener('seeking', () => this.seek());
            this.video.addEventListener('ended', () => this.stop());
        }

        /**
         * 处理窗口大小变化，调整 Canvas 尺寸以匹配 Video
         */
        resize() {
            if (!this.video || !this.container) return;

            // We need to match the video's display size and position relative to its offset parent
            // But since we appended container to video.parentElement, 
            // we effectively need to match video's offsetTop/Left and offsetWidth/Height
            
            this.container.style.top = this.video.offsetTop + 'px';
            this.container.style.left = this.video.offsetLeft + 'px';
            this.container.style.width = this.video.offsetWidth + 'px';
            this.container.style.height = this.video.offsetHeight + 'px';

            // Canvas resolution should match display size for sharpness
            // Handle High DPI (Retina) displays
            const dpr = window.devicePixelRatio || 1;
            const rect = this.video.getBoundingClientRect();
            
            this.stageWidth = rect.width;
            this.stageHeight = rect.height;
            
            this.canvas.width = this.stageWidth * dpr;
            this.canvas.height = this.stageHeight * dpr;
            
            // Scale context to match
            this.ctx.scale(dpr, dpr);
            
            // Recalculate track info
            // Track height is essentially font size + some padding
            // We use config.fontSize for this.
            this.trackHeight = this.config.fontSize + 8; // 8px padding
            
            // Max tracks based on display area and stage height
            const availableHeight = this.stageHeight * this.config.displayArea;
            this.maxTracks = Math.floor(availableHeight / this.trackHeight);
            
            // Re-initialize tracks array to new size
            // We might lose track state but that's okay on resize
            this.tracks = new Array(this.maxTracks).fill(null);
        }

        /**
         * 设置弹幕数据并重置播放状态
         * @param {Array} data - 弹幕数据列表
         */
        setData(data) {
            this.danmakuList = data.sort((a, b) => a.time - b.time);
            this.cursor = 0;
            this.activeDanmaku = [];
            this.seek();
            console.log(`[DanmakuEngine] Loaded ${data.length} danmaku items.`);
        }

        /**
         * 设置全局时间偏移
         * @param {number} seconds - 偏移秒数
         */
        setOffset(seconds) {
            this.offset = seconds;
        }

        /**
         * 开始渲染循环
         */
        start() {
            if (this.isPlaying) return;
            this.isPlaying = true;
            this.render();
        }

        /**
         * 停止渲染循环
         */
        stop() {
            this.isPlaying = false;
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        }

        /**
         * 响应视频跳转 (Seek)
         * 重置弹幕游标 (cursor) 到当前时间点
         */
        seek() {
            if (!this.video) return;
            // Reset cursor based on current time
            const currentTime = this.video.currentTime + this.offset;
            this.activeDanmaku = []; // Clear current
            this.tracks = new Array(this.maxTracks).fill(null); // Clear tracks on seek
            
            // Binary search or simple linear scan for new cursor
            this.cursor = 0;
            while (this.cursor < this.danmakuList.length && this.danmakuList[this.cursor].time < currentTime) {
                this.cursor++;
            }
        }

        /**
         * 获取最佳弹幕轨道
         * @param {Object} dmItem - 弹幕对象
         * @returns {number|null} - 返回轨道的Y坐标，如果没有可用轨道则返回 null
         */
        getBestTrack(dmItem) {
            const width = this.stageWidth;
            
            // Random start index to distribute danmaku evenly
            const startTrack = Math.floor(Math.random() * this.maxTracks);
            
            for (let i = 0; i < this.maxTracks; i++) {
                const trackIdx = (startTrack + i) % this.maxTracks;
                const lastDm = this.tracks[trackIdx];
                
                // Check if track is available
                if (!lastDm) {
                    this.tracks[trackIdx] = dmItem;
                    return trackIdx * this.trackHeight;
                }
                
                // Collision Detection
                // Condition A: Entrance not blocked
                // We add a safety margin (e.g., 20px)
                if (lastDm.x + lastDm.width + 20 > width) {
                    continue; // Entrance blocked
                }
                
                // Condition B: No catch-up (rear-end collision)
                const lastSpeed = lastDm.speed;
                const newSpeed = dmItem.speed;
                
                if (newSpeed > lastSpeed) {
                    const distanceLast = lastDm.x + lastDm.width;
                    const timeLast = distanceLast / lastSpeed;
                    
                    const distanceCatch = width - (lastDm.x + lastDm.width); // Distance between them
                    const speedDiff = newSpeed - lastSpeed;
                    const timeCatch = distanceCatch / speedDiff;
                    
                    if (timeCatch < timeLast) {
                        continue; // Will catch up
                    }
                }
                
                // If we passed all checks
                this.tracks[trackIdx] = dmItem;
                return trackIdx * this.trackHeight;
            }
            
            // If no track found
            return null;
        }

        /**
         * 核心渲染帧 (被 requestAnimationFrame 调用)
         * 负责清除画布、计算弹幕位置、绘制文本
         */
        render() {
            if (!this.isPlaying || !this.ctx) return;

            // Clear canvas using logic dimensions (since we scaled the context)
            this.ctx.clearRect(0, 0, this.stageWidth, this.stageHeight);
            
            const currentTime = this.video.currentTime + this.offset;
            const width = this.stageWidth;
            const height = this.stageHeight;
            
            // Fixed duration logic: Standard Bilibili danmaku takes ~5s to cross screen
            // We use speedScale to adjust this duration.
            // Duration = 5s / speedScale (e.g., scale 1.0 -> 5s, scale 2.0 -> 2.5s)
            // Speed (pixels/frame) = (Screen Width + Text Width) / (Duration * 60fps)
            // This ensures consistent speed regardless of resolution
            const baseDuration = 5.0; // Seconds

            // Add new danmaku
            let addedCount = 0;
            const MAX_ADDED_PER_FRAME = 5; // Limit per frame to prevent spikes

            while (this.cursor < this.danmakuList.length) {
                // Optimization: Don't add if too many on screen (e.g. > 300)
                if (this.activeDanmaku.length > 300) break;
                if (addedCount >= MAX_ADDED_PER_FRAME) break;

                const dm = this.danmakuList[this.cursor];
                // Check if it's time to show this danmaku
                // We add a small buffer (0.1s) to catch danmaku that should appear in this frame
                if (dm.time > currentTime) break; 
                
                // Only add if it's not too old (e.g., > 1 seconds ago), to prevent flooding after seek/lag
                // Reduced window from 2.0 to 1.0 to drop outdated ones faster
                if (currentTime - dm.time < 1.0) {
                    // Initialize position and properties
                    this.ctx.font = `bold ${this.config.fontSize}px ${this.config.fontFamily}`;
                    const measure = this.ctx.measureText(dm.text);
                    
                    // Calculate Base Speed (pixels per frame at 60fps)
                    // We calculate it dynamically based on width to ensure constant duration
                    // dm.speed will be updated in loop, but we need initial value for collision check
                    const duration = baseDuration / this.config.speedScale;
                    const totalDistance = width + measure.width;
                    const speed = totalDistance / (duration * 60);

                    const dmObj = {
                        ...dm,
                        x: width,
                        y: 0, // Will be set by getBestTrack
                        width: measure.width,
                        baseSpeed: speed / this.config.speedScale, // Store base unit speed
                        speed: speed
                    };
                    
                    // Assign Track
                    const trackY = this.getBestTrack(dmObj);
                    
                    if (trackY !== null) {
                        dmObj.y = trackY;
                        this.activeDanmaku.push(dmObj);
                        addedCount++;
                    } else {
                        // Drop strategy: If screen full, drop the danmaku
                        // Or maybe queue it? For now, dropping is safer for performance.
                        // Ideally we should have a reserve queue but let's keep it simple.
                        // Log dropped count?
                    }
                }
                
                this.cursor++;
            }

            // Update and Draw
            this.ctx.font = `bold ${this.config.fontSize}px ${this.config.fontFamily}`;
            this.ctx.textBaseline = 'top';
            this.ctx.shadowColor = 'rgba(0,0,0,0.5)';
            this.ctx.shadowBlur = 2;
            
            // Global Alpha for Opacity handled by canvas style mostly, but can do context-level too if mixed
            // But canvas.style.opacity is cheaper for global
            
            for (let i = this.activeDanmaku.length - 1; i >= 0; i--) {
                const dm = this.activeDanmaku[i];
                
                // Update speed dynamically if config changes or resize happens
                // Recalculate based on current screen width to maintain duration consistency
                const duration = baseDuration / this.config.speedScale;
                const totalDistance = this.stageWidth + dm.width;
                dm.speed = totalDistance / (duration * 60);

                // Move
                dm.x -= dm.speed; // Speed is already pixels/frame
                
                // Draw with integer coordinates to avoid sub-pixel blurring
                const drawX = Math.floor(dm.x);
                const drawY = Math.floor(dm.y);
                
                // Optimization: Skip drawing if out of visible range (left or right)
                if (drawX + dm.width > 0 && drawX < this.stageWidth) {
                    this.ctx.fillStyle = '#' + (dm.color || 16777215).toString(16).padStart(6, '0');
                    // Stroke for better visibility
                    this.ctx.strokeStyle = 'black';
                    this.ctx.lineWidth = 1.5;
                    this.ctx.strokeText(dm.text, drawX, drawY);
                    this.ctx.fillText(dm.text, drawX, drawY);
                }

                // Remove if off screen
                if (dm.x + dm.width < 0) {
                    // Release track if this was the last danmaku on it
                    // But wait, our track system stores "lastDm" reference.
                    // If we remove this dm from active list, we don't necessarily need to clear the track array
                    // because the track array holds a reference to check position.
                    // Even if we remove it from active list, the object still exists in memory if referenced by this.tracks
                    
                    // However, to avoid memory leaks, we should probably clear the reference in this.tracks if it's there?
                    // Actually, the track check logic: if (!lastDm) or if (lastDm.x + width < 0)...
                    // If we remove it from active list, we can just let it be.
                    // But if we seek, we clear tracks.
                    
                    // Optimization: If the track's last danmaku is THIS one, and it's off screen, 
                    // we could technically clear it from tracks array to help GC, but it's not strictly necessary for logic
                    // as the logic checks position.
                    // Let's just remove from active list.
                    
                    this.activeDanmaku.splice(i, 1);
                    
                    // Optional: Clean up track reference if it's way off screen? 
                    // Not critical for now.
                }
            }

            this.rafId = requestAnimationFrame(() => this.render());
        }
    }

    // --- Storage Helper ---
    const DanmakuStorage = {
        /**
         * 存储弹幕数据到 GM_setValue，带过期时间
         * @param {number} cid - 弹幕 ID
         * @param {Array} data - 弹幕数据列表
         * @param {number} ttlMinutes - 过期时间（分钟），默认 120 分钟
         */
        save: function(cid, data, ttlMinutes = 120) {
            try {
                const now = Date.now();
                const expiry = now + ttlMinutes * 60 * 1000;
                const storageKey = `dm_cache_${cid}`;
                const payload = {
                    expiry: expiry,
                    data: data
                };
                // GM_setValue 可能会受限于存储空间，对于大量弹幕可能需要压缩或限制数量
                // 这里假设存储空间足够，或者未来可以切换到 IndexedDB
                GM_setValue(storageKey, JSON.stringify(payload));
                console.log(`[DanmakuStorage] Saved cache for CID ${cid}, expires in ${ttlMinutes}m`);
                
                // 清理过期数据
                this.cleanup();
            } catch (e) {
                console.error("[DanmakuStorage] Save failed:", e);
            }
        },

        /**
         * 从 GM_getValue 获取弹幕数据
         * @param {number} cid - 弹幕 ID
         * @returns {Array|null} - 弹幕数据列表或 null（如果不存在或过期）
         */
        load: function(cid) {
            try {
                const storageKey = `dm_cache_${cid}`;
                const raw = GM_getValue(storageKey);
                if (!raw) return null;

                const payload = JSON.parse(raw);
                if (Date.now() > payload.expiry) {
                    console.log(`[DanmakuStorage] Cache expired for CID ${cid}`);
                    GM_deleteValue(storageKey);
                    return null;
                }
                
                console.log(`[DanmakuStorage] Loaded cache for CID ${cid}`);
                return payload.data;
            } catch (e) {
                console.error("[DanmakuStorage] Load failed:", e);
                return null;
            }
        },
        
        /**
         * 清理所有过期的弹幕缓存
         */
        cleanup: function() {
             const keys = GM_listValues();
             const now = Date.now();
             let count = 0;
             keys.forEach(key => {
                 if (key.startsWith('dm_cache_')) {
                     try {
                         const raw = GM_getValue(key);
                         if (raw) {
                             const payload = JSON.parse(raw);
                             if (now > payload.expiry) {
                                 GM_deleteValue(key);
                                 count++;
                             }
                         }
                     } catch (e) {
                         // Corrupt data
                         GM_deleteValue(key);
                     }
                 }
             });
             if (count > 0) console.log(`[DanmakuStorage] Cleaned up ${count} expired caches.`);
        }
    };

    /**
     * 获取番剧分集的 CID 并加载弹幕
     * @param {number} baseEpId - 用于查询的基准 EP ID (通常是第一集)
     * @param {string} epNumber - 目标集数
     */
    async function fetchBangumiEpCid(baseEpId, epNumber) {
        updateStatus(`正在获取第 ${epNumber} 集详情 (Base EP: ${baseEpId})...`);
        try {
            // 使用更新后的 BiliApi.getEpisodeDetails
            const episode = await BiliApi.getEpisodeDetails(baseEpId, epNumber);
            
            updateStatus(`获取成功: ${episode.long_title} (CID: ${episode.cid})`);
            
            // 记录 BVID (如果有)
            if (episode.bvid) {
                console.log(`BVID: ${episode.bvid}`);
            }

            // 加载弹幕
            loadDanmaku(episode.cid);

        } catch (e) {
            updateStatus('获取分集失败: ' + e);
            console.error(e);
        }
    }
    

    /**
     * 处理视频选择事件，触发详情获取
     * @param {string} bvid - 选中的视频 BVID
     * @param {string} title - 视频标题
     */
    async function selectVideo(bvid, title) {
        updateStatus(`正在获取详情: ${title}...`);
        try {
            const data = await BiliApi.getVideoDetails(bvid);
            showEpisodeSelector(data);
        } catch (e) {
            updateStatus('获取详情失败: ' + e);
        }
    }

    /**
     * 显示分集选择列表
     * @param {Object} videoData - 视频详情数据
     */
    function showEpisodeSelector(videoData) {
        const listContainer = document.getElementById('bili-search-results');
        listContainer.innerHTML = `<div style="padding:5px;background:#222;font-weight:bold">${videoData.title}</div>`;
        
        updateStatus(`请选择分集 (共${videoData.pages.length}集)`);

        videoData.pages.forEach(page => {
            const div = document.createElement('div');
            div.className = 'result-item';
            div.textContent = `P${page.page} - ${page.part}`;
            div.onclick = () => loadDanmaku(page.cid, videoData.bvid);
            listContainer.appendChild(div);
        });
    }

    /**
     * 加载并启动指定分集的弹幕
     * @param {number} cid - 弹幕 ID
     * @param {string} bvid - 来源视频 ID
     */
    async function loadDanmaku(cid, bvid) {
        console.log(`Loading danmaku for CID: ${cid}, BVID: ${bvid}`);
        updateStatus(`准备加载弹幕 (CID: ${cid})...`);
        try {
            let danmakuList = DanmakuStorage.load(cid);
            
            if (danmakuList) {
                 updateStatus(`从缓存加载成功: ${danmakuList.length} 条弹幕`);
            } else {
                updateStatus(`正在下载弹幕 (CID: ${cid})...`);
                const danmakuXml = await BiliApi.getDanmaku(cid);
                danmakuList = DanmakuParser.parseXML(danmakuXml);
                
                // Save to storage
                DanmakuStorage.save(cid, danmakuList);
                updateStatus(`下载成功并缓存: ${danmakuList.length} 条弹幕`);
            }

            console.log(`danmakuList length: ${danmakuList.length}`);
            
            // Initialize Engine
            if (!window.danmakuEngine) {
                window.danmakuEngine = new DanmakuEngine();
            }
            window.danmakuEngine.setData(danmakuList);
            window.danmakuEngine.start();
            
        } catch (e) {
            updateStatus('弹幕加载失败: ' + e);
            console.error(e);
        }
    }

    // Initialize
    window.addEventListener('load', () => {
        setTimeout(createUI, 1000); 

        // Auto-detect video element if not found initially
        const observer = new MutationObserver(() => {
            if (!window.danmakuEngine && document.querySelector('video')) {
                // Video appeared, we can init engine lazily or just wait for user action
                console.log("Video element detected.");
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
    });

})();
