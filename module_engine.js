// ==UserScript==
// @name         Danmaku Engine Test Script
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Test DanmakuEngine on any page with a video
// @author       Trae AI
// @match        https://player.mcue.cc/yinhua/*
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    // --- DanmakuEngine Class Definition ---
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
            
            // Configuration
            this.config = {
                fontSize: 24,
                fontFamily: 'SimHei, Arial, sans-serif',
                opacity: 1.0,
                speedScale: 0.5,
                trackHeight: 30
            };

            if (this.video) {
                this.init();
            } else {
                console.warn("[DanmakuEngine] No video element found during initialization.");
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
            
            // Scale context to ensure drawing operations use CSS pixels
            this.ctx.scale(dpr, dpr);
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
            
            // Binary search or simple linear scan for new cursor
            this.cursor = 0;
            while (this.cursor < this.danmakuList.length && this.danmakuList[this.cursor].time < currentTime) {
                this.cursor++;
            }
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
            
            // Add new danmaku
            while (this.cursor < this.danmakuList.length) {
                const dm = this.danmakuList[this.cursor];
                // Check if it's time to show this danmaku
                // We add a small buffer (0.1s) to catch danmaku that should appear in this frame
                if (dm.time > currentTime) break; 
                
                // Only add if it's not too old (e.g., > 2 seconds ago), to prevent flooding after seek/lag
                if (currentTime - dm.time < 2.0) {
                    // Initialize position and properties
                    const measure = this.ctx.measureText(dm.text);
                    const dmObj = {
                        ...dm,
                        x: width,
                        y: Math.floor((Math.random() * (height - 40)) + 20), // Random Y, integer
                        width: measure.width,
                        speed: (width + measure.width) / 500 * this.config.speedScale * (1 + Math.random() * 0.5) // Randomize speed slightly
                    };
                    this.activeDanmaku.push(dmObj);
                }
                
                this.cursor++;
            }

            // Update and Draw
            this.ctx.font = `bold ${this.config.fontSize}px ${this.config.fontFamily}`;
            this.ctx.textBaseline = 'top';
            this.ctx.shadowColor = 'rgba(0,0,0,0.5)';
            this.ctx.shadowBlur = 2;
            
            for (let i = this.activeDanmaku.length - 1; i >= 0; i--) {
                const dm = this.activeDanmaku[i];
                
                // Move
                dm.x -= dm.speed * 2; // Speed multiplier (frame based)
                
                // Draw with integer coordinates to avoid sub-pixel blurring
                const drawX = Math.floor(dm.x);
                const drawY = Math.floor(dm.y);
                
                this.ctx.fillStyle = '#' + (dm.color || 16777215).toString(16).padStart(6, '0');
                // Stroke for better visibility
                this.ctx.strokeStyle = 'black';
                this.ctx.lineWidth = 1.5;
                this.ctx.strokeText(dm.text, drawX, drawY);
                this.ctx.fillText(dm.text, drawX, drawY);

                // Remove if off screen
                if (dm.x + dm.width < 0) {
                    this.activeDanmaku.splice(i, 1);
                }
            }

            this.rafId = requestAnimationFrame(() => this.render());
        }
    }

    // --- UI and Interaction Logic ---

    function createUI() {
        const uiContainer = document.createElement('div');
        uiContainer.style.position = 'fixed';
        uiContainer.style.top = '10px';
        uiContainer.style.right = '10px';
        uiContainer.style.zIndex = '999999';
        uiContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
        uiContainer.style.padding = '10px';
        uiContainer.style.borderRadius = '5px';
        uiContainer.style.color = 'white';
        uiContainer.style.fontFamily = 'sans-serif';

        const btnFindVideo = document.createElement('button');
        btnFindVideo.innerText = 'Find Video & Init';
        btnFindVideo.style.marginRight = '5px';
        btnFindVideo.onclick = () => {
            const video = document.querySelector('video');
            if (video) {
                if (window.currentEngine) {
                    window.currentEngine.stop();
                }
                window.currentEngine = new DanmakuEngine(video);
                statusLabel.innerText = 'Status: Initialized';
            } else {
                alert('No <video> element found on this page.');
            }
        };

        const btnLoadTest = document.createElement('button');
        btnLoadTest.innerText = 'Load Test Data';
        btnLoadTest.style.marginRight = '5px';
        btnLoadTest.onclick = () => {
            if (window.currentEngine) {
                const data = generateTestData(100);
                window.currentEngine.setData(data);
                statusLabel.innerText = 'Status: Data Loaded';
                if (!window.currentEngine.video.paused) {
                    window.currentEngine.start();
                }
            } else {
                alert('Please initialize engine first.');
            }
        };

        const statusLabel = document.createElement('div');
        statusLabel.innerText = 'Status: Idle';
        statusLabel.style.marginTop = '5px';
        statusLabel.style.fontSize = '12px';

        uiContainer.appendChild(btnFindVideo);
        uiContainer.appendChild(btnLoadTest);
        uiContainer.appendChild(statusLabel);
        document.body.appendChild(uiContainer);
    }

    function generateTestData(count) {
        const list = [];
        for (let i = 0; i < count; i++) {
            list.push({
                time: Math.random() * 60, // 0-60s random time
                text: "Test Danmaku " + i + " - Hello World!",
                color: Math.floor(Math.random()*16777215),
                type: 1
            });
        }
        return list;
    }

    // Auto-start UI
    createUI();

})();
