package 70C1.potato.game

import android.content.Context
import android.graphics.*
import android.view.MotionEvent
import android.view.View
import kotlin.math.abs
import kotlin.math.min

/** 主视图：Canvas 2D 手绘国风 UI —— 水墨渐变背景、火把粒子、毛笔风标题、卡片式选项、波次战斗 */
class GameView(ctx: Context) : View(ctx) {

    // ---- 玩家状态 ----
    var troops = 900; var food = 100; var morale = 60; var renown = 10
    private var nodeIdx = 0
    private val nodes = GameData.NODES

    // ---- 模式 ----
    private enum class M { TITLE, NODE, RESULT, BATTLE, BATTLE_END, GAMEOVER }
    private var mode = M.TITLE
    private var bt: BattleSystem? = null
    private var battleNext = 0
    private var resultLines = ArrayList<String>()
    private var resultNext = 0
    private var resultBattle: String? = null
    private var pendingNext = 0
    private var sel = intArrayOf(0, 0, 0)   // 弓 步 骑
    private var nodeStartMs = 0L             // 剧情文字逐字显示起点
    private var titlePhase = 0f
    private var selectedOpt = -1              // 当前按下的选项

    // ---- 触控区（每帧重建） ----
    private val hits = LinkedHashMap<String, RectF>()
    private var W = 0f; var H = 0f

    // ---- 画笔 ----
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val tp = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; isFakeBoldText = true }
    private val fTitle = Typeface.create(Typeface.SERIF, Typeface.BOLD)
    private val fBody = Typeface.SANS_SERIF
    private val rnd = java.util.Random()
    private var t = 0f
    private val sparks = Array(46) { FloatArray(4) } // x,y,speed,life

    init {
        for (i in sparks.indices) respawn(sparks[i], true)
    }

    private fun respawn(s: FloatArray, init: Boolean) {
        s[0] = rnd.nextInt(720).toFloat(); s[1] = if (init) rnd.nextInt(1280).toFloat() else 1280f
        s[2] = 1.2f + rnd.nextFloat() * 3f; s[3] = rnd.nextFloat()
    }

    override fun onSizeChanged(w: Int, h: Int, a: Int, b: Int) { W = w.toFloat(); H = h.toFloat(); layout() }
    private var bg = 0
    private var targetBg = 0
    private var bgMix = 1f

    // 5 套主题：[天色, 地色, 主强调, 次强调]
    private val theme = arrayOf(
        intArrayOf(0xFF05070f.toInt(), 0xFF1b1d2e.toInt(), 0xFF6fb3ff.toInt(), 0xFFd8e6ff.toInt()), // 夜
        intArrayOf(0xFF2a1608.toInt(), 0xFF7a4a1c.toInt(), 0xFFf2b134.toInt(), 0xFFffe6a0.toInt()), // 城/黄昏
        intArrayOf(0xFF2b0805.toInt(), 0xFF7a1c10.toInt(), 0xFFff5a2c.toInt(), 0xFFffc078.toInt()), // 战场
        intArrayOf(0xFF10210c.toInt(), 0xFF3c4a1c.toInt(), 0xFFb6d84a.toInt(), 0xFFe8f0b0.toInt()), // 军营
        intArrayOf(0xFF220a2c.toInt(), 0xFF5c1c50.toInt(), 0xFFe05ad0.toInt(), 0xFFffc8f0.toInt())  // 皇宫
    )

    // ================= 绘制 =================
    override fun onDraw(cv: Canvas) {
        if (W == 0f) return
        t += 0.016f; titlePhase += 0.01f
        val th = theme[targetBg.coerceIn(0, 4)]
        // 背景：径向光晕 + 竖向渐变
        val g = LinearGradient(0f, 0f, 0f, H, th[0], th[1], Shader.TileMode.CLAMP)
        p.shader = g; p.alpha = 255; cv.drawRect(0f, 0f, W, H, p); p.shader = null
        val rg = RadialGradient(W * .5f, H * .33f, W * .95f, intArrayOf(Color.argb(70, 255, 220, 140), Color.argb(0, 0, 0, 0)), null, Shader.TileMode.CLAMP)
        p.shader = rg; cv.drawRect(0f, 0f, W, H, p); p.shader = null

        drawScenery(cv)

        // 粒子（火星/萤火）
        for (s in sparks) {
            s[1] -= s[2]; s[0] += Math.sin((s[1] + s[3] * 99) * .01).toFloat()
            if (s[1] < -10) respawn(s, false)
            p.setARGB((90 + s[3] * 120).toInt(), 255, 200, 120); cv.drawCircle(s[0], s[1], 1.5f + s[3] * 2.5f, p)
        }

        hits.clear()
        when (mode) {
            M.TITLE -> drawTitle(cv)
            M.NODE -> { drawHUD(cv); drawNode(cv) }
            M.RESULT -> { drawHUD(cv); drawResult(cv) }
            M.BATTLE -> drawBattle(cv)
            M.BATTLE_END -> { drawHUD(cv); drawBattleEnd(cv) }
            M.GAMEOVER -> drawGameOver(cv)
        }
        // 暗角
        val v = RadialGradient(W / 2, H / 2, maxOf(W, H) * .75f, intArrayOf(0, 0, 0, 0, 0x99000000.toInt()), null, Shader.TileMode.CLAMP)
        p.shader = v; cv.drawRect(0f, 0f, W, H, p); p.shader = null
        invalidate()
    }

    /** 背景剪影：远山 / 城墙 / 宫殿 / 营帐 */
    private fun drawScenery(cv: Canvas) {
        val th = theme[targetBg.coerceIn(0, 4)]
        p.color = Color.argb(60, 0, 0, 0)
        val path = Path()
        // 远山
        path.moveTo(0f, H * .46f)
        for (x in 0..10) path.lineTo(W * x / 10f, H * (.43f + .05f * abs(Math.sin(x * 1.7 + targetBg)).toFloat()))
        path.lineTo(W, H); path.lineTo(0f, H); path.close(); cv.drawPath(path, p)
        // 月亮
        if (targetBg == 0) {
            p.setARGB(60, 255, 240, 200); cv.drawCircle(W * .8f, H * .16f, W * .11f, p)
            p.setARGB(220, 255, 246, 210); cv.drawCircle(W * .8f, H * .16f, W * .075f, p)
        }
        // 城主题：城墙剪影 + 火把
        if (targetBg == 1 || targetBg == 2 || targetBg == 4) {
            val y = H * .5f; p.color = Color.argb(150, 12, 8, 5)
            cv.drawRect(0f, y, W, H, p)
            p.color = Color.argb(90, 255, th[2] shr 16 and 0xFF, th[2] shr 8 and 0xFF)
            for (i in 0..8) { val x = i * W / 8f; cv.drawRect(x, y - 26, x + W / 13f, y, p) }
            for (i in 0..6) { // 火把
                val x = W * (.1f + i * .14f); val f = (.6f + .4f * Math.sin(t * 3 + i * 2.1)).toFloat()
                p.setARGB(220, 255, (120 * f).toInt() + 60, 20); cv.drawCircle(x, y - 20, 5 * f, p)
            }
        }
        if (targetBg == 3) { // 营帐
            p.color = Color.argb(120, 20, 20, 8)
            for (i in 0..5) { val x = W * (.08f + i * .17f); val uw = W * .13f
                val pp = Path(); pp.moveTo(x, H * .62f); pp.lineTo(x + uw / 2, H * .48f); pp.lineTo(x + uw, H * .62f); pp.close(); cv.drawPath(pp, p) }
        }
        if (mode == M.BATTLE) {
            // 战场迷雾红晕
            val f = (.25f + .1f * Math.sin(t * 1.7).toFloat())
            p.setARGB((60 * f).toInt(), 200, 30, 10); cv.drawRect(0f, H * .3f, W, H, p)
        }
    }

    private fun drawTitle(cv: Canvas) {
        val pulse = (.5f + .5f * Math.sin(titlePhase * 2)).toFloat()
        p.setARGB(40, 255, 190, 80); cv.drawCircle(W / 2, H * .33f, W * (.38f + .02f * pulse), p)
        tp.typeface = fTitle; tp.color = 0xFFf6d365.toInt(); tp.textSize = W * .17f; tp.textAlign = Paint.Align.CENTER
        tp.setShadowLayer(18, 0, 6, 0xFF1a0800.toInt())
        cv.drawText("土  豆", W / 2, H * .30f, tp)
        tp.textSize = W * .095f; tp.color = 0xFFfff3d0.toInt(); tp.setShadowLayer(12, 0, 4, 0xFF3a0d00.toInt())
        cv.drawText("豆 城 守 卫 战", W / 2, H * .40f, tp)
        tp.clearShadowLayer()
        // 分隔刀纹
        p.color = 0xFFf6d365.toInt(); p.strokeWidth = 2f
        val lw = W * (.12f + .05f * pulse); cv.drawLine(W / 2 - lw, H * .44f, W / 2 + lw, H * .44f, p)
        tp.textSize = W * .042f; tp.color = 0xFFd8c9a0.toInt(); tp.typeface = fBody
        cv.drawText("—— 改编自 Rullfe《土豆的一生》——", W / 2, H * .485f, tp)
        hits["start"] = RectF(W * .22f, H * .70f, W * .78f, H * .80f)
        val r = hits["start"]!!
        roundRect(cv, r, 26f, 0xFFc8271c.toInt(), 0xFFf6d365.toInt())
        tp.typeface = fTitle; tp.textSize = W * .075f; tp.color = 0xFFFFF6D0.toInt(); tp.textAlign = Paint.Align.CENTER
        cv.drawText("开 始 游 戏", r.centerX(), r.centerY() + W * .028f, tp)
        tp.textAlign = Paint.Align.LEFT; tp.typeface = fBody
        tp.textSize = W * .034f; tp.color = 0xFFe8d8a8.toInt(); tp.textAlign = Paint.Align.CENTER
        cv.drawText("互动小说 · 波次策略战斗 · 多结局", W / 2, H * .90f, tp); tp.textAlign = Paint.Align.LEFT
    }

    private fun drawHUD(cv: Canvas) {
        val h = H * .085f
        p.setARGB(210, 10, 6, 2); cv.drawRect(0f, 0f, W, h + 6, p)
        p.color = 0xFFf6d365.toInt(); p.strokeWidth = 2f; cv.drawLine(0f, h + 6, W, h + h * 0, p)
        val pad = 10f; val bw = (W - pad * 5) / 4; val by = h * .52f; val bh = h * .3f
        val items = listOf(Triple("兵", troops, 0xFF4CAF50.toInt()), Triple("粮", food, 0xFFFFB300.toInt()),
            Triple("气", morale, 0xFFE53935.toInt()), Triple("望", renown + 50, 0xFF1E88E5.toInt()))
        val maxs = intArrayOf(25000, 150, 100, 200)
        tp.textAlign = Paint.Align.LEFT; tp.typeface = fBody
        for (i in 0..4.coerceAtMost(3)) {
            val x = pad + i * (bw + pad); val (n, v, c) = items[i]
            p.color = 0xFF241a10.toInt(); rr(cv, x, by, bw, bh, bh / 2)
            p.color = c; rr(cv, x, by, bw * min(1f, v / maxs[i].toFloat()), bh, bh / 2)
            tp.textSize = h * .27f; tp.color = 0xFF000000.toInt(); tp.setTypeface(Typeface.DEFAULT_BOLD)
            cv.drawText("$n $v", x + 5, by + bh * .82f, tp)
        }
        tp.setTypeface(Typeface.DEFAULT); tp.textSize = h * .5f; tp.color = 0xFFf6d365.toInt()
        cv.drawText("第 ${nodeIdx + 1} 幕", pad, h * .46f, tp)
        tp.textAlign = Paint.Align.RIGHT; tp.textSize = h * .32f; tp.color = 0xFFddcc99.toInt()
        cv.drawText("豆义军 · 1131—", W - pad, h * .44f, tp); tp.textAlign = Paint.Align.LEFT
    }

    // 剧情框布局（供 draw / touch 共用）
    private var cardTop = 0f; private var cardBot = 0f
    private var linesCache = ArrayList<String>(); private var charsShown = 0

    private fun drawNode(cv: Canvas) {
        val nd = nodes[nodeIdx]
        val top = H * .10f
        // 说话人
        var textTop = top + 10
        if (nd.speaker.isNotBlank()) {
            tp.typeface = fTitle; tp.textSize = W * .085f; tp.textAlign = Paint.Align.CENTER
            val w = tp.measureText(nd.speaker) + 44
            p.setARGB(230, 200, 30, 20); rr(cv, W / 2 - w / 2, top, w, W * .12f, 14f)
            p.color = 0xFFf6d365.toInt(); p.strokeWidth = 2f; cv.drawRoundRect(W / 2 - w / 2, top, W / 2 + w / 2, top + W * .12f, 14f, 14f, p)
            tp.color = 0xFFFFF3C0.toInt(); tp.setShadowLayer(8, 0, 3, 0xFF000000.toInt())
            cv.drawText(nd.speaker, W / 2, top + W * .0875f, tp); tp.clearShadowLayer()
            textTop += W * .14f; tp.textAlign = Paint.Align.LEFT
        }
        // 逐字出现
        val elapsed = System.currentTimeMillis() - nodeStartMs
        val total = nd.text.replace("\n", "").length
        charsShown = min(total, (elapsed / 28).toInt() + 12)
        val shown = takeChars(nd.text, charsShown)
        tp.typeface = fBody; tp.color = 0xFFf7ecd0.toInt(); tp.textSize = W * .052f; tp.setShadowLayer(6, 0, 2, 0xFF000000.toInt())
        val lh = W * .082f
        linesCache = wrap(shown, W - 56)
        var y = textTop
        for (l in linesCache) { cv.drawText(l, 26, y, tp); y += lh }
        tp.clearShadowLayer()
        cardTop = textTop; cardBot = y

        // 底部区
        val bh = W * .145f; val gap = 12f
        if (nd.type == "CHOICE" && nd.choices.isNotEmpty()) {
            val n = nd.choices.size; var yy = H - pad2() - n * (bh + gap) + gap
            for (i in 0 until n) {
                val r = RectF(22f, yy, W - 22f, yy + bh); hits["opt$i"] = r
                val hov = selectedOpt == i
                val grad = LinearGradient(r.left, r.top, r.right, r.bottom,
                    if (hov) 0xFF3a2410.toInt() else 0xFF1d1710.toInt(), if (hov) 0xFF6b3a12.toInt() else 0xFF120d08.toInt(), Shader.TileMode.CLAMP)
                p.shader = grad; rr(cv, r.left, r.top, r.width(), r.height(), 16f); p.shader = null
                p.color = if (hov) 0xFFffe17a.toInt() else 0xFFc8271c.toInt(); rr(cv, r.left, r.top, 7f, r.height(), 3.5f)
                p.color = 0xFFf6d365.toInt(); p.strokeWidth = if (hov) 3f else 1.5f; p.style = Paint.Style.STROKE
                cv.drawRoundRect(r, 16f, 16f, p); p.style = Paint.Style.FILL
                tp.typeface = fTitle; tp.textSize = W * .05f; tp.color = 0xFFffe9a8.toInt(); tp.textAlign = Paint.Align.LEFT
                cv.drawText("${i + 1}. ${nd.choices[i].text}", r.left + 16, r.centerY() + W * .018f, tp)
            }
        } else {
            val r = RectF(W * .24f, H - W * .22f, W * .76f, H - W * .08f); hits["cont"] = r
            val pulse = (1f + .08f * Math.sin(t * 4).toFloat())
            p.setARGB(235, 200, 35, 20); rr(cv, r.centerX() - r.width() / 2 * pulse, r.top, r.width() * pulse, r.height(), 26f)
            p.color = 0xFFf6d365.toInt(); p.strokeWidth = 3f; p.style = Paint.Style.STROKE; cv.drawRoundRect(r, 26f, 26f, p); p.style = Paint.Style.FILL
            tp.typeface = fTitle; tp.textAlign = Paint.Align.CENTER; tp.textSize = W * .06f; tp.color = 0xFFFFF4CC.toInt()
            val label = when (nd.type) { "BATTLE" -> "进 入 战 斗"; "END" -> "重 玩 一 生"; else -> "继 续" }
            cv.drawText("$label ▶", r.centerX(), r.centerY() + W * .021f, tp); tp.textAlign = Paint.Align.LEFT
        }
    }

    private fun drawResult(cv: Canvas) {
        val nd = nodes[nodeIdx]
        val top = H * .13f
        tp.typeface = fBody; tp.color = 0xFFfff2cc.toInt(); tp.textSize = W * .05f
        val lines = wrap(resultLines.joinToString("\n"), W - 70)
        var y = top + 60
        // 卷轴底
        p.setARGB(225, 24, 16, 8); cv.drawRoundRect(24f, top, W - 24f, min(H * .72f, y + lines.size * W * .08f + 150), 22f, 22f, p)
        p.color = 0xFFf6d365.toInt(); p.strokeWidth = 3f; cv.drawRoundRect(24f, top, W - 24f, min(H * .72f, y + lines.size * W * .08f + 150), 22f, 22f, p)
        tp.typeface = fTitle; tp.textSize = W * .06f; tp.color = 0xFFffcf4a.toInt(); tp.textAlign = Paint.Align.CENTER
        cv.drawText("— 抉 择 —", W / 2, top + W * .09f, tp); tp.textAlign = Paint.Align.LEFT
        y = top + W * .13f; lines.forEach { l -> cv.drawText(l, 36, y, tp); y += W * .078f }
        // 属性变化提示
        val c = nd.choices.getOrNull(selectedOpt)
        if (c != null) {
            y += 6; tp.textSize = W * .045f
            val sb = ArrayList<String>()
            if (c.dTroops != 0) sb.add("兵 ${signed(c.dTroops)}"); if (c.dFood != 0) sb.add("粮 ${signed(c.dFood)}")
            if (c.dMorale != 0) sb.add("士气 ${signed(c.dMorale)}"); if (c.dRenown != 0) sb.add("声望 ${signed(c.dRenown)}")
            tp.color = 0xFF8ff09a.toInt(); tp.typeface = fBody
            cv.drawText(sb.joinToString("   "), 36, y, tp)
        }
        val r = RectF(W * .26f, H - W * .2f, W * .74f, H - W * .07f); hits["cont"] = r
        roundRect(cv, r, 22f, 0xFFc8271c.toInt(), 0xFFf6d365.toInt())
        tp.typeface = fTitle; tp.textAlign = Paint.Align.CENTER; tp.textSize = W * .055f; tp.color = 0xFFFFF4CC.toInt()
        cv.drawText("继 续 ▶", r.centerX(), r.centerY() + W * .019f, tp); tp.textAlign = Paint.Align.LEFT
    }

    // ================= 战斗 =================
    private fun drawBattle(cv: Canvas) {
        val b = bt!!
        targetBg = if (b.cfg.defend) 2 else 0
        val top = H * .105f
        tp.typeface = fTitle; tp.textAlign = Paint.Align.CENTER; tp.textSize = W * .072f; tp.color = 0xFFff7a3c.toInt()
        tp.setShadowLayer(10, 0, 4, 0xFF000000.toInt()); cv.drawText("⚔ ${b.cfg.name} ⚔", W / 2, top, tp); tp.clearShadowLayer()
        tp.textAlign = Paint.Align.LEFT; tp.typeface = fBody

        // 敌我兵力条
        val bx = 24f; val bw = W - 48f
        tp.textSize = W * .042f; tp.color = 0xFFFF8A6A.toInt(); cv.drawText("敌军 ${b.enemyLeft}", bx, top + W * .09f, tp)
        p.color = 0xFF300a06.toInt(); rr(cv, bx, top + W * .10f, bw, W * .05f, W * .025f)
        p.color = 0xFFe02020.toInt(); val ew = bw * b.enemyPct(); rr(cv, bx, top + W * .10f, ew.coerceAtLeast(4f), W * .05f, W * .025f)
        tp.textSize = W * .042f; tp.color = 0xFF8ff09a.toInt(); cv.drawText("我军 ${b.myLeft}　第 ${min(b.round + 1, b.totalRounds)}/${b.totalRounds} 波", bx, top + W * .20f, tp)
        p.color = 0xFF0f2a0a.toInt(); rr(cv, bx, top + W * .21f, bw, W * .05f, W * .025f)
        p.color = 0xFF2ecc40.toInt(); rr(cv, bx, top + W * .21f, bw * b.myPct().coerceIn(0.02f, 1f), W * .05f, W * .025f)

        // 战报框
        val my1 = top + W * .28f; val my2 = my1 + W * .19f
        p.setARGB(220, 8, 6, 4); cv.drawRoundRect(16f, my1, W - 16f, my2, 14f, 14f, p)
        p.color = 0xFFf6d365.toInt(); p.strokeWidth = 1.5f; p.style = Paint.Style.STROKE; cv.drawRoundRect(16f, my1, W - 16f, my2, 14f, 14f, p); p.style = Paint.Style.FILL
        tp.textSize = W * .04f; tp.color = 0xFFffe6b0.toInt(); val ll = wrap(b.lastLog, W - 44)
        var yy = my1 + W * .05f; for (l in ll) { cv.drawText(l, 24, yy, tp); yy += W * .055f }

        // 三兵种行
        val names = arrayOf("🏹 弓兵", "🛡 步兵", "🐎 骑兵"); val maxes = intArrayOf(4500, 4000, 5500)
        val rowH = W * .11f; var ry = my2 + W * .03f
        for (i in 0..2) {
            val r = RectF(20f, ry, W - 20f, ry + rowH)
            p.setARGB(200, 22, 26, 22); rr(cv, r.left, r.top, r.width(), r.height(), 12f)
            val pc = intArrayOf(0xFFc0392b, 0xFF2c7be5, 0xFF27ae60)[i]
            // 整行 +10
            hits["add$i"] = RectF(r.left + 8, r.top + 4, r.right - 92, r.bottom - 4)
            hits["sub$i"] = RectF(r.right - 86, r.top + 4, r.right - 8, r.bottom - 4)
            if (r.contains(lastX, lastY)) { p.setARGB(60, 255, 255, 255); rr(cv, r.left, r.top, r.width(), r.height(), 12f) }
            p.color = pc; rr(cv, r.left + 8, r.top + rowH * .18f, r.width() * sel[i] / maxes[i].coerceAtLeast(1) * .9f, rowH * .64f, 6f)
            tp.textSize = W * .05f; tp.color = 0xFFFFF0C0.toInt(); tp.typeface = fTitle
            cv.drawText("${names[i]}  ${sel[i]}", r.left + 14, r.bottom - W * .028f, tp)
            p.color = 0xFF933; rr(cv, r.right - 86, r.top + 4, 78f, rowH - 8, 8f); p.color = 0xFF2a7; rr(cv, r.right - 86, r.top + 4, 0f, 0f, 0f)
            tp.textAlign = Paint.Align.CENTER; tp.textSize = W * .045f; tp.color = Color.WHITE; tp.typeface = fBody
            cv.drawText("−", r.right - 47, r.bottom - W * .025f, tp); tp.textSize = W * .04f; tp.textAlign = Paint.Align.LEFT
            ry += rowH + W * .015f
        }
        // 出战
        val fr = RectF(W * .18f, H - W * .17f, W * .82f, H - W * .04f); hits["go"] = fr
        roundRect(cv, fr, 22f, 0xFFb01f14.toInt(), 0xFFf6d365.toInt())
        tp.typeface = fTitle; tp.textAlign = Paint.Align.CENTER; tp.textSize = W * .072f; tp.color = 0xFFFFF3C8.toInt()
        cv.drawText("出 战 ▶", fr.centerX(), fr.centerY() + W * .025f, tp); tp.textAlign = Paint.Align.LEFT
        // 提示：克制
        tp.typeface = fBody; tp.textSize = W * .03f; tp.color = 0xFFddc88a.toInt(); tp.textAlign = Paint.Align.CENTER
        cv.drawText("克制：弓→骑→步→弓　守城防御 ×1.55", W / 2, fr.top - 6, tp); tp.textAlign = Paint.Align.LEFT
    }

    private fun drawBattleEnd(cv: Canvas) {
        val b = bt!!
        val win = b.won
        targetBg = if (win) 1 else 2
        p.setARGB(170, 0, 0, 0); cv.drawRect(0f, 0f, W, H, p)
        tp.typeface = fTitle; tp.textAlign = Paint.Align.CENTER; tp.textSize = W * .12f
        tp.color = if (win) 0xFFf6d365.toInt() else 0xFFc0392b.toInt(); tp.setShadowLayer(14, 0, 5, 0xFF000000.toInt())
        cv.drawText(if (win) "胜  利" else "苦  战", W / 2, H * .36f, tp); tp.clearShadowLayer()
        tp.typeface = fBody; tp.textSize = W * .05f; tp.color = 0xFFf0e0b0.toInt()
        val l = wrap((if (win) "阵前旗未倒，豆字大旗仍立在城头。" else "弟兄们用血换来的喘息。") + "\n兵力 ${troops}　士气 ${morale}", W - 60)
        var y = H * .44f; l.forEach { cv.drawText(it, W / 2 - tp.measureText(it) / 2, y, tp); y += W * .075f }
        val r = RectF(W * .24f, H * .76f, W * .76f, H * .9f); hits["cont"] = r
        roundRect(cv, r, 22f, 0xFFc8271c.toInt(), 0xFFf6d365.toInt())
        tp.typeface = fTitle; tp.textSize = W * .058f; tp.color = 0xFFFFF4CC.toInt(); cv.drawText("继 续 ▶", r.centerX(), r.centerY() + W * .02f, tp); tp.textAlign = Paint.Align.LEFT
    }

    private fun drawGameOver(cv: Canvas) { /* 由 END 节点显示 */ }

    // ================= 交互 =================
    private var lastX = -1f; private var lastY = -1f
    private fun layout() {}

    override fun onTouchEvent(e: MotionEvent): Boolean {
        val x = e.x; val y = e.y
        if (e.action == MotionEvent.ACTION_MOVE) { lastX = x; lastY = y; return true }
        if (e.action != MotionEvent.ACTION_DOWN) return true
        lastX = x; lastY = y
        // 逆序命中（后画的在上）
        for (k in hits.keys.reversed()) {
            val r = hits[k]!!
            if (x in r.left..r.right && y in r.top..r.bottom) { handle(k); return true }
        }
        // 点击剧情区也可继续/跳过动画
        if (mode == M.NODE) { if (System.currentTimeMillis() - nodeStartMs < 1200) nodeStartMs = 0L else if (nodes[nodeIdx].type != "CHOICE") advance(); return true }
        return true
    }

    private fun handle(k: String) {
        when (k) {
            "start" -> { mode = M.NODE; goto(0) }
            "cont" -> {
                if (mode == M.BATTLE_END) { mode = M.NODE; goto(battleNext) }
                else if (mode == M.RESULT) {
                    troops = (troops + pendingDT).coerceAtLeast(0); food = (food + pendingDF).coerceAtLeast(0)
                    morale = (morale + pendingDM).coerceIn(0, 100); renown = (renown + pendingDR).coerceIn(-50, 250)
                    val nb = resultBattle
                    if (nb != null) { resultBattle = null; startBattle(nb, pendingNext) } else { goto(pendingNext) }
                } else { // NODE 继续
                    val nd = nodes[nodeIdx]
                    when (nd.type) { "BATTLE" -> startBattle(nd.battle!!, nd.battleNext); "END" -> restart(); else -> advance() }
                }
            }
            else -> if (k.startsWith("opt")) {
                val i = k.substring(3).toInt(); selectedOpt = i
                val c = nodes[nodeIdx].choices[i]; applyChoice(i)
            } else if (k.startsWith("add")) { val i = k[3] - '0'; val mx = intArrayOf(4500, 4000, 5500)[i]
                if (sel.sum() + 10 <= min(bt!!.myLeft, troops)) sel[i] += 10; else sel[i] = min(mx, sel[i] + 0).also { } }
            else if (k.startsWith("sub")) { val i = k[3] - '0'; sel[i] = (sel[i] - 10).coerceAtLeast(0) }
            else if (k == "go") doRound()
        }
    }

    private var pendingDT = 0; private var pendingDF = 0; private var pendingDM = 0; private var pendingDR = 0

    private fun applyChoice(i: Int) {
        val c = nodes[nodeIdx].choices[i]
        pendingDT = c.dTroops; pendingDF = c.dFood; pendingDM = c.dMorale; pendingDR = c.dRenown
        resultLines = ArrayList(c.result.split("\n")); pendingNext = if (c.next >= 0) c.next else nodeIdx + 1
        resultBattle = c.battle; mode = M.RESULT
    }

    private fun advance() { if (nodeIdx + 1 < nodes.size) goto(nodeIdx + 1) }
    private fun goto(i: Int) { nodeIdx = i.coerceIn(0, nodes.size - 1); val nd = nodes[nodeIdx]; targetBg = nd.bg; nodeStartMs = System.currentTimeMillis(); mode = M.NODE; selectedOpt = -1 }

    private fun startBattle(key: String, next: Int) {
        val cfg = GameData.BATTLES[key] ?: return
        battleNext = next
        val pt = when (key) {
            "nightRaid" -> troops; "firstSiege" -> min(troops, 10000); "lingchuan" -> 8000
            "lastNight" -> min(troops.max(), 30000); "lastStand" -> troops.max()
            "chuanCity" -> 20000.coerceAtMost(troops + 20000); "jingxing" -> 25000.coerceAtMost(troops.coerceAtLeast(18000)); "finalWar" -> troops.coerceAtLeast(40000)
            else -> troops
        }
        bt = BattleSystem(key, pt, morale, cfg); sel = intArrayOf(500, 500, 0); mode = M.BATTLE; targetBg = if (cfg.defend) 2 else 0
    }
    private fun Int.max(): Int = if (this < 1) 1 else this

    private fun doRound() {
        val b = bt ?: return
        val r = b.fight(sel[0], sel[1], sel[2])
        b.lastLog = r
        if (b.over) {
            troops = (if (b.won) maxOf(600, b.myLeft) else 500)
            morale = (morale + if (b.won) 8 else -12).coerceIn(0, 100)
            renown = (renown + if (b.won) 6 else -4).coerceIn(-50, 250)
            if (!b.cfg.defend && b.won) { /* 野战胜利缴获粮草 */ food += 15 }
            selectedOpt = if (b.won) 0 else 1
            mode = M.BATTLE_END
        } else { val keep = sel.sum(); sel = intArrayOf(keep / 2, keep / 2, 0) }
    }

    private fun restart() { troops = 900; food = 100; morale = 60; renown = 10; mode = M.TITLE }

    // ---- 工具 ----
    private fun rr(cv: Canvas, x: Float, y: Float, w: Float, h: Float, r: Float) { cv.drawRoundRect(x, y, x + w, y + h, r, r, p) }
    private fun roundRect(cv: Canvas, r: RectF, rad: Float, fill: Int, stroke: Int) {
        p.color = fill; cv.drawRoundRect(r, rad, rad, p); p.color = stroke; p.strokeWidth = 2.5f; p.style = Paint.Style.STROKE
        cv.drawRoundRect(r, rad, rad, p); p.style = Paint.Style.FILL
    }
    private fun pad2() = W * .03f
    private fun signed(v: Int) = if (v > 0) "+$v" else "$v"
    private fun takeChars(s: String, n: Int): String { var c = 0; val b = StringBuilder(); for (ch in s) { if (c >= n) break; b.append(ch); if (!ch.isWhitespace()) c++ }; return b.toString() }
    private fun wrap(s: String, w: Float): ArrayList<String> {
        val out = ArrayList<String>(); for (para in s.split("\n")) {
            var line = ""; for (ch in para) { if (tp.measureText(line + ch) > w) { out.add(line); line = "" } ; line += ch }; out.add(line) }
        return out
    }
    private fun measure(s: String, sz: Float): Float { tp.textSize = sz; return tp.measureText(s) }
}
