# 潮汐速遞 · Tide Relay

直接在 Chrome 開啟「潮汐速遞.html」即可離線試玩。手機請橫向使用，從區域網絡伺服器進入。各裝置各自進行單機對局，沒有跨裝置連線。

## 重新建置

使用 Node.js 24 執行 `npm ci`、`npm run build`。輸出為 dist 網站與單檔 HTML。執行 `python3 -m http.server 8783 --directory dist --bind 0.0.0.0` 可讓同一網絡的裝置透過電腦目前的 IP 及 8783 連接埠遊玩。

## 測試

伺服器啟動後執行 `npm test`。需要已安裝的 Chrome。可用 TIDE_URL 指定手機模擬測試網址。simulate.mjs 會在測試用瀏覽器內加速遊戲邏輯，check.mjs 測試單檔及手機橫向操作。實機效能、iOS Safari 和 Android Chrome 仍待驗證。

## 首版與設計草案的差異

- 首局接通藍隊，重玩輪換。每次交付後光橋偏向剛失分的一方。橋下為兩側斜坡，開關顏色顯示下一方。
- 地圖以貨櫃、燈塔和碼頭為主。角色、場景、音效由程式生成。操作說明在「遊玩指南」。
- 觸控預設開啟輕度輔助，滑鼠預設關閉。可在設定更改。尚未提供真人房間。

## 寫實風格修訂 · 2026-12-13

新增碼頭工業細節、實景天空、陰影、關節步姿和移動慣性。甲冑與脈衝裝備沿用科幻設定。低畫質使用較小的靜態陰影圖和角色接觸陰影。設定內可減少動態及閃光。舊版保留在「初版備份.html」。

Poly Haven 的 [Kloofendal 48d Partly Cloudy Puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02) 及 [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02) 以 [CC0](https://polyhaven.com/license) 提供。原檔在 art，textures.py 使用 Pillow 轉換至 public/art。已包含轉換成品，日常建置毋須 Python 處理材質。

## 越肩視角版 · 2026-12-13

第三人稱跟隨鏡頭，Shift 可拉近視角，開火時自動拉近。R 或輕觸右下彈量可提早裝填。遊戲保留奪芯、光橋及輕度瞄準輔助。舊版另存於「機械人版備份.html」。

- 面部基於 Lee Perry-Smith 的 Infinite 3D Head Scan，來源為 [Triplegangers](https://www.triplegangers.com/) 經 [Three.js 示例](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/LeePerrySmith)，依 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 使用。已調整頸部及面部比例、膚色、貼圖尺寸，另加衣物、帽子及眼鏡。授權原文見 public/art/LeePerrySmith_License.txt。
- 骨架與站立、步行、跑步動作取自 [Mixamo](https://www.mixamo.com/) 經 [Three.js 示例](https://threejs.org/examples/webgl_animation_skinning_blending.html)，已移除原裝甲模型，並以遊戲內的動作混合控制自製服裝與四肢。各人共用基礎面形，未包含面部表情捕捉。

## 戰前配裝版 · 2026-12-13

本版取代上文的 Shift 和開火自動拉近設定。進入「準備對戰」，選擇近戰裝備及開局手持武器。預覽會跟隨最後點選的項目，實際開局以第二行的選項為準。主槍始終保留。按「開始對戰」會在本機記住選擇。暫停後選「重新配裝」會另開新局。

| 操作 | 電腦 | 手機 |
|---|---|---|
| 瞄準 | 按住滑鼠右鍵 | 點「瞄準」開關 |
| 射擊或近戰 | 左鍵 | 按住射擊、出拳或揮刀 |
| 跳躍 | 空白鍵 | 跳躍鍵 |
| 切換主槍和近戰 | Q 或數字 1、2 | 點另一件裝備的名稱 |
| 快速近戰 | F | 切換近戰後按攻擊 |
| 裝填 | R | 點彈量 |

保留「越肩版備份.html」。新增的程式動畫包括出拳、揮刀及跳躍。電腦對手繼續使用原有遠程裝備。

## 動作及比例修訂

站立時雙腳以地面為基準，走跑步相與腳步聲按距離同步。鏡頭保持即時轉向，角色軀幹稍後跟隨。搖桿中心設有小幅死區，減輕輕觸造成的漂移。simulate.mjs 加入不同更新率下的移動、停步及反向測試。前版保存在「配裝版備份.html」。

## 姿勢修正

行跑以骨架動畫帶動髖部、膝蓋和腳掌，近戰分開預備、接觸、跟勢及收勢。跳躍時倒地會先落回地面。上一版保存在「動作修訂前.html」。

在本機 8783 連接埠啟動網站，執行 `npm test` 後可執行 `node poses.mjs`。程式會檢查四肢座標、腿長及腳掌高度，並將 64 張不同角度和動作的截圖輸出到 /tmp/pose0.jpg 至 /tmp/pose63.jpg。
