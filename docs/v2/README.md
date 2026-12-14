# 潮汐速遞 2.0 本機試玩紀錄

2026 年 12 月 14 日。保留線上版本 668a03a，今次沒有推送或部署。瀏覽器開啟 [本機網站](http://127.0.0.1:8783/) 或用 Chrome 開啟 [單檔版](../../潮汐速遞.html)。[操作指南](../../README.md)及[調校參數](../COMBAT.md)。

## 畫面比較

| 外港工業區更新前 | 更新後 |
|---|---|
| ![更新前](before.jpg) | ![更新後](after.jpg) |

[主選單](home.jpg) · [配裝](loadout.jpg) · [輪盤](wheel.jpg) · [3v3](relay.jpg) · [駕駛](drive.jpg) · [手機操作](mobile.jpg)

![由左至右為衝鋒槍、自動突擊步槍、散彈槍、海隼、鐵潮、三叉戟、潮影、黑曜](poses.jpg)

## 變更與驗收

| 部分 | 相關檔案 | 結果 |
|---|---|---|
| 兩個模式共用三欄裝備、八款獨立剪影、舊版配裝讀取、補給箱類別 | arsenal.ts、combat.ts、main.ts、royale.ts | 覆蓋彈量、冷卻、換彈中斷、連發及友軍排除 |
| 三分區輪盤、手機裝備欄、旋轉配裝、難度及畫質 | index.html、style.css、main.ts | 桌面 Tab 及觸控長按滑動通過 |
| 姿勢、換肩、慣性、遠處簡化角色、裝備外形 | people.ts、main.ts | 88 張樣本，檢查座標、腿長、腳掌高度 |
| 燈光、黃昏雲層、積水、車輛、窗戶 | scene.ts、surfaces.ts、royale.ts | 本機網站與離線檔正常載入 |
| 八款音色、環境聲、煙塵、彈殼、撞擊及車痕 | feedback.ts、atmosphere.ts | 固定容量重用，低畫質及減少動態會精簡效果 |
| 模擬及 Chrome 測試 | simulate.mjs、check.mjs、royale-check.mjs、poses.mjs、preview-check.mjs | 127 項邏輯檢查，含 16、24、40 人，模式切換、載具、淘汰、結算及重玩。未錄得 console error |
| 建置及文件 | 潮汐速遞.html、README.md、docs/COMBAT.md、docs/v2 | build、build:pages、TypeScript、Prettier、git diff --check 通過。專案沒有 lint 指令。Vite 提示主程式 773.57 kB，gzip 後約 213 kB |

## 短時間渲染測試

Chrome 無頭模式，Apple M5 Pro，ANGLE Metal。執行 node preview-check.mjs，選新手難度，開局換肩、切槍和攻擊後各取約 3.5 秒 requestAnimationFrame 間隔。P95 代表 95% 的幀間隔不超過該數值。

| 視窗與畫質 | 模式 | 平均 FPS | P95 毫秒 |
|---|---|---:|---:|
| 1280 × 720 高 | 奪芯 | 60.2 | 19 |
| 1280 × 720 高 | 40 人 | 60.2 | 18 |
| 844 × 390 低，觸控模擬 | 奪芯 | 60.0 | 18 |
| 844 × 390 低，觸控模擬 | 40 人 | 60.0 | 17 |

## 尚待試玩

- 在實體 iPhone Safari 及 Android Chrome 連玩兩局 40 人，留意發熱、縮圈後幀率及不同屏幕比例下的多指控制。桌面模擬不能代表手機 GPU。
- 比較兩個模式的轉身、急停、掩體探身和鏡頭夾角。近戰、裝填及切換使用共用骨架與程序混合，極端視角仍可能有局部穿插。
- 戴耳機試聽環境音與戰鬥音量比例。音效採用程式合成。濕地使用天空環境貼圖反射，沒有逐幀反射人物或車輛。
- 本次保留單機玩法，只有玩家可開車。角色模型沿用原有美術比例，新裝備為原創幾何模型。
