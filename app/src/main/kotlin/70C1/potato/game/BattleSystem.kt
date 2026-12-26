package 70C1.potato.game

import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random

/**
 * 波次制战斗系统。
 * 兵种克制：弓 → 骑 → 步 → 弓，克制方该兵种战力 ×1.35
 * 守城战：我方战力 ×1.55（城墙、滚木礌石）；野战：我方战损 ×1.5
 */
class BattleSystem(val key: String, startTroops: Int, val morale: Int, val cfg: GameData.BattleCfg) {
    var myLeft: Int = startTroops.coerceAtLeast(1); private set
    var enemyLeft: Int = cfg.enemy; private set
    var round: Int = 0; private set
    val totalRounds: Int = cfg.waves
    var over: Boolean = false; private set
    var won: Boolean = false; private set
    var lastLog: String = "选择兵力，点击「出战」！"
    val startEnemy: Int = cfg.enemy
    private val rnd = Random(System.nanoTime())

    /** 当前回合敌军数量（逐波递减，最后一波为残兵） */
    fun waveEnemy(): Int {
        val remainFrac = 1f - round.toFloat() / totalRounds
        return max(1, (cfg.enemy * (remainFrac * 0.75f + 0.25f) / (totalRounds - round + 1) * 1.0f).toInt() + cfg.enemy / totalRounds / 2)
    }

    /** 投入 a 弓 / i 步 / c 骑，结算一个回合 */
    fun fight(a: Int, i: Int, c: Int): String {
        if (over) return lastLog
        if (a + i + c <= 0) { lastLog = "先分配兵力再出战！"; return lastLog }
        if (a + i + c > myLeft) { lastLog = "超出可用兵力！"; return lastLog }
        round++
        val we = waveEnemy()
        // 克制计算
        val arch = a * 1.0 * (if (c > i) 1.35 else 1.0)
        val inf  = i * 1.0 * (if (a > c) 1.35 else 1.0)
        val cav  = c * 1.0 * (if (i > a) 1.35 else 1.0)
        var power = (arch + inf + cav) * (0.75 + morale / 140.0)
        if (cfg.defend) power *= 1.55
        var dE = (power * (0.85 + rnd.nextDouble() * 0.4)).toInt()
        if (round >= totalRounds) dE = max(dE, enemyLeft)   // 最后一回合可清场
        dE = min(dE, enemyLeft)
        // 我方损失：与敌军规模成正比，与投入兵力成反比
        val ratio = we.toDouble() / max(1.0, (a + i + c).toDouble())
        var dU = (we * min(1.5, max(0.25, ratio)) * (0.35 + rnd.nextDouble() * 0.3)).toInt()
        if (!cfg.defend) dU = (dU * 1.5).toInt()
        if (a > 0 && c > 0) dU = (dU * 0.9).toInt() // 弓骑配合
        dU = min(dU, myLeft)
        enemyLeft -= dE; myLeft -= dU
        lastLog = "第 $round/$totalRounds 回合：投入 ${a + i + c} 兵（弓$a 步$i 骑$c），歼敌 $dE，我损 $dU。"
        if (enemyLeft <= 0) { over = true; won = true; lastLog += " 敌军溃败！" }
        else if (myLeft <= 0) { over = true; won = false; myLeft = 0; lastLog += " 我军伤亡殆尽……" }
        else if (round >= totalRounds) { over = true; won = enemyLeft <= myLeft * 2; lastLog += if (won) " 你守住了！" else " 惨胜，敌退。" }
        else lastLog += " 敌剩 $enemyLeft，我剩 $myLeft。"
        return lastLog
    }

    fun enemyPct(): Float = if (startEnemy == 0) 0f else enemyLeft.toFloat() / startEnemy
    fun myPct(): Float = if (startTroopsMax == 0) 0f else myLeft.toFloat() / startTroopsMax
    val startTroopsMax: Int = startTroops.coerceAtLeast(1)
}
