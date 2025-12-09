/**
 * 模块：DanmakuParser
 * 用途：解析 Bilibili XML 格式弹幕
 * 使用方法：可以直接复制到浏览器控制台运行，或作为普通 JS 脚本引入。
 */

const DanmakuParser = {
    /**
     * 解析 XML 文本为弹幕对象数组
     * @param {string} xmlText - Bilibili XML 格式字符串
     * @returns {Array} - 解析后的弹幕数组，按时间排序
     */
    parseXML: function(xmlText) {
        console.time("DanmakuParse");
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "text/xml");
        const ds = xmlDoc.getElementsByTagName('d');
        const danmakuList = [];

        for (let i = 0; i < ds.length; i++) {
            const d = ds[i];
            const p = d.getAttribute('p');
            if (!p) continue;

            const attrs = p.split(',');
            // 属性格式: time, type, size, color, date, pool, authorHash, dmid
            const time = parseFloat(attrs[0]);
            const type = parseInt(attrs[1]); // 1:滚动, 4:底部, 5:顶部
            const size = parseInt(attrs[2]);
            const color = parseInt(attrs[3]);
            const text = d.textContent;

            // 转换颜色为 hex 字符串
            const colorHex = '#' + ('000000' + color.toString(16)).slice(-6);

            danmakuList.push({
                time: time,
                type: type,
                size: size,
                color: colorHex,
                text: text,
                date: parseInt(attrs[4])
            });
        }

        // 按时间排序
        danmakuList.sort((a, b) => a.time - b.time);
        console.timeEnd("DanmakuParse");
        return danmakuList;
    }
};

// --- 自测代码 (Self-Test Code) ---
// 如果在浏览器控制台直接运行此代码，下面会自动执行测试
(function() {
    console.log(">>> [Module Test] Running DanmakuParser Test...");

    const mockXML = `<?xml version="1.0" encoding="UTF-8"?>
    <i>
        <chatserver>chat.bilibili.com</chatserver>
        <chatid>12345</chatid>
        <mission>0</mission>
        <maxlimit>1000</maxlimit>
        <state>0</state>
        <real_name>0</real_name>
        <source>k-v</source>
        <d p="23.82600,1,25,16777215,1420383977,0,95c7317e,757577500">测试弹幕 A (Time: 23.8s)</d>
        <d p="5.50000,1,25,16711680,1420383980,0,95c7317e,757577501">测试弹幕 B (Time: 5.5s, Red)</d>
        <d p="10.10000,5,25,65280,1420383990,0,95c7317e,757577502">测试弹幕 C (Time: 10.1s, Top, Green)</d>
    </i>`;

    try {
        const result = DanmakuParser.parseXML(mockXML);
        console.log(`[Success] Parsed ${result.length} danmakus.`);
        
        // 验证排序
        if (result[0].time === 5.5 && result[1].time === 10.1 && result[2].time === 23.826) {
             console.log("[Pass] Sorting logic is correct.");
        } else {
             console.error("[Fail] Sorting logic is incorrect.");
        }

        // 验证属性
        if (result[1].color === "#00ff00" && result[1].type === 5) { // 65280 is #00ff00
             console.log("[Pass] Attribute parsing is correct.");
        } else {
             console.error("[Fail] Attribute parsing error. Expected #00ff00/Type 5, got", result[1]);
        }
        
        console.table(result); // 在控制台以表格形式展示
        
    } catch (e) {
        console.error("[Error] Parsing failed:", e);
    }
})();
