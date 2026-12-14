# 潮汐速遞 · Tide Relay 2.0 本機試玩版

直接在 Chrome 開啟「潮汐速遞.html」即可離線試玩。手機請橫向使用，從區域網絡伺服器進入。各裝置各自進行單機對局，沒有跨裝置連線。

## 美術預覽

進入戰前配裝，按「全身」、「人像」或「裝備」，拖曳模型即可旋轉。先選主槍或副槍再查看裝備近鏡。

[原版](docs/art/before.jpg) · [人物近鏡](docs/art/crew.jpg) · [八款裝備](docs/art/equipment.jpg) · [港口實戰](docs/art/impact.jpg) · [手機橫向預覽](docs/art/mobilehead.jpg)

## 2.0 試玩

[更新前](docs/v2/before.jpg) · [更新後](docs/v2/after.jpg) · [三欄配裝](docs/v2/loadout.jpg) · [武器輪盤](docs/v2/wheel.jpg) · [八款姿勢](docs/v2/poses.jpg) · [手機](docs/v2/mobile.jpg) · [測試及改動](docs/v2/README.md)

兩個模式共用六款主槍、兩款副槍、拳頭及武士刀。拖曳右側角色可旋轉預覽，開局手持由最下一排決定。舊版配裝自動讀取，預設副槍為潮影。不同網址及離線檔使用各自的瀏覽器儲存空間。

衝鋒槍、自動突擊步槍和鐵潮支援按住連發，三叉戟每按一次最多三發，其餘為單次點擊。兩把槍獨立保留彈量及冷卻，切換會中斷裝填。設定可選低、中、高畫質及新手、普通、困難難度。低畫質會關閉煙霧、彈殼、地面痕跡與浮塵。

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

本版取代上文的 Shift 和開火自動拉近設定。進入「準備對戰」，選擇近戰裝備及開局手持武器。預覽會跟隨最後點選的項目，實際開局以「開局手持」的選項為準。主槍始終保留。按「開始對戰」會在本機記住選擇。暫停後選「重新配裝」會另開新局。

| 操作 | 電腦 | 手機 |
|---|---|---|
| 瞄準 | 按住滑鼠右鍵 | 點「瞄準」開關 |
| 射擊或近戰 | 左鍵 | 按住射擊、出拳或揮刀 |
| 跳躍 | 空白鍵 | 跳躍鍵 |
| 主槍、副槍、近戰 | 1、2、3 或按住 Tab，用 A／D 或滑鼠選擇再放開 | 點武器欄或長按切換掣滑動選擇 |
| 掩體 | Q 進出 | 點掩體／離開 |
| 快速近戰 | F | 點近戰掣 |
| 切換肩部視角 | V | 點換肩 |
| 裝填 | R | 點彈量 |

保留「越肩版備份.html」。新增的程式動畫包括出拳、揮刀及跳躍。AI 亦會換槍。

## 動作及比例修訂

站立時雙腳以地面為基準，走跑步相與腳步聲按距離同步。鏡頭保持即時轉向，角色軀幹稍後跟隨。搖桿中心設有小幅死區，減輕輕觸造成的漂移。simulate.mjs 加入不同更新率下的移動、停步及反向測試。前版保存在「配裝版備份.html」。

## 姿勢修正

行跑以骨架動畫帶動髖部、膝蓋和腳掌，近戰分開預備、接觸、跟勢及收勢。跳躍時倒地會先落回地面。上一版保存在「動作修訂前.html」。

在本機 8783 連接埠啟動網站，執行 `npm test` 後可執行 `node poses.mjs`。程式會檢查四肢座標、腿長及腳掌高度，並將 88 張不同角度和動作的截圖輸出到 /tmp/pose0.jpg 至 /tmp/pose87.jpg。

## 3v3 戰鬥調校

沿用原有地圖、光橋、交付及計分規則。主副槍配拳頭或武士刀。新局與重生有 1.5 秒保護，攻擊或離開個人出生點 3 個遊戲單位即解除。一般命中顯示金色交叉，弱點加青色圓環，擊殺為紅色交叉。紅弧指出受擊來源。減少動態時仍保留方向提示。

- 電腦按 Shift 衝刺，按 E 沿移動方向快速閃避。手機搖桿推盡即可衝刺，點「閃避」使用相同動作。沒有方向輸入時向前閃避，冷卻 2.3 秒，期間沒有無敵效果。
- 設定可分開調整觸控轉向、滑鼠及瞄準靈敏度。首次進入會顯示 9 秒提示，之後可在主頁查看「遊玩指南」。
- [調校參數與建議範圍](docs/COMBAT.md) 對應 [combat.ts](combat.ts)。可在設定選擇難度。建置後重新整理網頁，或重新開啟單檔版。
- 執行 `npm run build` 後啟動上文的本機伺服器，再執行 `npm test` 及 `node poses.mjs`。測試預設使用本機 8783。可另設 TIDE_URL 指向同一個網站的區域網絡網址。專案沒有 lint 指令，另用 `npx tsc --noEmit --skipLibCheck --target es2022 --moduleResolution bundler --module esnext main.ts` 及 `npx prettier --check *.ts *.mjs style.css index.html` 檢查。

## 掩體與武器輪盤

按 Q 或點掩體會按方向選取附近可直達的貨櫃。可沿邊移動至角位，再向外移動、跳躍、閃避或按同一鍵離開。貨櫃會遮擋雙方攻擊，靠牆不會提供額外無敵時間。W／S 前後移動，A／D 橫移，左鍵射擊，右鍵瞄準。

電腦按住 Tab，遊戲逐漸降至兩成速度，世界及計時器繼續運作。A／D 循環選擇主槍、副槍及近戰，放開 Tab 確認，Esc 取消。手機長按切換掣 250 毫秒，向上選主槍、右下選副槍、左下選近戰，放手確認。按鍵分工參考 [Cfx.re 操作表](https://docs.fivem.net/docs/game-references/controls/)，速度與輪盤操作為本遊戲設定。

## 第二模式 · 大逃殺

主選單可選 3v3 奪芯或大逃殺。兩個模式分開儲存配裝。外港工業區的地圖邊界為 85.5 × 103.8，原場地為 17.1 × 34.6。按邊界計算，面積為原場地的 15 倍，未扣除建築物。

- 戰前配裝可選 16、24 或 40 人，預設 16 人。人數包括你，其餘為 AI。開始對局後會記住選擇。各自作戰，淘汰後不會重生。開局 15 秒後開始縮圈，留意雷達上的安全圈。圈外會持續扣血，最後一名生還者勝出。
- [配裝](docs/v2/loadout.jpg)可選主槍、副槍及拳頭或武士刀。白色標記可換相應欄位，綠色可補血，橙色為車輛。
- [電腦駕駛](docs/v2/drive.jpg)靠近車輛按 G 上落車，W／S 前進及倒車，A／D 轉向。靠近物資同樣按 G 取用。場上有六架車，只有玩家會駕駛，駕駛期間不能射擊。
- [手機橫向操作](docs/v2/mobile.jpg)靠近目標後點畫面上的互動掣，駕車時用左側搖桿控制方向及速度。

`npm test` 包括 royale-check.mjs，檢查模式切換、配裝記錄及電腦與模擬手機駕駛。詳見[參數表](docs/COMBAT.md)。

車輛前進或倒車撞到對手都會造成傷害，車速越快傷害越高。撞擊淘汰計入個人戰績。停車、持續接觸及出生保護期間不會重複扣血。
