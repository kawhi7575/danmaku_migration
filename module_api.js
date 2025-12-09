// ==UserScript==
// @name         Module: BiliApi Test
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Standalone Bilibili API module with self-test
// @author       You
// @match        *://www.yinhuadm.xyz/*
// @grant        GM_xmlhttpRequest
// ==/UserScript==

/**
 * 模块：BiliApi
 * 用途：处理 Bilibili 搜索、详情和弹幕下载 API
 * 依赖：GM_xmlhttpRequest (必须在油猴环境下运行，或者提供 Mock)
 */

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
                onload: (res) => {
                    try {
                        // 简单的 XML 检查
                        if (res.responseText && (res.responseText.includes('<d p=') || res.responseText.includes('<?xml'))) {
                             // 注意：这里返回原始 XML 字符串，由 Parser 模块处理
                             resolve(res.responseText);
                        } else {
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

// --- 自测代码 (Self-Test Code) ---
// 这段代码会创建一个测试面板
(function() {
    console.log(">>> [Module Test] Running BiliApi Test...");

    // 1. 创建测试 UI
    const box = document.createElement('div');
    box.style.position = 'fixed';
    box.style.top = '10px';
    box.style.right = '10px';
    box.style.width = '1000px';
    box.style.background = 'rgba(0,0,0,0.8)';
    box.style.color = '#fff';
    box.style.padding = '10px';
    box.style.zIndex = '100000';
    box.style.borderRadius = '5px';
    box.innerHTML = `
        <h3>BiliApi Test</h3>
        <input type="text" id="test-search-key" value="jojo的奇妙冒险-石之海" placeholder="Search keyword">
        <button id="btn-test-search">Search Bangumi</button>
        <div id="test-ep-id" style="margin-top:5px;">EP ID</div>
        <hr>
        <input type="text" id="test-ep-number" value="" placeholder="EP Number">
        <button id="btn-test-ep-detail">Get EP Detail</button>
        <hr>
        <input type="text" id="test-cid" value="" placeholder="CID (Auto fill)">
        <button id="btn-test-dm">Get Danmaku</button>
        <div id="test-log" style="margin-top:10px; max-height:200px; overflow:auto; font-size:12px; font-family:monospace;"></div>
    `;
    document.body.appendChild(box);

    const log = (msg) => {
        const el = document.getElementById('test-log');
        el.innerHTML = `<div>> ${msg}</div>` + el.innerHTML;
        console.log("[BiliApiTest]", msg);
    };

    // 2. 绑定事件
    // 搜索番剧
    document.getElementById('btn-test-search').onclick = async () => {
        const key = document.getElementById('test-search-key').value;
        log(`Searching Bangumi: ${key}...`);
        try {
            const res = await BiliApi.search(key);
            log(`Success! Found ${res ? res.length : 0} results.`);
            if (res && res.length > 0) {
                const firstItem = res[0];
                log(`First item: ${JSON.stringify(firstItem)}`);
                const title = firstItem.title.replace(/<[^>]*>/g, '');
                log(`Top: ${title} (${firstItem.season_type_name})`);
                
                // 尝试自动填入 EP ID
                if (firstItem.eps && firstItem.eps.length > 0) {
                    const firstEp = firstItem.eps[0];
                    log(`Auto-selecting EP: ${firstEp.index_title} (ID: ${firstEp.id})`);
                    document.getElementById('test-ep-id').innerText = firstEp.id;
                } else {
                    log("No episodes found in search result.");
                }
            }
        } catch (e) {
            log(`Error: ${e}`);
        }
    };

    // 获取指定集数的番剧信息
    document.getElementById('btn-test-ep-detail').onclick = async () => {
        const epId = document.getElementById('test-ep-id').innerText;
        const epNumber = document.getElementById('test-ep-number').value;
        if (!epNumber) { log("Please enter EP Number."); return; }
        if (!epId) { log("Please enter EP ID."); return; }
        log(`Getting Episode details for EP: ${epId} (${epNumber})`);
        try {
            // 获取指定集数的番剧信息
            const episode = await BiliApi.getEpisodeDetails(epId, epNumber);
            document.getElementById('test-cid').value = episode.cid;

            log(`number: ${episode.title}`);
            log(`Success! Title: ${episode.long_title}`);
            log(`CID: ${episode.cid}, BVID: ${episode.bvid}`);
        } catch (e) {
            log(`Error: ${e}`);
        }
    };

    // 获取弹幕
    document.getElementById('btn-test-dm').onclick = async () => {
        const cid = document.getElementById('test-cid').value;
        if (!cid) { log("Please get details first or enter CID."); return; }
        log(`Downloading Danmaku for CID: ${cid}...`);
        try {
            const xml = await BiliApi.getDanmaku(cid);

            // log(`XML: ${xml}`);
            log(`Success! XML length: ${xml.length}`);
            log(`Sample: ${xml.substring(50, 100)}...`);
        } catch (e) {
            log(`Error: ${e}`);
        }
    };
    
    // // 如果没有 GM_xmlhttpRequest (例如在普通网页运行), 提示 Mock
    // if (typeof GM_xmlhttpRequest === 'undefined') {
    //     log("WARN: GM_xmlhttpRequest not found!");
    //     log("This script needs Tampermonkey context.");
    //     log("Injecting Mock for demo purposes...");
        
    //     window.GM_xmlhttpRequest = (details) => {
    //         setTimeout(() => {
    //             if(details.url.includes('search')) 
    //                 details.onload({responseText: JSON.stringify({code:0, data:{result:[{bvid:"MOCK_BV", title:"Mock Video"}]}})});
    //             else if(details.url.includes('view'))
    //                 details.onload({responseText: JSON.stringify({code:0, data:{title:"Mock Title", pages:[{cid:12345}]}})});
    //             else
    //                 details.onload({responseText: "<d p='1,2,3'>Mock DM</d>"});
    //         }, 500);
    //     };
    // }

})();
